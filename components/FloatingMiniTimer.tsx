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

  const isFocus = timerMode === "focus";

  const modeBadgeStyle = isFocus
    ? "text-sky-300 bg-sky-500/15 border-sky-400/35"
    : "text-emerald-300 bg-emerald-500/15 border-emerald-400/35";

  // Match dot and icon color consistently to the current state
  const statusDotClass = !timerRunning
    ? "bg-amber-400"
    : isFocus
      ? "bg-sky-400"
      : "bg-emerald-400";

  const iconColorClass = !timerRunning
    ? "text-amber-300"
    : isFocus
      ? "text-sky-300"
      : "text-emerald-300";

  // Collapsed Pill View: Bottom-Left corner (clear of header lines and AI chat)
  if (isMinimized) {
    return createPortal(
      <button
        type="button"
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-5 left-5 z-[150] flex items-center gap-2 px-3.5 py-1.5 rounded-full apple-liquid-panel border border-white/15 text-white shadow-[0_12px_32px_rgba(0,0,0,0.75)] hover:border-sky-400/40 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer group active:scale-95 select-none"
        title="Click to expand Focus Timer"
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {timerRunning && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusDotClass}`}
            />
          )}
          <span className={`relative inline-flex rounded-full h-2 w-2 ${statusDotClass}`} />
        </span>
        <Timer
          className={`w-3.5 h-3.5 shrink-0 transition-transform group-hover:scale-110 ${iconColorClass}`}
        />
        <span className="text-xs font-bold tabular-nums tracking-tight text-white">
          {timeFormatted}
        </span>
      </button>,
      document.body
    );
  }

  // Expanded Floating Bar View: Anchored Bottom-Left
  return createPortal(
    <aside
      aria-label="Floating Focus Timer"
      style={{ transformOrigin: "bottom left" }}
      className="fixed bottom-5 left-5 z-[150] flex items-center gap-3 px-3.5 py-2 rounded-2xl apple-liquid-panel border border-white/15 shadow-[0_20px_54px_rgba(0,0,0,0.85)] motion-pop-origin select-none overflow-hidden"
    >
      {/* Subtle Top Specular Rim */}
      <div
        className={`pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent ${
          !timerRunning
            ? "via-amber-400/60"
            : isFocus
              ? "via-sky-400/70"
              : "via-emerald-400/70"
        } to-transparent`}
      />

      {/* Play / Pause Toggle */}
      <button
        type="button"
        onClick={onToggleRunning}
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95 shrink-0 ${
          timerRunning
            ? "bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30"
            : "bg-sky-500/20 text-sky-200 border border-sky-400/45 hover:bg-sky-500/30 shadow-[0_0_16px_rgba(56,189,248,0.22)]"
        }`}
        title={timerRunning ? "Pause" : "Resume"}
      >
        {timerRunning ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        )}
      </button>

      {/* Time Display & Mode / Course Label */}
      <div
        onClick={onOpenWorkspace}
        className="flex flex-col cursor-pointer pr-1 hover:opacity-85 transition-opacity"
        title="Open Full Focus Timer Workspace"
      >
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tracking-tight text-white tabular-nums leading-none">
            {timeFormatted}
          </span>
          <span
            className={`text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-md border leading-none ${modeBadgeStyle}`}
          >
            {timerMode}
          </span>
        </div>
        <span className="text-[10px] text-zinc-400 font-medium truncate max-w-[140px] mt-1 leading-none">
          {timerCourse || "General Study"}
        </span>
      </div>

      {/* Secondary Controls */}
      <div className="flex items-center gap-1 pl-2 border-l border-white/10">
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
          className="p-1.5 text-zinc-400 hover:text-sky-200 hover:bg-sky-500/15 rounded-xl transition-colors cursor-pointer"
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
