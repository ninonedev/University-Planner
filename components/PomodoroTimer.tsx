"use client";

import React, { useEffect, useRef, useState } from "react";
import { useGlidingIndicator } from "@/lib/motion";
import { Play, Pause, RotateCw, Settings, BookOpen, ChevronDown, Check, X } from "lucide-react";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";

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
  const [courseMenuOpen, setCourseMenuOpen] = useState(false);
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() => getSavedCourseColors());

  useEffect(() => {
    const syncColors = (e?: any) => {
      if (e?.detail?.colors) {
        setCourseColors(e.detail.colors);
      } else {
        setCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("focus", syncColors);
    window.addEventListener("storage", syncColors);
    window.addEventListener("uni_planner_color_change" as any, syncColors);
    return () => {
      window.removeEventListener("focus", syncColors);
      window.removeEventListener("storage", syncColors);
      window.removeEventListener("uni_planner_color_change" as any, syncColors);
    };
  }, []);
  const courseMenuRef = useRef<HTMLDivElement | null>(null);

  const {
    containerRef: modeDockRef,
    setItemRef: setModeItemRef,
    rect: modePillRect,
  } = useGlidingIndicator<"focus" | "break">(timerMode, [focusMins, breakMins]);

  useEffect(() => {
    if (!courseMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (courseMenuRef.current && !courseMenuRef.current.contains(e.target as Node)) {
        setCourseMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCourseMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [courseMenuOpen]);

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  const courseOptions = [
    "General Study",
    ...courses.filter((c) => c.trim().toLowerCase() !== "general study"),
  ];

  return (
    <div className="w-full flex flex-col items-center select-none py-2 space-y-6">
      {/* Top Segmented Mode Selector & Settings Toggle */}
      <div className="flex items-center gap-2">
        <div
          ref={modeDockRef as React.RefObject<HTMLDivElement>}
          className="apple-liquid-glass relative inline-flex p-1 rounded-2xl border border-white/10 backdrop-blur-md shadow-inner"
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
                ? "text-sky-300"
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
          className={`p-2 rounded-xl border transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer ${
            showSettings
              ? "apple-liquid-glass-active text-white border-white/20 shadow-md"
              : "apple-liquid-glass text-zinc-400 hover:text-white"
          }`}
          title="Timer Preferences"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Settings Drawer */}
      {showSettings && (
        <div className="w-full max-w-sm p-4 rounded-3xl apple-liquid-panel border border-white/15 motion-pop-origin space-y-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold block">
                Focus Duration
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[20, 25, 30, 45, 50, 60, 90].map((m) => {
                  const active = focusMins === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onDurationsChange(m, breakMins)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] tabular-nums font-semibold border transition cursor-pointer ${
                        active
                          ? "apple-liquid-glass-active border-sky-400/40 text-sky-200"
                          : "apple-liquid-pill text-zinc-400 hover:text-white"
                      }`}
                    >
                      {m}m
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold block">
                Break Duration
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[3, 5, 10, 15].map((m) => {
                  const active = breakMins === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onDurationsChange(focusMins, m)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] tabular-nums font-semibold border transition cursor-pointer ${
                        active
                          ? "apple-liquid-glass-active border-emerald-400/40 text-emerald-200"
                          : "apple-liquid-pill text-zinc-400 hover:text-white"
                      }`}
                    >
                      {m}m
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Countdown Display */}
      <div className="flex flex-col items-center">
        <div className="text-6xl sm:text-7xl font-light tracking-tight text-white tabular-nums drop-shadow-md select-none">
          {timeFormatted}
        </div>
        <div className="text-[10px] tabular-nums tracking-wider uppercase text-zinc-400 mt-2 flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              timerRunning
                ? timerMode === "focus"
                  ? "bg-sky-400 animate-pulse shadow-[0_0_8px_rgba(56,189,248,0.8)]"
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
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer shadow-lg active:scale-95 ${
            timerRunning
              ? "bg-amber-500/20 text-white border border-white/25 hover:bg-amber-500/30 shadow-amber-500/20"
              : "bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 hover:text-white font-semibold shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] hover:scale-105"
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

      {/* Integrated Liquid Glass Course Tag Selector */}
      <div ref={courseMenuRef} className="relative w-full max-w-xs">
        <button
          type="button"
          onClick={() => setCourseMenuOpen((prev) => !prev)}
          aria-expanded={courseMenuOpen}
          aria-haspopup="listbox"
          className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl text-xs font-medium transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.99] ${
            courseMenuOpen
              ? "apple-liquid-glass-active text-white border-white/20"
              : "apple-liquid-glass text-zinc-200 hover:text-white"
          }`}
          title="Tag study session to a course"
        >
          <span className="flex items-center gap-2 min-w-0">
            {(() => {
              const isGeneral =
                !timerCourse || timerCourse.trim().toLowerCase() === "general study";
              if (isGeneral) {
                return <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
              }
              const theme = getThemeForCourse(timerCourse, courseColors);
              return (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: theme.dotHex }}
                />
              );
            })()}
            <span className="truncate">{timerCourse}</span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
              courseMenuOpen ? "rotate-180 text-sky-300" : ""
            }`}
          />
        </button>

        {courseMenuOpen && (
          <div
            role="listbox"
            style={{ transformOrigin: "top center" }}
            className="apple-liquid-panel motion-pop-origin absolute left-0 right-0 top-full mt-2 p-1.5 rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50 max-h-56 overflow-y-auto custom-scrollbar space-y-1"
          >
            {courseOptions.map((courseName) => {
              const isSelected = courseName === timerCourse;
              return (
                <button
                  key={courseName}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onCourseChange(courseName);
                    setCourseMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[11px] text-xs text-left transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer ${
                    isSelected
                      ? "apple-liquid-glass-active text-white font-semibold"
                      : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {courseName.trim().toLowerCase() === "general study" ? (
                      <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getThemeForCourse(courseName, courseColors).dotHex }}
                      />
                    )}
                    <span className="truncate">{courseName}</span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
