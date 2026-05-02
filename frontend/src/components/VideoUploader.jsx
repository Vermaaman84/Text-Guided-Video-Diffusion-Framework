/**
 * VideoUploader.jsx
 * ------------------
 * Drag-and-drop video file upload component.
 */

import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Film, CheckCircle, X, AlertCircle } from "lucide-react";
import { uploadVideo } from "../services/api";

const ACCEPTED_TYPES = {
  "video/mp4": [".mp4"],
  "video/quicktime": [".mov"],
  "video/x-msvideo": [".avi"],
  "video/webm": [".webm"],
  "video/mpeg": [".mpeg", ".mpg"],
};

const MAX_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function VideoUploader({ onUploadComplete }) {
  const [uploadState, setUploadState] = useState("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileInfo, setFileInfo] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [previewUrl, setPreviewUrl] = useState(null);

  const onDrop = useCallback(
    async (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles.length > 0) {
        const firstError = rejectedFiles[0].errors[0];
        setErrorMessage(
          firstError.code === "file-too-large"
            ? `File too large. Max size: 200 MB.`
            : `Invalid file type. Accepted: MP4, MOV, AVI, WebM.`
        );
        setUploadState("error");
        return;
      }

      if (acceptedFiles.length === 0) return;

      const file = acceptedFiles[0];
      setFileInfo({ name: file.name, size: file.size, type: file.type });
      setErrorMessage("");
      setUploadState("uploading");
      setUploadProgress(0);

      const objUrl = URL.createObjectURL(file);
      setPreviewUrl(objUrl);

      try {
        const result = await uploadVideo(file, (pct) => {
          setUploadProgress(pct);
        });

        setUploadState("done");
        onUploadComplete(result.video_id, objUrl, file.name);
      } catch (err) {
        setErrorMessage(err.message || "Upload failed. Please try again.");
        setUploadState("error");
        URL.revokeObjectURL(objUrl);
        setPreviewUrl(null);
      }
    },
    [onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE_BYTES,
    maxFiles: 1,
    disabled: uploadState === "uploading" || uploadState === "done",
  });

  function handleReset() {
    setUploadState("idle");
    setUploadProgress(0);
    setFileInfo(null);
    setErrorMessage("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    onUploadComplete(null, null, null);
  }

  return (
    <div className="w-full">
      <h2 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
          <span className="text-xs text-white font-bold">1</span>
        </div>
        Source Video
      </h2>

      {/* ── Dropzone ──────────────────────────────────────────────── */}
      {uploadState === "idle" || uploadState === "error" ? (
        <div
          {...getRootProps()}
          id="video-dropzone"
          className={`
            cursor-pointer border-2 border-dashed rounded-xl text-center
            transition-all duration-300 p-8 group overflow-hidden relative
            ${isDragActive 
              ? "border-indigo-400 bg-indigo-500/10 scale-[1.02] shadow-[0_0_20px_rgba(99,102,241,0.2)]" 
              : "border-zinc-800 bg-zinc-900/50 hover:border-indigo-500/50 hover:bg-zinc-900 shadow-sm"
            }
          `}
        >
          {isDragActive && (
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 pointer-events-none animate-pulse-slow" />
          )}
          <input {...getInputProps()} id="video-file-input" />
          <div className="relative flex flex-col items-center gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
              isDragActive ? "bg-indigo-500/20 border-indigo-400/50 text-indigo-400" : "bg-zinc-800 border-zinc-700 text-zinc-400 group-hover:bg-zinc-800 group-hover:border-indigo-500/30 group-hover:text-indigo-400"
            }`}>
              <Upload size={20} className={isDragActive ? "animate-bounce" : ""} />
            </div>
            <div>
              <p className={`font-semibold text-sm transition-colors ${isDragActive ? "text-indigo-300" : "text-zinc-300 group-hover:text-white"}`}>
                {isDragActive ? "Drop the file here!" : "Click or drag file to upload"}
              </p>
              <p className="text-zinc-500 text-xs mt-1">MP4, MOV, AVI, WebM up to 200MB</p>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Error State ────────────────────────────────────────────── */}
      {uploadState === "error" && (
        <div className="mt-3 flex items-center gap-2 text-red-400 bg-red-950/30 border border-red-900/50 rounded-md px-3 py-2 text-xs">
          <AlertCircle size={14} className="shrink-0" />
          {errorMessage}
        </div>
      )}

      {/* ── Uploading Progress ──────────────────────────────────────── */}
      {uploadState === "uploading" && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4 animate-fade-in shadow-[0_0_15px_rgba(99,102,241,0.1)]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <Film size={14} className="text-indigo-400 animate-pulse" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-zinc-200 font-medium text-sm truncate">{fileInfo?.name}</p>
              <p className="text-indigo-300/70 text-xs font-mono">{formatBytes(fileInfo?.size || 0)}</p>
            </div>
            <span className="text-indigo-400 font-bold font-mono text-xs">
              {uploadProgress}%
            </span>
          </div>

          <div className="h-1.5 rounded-full bg-indigo-950 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300 relative"
              style={{ width: `${uploadProgress}%` }}
            >
              <div className="absolute top-0 right-0 bottom-0 w-4 bg-white/30 animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {/* ── Done State ─────────────────────────────────────────────── */}
      {uploadState === "done" && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 animate-fade-in shadow-sm hover:border-emerald-500/50 transition-colors">
          <div className="flex items-center gap-3">
            {previewUrl && (
              <video
                src={previewUrl}
                className="w-16 h-12 object-cover rounded bg-black shrink-0 border border-emerald-500/20"
                muted
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <CheckCircle size={14} className="text-emerald-400 shrink-0" />
                <p className="text-zinc-200 font-medium text-sm truncate">{fileInfo?.name}</p>
              </div>
              <p className="text-emerald-500/70 text-xs mt-0.5 font-mono">
                {formatBytes(fileInfo?.size || 0)}
              </p>
            </div>
            <button
              onClick={handleReset}
              id="reset-upload-btn"
              className="p-1.5 rounded hover:bg-emerald-500/10 text-zinc-500 hover:text-emerald-400 transition-colors"
              title="Remove file"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
