# Hearsona Installation Manual

**Hearsona** is a personalized cue generation tool developed as a thesis prototype. It leverages Generative AI to transform natural language input into customized auditory cues. This manual outlines the necessary steps to install, configure, and run the Hearsona system locally.

---

## 1. Prerequisites

Before starting the installation, ensure your system meets the following requirements:

*   **Node.js**: Version 18 or higher
*   **Python**: Version 3.10 or higher
*   **Hardware Requirements**:
    *   **Apple Silicon**: Pro Series with at least 32GB of RAM (currently optimized in the code).
    *   **NVIDIA GPU**: RTX Series with at least 32GB of VRAM (code optimization will be supported soon).

---

## 2. Server Setup

The server handles logic, API routes, and model inference (LLM and Audio generation).

1.  **Navigate to the Server Directory**
    Open your terminal and change to the `server` directory:
    ```bash
    cd server
    ```

2.  **Create and Activate a Virtual Environment**
    It's recommended to use a virtual environment to manage dependencies.
    ```bash
    python -m venv venv
    ```
    Activate the environment:
    *   On macOS/Linux: `source venv/bin/activate`
    *   On Windows: `venv\Scripts\activate`

3.  **Install Dependencies**
    Install all required Python packages using `pip`:
    ```bash
    pip install -r requirements.txt
    ```
    *(Note: Ensure `requirements.txt` is available in the server directory as indicated)*

---

## 3. Model Setup (Crucial Step)

The Hearsona system requires local models to function. These must be placed into the correct folders inside the `server/models` directory.

### 3.1 Large Language Model (LLM)
We use the Mistral 7B Instruct model for natural language processing.

1.  **Download Model Weights**: Download the `Mistral-7B-Instruct-v0.3.Q8_0.gguf` file.
    *   [Download Link](https://huggingface.co/MaziyarPanahi/Mistral-7B-Instruct-v0.3-GGUF?show_file_info=Mistral-7B-Instruct-v0.3.Q8_0.gguf)
2.  **Place the Model**: Create the directory if it doesn't exist and place the downloaded file in:
    ```text
    server/models/llm/Mistral-7B-Instruct-v0.3.Q8_0.gguf
    ```

### 3.2 Audio Generation Models
We use AudioLDM2 for generating sound effects and music.

1.  **Clone Model Repositories**: You need both the `large` and `music` models. Run the following commands:
    ```bash
    git clone https://huggingface.co/cvssp/audioldm2-large
    git clone https://huggingface.co/cvssp/audioldm2-music
    ```
2.  **Place the Models**: Move the cloned folders into the `server/models/audio/` directory so that your structure looks like this:
    ```text
    server/models/audio/audioldm2-large/
    server/models/audio/audioldm2-music/
    ```

3.  **Configure model_index.json**:
    Open the `model_index.json` file inside **both** `audioldm2-large` and `audioldm2-music` directories.
    *   Find the `language_model` configuration and replace the `llm` instance with `"GPT2LMHeadModel"`.

---

## 4. Client Setup

The client provides the web-based User Interface for interacting with Hearsona.

1.  **Navigate to the Client Directory**:
    Open a new terminal window or tab and enter:
    ```bash
    cd client
    ```

2.  **Install Node Dependencies**:
    Run npm install to download all frontend packages:
    ```bash
    npm install
    ```

---

## 5. Running the Application

To use Hearsona, you must run both the Server (Backend) and the Client (Frontend) simultaneously in separate terminal windows.

### Start the Backend (Server)
1. Navigate to the `server` directory.
2. Ensure your virtual environment is activated.
3. Start the server using Uvicorn:
    ```bash
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
    ```
   *Note: The server will initialize the local models on startup. This may take a moment to load fully.*

### Start the Frontend (Client)
1. Navigate to the `client` directory.
2. Start the development server:
    ```bash
    npm run dev
    ```

Once both servers are running, open your web browser and navigate to:
**http://localhost:5173**
