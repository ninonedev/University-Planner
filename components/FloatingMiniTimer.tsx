"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Play, Pause, RotateCw, ArrowUpRight, Timer } from "lucide-react";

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
  const [isOpen, setIsOpen] = useState(false);
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSlotEl(document.getElementById("header-timer-slot"));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen]);

  if (!slotEl) return null;

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  const isFocus = timerMode === "focus";

  // Consistent color pairing for dot and icon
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

  const modeBadgeStyle = isFocus
    ? "text-sky-300 bg-sky-500/15 border-sky-400/35"
    : "text-emerald-300 bg-emerald-500/15 border-emerald-400/35";

  return createPortal(
    <div ref={containerRef} className="relative flex items-center select-none">
      {/* Compact Header Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`h-7 flex items-center gap-1.5 px-2.5 rounded-xl text-xs border transition-[transform,border-color,background-color,box-shadow,color] duration-150 cursor-pointer active:scale-95 ${
          isOpen
            ? "apple-liquid-glass-active border-sky-400/40 text-white"
            : "apple-liquid-pill border-white/10 hover:border-white/25 text-zinc-100"
        }`}
        title="Focus Timer controls"
      >
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {timerRunning && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusDotClass}`}
            />
          )}
          <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${statusDotClass}`} />
        </span>
        <Timer className={`w-3.5 h-3.5 shrink-0 ${iconColorClass}`} />
        <span className="font-semibold tabular-nums tracking-tight leading-none">
          {timeFormatted}
        </span>
      </button>

      {/* Dropdown Popover Controls */}
      {isOpen && (
        <div
          style={{ transformOrigin: "top left" }}
          className="absolute top-full left-0 mt-2 w-60 rounded-2xl apple-liquid-panel border border-white/[0.08] p-3 shadow-[0_20px_54px_rgba(0,0,0,0.88)] z-[160] motion-pop-origin overflow-hidden"
        >
          <div
            className={`pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent ${
              !timerRunning
                ? "via-amber-400/60"
                : isFocus
                  ? "via-sky-400/70"
                  : "via-emerald-400/70"
            } to-transparent`}
          />

          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="min-w-0">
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
              <div className="text-[10px] text-zinc-400 font-medium truncate mt-1">
                {timerCourse || "General Study"}
              </div>
            </div>
            <span className="text-[10px] text-zinc-500 font-medium shrink-0">
              {timerRunning ? "Running" : "Paused"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 pt-2.5">
            <button
              type="button"
              onClick={onToggleRunning}
              className={`flex-1 h-8 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer active:scale-95 ${
                timerRunning
                  ? "bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30"
                  : "bg-sky-500/20 text-sky-100 border border-sky-400/45 hover:bg-sky-500/30"
              }`}
            >
              {timerRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onReset}
              className="h-8 w-8 rounded-xl flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-zinc-300 hover:text-white transition cursor-pointer active:scale-95 shrink-0"
              title="Reset Timer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenWorkspace();
              }}
              className="h-8 w-8 rounded-xl flex items-center justify-center bg-white/[0.05] hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/35 text-zinc-300 hover:text-sky-200 transition cursor-pointer active:scale-95 shrink-0"
              title="Open Focus Timer Workspace"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>,
    slotEl
  );
}
