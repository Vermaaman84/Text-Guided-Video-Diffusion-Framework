/**
 * ResearchPaper.jsx
 * ------------------
 * Collapsible panel showing the full research paper context.
 */

import React, { useState } from "react";
import {
  BookOpen, ChevronDown, ChevronUp, Users, MapPin,
  FlaskConical, BarChart2, Award, Database,
} from "lucide-react";

const TABLE_1 = [
  {
    model: "Baseline Image-to-Video",
    dataset: "DAVIS",
    ssim: 0.85, psnr: 29.1, fvd: 320, human: "78%",
    isOurs: false,
  },
  {
    model: "Baseline Image-to-Video",
    dataset: "UCF101",
    ssim: 0.84, psnr: 28.7, fvd: 335, human: "75%",
    isOurs: false,
  },
  {
    model: "Proposed Text-Guided Diffusion",
    dataset: "DAVIS",
    ssim: 0.91, psnr: 32.4, fvd: 180, human: "92%",
    isOurs: true,
  },
  {
    model: "Proposed Text-Guided Diffusion",
    dataset: "UCF101",
    ssim: 0.90, psnr: 31.9, fvd: 190, human: "91%",
    isOurs: true,
  },
];

const METHODOLOGY = [
  {
    section: "3.1",
    title: "Video Preprocessing",
    icon: "🎞️",
    description: "Raw input video is decomposed into frames. Dense optical flow models internal temporal motion. Spatial features are extracted using pretrained encoders.",
  },
  {
    section: "3.2",
    title: "Text Condition Encoding",
    icon: "📝",
    description: "User's natural language prompt is encoded into semantic embeddings via CLIP. These are aligned with visual features through cross-attention.",
  },
  {
    section: "3.3",
    title: "Video Diffusion Model",
    icon: "⚛️",
    description: "Forward diffusion corrupts frames with Gaussian noise. Reverse diffusion denoises using a DDIM scheduler and classifier-free guidance.",
  },
  {
    section: "3.4",
    title: "Post-Processing",
    icon: "✨",
    description: "Temporal smoothing via EMA blending eliminates flickering. GAN-based post-processing restores fine details and improves realism.",
  },
];

const DATASETS = [
  { name: "DAVIS",    type: "Evaluation", desc: "Primary benchmark for temporal consistency" },
  { name: "UCF101",  type: "Evaluation", desc: "Action recognition dataset for manipulation" },
  { name: "MSR-VTT", type: "Training",   desc: "Large-scale text-video pairs" },
  { name: "WebVid2M",type: "Training",   desc: "2M web videos with text descriptions" },
];

export default function ResearchPaper() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden">
      {/* ── Toggle Header ─────────────────────────────────────────── */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-zinc-900 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded border border-zinc-800 bg-zinc-900 flex items-center justify-center flex-shrink-0">
            <BookOpen size={16} className="text-zinc-400" />
          </div>
          <div>
            <h2 className="text-zinc-200 font-medium text-sm">Research Paper Summary</h2>
            <p className="text-zinc-500 text-xs mt-0.5">
              Text-Guided Diffusion Frameworks for Intelligent Video Manipulation
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp size={16} className="text-zinc-500" />
        ) : (
          <ChevronDown size={16} className="text-zinc-500" />
        )}
      </button>

      {/* ── Expanded Content ───────────────────────────────────────── */}
      {open && (
        <div className="border-t border-zinc-800 p-5 space-y-6 bg-zinc-950/50">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-900/50 rounded-lg p-4 border border-zinc-800">
              <div className="flex items-center gap-2 mb-3">
                <Users size={14} className="text-zinc-400" />
                <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Authors</p>
              </div>
              <div className="space-y-3">
                {[
                  { name: "Aman Verma", email: "amanverma9556@gmail.com" },
                  { name: "Anurag Aswal", email: "anuragaswal509@gmail.com" },
                  { name: "Anjani Kumar Singha", email: "anjani348@gmail.com" },
                ].map((a, i) => (
                  <div key={i} className="flex flex-col">
                    <p className="text-zinc-200 text-sm">{a.name}</p>
                    <p className="text-zinc-500 text-xs">{a.email}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-zinc-900/50 rounded-lg p-4 border border-zinc-800">
              <div className="flex items-center gap-2 mb-3">
                <MapPin size={14} className="text-zinc-400" />
                <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Institution</p>
              </div>
              <p className="text-zinc-200 text-sm font-medium mb-1">Galgotias University</p>
              <p className="text-zinc-500 text-xs leading-relaxed mb-4">
                School of Computer Science and Engineering<br />Greater Noida, UP, India
              </p>

              <div className="flex flex-wrap gap-1.5">
                {["Diffusion", "Cross-Modal", "CLIP", "DDPM"].map((k) => (
                  <span key={k} className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-zinc-700 bg-zinc-800 text-zinc-400">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Abstract */}
          <div className="bg-zinc-900/50 rounded-lg p-4 border border-zinc-800">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen size={14} className="text-zinc-400" />
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Abstract</p>
            </div>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Diffusion-based generative models have seen rapid improvement. This work proposes a Diffusion Framework using Cross-Modal Attention (CMA) to generate controllable, semantically consistent videos from text input alone.
            </p>
          </div>

          {/* Methodology */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FlaskConical size={14} className="text-zinc-400" />
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Methodology</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {METHODOLOGY.map((m) => (
                <div key={m.section} className="bg-zinc-900/50 rounded-lg p-4 border border-zinc-800">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-zinc-500 font-mono">§{m.section}</span>
                    <h4 className="text-zinc-200 text-sm font-medium">{m.title}</h4>
                  </div>
                  <p className="text-zinc-500 text-xs mt-2 leading-relaxed">{m.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Table 1 */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <BarChart2 size={14} className="text-zinc-400" />
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Published Results</p>
            </div>
            <div className="rounded-lg border border-zinc-800 overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900 border-b border-zinc-800">
                  <tr>
                    <th className="px-3 py-2 font-medium text-zinc-400">Model</th>
                    <th className="px-3 py-2 font-medium text-zinc-400">Dataset</th>
                    <th className="px-3 py-2 font-medium text-zinc-400">SSIM</th>
                    <th className="px-3 py-2 font-medium text-zinc-400">PSNR</th>
                    <th className="px-3 py-2 font-medium text-zinc-400">FVD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50 bg-zinc-950">
                  {TABLE_1.map((row, i) => (
                    <tr key={i} className={row.isOurs ? "bg-zinc-900/30" : ""}>
                      <td className="px-3 py-2.5 text-zinc-300">
                        {row.isOurs && "★ "}{row.model}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-500">{row.dataset}</td>
                      <td className="px-3 py-2.5 text-zinc-300 font-mono">{row.ssim}</td>
                      <td className="px-3 py-2.5 text-zinc-300 font-mono">{row.psnr}</td>
                      <td className="px-3 py-2.5 text-zinc-300 font-mono">{row.fvd}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
