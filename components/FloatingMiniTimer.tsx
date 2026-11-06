"use client";

import React, { useState } from "react";
import { Play, Pause, RotateCw, ArrowUpRight, Minus, Timer, X } from "lucide-react";

interface FloatingMiniTimerProps {
  timerSeconds: number;
  timerRunning: boolean;
  timerMode: "focus" | "break";
  timerCourse: string;
  onToggleRunning: () => void;
  onReset: () => void;
  onOpenWorkspace: () => void;
  onClose?: () => void;
}

export default function FloatingMiniTimer({
  timerSeconds,
  timerRunning,
  timerMode,
  timerCourse,
  onToggleRunning,
  onReset,
  onOpenWorkspace,
  onClose,
}: FloatingMiniTimerProps) {
  const [isMinimized, setIsMinimized] = useState(false);

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  const modeBadgeColor =
    timerMode === "focus"
      ? "text-indigo-400 bg-indigo-500/10 border-indigo-500/20"
      : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";

  // Collapsed Pill View
  if (isMinimized) {
    return (
      <button
        type="button"
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0f1015]/90 border border-white/15 text-zinc-300 shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl hover:border-indigo-500/40 hover:text-white transition-all duration-200 cursor-pointer group active:scale-95"
        title="Click to expand Focus Timer"
      >
        <span className="relative flex h-2 w-2">
          {timerRunning && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              timerRunning ? "bg-emerald-500" : "bg-amber-400"
            }`}
          />
        </span>
        <Timer className="w-3.5 h-3.5 text-indigo-400 group-hover:scale-110 transition-transform" />
        <span className="font-mono text-xs font-semibold tabular-nums text-white">
          {timeFormatted}
        </span>
      </button>
    );
  }

  // Expanded Floating Bar View
  return (
    <aside
      aria-label="Floating Focus Timer"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-3.5 px-4 py-2.5 rounded-2xl bg-[#0f1015]/90 border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-200 select-none group"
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
        className="flex flex-col cursor-pointer pr-1 hover:opacity-85 transition-opacity"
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

      {/* Secondary Controls: Reset, Open Workspace, Minimize */}
      <div className="flex items-center gap-0.5 pl-1 border-l border-white/10">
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
          <ArrowUpRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Minimize to Pill"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
