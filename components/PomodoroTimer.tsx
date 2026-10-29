"use client";

import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, RotateCw, Settings, Check, BookOpen } from "lucide-react";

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
  // Configurable durations (in minutes)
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

  // Keep state refs for interval tick
  const focusMinsRef = useRef(focusMins);
  const breakMinsRef = useRef(breakMins);
  focusMinsRef.current = focusMins;
  breakMinsRef.current = breakMins;

  // Persist duration settings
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

  // Sync course if initialCourse updates
  useEffect(() => {
    if (initialCourse && (!timerCourse || timerCourse === "General")) {
      setTimerCourse(initialCourse);
    }
  }, [initialCourse]);

  // Global command palette toggle listener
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

  // Timer interval countdown
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            const nextMode = timerMode === "focus" ? "break" : "focus";
            setTimerMode(nextMode);

            if (nextMode === "break") {
              const completedMins = focusMinsRef.current;
              const newSession: StudySessionLog = {
                id: "sess-" + Date.now(),
                course: timerCourse || "General Study",
                durationMinutes: completedMins,
                date: toLocalDateString(new Date()),
              };
              onSessionComplete(newSession);
              onNotify(
                "Focus Block Complete!",
                `Logged ${completedMins}m for ${timerCourse || "General Study"}. Take a ${breakMinsRef.current}-minute break!`,
                "timer"
              );
              return breakMinsRef.current * 60;
            } else {
              onNotify(
                "Break Finished",
                "Ready to resume? Time for your next focus session.",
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

  const formatTimer = () => {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl space-y-2.5 shadow-sm">
      {/* Header & Modes */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => switchMode("focus")}
            className={`px-2 py-0.5 text-xs font-semibold rounded-md transition ${
              timerMode === "focus"
                ? "bg-indigo-500/15 text-indigo-400 border border-indigo-500/30"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            🎯 Focus ({focusMins}m)
          </button>
          <button
            onClick={() => switchMode("break")}
            className={`px-2 py-0.5 text-xs font-semibold rounded-md transition ${
              timerMode === "break"
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            ☕ Break ({breakMins}m)
          </button>
        </div>

        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`p-1 rounded text-[#777] hover:text-[var(--text-main)] transition ${
            showSettings ? "text-amber-400" : ""
          }`}
          title="Timer Interval Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Interval Customization Flyout */}
      {showSettings && (
        <div className="p-2.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-xs space-y-2 animate-in fade-in duration-150">
          <span className="font-mono text-[10px] text-[#888] uppercase tracking-wider block">
            Timer Preferences
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[#777] block mb-0.5">Focus Block</label>
              <select
                value={focusMins}
                onChange={(e) => saveDurations(parseInt(e.target.value, 10), breakMins)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded px-2 py-1 text-xs text-[var(--text-main)] outline-none"
              >
                <option value={20}>20 mins</option>
                <option value={25}>25 mins (Classic)</option>
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={50}>50 mins (Deep Work)</option>
                <option value={60}>60 mins</option>
                <option value={90}>90 mins</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-[#777] block mb-0.5">Short Break</label>
              <select
                value={breakMins}
                onChange={(e) => saveDurations(focusMins, parseInt(e.target.value, 10))}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded px-2 py-1 text-xs text-[var(--text-main)] outline-none"
              >
                <option value={3}>3 mins</option>
                <option value={5}>5 mins (Classic)</option>
                <option value={10}>10 mins</option>
                <option value={15}>15 mins</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Timer Display & Play/Pause Controls */}
      <div className="flex items-center justify-between bg-[var(--bg-card)] border border-[var(--border-color)] px-3 py-1.5 rounded-lg">
        <span className="font-mono text-xl font-bold text-indigo-400 tracking-wider">
          {formatTimer()}
        </span>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setTimerRunning(!timerRunning)}
            className={`p-1.5 rounded-md transition ${
              timerRunning
                ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30"
                : "bg-indigo-600 text-white hover:bg-indigo-500"
            }`}
            title={timerRunning ? "Pause (⌘7)" : "Start (⌘7)"}
          >
            {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            onClick={resetTimer}
            className="p-1.5 rounded-md text-[#777] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition"
            title="Reset interval"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Enrolled Timetable Subject Linking */}
      <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] px-2.5 py-1.5 rounded-lg text-xs">
        <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <select
          value={timerCourse}
          onChange={(e) => setTimerCourse(e.target.value)}
          className="bg-transparent text-[var(--text-main)] outline-none cursor-pointer text-xs w-full font-medium truncate"
          title="Attach study time to an enrolled timetable subject"
        >
          <option value="General Study" className="bg-[#18181b] text-zinc-300">
            📚 General Study
          </option>
          {courses.map((courseName) => (
            <option
              key={courseName}
              value={courseName}
              className="bg-[#18181b] text-[var(--text-main)]"
            >
              {courseName}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
