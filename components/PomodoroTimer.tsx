"use client";

import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCw } from "lucide-react";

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
  initialCourse = "General",
  onSessionComplete,
  onNotify,
  toLocalDateString,
}: PomodoroTimerProps) {
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [timerCourse, setTimerCourse] = useState(initialCourse);

  // Sync course if initialCourse changes and timer hasn't diverged
  useEffect(() => {
    if (initialCourse && !timerCourse) {
      setTimerCourse(initialCourse);
    }
  }, [initialCourse, timerCourse]);

  // Listen for global command palette trigger
  useEffect(() => {
    const handleToggle = () => {
      setTimerRunning((prev) => !prev);
    };
    window.addEventListener("toggle-pomodoro", handleToggle);
    return () => window.removeEventListener("toggle-pomodoro", handleToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("pomodoro-status-change", { detail: { running: timerRunning } }));
  }, [timerRunning]);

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
              const newSession: StudySessionLog = {
                id: "sess-" + Date.now(),
                course: timerCourse || "General",
                durationMinutes: 25,
                date: toLocalDateString(new Date()),
              };
              onSessionComplete(newSession);
              onNotify(
                "Focus Block Complete!",
                `Logged 25m for ${timerCourse || "General"}. Take a 5-minute break!`,
                "timer"
              );
            } else {
              onNotify(
                "Break Finished",
                "Ready to study? Time for your next focus session.",
                "timer"
              );
            }

            return nextMode === "focus" ? 25 * 60 : 5 * 60;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning, timerMode, timerCourse, onSessionComplete, onNotify, toLocalDateString]);

  const formatTimer = () => {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl space-y-2 shadow-sm">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--text-main)]">
          {timerMode === "focus" ? "🎯 Focus Session" : "☕ Short Break"}
        </span>
        <span className="font-mono text-indigo-400 text-sm font-bold">{formatTimer()}</span>
      </div>

      <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-1 rounded text-[11px] text-[var(--text-main)]">
        <span className="text-[#777] font-mono">Course:</span>
        <select
          value={timerCourse}
          onChange={(e) => setTimerCourse(e.target.value)}
          className="bg-transparent text-[var(--text-main)] outline-none cursor-pointer text-xs w-full font-semibold"
        >
          {courses.map((c) => (
            <option key={c} value={c} className="bg-[var(--bg-card)] text-[var(--text-main)]">
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-1 pt-1">
        <button
          onClick={() => setTimerRunning(!timerRunning)}
          className="flex-1 flex items-center justify-center gap-1.5 py-1 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[11px] text-[var(--text-main)] transition font-medium cursor-pointer"
        >
          {timerRunning ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
          <span>{timerRunning ? "Pause" : "Start"}</span>
        </button>
        <button
          onClick={() => {
            setTimerRunning(false);
            setTimerSeconds(timerMode === "focus" ? 25 * 60 : 5 * 60);
          }}
          className="p-1.5 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
          title="Reset Timer"
        >
          <RotateCw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
