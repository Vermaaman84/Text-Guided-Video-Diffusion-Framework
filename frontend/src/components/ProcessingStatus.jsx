/**
 * ProcessingStatus.jsx
 * ---------------------
 * Animated processing status panel.
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Loader2, CheckCircle2, XCircle, Download,
  Clock, Layers, Cpu, BarChart2, Activity, TrendingUp, Gauge,
} from "lucide-react";
import { getJobResult, getMetrics } from "../services/api";

const POLL_INTERVAL_MS = 3000;

const STAGES = [
  { id: "preprocess",  label: "Video Preprocessing",              icon: "🎞️" },
  { id: "optflow",     label: "Optical Flow Extraction",           icon: "🌊" },
  { id: "encode",      label: "Text Condition Encoding (CLIP)",    icon: "📝" },
  { id: "forward",     label: "Forward Diffusion",                 icon: "⚛️" },
  { id: "reverse",     label: "Reverse Diffusion (DDIM)",          icon: "🔄" },
  { id: "postproc",    label: "Post-Processing Refinement",        icon: "✨" },
  { id: "metrics",     label: "Computing Quality Metrics",         icon: "📊" },
  { id: "reconstruct", label: "Reconstructing Video",              icon: "🔧" },
];

export default function ProcessingStatus({ jobId, onComplete }) {
  const [status, setStatus]           = useState("processing");
  const [metadata, setMetadata]       = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [elapsed, setElapsed]         = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [metrics, setMetrics]         = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(false);

  const pollRef       = useRef(null);
  const timerRef      = useRef(null);
  const startTimeRef  = useRef(Date.now());
  const completedRef  = useRef(false);

  useEffect(() => {
    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    if (status !== "processing") return;
    const stageTimer = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % STAGES.length);
    }, 2500);
    return () => clearInterval(stageTimer);
  }, [status]);

  async function fetchMetrics(jid, meta) {
    if (meta?.metrics && meta.metrics.psnr != null) {
      setMetrics(meta.metrics);
      return;
    }
    try {
      setMetricsLoading(true);
      const data = await getMetrics(jid);
      setMetrics(data.metrics);
    } catch (e) {
      console.warn("Could not fetch metrics:", e.message);
    } finally {
      setMetricsLoading(false);
    }
  }

  useEffect(() => {
    if (!jobId) return;
    let stopped = false;

    function stop() {
      stopped = true;
      if (pollRef.current)  { clearInterval(pollRef.current);  pollRef.current  = null; }
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    }

    async function pollStatus() {
      if (stopped) return;
      try {
        const result = await getJobResult(jobId);
        if (stopped) return;

        const meta = result.metadata || {};
        setMetadata(meta);

        if (result.status === "complete") {
          if (completedRef.current) return;
          completedRef.current = true;
          stop();
          setStatus("complete");
          const dlUrl = result.download_url || `/download/${jobId}`;
          setDownloadUrl(dlUrl);
          onComplete(dlUrl, meta);
          fetchMetrics(jobId, meta);
        } else if (result.status === "error") {
          stop();
          setStatus("error");
          setErrorMessage(result.error_message || "An error occurred.");
        }
      } catch (err) {
        if (!stopped) console.warn("Poll error:", err.message);
      }
    }

    pollRef.current = setInterval(pollStatus, POLL_INTERVAL_MS);
    pollStatus();

    return () => stop();
  }, [jobId, onComplete]);

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  return (
    <div className="w-full animate-fade-in space-y-4">
      {status === "processing" && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded border border-zinc-800 bg-zinc-900 flex items-center justify-center">
              <Loader2 size={18} className="text-zinc-300 animate-spin" />
            </div>
            <div>
              <h3 className="text-zinc-100 font-medium">Processing Video</h3>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">ID: {jobId?.slice(0, 8)}</p>
            </div>
            <div className="ml-auto flex items-center gap-1.5 text-zinc-400 text-sm font-mono">
              <Clock size={14} />
              {formatTime(elapsed)}
            </div>
          </div>

          <div className="space-y-1 mb-6">
            {STAGES.map((stage, idx) => {
              const isPast    = idx < activeStage;
              const isCurrent = idx === activeStage;
              return (
                <div
                  key={stage.id}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-300
                    ${isCurrent ? "bg-zinc-900 border border-zinc-800 text-zinc-200" : "text-zinc-500"}
                    ${isPast    ? "opacity-60" : ""}`}
                >
                  <span className="text-base grayscale opacity-80">{stage.icon}</span>
                  <span className={isCurrent ? "font-medium" : ""}>
                    {stage.label}
                  </span>
                  {isCurrent && <Loader2 size={14} className="ml-auto text-zinc-400 animate-spin" />}
                  {isPast    && <CheckCircle2 size={14} className="ml-auto text-emerald-500" />}
                </div>
              );
            })}
          </div>

          <div className="h-1 rounded-full bg-zinc-800 overflow-hidden relative">
            <div className="absolute top-0 left-0 h-full w-full bg-zinc-300 opacity-20" />
            <div className="h-full bg-zinc-300 rounded-full animate-pulse w-1/3 absolute top-0 left-1/3" />
          </div>
        </div>
      )}

      {status === "complete" && (
        <>
          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/10 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded border border-emerald-900/50 bg-emerald-900/20 flex items-center justify-center">
                <CheckCircle2 size={20} className="text-emerald-500" />
              </div>
              <div>
                <h3 className="text-zinc-100 font-medium">Processing Complete</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Finished in {formatTime(elapsed)}</p>
              </div>
            </div>

            {Object.keys(metadata).length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {[
                  { icon: Layers,   label: "Frames", value: metadata.frames_processed },
                  { icon: BarChart2,label: "FPS",    value: metadata.fps?.toFixed(1) },
                  { icon: Cpu,      label: "Mode",   value: metadata.demo_mode ? "Demo" : "Full AI" },
                ].map((item) => (
                  <div key={item.label} className="bg-zinc-900/50 rounded-lg p-3 text-center border border-zinc-800">
                    <p className="text-zinc-200 font-mono font-medium text-sm">{item.value ?? "—"}</p>
                    <p className="text-zinc-500 text-xs mt-1">{item.label}</p>
                  </div>
                ))}
              </div>
            )}

            <a
              href={downloadUrl}
              download="processed_video.mp4"
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <Download size={16} />
              Download Result
            </a>
          </div>

          {/* Metrics Panel */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6">
            <h3 className="text-zinc-200 font-medium text-sm mb-4">Quality Metrics</h3>

            {metricsLoading ? (
              <div className="flex items-center gap-2 text-zinc-500 text-sm">
                <Loader2 size={14} className="animate-spin" />
                Computing metrics...
              </div>
            ) : metrics ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: "PSNR", value: metrics.psnr, unit: "dB", min: 15, max: 45, good: 28 },
                  { label: "SSIM", value: metrics.ssim, unit: "", min: 0, max: 1, good: 0.75 },
                  { label: "FVD", value: metrics.fvd, unit: "", min: 0, max: 300, good: 150, lowerIsBetter: true },
                ].map(m => (
                  <div key={m.label} className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">{m.label}</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-mono text-zinc-200">
                        {m.value != null ? m.value.toFixed(2) : "—"}
                      </span>
                      <span className="text-xs text-zinc-600">{m.unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-zinc-500 text-sm">Metrics not available.</p>
            )}
          </div>
        </>
      )}

      {status === "error" && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/10 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded border border-red-900/50 bg-red-900/20 flex items-center justify-center">
              <XCircle size={20} className="text-red-500" />
            </div>
            <div>
              <h3 className="text-zinc-100 font-medium">Processing Failed</h3>
              <p className="text-xs text-zinc-400 mt-0.5">Failed after {formatTime(elapsed)}</p>
            </div>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs text-red-400 font-mono overflow-auto">
            {errorMessage}
          </div>
        </div>
      )}
    </div>
  );
}
