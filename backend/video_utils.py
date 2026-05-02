"""
video_utils.py
--------------
All video I/O operations: frame extraction, reconstruction, and
temporal smoothing.

Research Components:
- Temporal Consistency: apply_temporal_smoothing() blends adjacent frames
  to suppress per-frame flickering that arises when diffusion is applied
  independently to each frame.
- FFmpeg integration: reconstruct_video() uses subprocess calls to
  losslessly assemble frames into a final MP4.
"""

import os
import cv2
import logging
import subprocess
import numpy as np
from pathlib import Path
from typing import List, Tuple, Optional

logger = logging.getLogger(__name__)

# ── Constants ────────────────────────────────────────────────────────────────
TARGET_WIDTH = 512
TARGET_HEIGHT = 512
DEFAULT_MAX_FRAMES = 60        # Safety cap — prevents memory overload
FFMPEG_EXECUTABLE = "ffmpeg"   # Must be on PATH


def extract_frames(
    video_path: str,
    output_dir: str,
    max_frames: int = DEFAULT_MAX_FRAMES,
    target_size: Tuple[int, int] = (TARGET_WIDTH, TARGET_HEIGHT),
) -> Tuple[List[str], float]:
    """
    Extract frames from a video file using OpenCV.

    Frames are resized to target_size for consistent diffusion model input.
    Only the first max_frames frames are extracted to manage memory.

    Args:
        video_path:  Absolute path to the source video file.
        output_dir:  Directory to save extracted PNG frames.
        max_frames:  Maximum number of frames to extract.
        target_size: (width, height) to resize each frame.

    Returns:
        (frame_paths, fps) — list of saved frame file paths and original FPS.

    Raises:
        FileNotFoundError: If video_path does not exist.
        RuntimeError: If OpenCV fails to open the video.
    """
    if not os.path.exists(video_path):
        raise FileNotFoundError(f"Video not found: {video_path}")

    os.makedirs(output_dir, exist_ok=True)

    # Open video with OpenCV
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    logger.info(
        f"Video opened: {total_frames} total frames @ {fps:.2f} FPS. "
        f"Extracting up to {max_frames} frames."
    )

    # Determine frame sampling interval if video is long
    if total_frames > max_frames:
        step = total_frames // max_frames
    else:
        step = 1

    frame_paths = []
    frame_index = 0
    saved_count = 0

    while saved_count < max_frames:
        ret, frame = cap.read()
        if not ret:
            # End of video
            break

        # Only save frames at the computed step interval
        if frame_index % step == 0:
            # Resize frame to target dimensions
            resized = cv2.resize(
                frame,
                target_size,
                interpolation=cv2.INTER_LANCZOS4,
            )

            # Save frame as PNG (lossless)
            frame_filename = os.path.join(
                output_dir, f"frame_{saved_count:05d}.png"
            )
            cv2.imwrite(frame_filename, resized)
            frame_paths.append(frame_filename)
            saved_count += 1

        frame_index += 1

    cap.release()
    logger.info(f"Extracted {saved_count} frames to: {output_dir}")
    return frame_paths, fps


def frames_to_numpy(frame_paths: List[str]) -> np.ndarray:
    """
    Load a list of frame image paths into a NumPy array.

    Args:
        frame_paths: List of PNG file paths.

    Returns:
        NumPy array of shape [N, H, W, 3] in RGB uint8 format.
    """
    frames = []
    for path in frame_paths:
        img_bgr = cv2.imread(path)
        if img_bgr is None:
            logger.warning(f"Could not read frame: {path} — skipping.")
            continue
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        frames.append(img_rgb)

    return np.stack(frames, axis=0)


def numpy_to_pil_list(frames_np: np.ndarray) -> List:
    """
    Convert a NumPy [N, H, W, 3] array to a list of PIL Images.

    Args:
        frames_np: NumPy RGB uint8 array.

    Returns:
        List of PIL.Image objects.
    """
    from PIL import Image as PILImage
    pil_frames = []
    for i in range(frames_np.shape[0]):
        pil_img = PILImage.fromarray(frames_np[i])
        pil_frames.append(pil_img)
    return pil_frames


