/**
 * VideoPreview.jsx
 * -----------------
 * Side-by-side original vs. processed video preview.
 */

import React, { useRef, useState } from "react";
import { Play, Pause, RotateCcw, Maximize2 } from "lucide-react";

export default function VideoPreview({ originalUrl, processedUrl, jobId }) {
  const [playing, setPlaying] = useState(false);
  const originalRef = useRef(null);
  const processedRef = useRef(null);

  function togglePlayPause() {
    const orig = originalRef.current;
    const proc = processedRef.current;
    if (!orig && !proc) return;

    if (playing) {
      if (orig) orig.pause();
      if (proc) proc.pause();
    } else {
      if (orig) orig.play();
      if (proc) proc.play();
    }
    setPlaying((v) => !v);
  }

  function handleRestart() {
    const orig = originalRef.current;
    const proc = processedRef.current;
    if (orig) { orig.currentTime = 0; orig.pause(); }
    if (proc) { proc.currentTime = 0; proc.pause(); }
    setPlaying(false);
  }

  function handleOrigTimeUpdate() {
    const orig = originalRef.current;
    const proc = processedRef.current;
    if (!orig || !proc) return;
    if (Math.abs(proc.currentTime - orig.currentTime) > 0.2) {
      proc.currentTime = orig.currentTime;
    }
  }

  function handleEnded() {
    setPlaying(false);
  }

  const processedDownloadUrl = processedUrl || `/download/${jobId}`;

  return (
    <div className="w-full animate-fade-in border border-zinc-800 rounded-xl p-6 bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-100 mb-4">
        Result Preview
      </h2>

      {/* ── Side-by-Side Videos ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Original */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
              Original
            </span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>
          {originalUrl ? (
            <div className="rounded-lg overflow-hidden border border-zinc-800 bg-black">
              <video
                ref={originalRef}
                src={originalUrl}
                className="w-full object-cover"
                style={{ maxHeight: "300px" }}
                onTimeUpdate={handleOrigTimeUpdate}
                onEnded={handleEnded}
                loop={false}
                playsInline
              />
            </div>
          ) : (
            <div className="h-48 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 text-sm">
              No video
            </div>
          )}
        </div>

        {/* Processed */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-semibold text-zinc-300 uppercase tracking-wider">
              Processed Result
            </span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>
          {processedUrl || jobId ? (
            <div className="rounded-lg overflow-hidden border border-zinc-700 bg-black shadow-md">
              <video
                ref={processedRef}
                src={processedDownloadUrl}
                className="w-full object-cover"
                style={{ maxHeight: "300px" }}
                onEnded={handleEnded}
                loop={false}
                playsInline
              />
            </div>
          ) : (
            <div className="h-48 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 text-sm">
              Processing...
            </div>
          )}
        </div>
      </div>

      {/* ── Playback Controls ────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={handleRestart}
          className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
          title="Restart"
        >
          <RotateCcw size={16} />
        </button>

        <button
          onClick={togglePlayPause}
          className="btn-primary min-w-[120px]"
        >
          {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          {playing ? "Pause" : "Play Both"}
        </button>

        <a
          href={processedDownloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
          title="Open processed video in new tab"
        >
          <Maximize2 size={16} />
        </a>
      </div>
    </div>
  );
}
