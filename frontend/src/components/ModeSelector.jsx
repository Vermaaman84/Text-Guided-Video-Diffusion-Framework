/**
 * ModeSelector.jsx
 * -----------------
 * Toggle between Enhancement Mode and Manipulation Mode.
 */

import React from "react";
import { Wand2, Sparkles } from "lucide-react";

const MODES = [
  {
    id: "manipulation",
    label: "Manipulation",
    icon: Wand2,
    description: "Style transfer and artistic transforms",
    colorClass: "from-fuchsia-500 to-rose-500",
    bgTint: "bg-rose-500/10",
    borderActive: "border-rose-500/50",
  },
  {
    id: "enhancement",
    label: "Enhancement",
    icon: Sparkles,
    description: "Denoise, sharpen, and color grade",
    colorClass: "from-indigo-500 to-sky-500",
    bgTint: "bg-indigo-500/10",
    borderActive: "border-indigo-500/50",
  },
];

export default function ModeSelector({ mode, onChange, demoMode, onDemoModeChange }) {
  return (
    <div className="w-full">
      <h2 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
          <span className="text-xs text-white font-bold">3</span>
        </div>
        Processing Mode
      </h2>

      {/* ── Mode Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {MODES.map((m) => {
          const Icon = m.icon;
          const isSelected = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onChange(m.id)}
              className={`
                text-left p-4 rounded-xl border transition-all duration-300 cursor-pointer relative overflow-hidden group
                ${isSelected
                  ? `bg-zinc-900 shadow-lg ${m.borderActive} scale-[1.02]`
                  : "bg-zinc-950 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/80"
                }
              `}
            >
              {isSelected && (
                <div className={`absolute inset-0 opacity-20 bg-gradient-to-br ${m.colorClass} pointer-events-none`} />
              )}
              
              <div className="relative flex items-center gap-2 mb-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isSelected ? m.bgTint : "bg-zinc-800 group-hover:bg-zinc-700"}`}>
                  <Icon size={16} className={isSelected ? "text-white" : "text-zinc-400 group-hover:text-zinc-200"} />
                </div>
                <span className={`font-semibold text-sm ${isSelected ? "text-white" : "text-zinc-400 group-hover:text-zinc-200"}`}>
                  {m.label}
                </span>
              </div>
              <p className="text-xs text-zinc-500 relative">
                {m.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* ── Demo Mode Toggle ────────────────────────────────────────── */}
      <div className="p-4 rounded-xl flex items-start justify-between gap-4 border border-zinc-800 bg-zinc-950 hover:bg-zinc-900/50 transition-colors">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-zinc-200">Execution Engine</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${
                demoMode
                  ? "bg-amber-500/20 border-amber-500/30 text-amber-400"
                  : "bg-emerald-500/20 border-emerald-500/30 text-emerald-400"
              }`}
            >
              {demoMode ? "Fast CPU" : "Full GPU"}
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            {demoMode
              ? "Use fast filters for instant previews."
              : "Use full Stable Diffusion pipeline."}
          </p>
        </div>

        <button
          onClick={() => onDemoModeChange(!demoMode)}
          className={`toggle-track shrink-0 mt-1 ${demoMode ? "active" : ""}`}
          role="switch"
          aria-checked={demoMode}
        >
          <div className="toggle-thumb" />
        </button>
      </div>
    </div>
  );
}
