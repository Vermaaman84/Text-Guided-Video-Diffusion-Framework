/**
 * PromptInput.jsx
 * ---------------
 * Natural language text prompt input for the diffusion pipeline.
 */

import React, { useState } from "react";
import { Sparkles, ChevronDown, ChevronUp } from "lucide-react";

const EXAMPLE_PROMPTS = {
  manipulation: [
    "turn into anime style",
    "make it look like a rainy night",
    "transform to cyberpunk aesthetic",
    "make it look like an oil painting",
    "steampunk visual style",
  ],
  enhancement: [
    "enhance video quality and sharpness",
    "improve color vibrancy and contrast",
    "cinematic color grading",
    "add film grain and vintage look",
    "smooth motion and stabilize",
  ],
};

const MAX_CHARS = 300;

export default function PromptInput({ prompt, onChange, mode, strength, onStrengthChange }) {
  const [showExamples, setShowExamples] = useState(false);

  const examples = EXAMPLE_PROMPTS[mode] || EXAMPLE_PROMPTS.manipulation;
  const charCount = prompt.length;
  const isOverLimit = charCount > MAX_CHARS;

  function handleExampleClick(example) {
    onChange(example);
    setShowExamples(false);
  }

  return (
    <div className="w-full">
      <h2 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
          <span className="text-xs text-white font-bold">2</span>
        </div>
        Prompt
      </h2>

      {/* ── Text Area ──────────────────────────────────────────────── */}
      <div className="relative group mb-3">
        {/* Glow effect */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl blur opacity-20 group-focus-within:opacity-50 transition duration-500"></div>
        <div className="relative rounded-xl border border-zinc-800 bg-zinc-950 focus-within:border-indigo-500/50 transition-colors overflow-hidden">
          <textarea
            id="prompt-textarea"
            value={prompt}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              mode === "enhancement"
                ? "Describe how to enhance the video..."
                : "Describe the transformation..."
            }
            maxLength={MAX_CHARS}
            rows={3}
            className="
              w-full bg-transparent text-zinc-100 placeholder-zinc-500
              resize-none outline-none px-4 py-3 text-sm leading-relaxed
            "
          />
          <div className="flex items-center justify-between px-4 py-2 border-t border-zinc-800/50 bg-zinc-900/30">
            <button
              id="show-examples-btn"
              onClick={() => setShowExamples((v) => !v)}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors font-medium"
            >
              {showExamples ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              Example prompts
            </button>
            <span
              className={`text-xs font-mono ${isOverLimit ? "text-rose-400" : "text-zinc-500"}`}
            >
              {charCount} / {MAX_CHARS}
            </span>
          </div>
        </div>
      </div>

      {/* ── Example Prompts ────────────────────────────────────────── */}
      {showExamples && (
        <div className="p-3 mb-3 border border-indigo-500/20 rounded-lg bg-indigo-500/5 animate-fade-in">
          <div className="flex flex-wrap gap-2">
            {examples.map((example, idx) => (
               <button
                key={idx}
                id={`example-prompt-${idx}`}
                onClick={() => handleExampleClick(example)}
                className="
                  text-xs px-3 py-1.5 rounded-md font-medium
                  bg-indigo-500/10 text-indigo-300
                  border border-indigo-500/20
                  hover:bg-indigo-500/20 hover:text-indigo-200
                  transition-colors
                "
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Diffusion Strength Slider ──────────────────────────────── */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 hover:border-zinc-700 transition-colors">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-zinc-300">
            Transformation Strength
          </label>
          <span className="text-xs font-mono bg-indigo-500/10 text-indigo-400 px-2 py-1 rounded border border-indigo-500/20">
            {Math.round(strength * 100)}%
          </span>
        </div>

        {/* Slider */}
        <input
          id="strength-slider"
          type="range"
          min="0.1"
          max="0.9"
          step="0.05"
          value={strength}
          onChange={(e) => onStrengthChange(parseFloat(e.target.value))}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-zinc-800"
          style={{
            background: `linear-gradient(to right, #6366f1 0%, #a855f7 ${strength * 100}%, #27272a ${strength * 100}%, #27272a 100%)`,
          }}
        />

        <div className="flex justify-between text-[10px] uppercase tracking-wider font-bold text-zinc-500 mt-2">
          <span className={strength < 0.35 ? "text-indigo-400" : ""}>Subtle</span>
          <span className={strength >= 0.35 && strength < 0.65 ? "text-purple-400" : ""}>Balanced</span>
          <span className={strength >= 0.65 ? "text-fuchsia-400" : ""}>Extreme</span>
        </div>
      </div>
    </div>
  );
}
