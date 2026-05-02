"""
model.py
--------
Loads and caches pretrained AI models used throughout the pipeline.

Research Components:
- CLIP text encoder: Provides cross-modal text embeddings that guide
  the diffusion model via cross-attention in the UNet.
- Stable Diffusion img2img: Runs the actual denoising diffusion process,
  conditioned on text embeddings (cross-attention mechanism).

Models are loaded once at application startup and reused for every request
to avoid memory overhead.
"""

import os
import logging
import torch
from transformers import CLIPTokenizer, CLIPTextModel
from diffusers import StableDiffusionImg2ImgPipeline, DDIMScheduler
from typing import Optional

logger = logging.getLogger(__name__)

# ── Global model cache ──────────────────────────────────────────────────────
_clip_tokenizer: Optional[CLIPTokenizer] = None
_clip_text_model: Optional[CLIPTextModel] = None
_sd_pipeline: Optional[StableDiffusionImg2ImgPipeline] = None

# ── Model identifiers ────────────────────────────────────────────────────────
CLIP_MODEL_ID = "openai/clip-vit-base-patch32"
SD_MODEL_ID = "runwayml/stable-diffusion-v1-5"


def get_device() -> str:
    """
    Determine the best available compute device.
    Returns 'cuda' if a CUDA GPU is available, else 'cpu'.
    """
    if torch.cuda.is_available():
        device = "cuda"
        logger.info(f"GPU detected: {torch.cuda.get_device_name(0)}")
    else:
        device = "cpu"
        logger.warning(
            "No GPU detected. Running on CPU — processing will be slow. "
            "Consider enabling demo mode for a faster experience."
        )
    return device


def load_clip_model(device: str):
    """
    Load the CLIP tokenizer and text encoder from HuggingFace.

    CLIP encodes natural language prompts into dense vector embeddings.
    These embeddings are later injected into the UNet's cross-attention layers,
    implementing cross-modal attention between text and image features.

    Args:
        device: 'cuda' or 'cpu'

    Returns:
        (CLIPTokenizer, CLIPTextModel)
    """
    global _clip_tokenizer, _clip_text_model

    if _clip_tokenizer is not None and _clip_text_model is not None:
        logger.info("CLIP model already loaded — returning cached instance.")
        return _clip_tokenizer, _clip_text_model

    logger.info(f"Loading CLIP model: {CLIP_MODEL_ID}")
    _clip_tokenizer = CLIPTokenizer.from_pretrained(CLIP_MODEL_ID)
    _clip_text_model = CLIPTextModel.from_pretrained(CLIP_MODEL_ID)
    _clip_text_model = _clip_text_model.to(device)
    _clip_text_model.eval()

    logger.info("CLIP model loaded successfully.")
    return _clip_tokenizer, _clip_text_model


def load_sd_pipeline(device: str) -> StableDiffusionImg2ImgPipeline:
    """
    Load the Stable Diffusion img2img pipeline.

    This pipeline implements the core diffusion process:
    1. Adds controlled Gaussian noise to input frames (forward diffusion).
    2. Denoises iteratively using a UNet guided by text embeddings (reverse diffusion).
    3. The UNet uses cross-attention to incorporate text conditioning at every step.

    We use the DDIM scheduler for faster inference (20–30 steps vs 50).
    fp16 is enabled on GPU for ~2× speedup and half the VRAM usage.

    Args:
        device: 'cuda' or 'cpu'

    Returns:
        StableDiffusionImg2ImgPipeline
    """
    global _sd_pipeline

    if _sd_pipeline is not None:
        logger.info("SD pipeline already loaded — returning cached instance.")
        return _sd_pipeline

    logger.info(f"Loading Stable Diffusion pipeline: {SD_MODEL_ID}")

    # Use float16 on GPU for efficiency; float32 on CPU (fp16 unsupported on CPU)
    dtype = torch.float16 if device == "cuda" else torch.float32

    _sd_pipeline = StableDiffusionImg2ImgPipeline.from_pretrained(
        SD_MODEL_ID,
        torch_dtype=dtype,
        safety_checker=None,       # Disabled for research use
        requires_safety_checker=False,
    )

    # Replace scheduler with DDIM for faster inference
    _sd_pipeline.scheduler = DDIMScheduler.from_config(
        _sd_pipeline.scheduler.config
    )

    _sd_pipeline = _sd_pipeline.to(device)

    # Enable memory-efficient attention if xformers is available
    try:
        _sd_pipeline.enable_xformers_memory_efficient_attention()
        logger.info("xformers memory-efficient attention enabled.")
    except Exception:
        logger.info("xformers not available — using standard attention.")

    # Enable attention slicing to reduce VRAM usage on smaller GPUs
    _sd_pipeline.enable_attention_slicing()

    logger.info("Stable Diffusion pipeline loaded successfully.")
    return _sd_pipeline


def encode_text_prompt(
    prompt: str,
    tokenizer: CLIPTokenizer,
    text_model: CLIPTextModel,
    device: str,
) -> torch.Tensor:
    """
    Encode a natural language prompt into CLIP text embeddings.

    This is the cross-modal component: the resulting tensor bridges
    language and visual modalities inside the diffusion UNet.

    Args:
        prompt:     User's natural-language text prompt.
        tokenizer:  CLIP tokenizer.
        text_model: CLIP text encoder.
        device:     Compute device.

    Returns:
        Tensor of shape [1, seq_len, embed_dim] — the prompt embedding.
    """
    logger.info(f"Encoding prompt: '{prompt}'")

    # Tokenize with padding and truncation to CLIP's max token length (77)
    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        padding="max_length",
        max_length=tokenizer.model_max_length,
        truncation=True,
    )

    input_ids = inputs.input_ids.to(device)

    with torch.no_grad():
        text_embeddings = text_model(input_ids).last_hidden_state

    logger.info(f"Prompt encoded. Embedding shape: {text_embeddings.shape}")
    return text_embeddings


def unload_models():
    """
    Free model memory — useful during testing or memory-constrained environments.
    """
    global _clip_tokenizer, _clip_text_model, _sd_pipeline

    _clip_tokenizer = None
    _clip_text_model = None
    _sd_pipeline = None

    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    logger.info("All models unloaded and CUDA cache cleared.")
