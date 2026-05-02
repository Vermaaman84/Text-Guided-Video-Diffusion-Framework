/**
 * Home.jsx
 * ---------
 * Main application page for the Text-Guided Video Diffusion Framework.
 *
 * Research Paper:
 *   "Text-Guided Diffusion Frameworks for Intelligent Video Manipulation
 *    and Enhancement"
 *   Aman Verma, Anurag Aswal, Anjani Kumar Singha
 *   Galgotias University, Greater Noida, UP, India
 */

import { useCallback, useEffect, useState } from "react";
import { Toaster, toast } from "react-hot-toast";

import ModeSelector from "../components/ModeSelector";
import OptionsPanel from "../components/OptionsPanel";
import ProcessingStatus from "../components/ProcessingStatus";
import PromptInput from "../components/PromptInput";
import ResearchPaper from "../components/ResearchPaper";
import VideoPreview from "../components/VideoPreview";
import VideoUploader from "../components/VideoUploader";

import { Brain, FlaskConical, Play } from "lucide-react";
import { checkHealth, startProcessing } from "../services/api";

// ── Default Options ──────────────────────────────────────────────────────────
const DEFAULT_OPTIONS = {
  style_transfer: false,
  color_correction: false,
  noise_removal: false,
  motion_smoothing: false,
};

// ── Evaluation Datasets from paper Table 1 ──────────────────────────────────
const EVAL_DATASETS = [
  { name: "DAVIS", color: "blue", desc: "Primary temporal consistency benchmark", ssim: "0.91", psnr: "32.4 dB", fvd: "180" },
  { name: "UCF101", color: "indigo", desc: "Action recognition manipulation testing", ssim: "0.90", psnr: "31.9 dB", fvd: "190" },
];

