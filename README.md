# Hearsona
**Hearsona** is a personalized cue generation tool developed as a thesis prototype. It leverages Generative AI to transform natural language input into customized auditory cues. By combining Large Language Models (LLM) for intent understanding and Latent Diffusion Models for audio synthesis, Hearsona creates sounds that are familiar and more meaningful for the user.

This system is designed to integrate with O-VR Hear VR Space, providing auditory cues for AR/VR environments.

## Features

* **Natural Language Interface:** Chat naturally to describe the sound you want (e.g., "A happy siberian husky howling").
*   **Generative Audio:** Powered by **AudioLDM2** to generate high-quality sound effects and music.
*   **Intelligent Prompt Refinement:** Uses **Mistral 7B** to interpret user requests, manage conversation history, and refine prompts for the audio model.
*   **Iterative Editing:** Supports "Gen New" (create from scratch) and "Gen Edit" (modify existing audio) workflows.
*   **Fine-grained Controls:** Adjust **Pitch**, **Loudness**, and **Duration** via UI controls or natural language.
*   **Version History:** Compare and select from different generations.
*   **Export Capabilities:** Export generated audio for use in the VR Space.

## Tech Stack

### Client
*   **Framework:** [React](https://react.dev/) (Vite)
*   **Styling:** [Tailwind CSS](https://tailwindcss.com/)
*   **Audio Visualization:** Wavesurfer.js
*   **Icons:** Lucide React

### Server
*   **API Framework:** [FastAPI](https://fastapi.tiangolo.com/)
*   **LLM Inference:** `llama-cpp-python` (Mistral 7B Quantized)
*   **Audio Generation:** `diffusers` (AudioLDM2) & `torch`
*   **Communication:** WebSockets for real-time progress and chat.


## Project Structure
```text
Hearsona/
├── client/
│   ├── src/
│   │   ├── components/     # UI Components (AudioPlayer, Versions)
│   │   ├── pages/          # Main Application Logic
│   │   └── mock_services/  # Mock API for UI testing
│   └── ...
├── server/ 
│   ├── app/
│   │   ├── api/            # API Routes (Chat, Sessions, Export)
│   │   ├── services/       # Core Logic (HearsonaService)
│   │   └── convo_history/  # Chat logs
│   ├── config/             # Settings & Prompts
│   ├── infrastructure/     # Model Loaders
│   └── models/         
└── ...
```

## Installation & Setup
### Prerequisites
* **Node.js** (v18+)
* **Python** (3.10+)
* **Hardware**: **Apple Silicon** (currently optimized in the code) Pro Series with at least 32GB of RAM, or **NVIDIA GPU** RTX Series with at least 32GB of VRAM (code optimization will be supported soon).


### 1. Server Setup
1. Navigate to the server directory:
    ```bash
    cd server
    ```
2. Create and activate a virtual environment:
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```
3. Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
    (Note: will provide the requirements.txt soon)

4. Model Setup (Crucial): The system requires local models. Place them in the `models` directory.
    * **LLM**: Mistral-7B-Instruct-v0.3.Q8_0.gguf. Download the model from here [model download link](https://huggingface.co/MaziyarPanahi/Mistral-7B-Instruct-v0.3-GGUF?show_file_info=Mistral-7B-Instruct-v0.3.Q8_0.gguf) then place it in the `server/models/llm` with filename as `Mistral-7B-Instruct-v0.3.Q8_0.gguf`
    * **Audio**: The AudioLDM2-Large and AudioLDM2-Music. Clone repositories:
    ```bash
    git clone https://huggingface.co/cvssp/audioldm2-large 
    git clone https://huggingface.co/cvssp/audioldm2-music
    ```
    then place it both in the `server/models/audio` and name them `audioldm2-large`and `audioldm2-music` respectively.
        
    (Note: `model_index.json` of both audio models must be configured to use `GPT2LMHeadModel` as the model for the `language_model`. Just replace the llm instance into`GPT2LMHeadModel` )

### 2. Client Setup
1. Navigate to the client directory:
    ```bash
    cd client
    ```
2. Install dependencies:
    ```bash
    npm install
    ```
## Running the Application
#### Start the Backend
in the `server` directory with your virtual environment activated:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
The server will initialize models on startup. This may take a moment.
#### Start the Frontend
in the `client` directory:
```bash
npm run dev
```

Open your browser and navigate to http://localhost:5173.

### Usage Guide
1. Initialization: Wait for the backend to finish "warming up" the models (indicated in server logs).
2. Prompting: Type a description in the chat box (e.g., "Waves hitting the shore").
3. Refining:
    * Chat: Ask for changes (e.g., "Make it louder and remove the wind").
    * Controls: Use the sliders for Pitch, Loudness, and Duration.
4. Versions: Click on previous versions in the right-hand panel to listen to history.
5. Export: Click the export button to import the generated cue to VR Space.

## License
This project is for academic research purposes only and adheres to all copyright and licensing requirements for third-party libraries and APIs.

## Acknowledgements

We would like to express our gratitude to the following projects and communities that made this research possible:

*   **[AudioLDM2](https://github.com/haoheliu/AudioLDM2):** For their groundbreaking work in text-to-audio generation.
*   **[Mistral AI](https://mistral.ai/):** For providing the powerful Mistral 7B model used for intent understanding.
*   **[Hugging Face](https://huggingface.co/):** For hosting the models and providing the `diffusers` and `transformers` libraries.
*   **[llama-cpp-python](https://github.com/abetlen/llama-cpp-python):** For enabling efficient local inference of LLMs.
*   **[FastAPI](https://fastapi.tiangolo.com/):** For the high-performance web framework.
*   **[React](https://react.dev/) & [Vite](https://vitejs.dev/):** For the modern frontend development experience.
*   **[Wavesurfer.js](https://wavesurfer-js.org/):** For the audio visualization capabilities.

Special thanks to our thesis advisor and the faculty for their guidance and support throughout this research.











