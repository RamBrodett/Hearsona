"""Model Loader Module.

Provides a centralized model loading utility that handles loading
pre-trained LLM and audio diffusion models with appropriate device
placement based on detected hardware.
"""

import torch
import os
from pathlib import Path
from llama_cpp import Llama
from diffusers import AudioLDM2Pipeline, DPMSolverMultistepScheduler
from config.settings import PROJECT_ROOT
from config.hardware import DEVICE, IS_MPS, IS_CPU

class ModelLoader:
    """Utility class for loading and configuring pre-trained ML models.

    Handles device placement (CUDA / MPS / CPU) and dtype selection
    automatically based on the detected hardware.

    Attributes:
        models_path (Path): Root directory containing all model files.
    """

    def __init__(self, models_base_path: str = PROJECT_ROOT / 'server' / 'models'):
        """Initialize the ModelLoader with a base models directory.

        Args:
            models_base_path (str): Path to the directory containing
                model subdirectories (``llm/``, ``audio/``).
                Defaults to ``<PROJECT_ROOT>/server/models``.
        """
        self.models_path = Path(models_base_path)

    def load_llm_model(self) -> Llama:
        """Load the Mistral 7B Instruct GGUF language model.

        Configures GPU layer offloading based on the detected device:
        32 layers on GPU, 0 on CPU. Uses Apple MPS when available.

        Returns:
            Llama: An initialized llama-cpp-python model instance
                ready for text generation.
        """
        model_path = self.models_path / 'llm' / 'Mistral-7B-Instruct-v0.3.Q8_0.gguf'

        max_threads = os.cpu_count()
        n_threads = max(2, max_threads - 2)

        return Llama(
            model_path=str(model_path),
            n_ctx=12288,
            n_gpu_layers=0 if IS_CPU else 32,
            n_threads=n_threads,
            verbose=False,
            use_mps=IS_MPS
        )
    
    def load_audio_model(self) -> AudioLDM2Pipeline:
        """Load the AudioLDM2-Large sound effects diffusion pipeline.

        Uses ``float16`` precision on GPU devices for performance,
        falling back to ``float32`` on CPU. Applies the
        DPMSolverMultistep scheduler for faster inference.

        Returns:
            AudioLDM2Pipeline: An initialized diffusion pipeline
                placed on the detected device, ready for sound
                effect generation.
        """
        model_path = self.models_path / 'audio' / 'audioldm2-large'

        pipe = AudioLDM2Pipeline.from_pretrained(
            model_path,
            torch_dtype=torch.float32 if IS_CPU else torch.float16,
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
        pipe.to(DEVICE)
        pipe.set_progress_bar_config(disable=True)
        return pipe
    
    def load_music_model(self) -> AudioLDM2Pipeline:
        """Load the AudioLDM2-Music diffusion pipeline.

        Uses ``float16`` precision on GPU devices for performance,
        falling back to ``float32`` on CPU. Applies the
        DPMSolverMultistep scheduler for faster inference.

        Returns:
            AudioLDM2Pipeline: An initialized diffusion pipeline
                placed on the detected device, ready for music
                generation.
        """
        model_path = self.models_path / 'audio' / 'audioldm2-music'

        pipe = AudioLDM2Pipeline.from_pretrained(
            model_path,
            torch_dtype=torch.float32 if IS_CPU else torch.float16,
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
        
        pipe.to(DEVICE)
        pipe.set_progress_bar_config(disable=True)
        return pipe