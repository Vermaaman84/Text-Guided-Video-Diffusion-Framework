

import os
import uuid
import logging
import threading
from pathlib import Path
from typing import Optional

from fastapi import (
    FastAPI,
    File,
    UploadFile,
    BackgroundTasks,
    HTTPException,
    Body,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from diffusion_pipeline import run_diffusion_pipeline, ProcessingJob

# ── Logging Setup 
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ── Directory Setup 
BASE_DIR = Path(__file__).parent.resolve()
UPLOADS_DIR = BASE_DIR / "uploads"
RESULTS_DIR = BASE_DIR / "results"

UPLOADS_DIR.mkdir(exist_ok=True)
RESULTS_DIR.mkdir(exist_ok=True)

# ── Allowed Video MIME Types
ALLOWED_TYPES = {
    "video/mp4", "video/mpeg", "video/quicktime",
    "video/x-msvideo", "video/webm", "video/x-matroska",
}
MAX_FILE_SIZE_MB = 200

# ── In-Memory Job Store 
# Maps job_id -> ProcessingJob instance.
# In production, replace with Redis or a database.
_job_store: dict = {}
_job_store_lock = threading.Lock()


# ── FastAPI Application 
app = FastAPI(
    title="Text-Guided Video Diffusion API",
    description=(
        "AI-powered video manipulation using Stable Diffusion + CLIP. "
        "Upload a video, enter a prompt, get a transformed video."
    ),
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



class ProcessRequest(BaseModel):
    """Request body for POST /process."""
    video_id: str
    prompt: str
    mode: str = "manipulation"        # 'enhancement' or 'manipulation'
    demo_mode: bool = True            # True = fast OpenCV; False = full AI
    max_frames: int = 60              # Frames to process (default 60)
    strength: float = 0.5            # Diffusion strength 0.0–1.0
    options: dict = {
        "style_transfer": False,
        "color_correction": False,
        "noise_removal": False,
        "motion_smoothing": False,
    }


# ── Background Processing 

def _process_video_task(
    video_path: str,
    job_id_placeholder: str,
    prompt: str,
    mode: str,
    options: dict,
    demo_mode: bool,
    max_frames: int,
    strength: float,
):
  
    logger.info(f"Background task started for placeholder: {job_id_placeholder}")

    job = run_diffusion_pipeline(
        video_path=video_path,
        prompt=prompt,
        mode=mode,
        options=options,
        results_dir=str(RESULTS_DIR),
        demo_mode=demo_mode,
        max_frames=max_frames,
        strength=strength,
    )

    
    with _job_store_lock:
        _job_store[job_id_placeholder] = job

    logger.info(
        f"Background task complete for {job_id_placeholder}. "
        f"Status: {job.status}"
    )


# ── Routes 

@app.get("/health", tags=["System"])
def health_check():
   
    try:
        import torch
        gpu_available = torch.cuda.is_available()
        gpu_name = torch.cuda.get_device_name(0) if gpu_available else None
    except ImportError:
        gpu_available = False
        gpu_name = None

    return {
        "status": "ok",
        "gpu_available": gpu_available,
        "gpu_name": gpu_name,
        "jobs_in_store": len(_job_store),
        "torch_available": gpu_name is not None or gpu_available,
        "paper": {
            "title": "Text-Guided Diffusion Frameworks for Intelligent Video Manipulation and Enhancement",
            "authors": ["Aman Verma", "Anurag Aswal", "Anjani Kumar Singha"],
            "institution": "Galgotias University, Greater Noida, UP, India",
            "department": "School of Computer Science and Engineering",
        },
    }


@app.post("/upload", tags=["Video"])
async def upload_video(file: UploadFile = File(...)):
    
    # Validate content type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Unsupported file type: {file.content_type}. "
                f"Allowed: {', '.join(ALLOWED_TYPES)}"
            ),
        )

    # Generate a unique ID for this upload
    video_id = str(uuid.uuid4())
    original_ext = Path(file.filename).suffix or ".mp4"
    save_filename = f"{video_id}{original_ext}"
    save_path = UPLOADS_DIR / save_filename

    # Read and save file in chunks to handle large uploads efficiently
    total_bytes = 0
    max_bytes = MAX_FILE_SIZE_MB * 1024 * 1024

    try:
        with open(save_path, "wb") as out_file:
            while True:
                chunk = await file.read(1024 * 1024)  # 1 MB chunks
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    out_file.close()
                    save_path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Max allowed: {MAX_FILE_SIZE_MB} MB.",
                    )
                out_file.write(chunk)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Upload failed: {exc}")

    logger.info(f"Uploaded: {save_filename} ({total_bytes / 1024:.1f} KB)")

    return JSONResponse({
        "video_id": video_id,
        "filename": save_filename,
        "size_bytes": total_bytes,
        "original_name": file.filename,
    })


