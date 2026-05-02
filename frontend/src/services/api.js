/**
 * api.js
 * -------
 * Centralized Axios API client for the DiffusionVid backend.
 * All HTTP communication with the FastAPI server goes through this module.
 */

import axios from "axios";

// Base URL — empty string uses Vite's proxy (localhost:8000 in dev).
// Set VITE_API_BASE_URL in .env for production deployments.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 600_000, // 10 minutes — AI processing can be slow
});

// ── Request Interceptor ──────────────────────────────────────────────────────
apiClient.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ─────────────────────────────────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      "An unknown error occurred.";
    return Promise.reject(new Error(message));
  }
);

// ── API Methods ──────────────────────────────────────────────────────────────

/**
 * Check backend health and GPU availability.
 * @returns {Promise<{ status, gpu_available, gpu_name }>}
 */
export async function checkHealth() {
  const response = await apiClient.get("/health");
  return response.data;
}

/**
 * Upload a video file to the backend.
 * @param {File} file - Video file object from the browser.
 * @param {Function} onProgress - Callback(percent) for upload progress.
 * @returns {Promise<{ video_id, filename, size_bytes }>}
 */
export async function uploadVideo(file, onProgress = () => {}) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (progressEvent) => {
      const percent = Math.round(
        (progressEvent.loaded * 100) / (progressEvent.total || 1)
      );
      onProgress(percent);
    },
  });

  return response.data;
}

/**
 * Start AI processing of an uploaded video.
 * @param {{
 *   video_id: string,
 *   prompt: string,
 *   mode: string,
 *   demo_mode: boolean,
 *   max_frames: number,
 *   strength: number,
 *   options: object
 * }} params
 * @returns {Promise<{ job_id, status, message }>}
 */
export async function startProcessing(params) {
  const response = await apiClient.post("/process", params);
  return response.data;
}

/**
 * Poll the status of a processing job.
 * @param {string} jobId - Job ID returned from startProcessing.
 * @returns {Promise<{ job_id, status, download_url?, error_message?, metadata }>}
 */
export async function getJobResult(jobId) {
  const response = await apiClient.get(`/result/${jobId}`);
  return response.data;
}

/**
 * Get the full download URL for a processed video.
 * @param {string} jobId - Completed job ID.
 * @returns {string} Full URL to stream/download the video.
 */
export function getDownloadUrl(jobId) {
  return `${BASE_URL}/download/${jobId}`;
}

/**
 * Delete a job and its output file from the server.
 * @param {string} jobId
 * @returns {Promise<{ message }>}
 */
export async function deleteJob(jobId) {
  const response = await apiClient.delete(`/job/${jobId}`);
  return response.data;
}

/**
 * Fetch computed quality metrics (PSNR, SSIM, FVD) for a completed job.
 * @param {string} jobId - Completed job ID.
 * @returns {Promise<{ job_id, metrics, interpretation, reference_systems }>}
 */
export async function getMetrics(jobId) {
  const response = await apiClient.get(`/metrics/${jobId}`);
  return response.data;
}

export default apiClient;