def apply_temporal_smoothing(
    frame_paths: List[str],
    alpha: float = 0.7,
) -> List[str]:
    """
    Apply temporal smoothing to a sequence of frames to reduce flickering.

    Research Context — Temporal Consistency:
    When diffusion is applied independently per frame, subtle random variation
    in the denoised result causes visible flickering. This function blends each
    frame with its predecessor using exponential moving average (EMA):

        smoothed[t] = alpha * frame[t] + (1 - alpha) * smoothed[t-1]

    A higher alpha preserves more of the current frame; lower alpha increases
    temporal coherence at the cost of slight blurring.

    Args:
        frame_paths: Ordered list of processed frame file paths.
        alpha:       EMA weight for current frame (0.5–0.85 recommended).

    Returns:
        Updated list of frame paths (frames overwritten in-place).
    """
    if len(frame_paths) < 2:
        logger.info("Only 1 frame — temporal smoothing skipped.")
        return frame_paths

    logger.info(
        f"Applying temporal smoothing (alpha={alpha}) over {len(frame_paths)} frames."
    )

    # Load the first frame as the starting "previous" frame
    prev_frame = cv2.imread(frame_paths[0]).astype(np.float32)

    for i in range(1, len(frame_paths)):
        curr_frame = cv2.imread(frame_paths[i]).astype(np.float32)

        # EMA blend: weighted mix of current and previous smoothed frame
        smoothed = alpha * curr_frame + (1.0 - alpha) * prev_frame

        # Clip to valid [0, 255] range and convert back to uint8
        smoothed = np.clip(smoothed, 0, 255).astype(np.uint8)

        # Overwrite the frame file with the smoothed version
        cv2.imwrite(frame_paths[i], smoothed)

        # The smoothed result becomes the new "previous" frame
        prev_frame = smoothed.astype(np.float32)

    logger.info("Temporal smoothing complete.")
    return frame_paths


def apply_opencv_demo_effects(
    frame_paths: List[str],
    mode: str,
    options: dict,
) -> List[str]:
    """
    Apply fast OpenCV-based visual effects as a demo/fallback mode.

    This runs on CPU instantly without any model downloads.
    Useful for front-end demos when GPU or model weights are unavailable.

    Supported options:
        - style_transfer:     Stylization filter (edge-preserving + pencil sketch blend)
        - color_correction:   Histogram equalization in LAB color space
        - noise_removal:      Non-local means denoising
        - motion_smoothing:   Gaussian blur (simulates motion blur reduction)

    Args:
        frame_paths: List of frame file paths to process in-place.
        mode:        'enhancement' or 'manipulation'.
        options:     Dict of boolean flags for each effect.

    Returns:
        Updated frame_paths list (frames modified in-place).
    """
    logger.info(f"Applying OpenCV demo effects — mode: {mode}, options: {options}")

    for i, path in enumerate(frame_paths):
        frame = cv2.imread(path)
        if frame is None:
            continue

        result = frame.copy()

        # ── Noise Removal ────────────────────────────────────────────────
        if options.get("noise_removal", False):
            result = cv2.fastNlMeansDenoisingColored(
                result, None,
                h=10, hColor=10,
                templateWindowSize=7, searchWindowSize=21,
            )

        # ── Color Correction ─────────────────────────────────────────────
        if options.get("color_correction", False):
            lab = cv2.cvtColor(result, cv2.COLOR_BGR2LAB)
            l_channel, a_channel, b_channel = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
            l_channel = clahe.apply(l_channel)
            lab = cv2.merge((l_channel, a_channel, b_channel))
            result = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

        # ── Style Transfer (artistic / manipulation mode) ─────────────────
        if options.get("style_transfer", False) or mode == "manipulation":
            result = cv2.stylization(result, sigma_s=60, sigma_r=0.45)

        # ── Motion Smoothing ──────────────────────────────────────────────
        if options.get("motion_smoothing", False):
            result = cv2.GaussianBlur(result, (3, 3), 0)

        cv2.imwrite(path, result)

        if i % 10 == 0:
            logger.info(f"  Demo effects applied to frame {i+1}/{len(frame_paths)}")

    logger.info("OpenCV demo effects complete.")
    return frame_paths


