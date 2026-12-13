"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Play, Pause, RotateCw, ArrowUpRight, Minus, Timer } from "lucide-react";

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
}: FloatingMiniTimerProps) {
  const [isMinimized, setIsMinimized] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  const modeBadgeStyle =
    timerMode === "focus"
      ? "text-indigo-300 bg-indigo-500/20 border-indigo-400/35"
      : "text-emerald-300 bg-emerald-500/20 border-emerald-400/35";

  // Collapsed Pill View: High-contrast Obsidian Liquid Glass Pill (readable over bright white PDF slides)
  if (isMinimized) {
    return createPortal(
      <button
        type="button"
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-6 right-6 z-[150] flex items-center gap-2 px-4 py-2 rounded-full bg-[#0d0e14]/92 backdrop-blur-2xl border border-white/15 text-white shadow-[0_12px_36px_rgba(0,0,0,0.75)] hover:border-indigo-400/50 hover:bg-[#13151e] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer group active:scale-95"
        title="Click to expand Focus Timer"
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {timerRunning && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                timerMode === "focus" ? "bg-indigo-400" : "bg-emerald-400"
              }`}
            />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              timerRunning
                ? timerMode === "focus"
                  ? "bg-indigo-400"
                  : "bg-emerald-400"
                : "bg-amber-400"
            }`}
          />
        </span>
        <Timer className="w-3.5 h-3.5 text-indigo-400 shrink-0 group-hover:scale-110 transition-transform" />
        <span className="font-mono text-xs font-bold tabular-nums tracking-tight text-white">
          {timeFormatted}
        </span>
      </button>,
      document.body
    );
  }

  // Expanded Floating Bar View: High-contrast Obsidian Liquid Glass Panel
  return createPortal(
    <aside
      aria-label="Floating Focus Timer"
      className="apple-liquid-glass fixed bottom-6 right-6 z-[150] flex items-center gap-3.5 px-4 py-2.5 rounded-2xl backdrop-blur-2xl border border-white/15 shadow-[0_16px_44px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-3 duration-200 select-none group"
    >
      {/* Play / Pause Toggle Button */}
      <button
        type="button"
        onClick={onToggleRunning}
        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer shadow-md active:scale-95 ${
          timerRunning
            ? "bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30 shadow-amber-500/20"
            : "bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-indigo-600/30 hover:scale-105"
        }`}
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
        className="flex flex-col cursor-pointer pr-1 hover:opacity-80 transition-opacity"
        title="Open Full Focus Timer Workspace"
      >
        <div className="flex items-center gap-2">
          <span className="text-xl font-mono font-medium tracking-tight text-white tabular-nums leading-none">
            {timeFormatted}
          </span>
          <span
            className={`text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-md border leading-none ${modeBadgeStyle}`}
          >
            {timerMode}
          </span>
        </div>
        <span className="text-[10px] text-zinc-400 font-medium truncate max-w-[120px] mt-1.5 leading-none">
          {timerCourse || "General Study"}
        </span>
      </div>

      {/* Secondary Controls: Reset, Open Workspace, Minimize */}
      <div className="flex items-center gap-1 pl-1.5 border-l border-white/10">
        <button
          type="button"
          onClick={onReset}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          title="Reset Timer"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWorkspace}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          title="Open Focus Workspace"
        >
          <ArrowUpRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          title="Minimize to Pill"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>,
    document.body
  );
}