@app.post("/process", tags=["Processing"])
async def process_video(
    request: ProcessRequest,
    background_tasks: BackgroundTasks,
):
    
    # Validate that this video_id has a matching file on disk
    matching_files = list(UPLOADS_DIR.glob(f"{request.video_id}.*"))
    if not matching_files:
        raise HTTPException(
            status_code=404,
            detail=f"Video not found: {request.video_id}. Upload the video first.",
        )

    video_path = str(matching_files[0])

    # Validate mode
    if request.mode not in ("enhancement", "manipulation"):
        raise HTTPException(
            status_code=400,
            detail="mode must be 'enhancement' or 'manipulation'.",
        )

    # Validate prompt
    if not request.prompt or len(request.prompt.strip()) < 3:
        raise HTTPException(
            status_code=400,
            detail="prompt must be at least 3 characters.",
        )

    # Validate strength
    if not (0.0 <= request.strength <= 1.0):
        raise HTTPException(
            status_code=400,
            detail="strength must be between 0.0 and 1.0.",
        )

    # Create placeholder job entry
    job_id = str(uuid.uuid4())
    with _job_store_lock:
        placeholder = ProcessingJob(job_id)
        placeholder.status = "processing"
        _job_store[job_id] = placeholder

    # Launch background task
    background_tasks.add_task(
        _process_video_task,
        video_path=video_path,
        job_id_placeholder=job_id,
        prompt=request.prompt.strip(),
        mode=request.mode,
        options=request.options,
        demo_mode=request.demo_mode,
        max_frames=min(request.max_frames, 300),  # Hard cap at 300 frames
        strength=request.strength,
    )

    logger.info(
        f"Job queued: {job_id} | prompt='{request.prompt}' | "
        f"mode={request.mode} | demo={request.demo_mode}"
    )

    return JSONResponse({
        "job_id": job_id,
        "status": "processing",
        "message": (
            "Processing started. Poll GET /result/{job_id} for updates. "
            f"Demo mode: {'ON (fast)' if request.demo_mode else 'OFF (AI full)'}"
        ),
    })


@app.get("/result/{job_id}", tags=["Processing"])
def get_result(job_id: str):
   
    with _job_store_lock:
        job = _job_store.get(job_id)

    if job is None:
        raise HTTPException(
            status_code=404,
            detail=f"Job not found: {job_id}",
        )

    response = {
        "job_id": job_id,
        "status": job.status,
        "metadata": job.metadata,
    }

    if job.status == "complete":
        response["download_url"] = f"/download/{job_id}"
        response["message"] = "Processing complete. Video ready for download."
    elif job.status == "error":
        response["error_message"] = job.error_message
    else:
        response["message"] = "Still processing — check again in a few seconds."

    return JSONResponse(response)


@app.get("/metrics/{job_id}", tags=["Metrics"])
def get_metrics(job_id: str):
   
    with _job_store_lock:
        job = _job_store.get(job_id)

    if job is None:
        raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")

    if job.status != "complete":
        raise HTTPException(
            status_code=400,
            detail=f"Job is not complete yet. Current status: {job.status}",
        )

    metrics = job.metadata.get("metrics", {})

    return JSONResponse({
        "job_id": job_id,
        "metrics": metrics,
        "interpretation": {
            "psnr": {
                "value": metrics.get("psnr"),
                "unit": "dB",
                "higher_is_better": True,
                "thresholds": {"good": 28.0, "excellent": 32.0},
                "description": "Peak Signal-to-Noise Ratio — pixel-level fidelity",
            },
            "ssim": {
                "value": metrics.get("ssim"),
                "unit": "index (0–1)",
                "higher_is_better": True,
                "thresholds": {"good": 0.75, "excellent": 0.85},
                "description": "Structural Similarity — perceptual quality",
            },
            "fvd": {
                "value": metrics.get("fvd"),
                "unit": "score",
                "higher_is_better": False,
                "thresholds": {"good": 150.0, "excellent": 80.0},
                "description": "Fréchet Video Distance — temporal consistency",
            },
        },
        # Paper Table 1 — exact values from published results
        "reference_systems": [
            {
                "name": "Baseline Image-to-Video Diffusion",
                "dataset": "DAVIS",
                "psnr": 29.1, "ssim": 0.85, "fvd": 320,
                "human_eval_percent": 78,
                "is_ours": False,
            },
            {
                "name": "Baseline Image-to-Video Diffusion",
                "dataset": "UCF101",
                "psnr": 28.7, "ssim": 0.84, "fvd": 335,
                "human_eval_percent": 75,
                "is_ours": False,
            },
            {
                "name": "Proposed Text-Guided Diffusion (Ours)",
                "dataset": "DAVIS",
                "psnr": 32.4, "ssim": 0.91, "fvd": 180,
                "human_eval_percent": 92,
                "is_ours": True,
            },
            {
                "name": "Proposed Text-Guided Diffusion (Ours)",
                "dataset": "UCF101",
                "psnr": 31.9, "ssim": 0.90, "fvd": 190,
                "human_eval_percent": 91,
                "is_ours": True,
            },
        ],
    })


@app.get("/download/{job_id}", tags=["Video"])
def download_result(job_id: str):
    """
    Download the processed video for a completed job.

    Returns the MP4 file as a streaming response.
    """
    with _job_store_lock:
        job = _job_store.get(job_id)

    if job is None:
        raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")

    if job.status != "complete":
        raise HTTPException(
            status_code=400,
            detail=f"Job is not complete yet. Current status: {job.status}",
        )

    if not job.output_path or not os.path.exists(job.output_path):
        raise HTTPException(
            status_code=404,
            detail="Output video file not found on disk.",
        )

    return FileResponse(
        path=job.output_path,
        media_type="video/mp4",
        filename=f"processed_{job_id}.mp4",
    )


@app.delete("/job/{job_id}", tags=["Processing"])
def delete_job(job_id: str):
    """
    Delete a job from the store and remove its output file from disk.
    """
    with _job_store_lock:
        job = _job_store.pop(job_id, None)

    if job is None:
        raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")

    if job.output_path and os.path.exists(job.output_path):
        os.remove(job.output_path)
        logger.info(f"Deleted output file: {job.output_path}")

    return JSONResponse({"message": f"Job {job_id} deleted."})


# ── Entry Point 

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
