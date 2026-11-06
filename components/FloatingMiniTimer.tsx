"use client";

import React, { useState } from "react";
import { Play, Pause, RotateCw, Maximize2, X } from "lucide-react";

interface FloatingMiniTimerProps {
  timerSeconds: number;
  timerRunning: boolean;
  timerMode: "focus" | "break";
  timerCourse: string;
  onToggleRunning: () => void;
  onReset: () => void;
  onOpenWorkspace: () => void;
}

export default function FloatingMiniTimer({
  timerSeconds,
  timerRunning,
  timerMode,
  timerCourse,
  onToggleRunning,
  onReset,
  onOpenWorkspace,
}: FloatingMiniTimerProps) {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  const modeBadgeColor =
    timerMode === "focus"
      ? "text-indigo-400 bg-indigo-500/10 border-indigo-500/20"
      : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";

  return (
    <aside 
      aria-label="Floating Focus Timer"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-3.5 px-4 py-2.5 rounded-2xl bg-[#0f1015]/85 border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-200 select-none group"
    >
      {/* Play / Pause Toggle Button */}
      <button
        type="button"
        onClick={onToggleRunning}
        className={
          "w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shadow-sm active:scale-95 " +
          (timerRunning
            ? "bg-amber-500/15 text-amber-300 border border-amber-400/30 hover:bg-amber-500/25"
            : "bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/30")
        }
        title={timerRunning ? "Pause" : "Resume"}
      >
        {timerRunning ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>

      {/* Time Display & Mode / Course Label */}
      <div 
        onClick={onOpenWorkspace}
        className="flex flex-col cursor-pointer pr-1"
        title="Open Full Focus Timer Workspace"
      >
        <div className="flex items-center gap-2">
          <span className="text-xl font-mono font-medium tracking-tight text-white tabular-nums leading-none">
            {timeFormatted}
          </span>
          <span
            className={
              "text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-md border leading-none " +
              modeBadgeColor
            }
          >
            {timerMode}
          </span>
        </div>
        <span className="text-[10px] text-zinc-400 font-medium truncate max-w-[110px] mt-1 leading-none">
          {timerCourse || "General Study"}
        </span>
      </div>

      {/* Secondary Controls: Reset, Expand, and Dismiss */}
      <div className="flex items-center gap-1 pl-1 border-l border-white/10">
        <button
          type="button"
          onClick={onReset}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Reset Timer"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWorkspace}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Open Focus Workspace"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="p-1.5 text-zinc-500 hover:text-zinc-300 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Hide Mini Timer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
