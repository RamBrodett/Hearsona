import torch


def detect_device() -> str:
    """Detect the best available hardware accelerator.
    
    Priority: NVIDIA CUDA → Apple Metal (MPS) → CPU
    """
    if torch.cuda.is_available():
        return "cuda"
    elif torch.backends.mps.is_available():
        return "mps"
    else:
        return "cpu"


# Resolved once at import time
DEVICE = detect_device()
IS_CUDA = DEVICE == "cuda"
IS_MPS = DEVICE == "mps"
IS_CPU = DEVICE == "cpu"

print(f"[Hardware] Detected device: {DEVICE}")
