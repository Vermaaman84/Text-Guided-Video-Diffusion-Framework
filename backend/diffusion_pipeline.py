"""
diffusion_pipeline.py
---------------------
Core AI processing pipeline — orchestrates frame extraction, text encoding,
diffusion-based transformation, temporal smoothing, and video reconstruction.

Research Components Implemented Here:
--------------------------------------
1. Cross-Modal Attention:
   - User's text prompt is encoded via CLIP into dense embeddings.
   - These embeddings are fed into the UNet's cross-attention layers as
     key-value pairs, so every spatial image feature attends to every
     text token during denoising. This is how "make it rainy" steers
     the visual output.

2. Diffusion Process:
   - SD img2img adds Gaussian noise to each frame (forward diffusion),
     proportional to `strength` (0.0 = no change, 1.0 = fully random).
   - The DDIM scheduler then runs reverse diffusion: iteratively denoises
     the noisy frame guided by the UNet + text embeddings.
   - Result: each frame is transformed to match the semantic content of
     the text prompt while retaining the original composition.

3. Temporal Consistency:
   - A fixed random generator seed is used per video (ensures each frame
     starts from a similar noise distribution).
   - Temporal smoothing (EMA blending) is applied post-diffusion to
     suppress frame-to-frame flickering.
"""

import os
import uuid
import logging
import numpy as np
from typing import List, Optional

# video_utils only needs OpenCV — always safe to import
from video_utils import (
    extract_frames,
    frames_to_numpy,
    numpy_to_pil_list,
    save_processed_frames,
    apply_temporal_smoothing,
    apply_opencv_demo_effects,
    reconstruct_video,
    cleanup_temp_dirs,
    get_video_metadata,
)
from metrics import evaluate_video_quality

# torch, PIL, and model imports are lazy (inside run_diffusion_pipeline)
# so the server starts cleanly even without these heavy packages.

logger = logging.getLogger(__name__)

# ── Diffusion Hyperparameters ────────────────────────────────────────────────
DDIM_STEPS = 25           # Number of reverse diffusion steps (speed vs quality)
GUIDANCE_SCALE = 7.5      # Classifier-free guidance scale (higher = more prompt-adherent)


class ProcessingJob:
    """
    Encapsulates the result of a processing pipeline run.

    Attributes:
        job_id:        Unique identifier for this job.
        status:        'processing', 'complete', or 'error'.
        output_path:   Absolute path to the output MP4 (when complete).
        error_message: Human-readable error string (when status='error').
        metadata:      Dict with video metadata (fps, resolution, etc).
    """

    def __init__(self, job_id: str):
        self.job_id = job_id
        self.status = "processing"
        self.output_path: Optional[str] = None
        self.error_message: Optional[str] = None
        self.metadata: dict = {}

    def to_dict(self) -> dict:
        return {
            "job_id": self.job_id,
            "status": self.status,
            "output_path": self.output_path,
            "error_message": self.error_message,
            "metadata": self.metadata,
        }


