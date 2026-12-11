"use client";

import React, { useState } from "react";
import { useGlidingIndicator } from "@/lib/motion";
import { Play, Pause, RotateCw, Settings, BookOpen, ChevronDown, X } from "lucide-react";

export interface PomodoroTimerProps {
  courses: string[];
  timerCourse: string;
  onCourseChange: (course: string) => void;
  timerMode: "focus" | "break";
  onModeChange: (mode: "focus" | "break") => void;
  timerRunning: boolean;
  onToggleRunning: () => void;
  timerSeconds: number;
  onReset: () => void;
  focusMins: number;
  breakMins: number;
  onDurationsChange: (focus: number, breakM: number) => void;
}

export default function PomodoroTimer({
  courses,
  timerCourse,
  onCourseChange,
  timerMode,
  onModeChange,
  timerRunning,
  onToggleRunning,
  timerSeconds,
  onReset,
  focusMins,
  breakMins,
  onDurationsChange,
}: PomodoroTimerProps) {
  const [showSettings, setShowSettings] = useState(false);
  const {
    containerRef: modeDockRef,
    setItemRef: setModeItemRef,
    rect: modePillRect,
  } = useGlidingIndicator<"focus" | "break">(timerMode, [focusMins, breakMins]);

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  return (
    <div className="w-full flex flex-col items-center select-none py-2 space-y-6">
      {/* Top Segmented Mode Selector & Settings Toggle */}
      <div className="flex items-center gap-2">
        <div
          ref={modeDockRef as React.RefObject<HTMLDivElement>}
          className="relative inline-flex p-1 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md shadow-inner"
        >
          {modePillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${modePillRect.left}px, ${modePillRect.top}px, 0)`,
                width: `${modePillRect.width}px`,
                height: `${modePillRect.height}px`,
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-xl apple-liquid-glass-active shadow-md z-0 will-change-transform"
            />
          )}
          <button
            ref={setModeItemRef("focus")}
            type="button"
            onClick={() => onModeChange("focus")}
            className={`relative z-10 px-4 py-1.5 text-xs font-semibold rounded-xl transition-colors duration-200 cursor-pointer ${
              timerMode === "focus"
                ? "text-indigo-300"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Focus ({focusMins}m)
          </button>
          <button
            ref={setModeItemRef("break")}
            type="button"
            onClick={() => onModeChange("break")}
            className={`relative z-10 px-4 py-1.5 text-xs font-semibold rounded-xl transition-colors duration-200 cursor-pointer ${
              timerMode === "break"
                ? "text-emerald-300"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Break ({breakMins}m)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={`p-2 rounded-xl border transition-all duration-200 cursor-pointer ${
            showSettings
              ? "apple-liquid-glass-active text-white border-white/20 shadow-md"
              : "apple-liquid-glass text-zinc-400 hover:text-white"
          }`}
          title="Timer Preferences"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Seamless Frosted Settings Drawer */}
      {showSettings && (
        <div className="w-full max-w-sm p-4 rounded-3xl apple-liquid-panel animate-in fade-in slide-in-from-top-1 duration-200 space-y-3.5 shadow-2xl">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
            <span className="text-xs font-bold text-white tracking-tight">
              Timer Intervals
            </span>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="flex items-center justify-center w-6 h-6 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Close settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
                Focus Duration
              </label>
              <div className="relative">
                <select
                  value={focusMins}
                  onChange={(e) => onDurationsChange(parseInt(e.target.value, 10), breakMins)}
                  className="w-full appearance-none apple-liquid-pill rounded-xl px-3 py-2 pr-7 text-xs text-white bg-[#121217] outline-none transition cursor-pointer focus:border-indigo-400/50"
                >
                  <option value={20} className="bg-[#14141a] text-white">20 minutes</option>
                  <option value={25} className="bg-[#14141a] text-white">25 minutes</option>
                  <option value={30} className="bg-[#14141a] text-white">30 minutes</option>
                  <option value={45} className="bg-[#14141a] text-white">45 minutes</option>
                  <option value={50} className="bg-[#14141a] text-white">50 minutes</option>
                  <option value={60} className="bg-[#14141a] text-white">60 minutes</option>
                  <option value={90} className="bg-[#14141a] text-white">90 minutes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
                Break Duration
              </label>
              <div className="relative">
                <select
                  value={breakMins}
                  onChange={(e) => onDurationsChange(focusMins, parseInt(e.target.value, 10))}
                  className="w-full appearance-none apple-liquid-pill rounded-xl px-3 py-2 pr-7 text-xs text-white bg-[#121217] outline-none transition cursor-pointer focus:border-emerald-400/50"
                >
                  <option value={3} className="bg-[#14141a] text-white">3 minutes</option>
                  <option value={5} className="bg-[#14141a] text-white">5 minutes</option>
                  <option value={10} className="bg-[#14141a] text-white">10 minutes</option>
                  <option value={15} className="bg-[#14141a] text-white">15 minutes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Countdown Display */}
      <div className="flex flex-col items-center">
        <div className="text-6xl sm:text-7xl font-light tracking-tight font-mono text-white tabular-nums drop-shadow-md select-none">
          {timeFormatted}
        </div>
        <div className="text-[10px] font-mono tracking-widest uppercase text-zinc-400 mt-2 flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              timerRunning
                ? timerMode === "focus"
                  ? "bg-indigo-400 animate-pulse shadow-[0_0_8px_rgba(129,140,248,0.8)]"
                  : "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                : "bg-zinc-600"
            }`}
          />
          {timerRunning ? (timerMode === "focus" ? "Deep Focus Session" : "Rest & Recharge") : "Paused"}
        </div>
      </div>

      {/* Primary Actions: Play / Pause & Reset */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleRunning}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shadow-lg active:scale-95 ${
            timerRunning
              ? "bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30 shadow-amber-500/20"
              : "bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-indigo-600/30 hover:scale-105"
          }`}
          title={timerRunning ? "Pause" : "Start"}
        >
          {timerRunning ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-400 hover:text-white apple-liquid-glass transition cursor-pointer active:scale-95"
          title="Reset timer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      {/* Course Tag Selector Pill */}
      <div className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-2xl apple-liquid-glass text-xs max-w-sm">
        <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
        <select
          value={timerCourse}
          onChange={(e) => onCourseChange(e.target.value)}
          className="bg-transparent text-zinc-300 hover:text-white outline-none cursor-pointer text-xs truncate pr-5 font-medium appearance-none"
          title="Tag study session to a course"
        >
          <option value="General Study" className="bg-[#121218] text-white">
            General Study
          </option>
          {courses.filter((c) => c.trim().toLowerCase() !== "general study").map((courseName) => (
            <option
              key={courseName}
              value={courseName}
              className="bg-[#121218] text-white"
            >
              {courseName}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3 h-3 text-zinc-400 absolute right-3 pointer-events-none" />
      </div>
    </div>
  );
}