def save_processed_frames(
    pil_frames: List,
    output_dir: str,
) -> List[str]:
    """
    Save a list of PIL Image objects as numbered PNG files.

    Args:
        pil_frames:  List of PIL.Image objects.
        output_dir:  Target directory.

    Returns:
        List of saved file paths.
    """
    os.makedirs(output_dir, exist_ok=True)
    saved_paths = []

    for i, img in enumerate(pil_frames):
        path = os.path.join(output_dir, f"frame_{i:05d}.png")
        img.save(path)
        saved_paths.append(path)

    logger.info(f"Saved {len(saved_paths)} processed frames to: {output_dir}")
    return saved_paths


def reconstruct_video(
    frames_dir: str,
    output_path: str,
    fps: float = 24.0,
) -> str:
    """
    Reconstruct a video from a directory of numbered PNG frames using FFmpeg.

    The frames must be named frame_00000.png, frame_00001.png, etc.
    Output is encoded as H.264 MP4 with yuv420p pixel format for broad
    compatibility across browsers and media players.

    Args:
        frames_dir:   Directory containing ordered frame PNGs.
        output_path:  Full path for the output MP4 file.
        fps:          Frames per second for the output video.

    Returns:
        output_path — confirmed path to the generated video.

    Raises:
        RuntimeError: If FFmpeg is not found or returns a non-zero exit code.
    """
    frame_pattern = os.path.join(frames_dir, "frame_%05d.png")

    command = [
        FFMPEG_EXECUTABLE,
        "-y",                         # Overwrite output if exists
        "-framerate", str(int(fps)),
        "-i", frame_pattern,
        "-c:v", "libx264",            # H.264 codec
        "-pix_fmt", "yuv420p",        # Browser-compatible pixel format
        "-preset", "fast",            # Encoding speed vs. compression trade-off
        "-crf", "23",                 # Quality factor (18=best, 28=worst)
        output_path,
    ]

    logger.info(f"Running FFmpeg: {' '.join(command)}")

    try:
        result = subprocess.run(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=300,              # 5-minute timeout
        )
    except FileNotFoundError:
        raise RuntimeError(
            "FFmpeg not found. Please install FFmpeg and add it to your PATH. "
            "Download: https://ffmpeg.org/download.html"
        )
    except subprocess.TimeoutExpired:
        raise RuntimeError("FFmpeg timed out after 5 minutes.")

    if result.returncode != 0:
        stderr_output = result.stderr.decode("utf-8", errors="ignore")
        raise RuntimeError(f"FFmpeg failed (code {result.returncode}):\n{stderr_output}")

    logger.info(f"Video reconstructed: {output_path}")
    return output_path


def get_video_metadata(video_path: str) -> dict:
    """
    Read basic metadata from a video file.

    Args:
        video_path: Path to video file.

    Returns:
        Dict with keys: width, height, fps, frame_count, duration_seconds.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return {}

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = frame_count / fps if fps > 0 else 0

    cap.release()

    return {
        "width": width,
        "height": height,
        "fps": fps,
        "frame_count": frame_count,
        "duration_seconds": round(duration, 2),
    }


def cleanup_temp_dirs(*dir_paths: str):
    """
    Remove temporary frame directories after processing is complete.
    Prevents disk space from being consumed by intermediate frames.

    Args:
        *dir_paths: Variable number of directory paths to remove.
    """
    import shutil
    for dir_path in dir_paths:
        if os.path.exists(dir_path):
            shutil.rmtree(dir_path, ignore_errors=True)
            logger.info(f"Cleaned up temp directory: {dir_path}")
