"use client";

import React, { useState, useEffect, useRef } from "react";
import { Play, X, Pause, RotateCw, Settings, BookOpen, ChevronDown } from "lucide-react";

interface StudySessionLog {
  id: string;
  course: string;
  durationMinutes: number;
  date: string;
}

interface PomodoroTimerProps {
  courses: string[];
  initialCourse?: string;
  onSessionComplete: (session: StudySessionLog) => void;
  onNotify: (title: string, message: string, type: "timer") => void;
  toLocalDateString: (date: Date) => string;
}

export default function PomodoroTimer({
  courses,
  initialCourse = "General Study",
  onSessionComplete,
  onNotify,
  toLocalDateString,
}: PomodoroTimerProps) {
  const [focusMins, setFocusMins] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_planner_pomodoro_focus");
      return saved ? parseInt(saved, 10) || 25 : 25;
    }
    return 25;
  });

  const [breakMins, setBreakMins] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_planner_pomodoro_break");
      return saved ? parseInt(saved, 10) || 5 : 5;
    }
    return 5;
  });

  const [showSettings, setShowSettings] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [timerSeconds, setTimerSeconds] = useState(focusMins * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerCourse, setTimerCourse] = useState(initialCourse || "General Study");

  const focusMinsRef = useRef(focusMins);
  const breakMinsRef = useRef(breakMins);
  focusMinsRef.current = focusMins;
  breakMinsRef.current = breakMins;

  const saveDurations = (newFocus: number, newBreak: number) => {
    setFocusMins(newFocus);
    setBreakMins(newBreak);
    try {
      localStorage.setItem("uni_planner_pomodoro_focus", String(newFocus));
      localStorage.setItem("uni_planner_pomodoro_break", String(newBreak));
    } catch {}

    if (!timerRunning) {
      setTimerSeconds(timerMode === "focus" ? newFocus * 60 : newBreak * 60);
    }
  };

  useEffect(() => {
    if (initialCourse && (!timerCourse || timerCourse === "General")) {
      setTimerCourse(initialCourse);
    }
  }, [initialCourse]);

  useEffect(() => {
    const handleToggle = () => {
      setTimerRunning((prev) => !prev);
    };
    window.addEventListener("toggle-pomodoro", handleToggle);
    return () => window.removeEventListener("toggle-pomodoro", handleToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("pomodoro-status-change", { detail: { running: timerRunning } })
    );
  }, [timerRunning]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            if (timerMode === "focus") {
              const session: StudySessionLog = {
                id: `session-${Date.now()}`,
                course: timerCourse,
                durationMinutes: focusMinsRef.current,
                date: toLocalDateString(new Date()),
              };
              onSessionComplete(session);
              onNotify(
                "Focus Session Completed",
                `Logged ${focusMinsRef.current}m for ${timerCourse}. Take a break.`,
                "timer"
              );
              setTimerMode("break");
              return breakMinsRef.current * 60;
            } else {
              setTimerMode("focus");
              onNotify(
                "Break Finished",
                "Ready to resume focus session.",
                "timer"
              );
              return focusMinsRef.current * 60;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning, timerMode, timerCourse, onSessionComplete, onNotify, toLocalDateString]);

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerSeconds(timerMode === "focus" ? focusMins * 60 : breakMins * 60);
  };

  const switchMode = (mode: "focus" | "break") => {
    setTimerRunning(false);
    setTimerMode(mode);
    setTimerSeconds(mode === "focus" ? focusMins * 60 : breakMins * 60);
  };

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const timeFormatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <div className="w-full flex flex-col items-center select-none py-2 space-y-6">
      {/* Top Segmented Mode Selector & Settings Toggle */}
      <div className="flex items-center gap-2">
        <div className="inline-flex p-1 rounded-full bg-white/[0.04] border border-white/[0.07] backdrop-blur-md">
          <button
            type="button"
            onClick={() => switchMode("focus")}
            className={`px-4 py-1.5 text-xs font-medium rounded-full transition-all duration-200 cursor-pointer ${
              timerMode === "focus"
                ? "bg-indigo-500/20 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.2)] border border-indigo-400/30"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Focus ({focusMins}m)
          </button>
          <button
            type="button"
            onClick={() => switchMode("break")}
            className={`px-4 py-1.5 text-xs font-medium rounded-full transition-all duration-200 cursor-pointer ${
              timerMode === "break"
                ? "bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.2)] border border-emerald-400/30"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Break ({breakMins}m)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={`p-2 rounded-full border transition-all duration-150 cursor-pointer ${
            showSettings
              ? "bg-white/10 text-white border-white/20 shadow-sm"
              : "bg-white/[0.03] border-white/[0.07] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]"
          }`}
          title="Timer Preferences"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Seamless Frosted Settings Drawer */}
      {showSettings && (
        <div className="w-full max-w-sm p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl animate-in fade-in slide-in-from-top-1 duration-200 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
            <span className="text-xs font-semibold text-[var(--text-main)] tracking-normal">
              Timer Intervals
            </span>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="flex items-center justify-center w-5 h-5 rounded-md text-white/40 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Close settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] text-[var(--text-muted)] font-medium">Focus Duration</label>
              <div className="relative">
                <select
                  value={focusMins}
                  onChange={(e) => saveDurations(parseInt(e.target.value, 10), breakMins)}
                  className="w-full appearance-none bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] focus:border-indigo-400/50 rounded-xl px-3 py-2 pr-7 text-xs text-[var(--text-main)] outline-none transition cursor-pointer"
                >
                  <option value={20} className="bg-[#14141a] text-white">20 minutes</option>
                  <option value={25} className="bg-[#14141a] text-white">25 minutes</option>
                  <option value={30} className="bg-[#14141a] text-white">30 minutes</option>
                  <option value={45} className="bg-[#14141a] text-white">45 minutes</option>
                  <option value={50} className="bg-[#14141a] text-white">50 minutes</option>
                  <option value={60} className="bg-[#14141a] text-white">60 minutes</option>
                  <option value={90} className="bg-[#14141a] text-white">90 minutes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] text-[var(--text-muted)] font-medium">Break Duration</label>
              <div className="relative">
                <select
                  value={breakMins}
                  onChange={(e) => saveDurations(focusMins, parseInt(e.target.value, 10))}
                  className="w-full appearance-none bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] focus:border-emerald-400/50 rounded-xl px-3 py-2 pr-7 text-xs text-[var(--text-main)] outline-none transition cursor-pointer"
                >
                  <option value={3} className="bg-[#14141a] text-white">3 minutes</option>
                  <option value={5} className="bg-[#14141a] text-white">5 minutes</option>
                  <option value={10} className="bg-[#14141a] text-white">10 minutes</option>
                  <option value={15} className="bg-[#14141a] text-white">15 minutes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Countdown Display */}
      <div className="flex flex-col items-center">
        <div className="text-6xl sm:text-7xl font-light tracking-tight font-mono text-[var(--text-main)] tabular-nums drop-shadow-sm select-none">
          {timeFormatted}
        </div>
        <div className="text-[10px] font-mono tracking-widest uppercase text-[var(--text-muted)] mt-2">
          {timerRunning ? (timerMode === "focus" ? "Focusing" : "Break") : "Paused"}
        </div>
      </div>

      {/* Primary Actions: Play / Pause & Reset */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setTimerRunning(!timerRunning)}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shadow-lg active:scale-95 ${
            timerRunning
              ? "bg-amber-500/15 text-amber-300 border border-amber-400/30 hover:bg-amber-500/25 shadow-amber-500/10"
              : "bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-105 shadow-indigo-600/30"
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
          onClick={resetTimer}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.08] border border-white/[0.06] transition cursor-pointer active:scale-95"
          title="Reset timer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      {/* Course Tag Selector Pill */}
      <div className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.07] hover:border-white/15 transition text-xs max-w-sm">
        <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
        <select
          value={timerCourse}
          onChange={(e) => setTimerCourse(e.target.value)}
          className="bg-transparent text-[var(--text-muted)] hover:text-[var(--text-main)] outline-none cursor-pointer text-xs truncate pr-4 font-medium appearance-none"
          title="Tag study session to a course"
        >
          <option value="General Study" className="bg-[#121218] text-white">
            General Study
          </option>
          {courses.map((courseName) => (
            <option
              key={courseName}
              value={courseName}
              className="bg-[#121218] text-white"
            >
              {courseName}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3 h-3 text-white/30 absolute right-3 pointer-events-none" />
      </div>
    </div>
  );
}