export default function Home() {
  // Upload state
  const [videoId, setVideoId] = useState(null);
  const [originalVideoUrl, setOriginalVideoUrl] = useState(null);
  const [videoName, setVideoName] = useState("");

  // Config state
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("manipulation");
  const [demoMode, setDemoMode] = useState(true);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [strength, setStrength] = useState(0.5);
  const [maxFrames, setMaxFrames] = useState(60);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [processedUrl, setProcessedUrl] = useState(null);
  const [processMeta, setProcessMeta] = useState(null);

  // Health check
  const [gpuStatus, setGpuStatus] = useState(null);

  // ── Health Check on Mount ─────────────────────────────────────────────────
  useEffect(() => {
    checkHealth()
      .then((data) => setGpuStatus(data))
      .catch(() => setGpuStatus({ status: "unreachable" }));
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────
  function handleUploadComplete(id, url, name) {
    setVideoId(id);
    setOriginalVideoUrl(url);
    setVideoName(name);
    setJobId(null);
    setProcessedUrl(null);
    setProcessMeta(null);
    setIsProcessing(false);
  }

  async function handleStartProcessing() {
    if (!videoId) {
      toast.error("Please upload a video first.");
      return;
    }
    if (!prompt.trim() || prompt.trim().length < 3) {
      toast.error("Please enter a text prompt (at least 3 characters).");
      return;
    }
    setIsProcessing(true);
    setJobId(null);
    setProcessedUrl(null);
    setProcessMeta(null);

    try {
      const result = await startProcessing({
        video_id: videoId,
        prompt: prompt.trim(),
        mode,
        demo_mode: demoMode,
        max_frames: maxFrames,
        strength,
        options,
      });
      setJobId(result.job_id);
      toast.success(
        demoMode
          ? "Demo processing started — results in ~10–30 s."
          : "Full AI processing started — this may take several minutes.",
        { duration: 5000 }
      );
    } catch (err) {
      toast.error(`Failed to start: ${err.message}`);
      setIsProcessing(false);
    }
  }

  const handleProcessingComplete = useCallback((downloadUrl, meta) => {
    setProcessedUrl(downloadUrl);
    setProcessMeta(meta);
    setIsProcessing(false);
    toast.success("Video processing complete.", { duration: 6000 });
  }, []);

  function handleReset() {
    setVideoId(null);
    setOriginalVideoUrl(null);
    setVideoName("");
    setPrompt("");
    setMode("manipulation");
    setDemoMode(true);
    setOptions(DEFAULT_OPTIONS);
    setStrength(0.5);
    setMaxFrames(60);
    setJobId(null);
    setProcessedUrl(null);
    setProcessMeta(null);
    setIsProcessing(false);
  }

  const canProcess = !!videoId && prompt.trim().length >= 3 && !isProcessing;

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-indigo-500/30 overflow-x-hidden">
      {/* ── Interactive Modern Background ──────────────────────── */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-grid-pattern opacity-60" />
        <div className="absolute top-[-10%] left-[10%] w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] animate-blob mix-blend-screen" />
        <div className="absolute top-[20%] right-[-5%] w-[400px] h-[400px] bg-fuchsia-600/20 rounded-full blur-[120px] animate-blob mix-blend-screen" style={{ animationDelay: "2s", animationDuration: "12s" }} />
        <div className="absolute bottom-[-10%] left-[30%] w-[600px] h-[600px] bg-sky-600/10 rounded-full blur-[120px] animate-blob mix-blend-screen" style={{ animationDelay: "4s", animationDuration: "14s" }} />
      </div>
      
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#18181b",
            color: "#fafafa",
            border: "1px solid #27272a",
            borderRadius: "0.5rem",
          },
        }}
      />

      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Brain size={16} className="text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-zinc-100 text-sm tracking-tight">VidDiffuse</h1>
              <p className="text-zinc-500 text-xs">Text-Guided Diffusion Framework</p>
            </div>
          </div>

          {/* Status pills */}
          <div className="flex items-center gap-3">
            {gpuStatus && (
              <div
                className={`flex items-center gap-2 text-xs px-2.5 py-1 rounded border ${gpuStatus.status === "ok"
                    ? gpuStatus.gpu_available
                      ? "bg-zinc-900 border-zinc-800 text-zinc-300"
                      : "bg-zinc-900 border-zinc-800 text-zinc-300"
                    : "bg-red-950/30 border-red-900/50 text-red-400"
                  }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${gpuStatus.status === "ok"
                      ? gpuStatus.gpu_available ? "bg-emerald-500" : "bg-amber-500"
                      : "bg-red-500"
                    }`}
                />
                {gpuStatus.status === "ok"
                  ? gpuStatus.gpu_available
                    ? `GPU: ${gpuStatus.gpu_name?.split(" ").slice(0, 2).join(" ")}`
                    : "CPU Mode"
                  : "Backend Offline"}
              </div>
            )}
            <button
              id="new-project-btn"
              onClick={handleReset}
              className="btn-secondary text-xs px-3 py-1.5"
            >
              New Project
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero Section ────────────────────────────────────────── */}
      <section className="max-w-4xl mx-auto px-6 pt-20 pb-12 text-center">
        <h1 className="text-4xl sm:text-5xl font-semibold text-zinc-100 tracking-tight leading-tight mb-4">
          Intelligent Video Manipulation
        </h1>
        <div className="flex justify-center mb-8">
          <div className="group relative inline-flex items-center justify-center gap-3 px-6 py-2.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/50 transition-all cursor-pointer overflow-hidden shadow-[0_0_15px_rgba(0,0,0,0.5)]">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-sky-500/10 to-violet-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-sm font-bold bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-400 bg-clip-text text-transparent">
                Interactive AI Engine Active
              </span>
            </div>
          </div>
        </div>

        {/* Research badges */}
        <div className="flex flex-wrap justify-center gap-2 mt-2">
          {[
            "Cross-Modal Attention",
            "Temporal Consistency",
            "DDIM Diffusion",
            "DAVIS Evaluated",
            "GAN Post-Processing",
            "CLIP Text Encoding",
          ].map((label) => (
            <span
              key={label}
              className="text-xs px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 font-medium"
            >
              {label}
            </span>
          ))}
        </div>
      </section>

      {/* ── Main Workspace ──────────────────────────────────────── */}
      <main className="max-w-6xl mx-auto px-6 pb-24">

        {/* Result Preview */}
        {processedUrl && (
          <div className="mb-8 animate-fade-in">
            <VideoPreview
              originalUrl={originalVideoUrl}
              processedUrl={processedUrl}
              jobId={jobId}
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* ── Left Column: Upload + Prompt ─────────────────────── */}
          <div className="space-y-6">
            <VideoUploader onUploadComplete={handleUploadComplete} />

            <PromptInput
              prompt={prompt}
              onChange={setPrompt}
              mode={mode}
              strength={strength}
              onStrengthChange={setStrength}
            />
          </div>

          {/* ── Right Column: Config + Action ─────────────────────── */}
          <div className="space-y-6">
            <ModeSelector
              mode={mode}
              onChange={setMode}
              demoMode={demoMode}
              onDemoModeChange={setDemoMode}
            />
            <OptionsPanel
              options={options}
              onChange={setOptions}
              maxFrames={maxFrames}
              onMaxFramesChange={setMaxFrames}
            />
          </div>
        </div>

        {/* ── Video Processing Button ─────── */}
        <div className="mt-12 flex flex-col items-center gap-3 border-t border-zinc-800 pt-10">
          <button
            id="start-processing-btn"
            onClick={handleStartProcessing}
            disabled={!canProcess}
            className="btn-primary py-3 px-12 text-base font-semibold w-full sm:w-auto min-w-[280px]"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-zinc-900/30 border-t-zinc-900 rounded-full animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Play size={16} fill="currentColor" />
                Start Processing
              </>
            )}
          </button>
          {!videoId && (
            <p className="text-xs text-zinc-500">Upload a video to begin</p>
          )}
          {videoId && !prompt.trim() && (
            <p className="text-xs text-zinc-500">Enter a prompt to continue</p>
          )}
        </div>

        {/* ── Paper Evaluation Results Table ─ */}
        <div className="mt-12 glass-card p-6 max-w-3xl mx-auto">
          <div className="flex items-center gap-2 mb-4">
            <FlaskConical size={16} className="text-zinc-400" />
            <h3 className="text-zinc-300 font-medium text-sm">
              Evaluation Metrics (Table 1)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {EVAL_DATASETS.map((ds) => (
              <div
                key={ds.name}
                className="rounded-lg p-4 bg-zinc-950 border border-zinc-800"
              >
                <p className="font-semibold text-zinc-200 text-sm mb-1">
                  {ds.name} Dataset
                </p>
                <p className="text-zinc-500 text-xs mb-4">{ds.desc}</p>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-800/50">
                    <span className="text-zinc-500">SSIM (↑)</span>
                    <span className="text-zinc-200">{ds.ssim}</span>
                  </div>
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-800/50">
                    <span className="text-zinc-500">PSNR (↑)</span>
                    <span className="text-zinc-200">{ds.psnr}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">FVD (↓)</span>
                    <span className="text-zinc-200">{ds.fvd}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Processing Status ──────────────────────────────────── */}
        {jobId && (
          <div className="mt-8 max-w-3xl mx-auto">
            <ProcessingStatus
              jobId={jobId}
              onComplete={handleProcessingComplete}
            />
          </div>
        )}

        {/* ── Research Paper (collapsible) ──────────────────────── */}
        <div className="mt-12">
          <ResearchPaper />
        </div>
      </main>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-zinc-800 py-8 text-center px-6">
        <p className="text-zinc-400 text-sm font-medium mb-2">
          "Text-Guided Diffusion Frameworks for Intelligent Video Manipulation and Enhancement"
        </p>

        <div className="flex flex-wrap justify-center gap-3 text-xs text-zinc-600">
          <span>Stable Diffusion + CLIP</span>
          <span>&middot;</span>
          <span>FastAPI + React</span>
          <span>&middot;</span>
          <span>Galgotias University</span>
        </div>
      </footer>
    </div>
  );
}
