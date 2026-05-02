/**
 * OptionsPanel.jsx
 * -----------------
 * Advanced processing options with toggle switches.
 */

import React from "react";
import { SlidersHorizontal } from "lucide-react";

const OPTION_DEFINITIONS = [
  {
    key: "style_transfer",
    label: "Style Transfer",
    description: "Artistic stylization filter",
    icon: "🎨",
    color: "text-fuchsia-400",
  },
  {
    key: "color_correction",
    label: "Color Correction",
    description: "Histogram equalization for exposure",
    icon: "🌈",
    color: "text-sky-400",
  },
  {
    key: "noise_removal",
    label: "Noise Removal",
    description: "Non-local means denoising",
    icon: "✨",
    color: "text-amber-400",
  },
  {
    key: "motion_smoothing",
    label: "Motion Smoothing",
    description: "Temporal smoothing to reduce jitter",
    icon: "🎬",
    color: "text-indigo-400",
  },
];

export default function OptionsPanel({ options, onChange, maxFrames, onMaxFramesChange }) {
  function toggleOption(key) {
    onChange({ ...options, [key]: !options[key] });
  }

  return (
    <div className="w-full">
      <h2 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
          <span className="text-xs text-white font-bold">4</span>
        </div>
        Processing Options
      </h2>

      {/* ── Option Toggles ──────────────────────────────────────────── */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 divide-y divide-zinc-800/50 mb-3 shadow-sm hover:border-zinc-700 transition-colors">
        {OPTION_DEFINITIONS.map((opt) => (
          <div
            key={opt.key}
            className="flex items-center justify-between gap-3 px-4 py-3 group hover:bg-zinc-900/30 transition-colors"
          >
            <div className="flex items-start gap-3">
              <span className={`text-lg leading-none mt-0.5 opacity-80 group-hover:scale-110 transition-transform ${opt.color}`}>
                {opt.icon}
              </span>
              <div>
                <p className="text-sm font-medium text-zinc-200 group-hover:text-white transition-colors">{opt.label}</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {opt.description}
                </p>
              </div>
            </div>
            <button
              id={`option-toggle-${opt.key}`}
              onClick={() => toggleOption(opt.key)}
              className={`toggle-track shrink-0 ${options[opt.key] ? "active" : ""}`}
              role="switch"
              aria-checked={options[opt.key]}
            >
              <div className="toggle-thumb" />
            </button>
          </div>
        ))}
      </div>

      {/* ── Max Frames Slider ──────────────────────────────────────── */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 hover:border-zinc-700 transition-colors group">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-zinc-300">
            Max Frames to Process
          </label>
          <span className="text-xs font-mono bg-indigo-500/10 text-indigo-400 px-2 py-1 rounded border border-indigo-500/20">
            {maxFrames}
          </span>
        </div>
        <input
          id="max-frames-slider"
          type="range"
          min="10"
          max="300"
          step="10"
          value={maxFrames}
          onChange={(e) => onMaxFramesChange(parseInt(e.target.value, 10))}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-zinc-800"
          style={{
            background: `linear-gradient(to right, #6366f1 0%, #a855f7 ${((maxFrames - 10) / 290) * 100}%, #27272a ${((maxFrames - 10) / 290) * 100}%, #27272a 100%)`,
          }}
        />
        <div className="flex justify-between text-[10px] text-zinc-500 mt-2 font-bold uppercase tracking-wider">
          <span className={maxFrames <= 60 ? "text-indigo-400" : ""}>10 frames</span>
          <span className={maxFrames > 60 && maxFrames < 200 ? "text-purple-400" : ""}>150 frames</span>
          <span className={maxFrames >= 200 ? "text-fuchsia-400" : ""}>300 frames</span>
        </div>
      </div>
    </div>
  );
}