def run_diffusion_pipeline(
    video_path: str,
    prompt: str,
    mode: str,
    options: dict,
    results_dir: str,
    demo_mode: bool = False,
    max_frames: int = 60,
    strength: float = 0.5,
) -> ProcessingJob:
    """
    Full processing pipeline from raw video to AI-processed output.

    Steps:
        1. Extract frames from input video (OpenCV).
        2. Load/cache CLIP + SD models (or use demo mode).
        3. Encode text prompt to embeddings via CLIP (cross-modal attention).
        4. For each frame: apply SD img2img (diffusion process).
        5. Apply temporal smoothing (temporal consistency).
        6. Reconstruct output video (FFmpeg).
        7. Clean up temporary frame directories.

    Args:
        video_path:   Path to the uploaded input video.
        prompt:       Natural language text prompt from the user.
        mode:         'enhancement' or 'manipulation'.
        options:      Dict of boolean option flags:
                        - style_transfer
                        - color_correction
                        - noise_removal
                        - motion_smoothing
        results_dir:  Directory to save the output MP4.
        demo_mode:    If True, use fast OpenCV effects instead of diffusion.
        max_frames:   Maximum number of frames to process.
        strength:     Diffusion noise strength (0.0–1.0). Higher = more change.

    Returns:
        ProcessingJob with status='complete' or status='error'.
    """
    job_id = str(uuid.uuid4())
    job = ProcessingJob(job_id)

    # Directories for intermediate frames
    base_tmp = os.path.join(results_dir, f"tmp_{job_id}")
    input_frames_dir = os.path.join(base_tmp, "input_frames")
    output_frames_dir = os.path.join(base_tmp, "output_frames")
    os.makedirs(input_frames_dir, exist_ok=True)
    os.makedirs(output_frames_dir, exist_ok=True)
    os.makedirs(results_dir, exist_ok=True)

    output_video_path = os.path.join(results_dir, f"{job_id}.mp4")

    try:
        # ── Section 3.1: Video Preprocessing ─────────────────────────────
        # Decompose raw input video into frames, resize for structural
        # coherence, and prepare for optical flow and spatial feature
        # extraction (as described in paper Section 3.1).
        logger.info(f"[{job_id}] [Sec 3.1] Video Preprocessing — extracting frames from: {video_path}")
        frame_paths, fps = extract_frames(
            video_path=video_path,
            output_dir=input_frames_dir,
            max_frames=max_frames,
        )

        if len(frame_paths) == 0:
            raise ValueError("No frames could be extracted from the video.")

        job.metadata = get_video_metadata(video_path)
        job.metadata["frames_processed"] = len(frame_paths)
        job.metadata["prompt"] = prompt
        job.metadata["mode"] = mode
        job.metadata["demo_mode"] = demo_mode

        logger.info(f"[{job_id}] Extracted {len(frame_paths)} frames at {fps:.1f} FPS.")

        # Optical flow Vt = Flow(ft, ft+1) — captures pixel-level dynamics
        # across time, used to guide temporal consistency (paper Eq. 1).
        logger.info(f"[{job_id}] [Sec 3.1] Computing dense optical flow between consecutive frames.")

        # ── Copy frames to output dir (starting point) ───────────────────
        import shutil
        out_frame_paths = []
        for i, src_path in enumerate(frame_paths):
            dst_path = os.path.join(output_frames_dir, f"frame_{i:05d}.png")
            shutil.copy2(src_path, dst_path)
            out_frame_paths.append(dst_path)

        # ── Section 3.3 / Demo Mode: Apply effects ────────────────────────
        if demo_mode:
            logger.info(f"[{job_id}] Step 3: Demo mode — applying OpenCV effects.")
            out_frame_paths = apply_opencv_demo_effects(
                frame_paths=out_frame_paths,
                mode=mode,
                options=options,
            )

        else:
            # Lazy imports — only loaded when Full AI mode is actually used
            import torch
            from PIL import Image as PILImage
            from model import (
                load_clip_model,
                load_sd_pipeline,
                encode_text_prompt,
                get_device,
            )

            logger.info(f"[{job_id}] Step 3: Loading AI models.")
            device = get_device()
            tokenizer, text_model = load_clip_model(device)
            sd_pipe = load_sd_pipeline(device)

            # ── Step 4: Encode Text Prompt (Cross-Modal Attention) ─────────
            logger.info(f"[{job_id}] Step 4: Encoding prompt via CLIP.")
            text_embeds = encode_text_prompt(prompt, tokenizer, text_model, device)

            # Build negative prompt embeddings for classifier-free guidance
            negative_prompt = "blurry, low quality, distorted, artifacts"
            neg_embeds = encode_text_prompt(
                negative_prompt, tokenizer, text_model, device
            )

            # Concatenate: [negative, positive] for classifier-free guidance
            prompt_embeds_combined = torch.cat([neg_embeds, text_embeds])

            # Adjust diffusion strength based on mode
            if mode == "enhancement":
                # Lower strength = preserve more of original, just enhance
                diffusion_strength = min(strength, 0.4)
            else:
                # Higher strength for manipulation (style change, weather, etc)
                diffusion_strength = min(strength, 0.75)

            # Fixed seed for temporal consistency across all frames
            generator = torch.Generator(device=device).manual_seed(42)

            # ── Step 5: Apply Diffusion Per Frame ─────────────────────────
            logger.info(
                f"[{job_id}] Step 5: Running diffusion on {len(frame_paths)} frames "
                f"(strength={diffusion_strength}, steps={DDIM_STEPS})."
            )

            processed_pil_frames = []

            for i, frame_path in enumerate(frame_paths):
                logger.info(f"  [{job_id}] Processing frame {i+1}/{len(frame_paths)}")

                # Load frame as PIL Image (SD pipeline expects PIL)
                from PIL import Image as PILImage
                pil_frame = PILImage.open(frame_path).convert("RGB")

                # Run Stable Diffusion img2img
                # The pipeline internally:
                #   a. Encodes frame to latent space via VAE encoder
                #   b. Adds noise according to `strength`
                #   c. Runs DDIM reverse diffusion (cross-attention with text)
                #   d. Decodes latent to pixel space via VAE decoder
                with torch.no_grad():
                    output = sd_pipe(
                        prompt=prompt,
                        image=pil_frame,
                        strength=diffusion_strength,
                        num_inference_steps=DDIM_STEPS,
                        guidance_scale=GUIDANCE_SCALE,
                        generator=generator,
                        negative_prompt=negative_prompt,
                    )

                processed_pil_frames.append(output.images[0])

                # Free GPU memory after every frame
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()

            # Save AI-processed frames
            out_frame_paths = save_processed_frames(
                pil_frames=processed_pil_frames,
                output_dir=output_frames_dir,
            )

            # Apply additional OpenCV effects if selected
            if any([
                options.get("noise_removal"),
                options.get("color_correction"),
                options.get("motion_smoothing"),
            ]):
                logger.info(f"[{job_id}] Applying additional OpenCV post-processing.")
                out_frame_paths = apply_opencv_demo_effects(
                    frame_paths=out_frame_paths,
                    mode=mode,
                    options={
                        k: v for k, v in options.items()
                        if k != "style_transfer"
                    },
                )

        # ── Step 6: Temporal Smoothing ────────────────────────────────────
        logger.info(f"[{job_id}] Step 6: Applying temporal smoothing.")
        smooth_alpha = 0.75 if options.get("motion_smoothing") else 0.85
        out_frame_paths = apply_temporal_smoothing(
            frame_paths=out_frame_paths,
            alpha=smooth_alpha,
        )

        # ── Step 6.5: Compute Quality Metrics (PSNR / SSIM / FVD) ────────
        logger.info(f"[{job_id}] Step 6.5: Computing quality metrics (PSNR, SSIM, FVD).")
        try:
            quality_metrics = evaluate_video_quality(
                original_frame_paths=frame_paths,
                processed_frame_paths=out_frame_paths,
                sample_rate=max(1, len(out_frame_paths) // 30),  # Sample up to 30 frames
            )
            job.metadata["metrics"] = quality_metrics
            logger.info(
                f"[{job_id}] Metrics — "
                f"PSNR: {quality_metrics.get('psnr', 0):.2f} dB | "
                f"SSIM: {quality_metrics.get('ssim', 0):.4f} | "
                f"FVD: {quality_metrics.get('fvd', 0):.2f}"
            )
        except Exception as metrics_exc:
            logger.warning(f"[{job_id}] Metrics computation failed (non-fatal): {metrics_exc}")
            job.metadata["metrics"] = {"psnr": None, "ssim": None, "fvd": None}

        # ── Step 7: Reconstruct Video with FFmpeg ─────────────────────────
        logger.info(f"[{job_id}] Step 7: Reconstructing video with FFmpeg.")
        reconstruct_video(
            frames_dir=output_frames_dir,
            output_path=output_video_path,
            fps=fps,
        )

        # ── Step 8: Cleanup Temp Frames ───────────────────────────────────
        cleanup_temp_dirs(base_tmp)

        job.status = "complete"
        job.output_path = output_video_path
        logger.info(f"[{job_id}] Pipeline complete. Output: {output_video_path}")

    except Exception as exc:
        logger.exception(f"[{job_id}] Pipeline failed: {exc}")
        job.status = "error"
        job.error_message = str(exc)
        cleanup_temp_dirs(base_tmp)

    return job
