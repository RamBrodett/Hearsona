"""Hardware Detection Module.

Detects the best available hardware accelerator at import time
and exposes device constants for use throughout the application.

Module Attributes:
    DEVICE (str): The detected device string ("cuda", "mps", or "cpu").
    IS_CUDA (bool): True if an NVIDIA CUDA GPU is available.
    IS_MPS (bool): True if Apple Metal Performance Shaders GPU is available.
    IS_CPU (bool): True if no GPU accelerator was detected.
"""

import torch


def detect_device() -> str:
    """Detect the best available hardware accelerator.

    Checks for GPU availability in priority order:
    NVIDIA CUDA → Apple Metal (MPS) → CPU fallback.

    Returns:
        str: The PyTorch device string — one of "cuda", "mps", or "cpu".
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
