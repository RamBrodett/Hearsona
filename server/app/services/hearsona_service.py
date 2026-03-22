"""Hearsona Service Module.

Orchestrates human-in-the-loop audio personalization by coordinating
the LLM (Mistral) for prompt interpretation and the AudioLDM2 pipelines
for sound/music generation. Manages conversation history, audio state,
session lifecycle, and generation abort handling.
"""

import os
import asyncio
import io
import re
import ast
from typing import Optional, Tuple, Callable
from datetime import datetime as dt
import functools
import soundfile as sf
import torch
import base64
from infrastructure.models.model_loader import ModelLoader
from config.settings import ASSISTANT_BEHAVIOR, PROJECT_ROOT
from config.hardware import DEVICE


class HearsonaService:
    """Core service for conversational audio generation.

    Coordinates the LLM prompt parser with AudioLDM2 sound/music
    pipelines, maintaining per-session conversation history and
    audio generation state.

    Attributes:
        model_loader (ModelLoader): Utility for loading ML models.
        mistral_inst_7B_Q (Llama | None): The loaded LLM instance.
        audioldm2_pipe (AudioLDM2Pipeline | None): Sound effects pipeline.
        audioldm2_music_pipe (AudioLDM2Pipeline | None): Music pipeline.
        generator (torch.Generator | None): Seeded RNG for reproducible generation.
        last_audio_seed (int | None): Seed used for the most recent generation.
        history (list[dict]): Current session conversation turns.
        parent_history (list[dict]): Accumulated history from previous restarts.
        start_over_flag (bool): Whether the session has been restarted.
        current_state (dict): Active audio generation parameters.
    """

    def __init__(self):
        """Initialize the HearsonaService with default state.

        Models are not loaded here. Call ``initialize()`` to load
        them asynchronously after construction.
        """

        self.model_loader = ModelLoader()
        self.mistral_inst_7B_Q = None
        self.audioldm2_pipe = None
        self.audioldm2_music_pipe = None
        self.generator = None


        self.last_audio_seed = None
        self.history = []
        self.parent_history = []
        self.start_over_flag = False
        self.aborted_flag = False
        self._initialized = False
        self._abort_flag = False

        self.current_state = {
            "positive": "",
            "negative": "",
            "duration": 5.2,
            "type": "sound"
        }

    async def initialize(self):
        """Asynchronously load all ML models and warm them up.

        Loads the Mistral LLM, AudioLDM2 sound pipeline, and AudioLDM2
        music pipeline in background threads. Then runs a minimal warmup
        inference on each audio pipeline to prime GPU memory.

        This method is idempotent — subsequent calls are no-ops.
        """
        if self._initialized:
            return
        
        loop = asyncio.get_event_loop()
        self.mistral_inst_7B_Q = await loop.run_in_executor(
            None, self.model_loader.load_llm_model)
        self.audioldm2_pipe = await loop.run_in_executor(
            None, self.model_loader.load_audio_model)
        self.audioldm2_music_pipe = await loop.run_in_executor(
            None, self.model_loader.load_music_model)
        self.generator = torch.Generator(device=DEVICE)

        # Warm up models with a minimal inference pass
        warmup_audio_func = functools.partial(
            self.audioldm2_pipe,
            prompt="A calm piano melody", 
            num_inference_steps=1, 
            audio_length_in_s=1, 
            num_waveforms_per_prompt=1,
            generator=self.generator
        )

        await loop.run_in_executor(None, warmup_audio_func)

        warmup_music_func = functools.partial(
            self.audioldm2_music_pipe,
            prompt="A calm piano melody", 
            num_inference_steps=1, 
            audio_length_in_s=1, 
            num_waveforms_per_prompt=1,
            generator=self.generator
        )
        await loop.run_in_executor(None, warmup_music_func)

        self._initialized = True
    
    async def abort_current_process(self):
        """Request cancellation of the in-progress audio generation.

        Sets the internal abort flag and polls for up to 10 seconds
        waiting for the generation callback to acknowledge the abort.

        Returns:
            bool: True if the generation was successfully aborted
                within the timeout, False otherwise.
        """
        if self._abort_flag:
            return True
        
        self._abort_flag = True

        for _ in range(10): 
            if self.aborted_flag:
                return True
            await asyncio.sleep(1)

        self._abort_flag = False
        return False
    
    async def prompt_process(self, user_input: str, settings: dict,
                            progress_callback: Optional[Callable] = None) -> Tuple[Optional[str], str]:
        """Process a user prompt asynchronously.

        Wraps the blocking ``_blocking_prompt_process`` in a background
        thread to keep the event loop responsive.

        Args:
            user_input (str): The user's natural-language prompt.
            settings (dict): Optional generation overrides (duration,
                pitch, loudness, etc.).
            progress_callback (Optional[Callable]): A callable that
                receives an int percentage (0-100) for progress updates.

        Returns:
            Tuple[Optional[str], str]: A tuple of
                (audio_base64 or None, assistant_reply).
        """
        return await asyncio.to_thread(
            self._blocking_prompt_process,
            user_input,
            settings,
            progress_callback
        )
    
    def _blocking_prompt_process(self, user_input: str, settings: dict, progress_callback: Optional[Callable] = None) -> Tuple[Optional[str], str]:
        """Run the full prompt-to-audio generation pipeline (blocking).

        Constructs the LLM prompt from conversation history and current
        audio state, calls Mistral for intent parsing, then dispatches
        to the appropriate audio pipeline if generation is requested.

        Args:
            user_input (str): The user's natural-language prompt.
            settings (dict): Optional generation overrides (duration,
                pitch, loudness).
            progress_callback (Optional[Callable]): A callable that
                receives an int percentage (0-100) for progress updates.

        Returns:
            Tuple[Optional[str], str]: A tuple of
                (audio_base64 or None, assistant_reply).
        """

        self._abort_flag = False
        self.aborted_flag = False

        history = self.history[:]

        full_prompt = f"{user_input}"
        
        if settings:
            for key, value in settings.items():
                if key == "duration":
                    full_prompt += f", {value} seconds {key}"
                elif key == "pitch" and value == "normal":
                    pass 
                elif key == "loudness" and value == "medium":
                    pass
                else:
                    full_prompt += f", {value} {key}"
        
        prompt = ASSISTANT_BEHAVIOR.strip() + "\n\n"

        for turn in history[:]:
            prompt += f"User: {turn['user']}\nAssistant: {turn['assistant']}\n"

        if self.current_state["positive"]:
            state_block = (
                f"\n[SYSTEM: CURRENT AUDIO STATE]\n"
                f"Current Positive: \"{self.current_state['positive']}\"\n"
                f"Current Negative: \"{self.current_state['negative']}\"\n"
                f"Current Duration: {self.current_state['duration']}\n"
                f"Current Type: \"{self.current_state['type']}\"\n"
                f"(Use this state as the baseline for any gen_edit commands)\n"
            )
            prompt += state_block

        prompt += f"User: {full_prompt}\nAssistant:"

        if self._abort_flag:
            self.aborted_flag = True
            return None, "Generation aborted before it began."
        
        response = self.mistral_inst_7B_Q(
            prompt=prompt,
            max_tokens=520,
            stop=["User:", "Assistant:", "<|user|>", "<|assistant|>", "[SYSTEM:"],
        )

        llm_output = response['choices'][0]['text'].strip()

        generation_result, assistant_reply = self._function_runner(
            llm_output,
            progress_callback
        )

        if assistant_reply != "Audio generation failed. Please try again.":
            self.history.append({"user": full_prompt, "assistant": llm_output.strip()})

        return generation_result, assistant_reply
    
    def _function_runner(self, llm_output: str, progress_callback: Optional[Callable] = None) -> Tuple[Optional[str], str]:
        """Parse LLM output and dispatch audio generation if applicable.

        Extracts ``gen_new(...)`` or ``gen_edit(...)`` function calls from
        the raw LLM output, validates arguments, updates audio state,
        and invokes the appropriate pipeline.

        Args:
            llm_output (str): Raw text output from the Mistral LLM.
            progress_callback (Optional[Callable]): A callable that
                receives an int percentage (0-100) for progress updates.

        Returns:
            Tuple[Optional[str], str]: A tuple of
                (audio_base64 or None, assistant_reply).
        """
        try:
            print(llm_output+"\n")
            seed_to_use = None
            args_str = None
            match_to_replace = None

            edit_match = re.search(r"gen_edit\((.*)\)", llm_output)
            new_match = re.search(r"gen_new\((.*)\)", llm_output)
        
            if edit_match: 
                seed_to_use = self.last_audio_seed
                args_str = edit_match.group(1)
                match_to_replace = edit_match
            elif new_match:
                seed_to_use = None
                args_str = new_match.group(1)
                match_to_replace = new_match
            else: 
                return None, self._strip_wrapped_quotes(llm_output.strip())
            
            try: 
                args = ast.literal_eval(f"({args_str})")

                if not (isinstance(args, tuple) and len(args) == 4):
                    print(f"[Function Runner] Error: Expected 3 arguments, got {len(args)}")
                    return None, "Audio generation failed. Invalid arguments from LLM."
                
                prompt, neg_prompt, duration, audio_type,  = args

                if not isinstance(prompt, str) or not prompt.strip():
                    return None, "Audio generation failed. Invalid prompt from LLM."
                
                if audio_type not in ("sound", "music"):
                    print(f"[Function Runner] Error: Invalid audio_type '{audio_type}'")
                    return None, "Audio generation failed. Invalid audio type from LLM."
                
                duration = 5.2 if duration is None else float(duration)

                self.current_state = {
                    "positive": prompt.strip(),
                    "negative": neg_prompt.strip(),
                    "duration": duration,
                    "type": audio_type
                }

            except Exception as e:
                print(f"[Function Runner] Error parsing LLM arguments: {e}")
                return None, "Audio generation failed. Error parsing arguments."
            
            try:
                if audio_type == "sound":
                    activePipe = self.audioldm2_pipe
                elif audio_type == "music":
                    activePipe = self.audioldm2_music_pipe
            
                generation_result, used_seed = self._generate_audio(
                    prompt=prompt.strip(),
                    negative_prompt=neg_prompt.strip(),
                    audio_length=duration,
                    seed=seed_to_use,
                    progress_callback=progress_callback,
                    pipeline=activePipe
                )

                if generation_result == "ABORTED":
                    return None, "Audio generation was cancelled."
                
                self.last_audio_seed = used_seed
            except Exception as e:
                print(f"[Function Runner] Error during _generate_audio: {e}")
                return None, "Audio generation failed. Please Try again."
            
            natural_reply = llm_output.replace(match_to_replace.group(0),"").strip()
            natural_reply = self._strip_wrapped_quotes(natural_reply)

            return generation_result, natural_reply
        
        except Exception as e:
            print(f"[Function Runner] Critical error: {e}")
            return None, "Audio generation failed. Please Try again." 

        
    
    def _generate_audio(self, prompt: str, negative_prompt: str, audio_length: float = 5.2, seed: Optional[int] = None, progress_callback: Optional[Callable] = None, pipeline=None) -> Tuple[Optional[str], int]:
        """Run the audio diffusion pipeline and return base64-encoded WAV.

        Seeds the generator for reproducibility, executes the pipeline
        with abort/progress callbacks, and encodes the output as a
        base64 WAV string.

        Args:
            prompt (str): The positive audio generation prompt.
            negative_prompt (str): The negative prompt for artifact removal.
            audio_length (float): Duration of audio to generate in seconds.
                Defaults to 5.2.
            seed (Optional[int]): RNG seed for reproducibility. If None,
                a random seed is generated.
            progress_callback (Optional[Callable]): A callable that
                receives an int percentage (0-100) for progress updates.
            pipeline: The AudioLDM2Pipeline instance to use (sound or music).

        Returns:
            Tuple[Optional[str], int]: A tuple of
                (base64_audio_string, seed_used). Returns
                ("ABORTED", -1) if the generation was cancelled.

        Raises:
            RuntimeError: If audio generation fails for a non-abort reason.
        """
        try:
            current_seed = seed
            if current_seed is None:
                current_seed = torch.randint(0, 2**31 - 1, (1,)).item()
            
            self.generator.manual_seed(current_seed)
            
            num_inference_steps = 60

            def pipeline_callback(step: int, timestep: int, latents: torch.FloatTensor):
                """Diffusion step callback for abort checking and progress reporting.

                Args:
                    step (int): Current inference step index.
                    timestep (int): Current diffusion timestep value.
                    latents (torch.FloatTensor): Current latent tensor state.

                Raises:
                    Exception: Raises 'SoundGenerationAborted' if abort was requested.
                """
                if self._abort_flag:
                    self.aborted_flag = True
                    raise Exception("SoundGenerationAborted")
                if progress_callback:
                    percent = int((step + 1) / num_inference_steps * 100)
                    try: 
                        progress_callback(percent)
                    except Exception as e:
                        print(f"Progress callback error: {e}")

            audio = pipeline(
                prompt=prompt,
                negative_prompt=negative_prompt,
                num_inference_steps=num_inference_steps,
                audio_length_in_s=audio_length,
                guidance_scale=5,
                num_waveforms_per_prompt=5,
                callback= pipeline_callback,
                callback_steps = 1,
                generator=self.generator,
            ).audios[0]

            sample_rate = 16000
            buffer = io.BytesIO()
            sf.write(buffer, audio, samplerate=sample_rate, format='WAV')
            buffer.seek(0)
            audio_base64_str = base64.b64encode(buffer.read()).decode('utf-8')

            return audio_base64_str, current_seed
        
        except Exception as e:
            if "SoundGenerationAborted" in str(e):
                print("[Audio Generation] Generation aborted by user.")
                return "ABORTED", -1
            raise RuntimeError(f"Audio generation failed: {str(e)}")
        
    def start_over_context(self):
        """Restart the conversation context within the same user session.

        Archives the current conversation history into parent_history
        and resets the active history and audio state for a fresh start.
        """
        self.start_over_flag = True
        self.parent_history.extend(self.history.copy())
        self.parent_history.append({"user": "Invoked(Start Over)", "assistant": "(Start_over Mechanism Implemented)"})
        self.history = []
        self.current_state = {
            "positive": "",
            "negative": "",
            "duration": 5.2,
            "type": "sound"
        }

    def _new_session(self):
        """Reset all session state for a completely new user.

        Clears both active and parent conversation history,
        resets all flags, and restores default audio state.
        """
        self.history = []
        self.parent_history = []
        self.start_over_flag = False
        self.current_state = {
            "positive": "",
            "negative": "",
            "duration": 5.2,
            "type": "sound"
        }

    def export_chat(self, id, path: str = PROJECT_ROOT / 'server' / 'app' / 'convo_history'):
        """Export the current session's chat history to a text file.

        Writes all conversation turns (including parent history if
        a restart occurred) to a timestamped text file.

        Args:
            id: Unique identifier used in the export filename
                (e.g. ``chat_{id}.txt``).
            path (str): Directory path where the export file is saved.
                Defaults to ``<PROJECT_ROOT>/server/app/convo_history``.

        Returns:
            bool: True if the export succeeded, False on error.
        """

        os.makedirs(str(path), exist_ok=True)
        filename = os.path.join(path, f"chat_{id}.txt")
        try: 
            with open(filename, 'w', encoding='utf-8') as file:
                if self.start_over_flag:
                    for convo in self.parent_history:
                        file.write(f"User: {convo['user']}\n")
                        file.write(f"Assistant: {convo['assistant']}\n\n") 
                    
                for convo in self.history:
                    file.write(f"User: {convo['user']}\n")
                    file.write(f"Assistant: {convo['assistant']}\n\n") 
                
        except Exception as e:
            print(f"[Export ERROR] Failed to export chat: {e}")
            return False
        
        return True
    
    def change_user(self):
        """End the current user session and start a new one.

        Exports the current chat history with a timestamp-based ID,
        then resets all session state.
        """
        session_id = dt.now().strftime("%Y%m%d_%H%M%S")
        self.export_chat(session_id)
        self._new_session()

    def cleanup(self):
        """Release all loaded ML models and free GPU/system memory.

        Deletes references to the Mistral LLM and both AudioLDM2
        pipelines, allowing garbage collection to reclaim resources.
        """
        try:
            if hasattr(self, "mistral_inst_7B_Q"):
                del self.mistral_inst_7B_Q
                self.mistral_inst_7B_Q = None

            if hasattr(self, "audioldm2_pipe"):
                del self.audioldm2_pipe
                self.audioldm2_pipe = None
            
            if hasattr(self, "audioldm2_music_pipe"):
                del self.audioldm2_music_pipe
                self.audioldm2_music_pipe = None

        except Exception as e:
            print(f"[Hearsona Cleanup Error] {e}")
        pass

    def _strip_wrapped_quotes(self, text: str) -> str:
        """Remove surrounding quotation marks from a string.

        Strips leading/trailing whitespace, then removes a single
        layer of matching single or double quotes if present.

        Args:
            text (str): The input string, possibly wrapped in quotes.

        Returns:
            str: The unwrapped, trimmed string.
        """
        text = text.strip()
        if (text.startswith('"') and text.endswith('"')) or \
           (text.startswith("'") and text.endswith("'")):
            return text[1:-1].strip()
        return text
