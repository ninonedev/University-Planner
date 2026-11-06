"use client";

import React from "react";
import { Clock, Flame, History } from "lucide-react";
import PomodoroTimer from "@/components/PomodoroTimer";

interface StudySessionLog {
  id: string;
  course: string;
  durationMinutes: number;
  date: string;
}

interface FocusTimerWorkspaceProps {
  courses: string[];
  studySessions: StudySessionLog[];
  toLocalDateString: (date: Date) => string;
  // Timer State passed from root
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

export default function FocusTimerWorkspace({
  courses,
  studySessions = [],
  toLocalDateString,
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
}: FocusTimerWorkspaceProps) {
  const todayStr = toLocalDateString(new Date());
  const todaySessions = studySessions.filter((s) => s.date === todayStr);
  const todayFocusMinutes = todaySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
  const totalSessionsCount = studySessions.length;

  return (
    <div className="max-w-4xl w-full mx-auto py-4 space-y-6 select-none">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-[var(--text-main)]">Focus Timer & Deep Work</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Structure deliberate study blocks, tag by lecture, and automatically log focus analytics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>{todayFocusMinutes}m Focused Today</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Centered Timer + Companion Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pomodoro Core Engine */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center p-8 rounded-3xl liquid-glass-panel relative overflow-hidden">
          <div className="w-full">
            <PomodoroTimer
              courses={courses}
              timerCourse={timerCourse}
              onCourseChange={onCourseChange}
              timerMode={timerMode}
              onModeChange={onModeChange}
              timerRunning={timerRunning}
              onToggleRunning={onToggleRunning}
              timerSeconds={timerSeconds}
              onReset={onReset}
              focusMins={focusMins}
              breakMins={breakMins}
              onDurationsChange={onDurationsChange}
            />
          </div>
        </div>

        {/* Right Column: Focus Insights & Session Log */}
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">Today's Blocks</span>
              <span className="text-2xl font-bold text-[var(--text-main)] mt-1 block">{todaySessions.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">Total Logged</span>
              <span className="text-2xl font-bold text-[var(--text-main)] mt-1 block">{totalSessionsCount}</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
              <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-indigo-400" /> Recent Sessions
              </span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono">{studySessions.length} logged</span>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
              {studySessions.length === 0 ? (
                <div className="text-[11px] text-[var(--text-muted)] py-4 text-center">
                  No sessions recorded yet today.
                </div>
              ) : (
                studySessions.slice(0, 10).map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[var(--bg-surface)] text-xs border border-[var(--border-color)]"
                  >
                    <span className="font-medium truncate max-w-[170px] text-[var(--text-main)]">
                      {session.course}
                    </span>
                    <span className="font-mono text-indigo-400 font-semibold text-[11px]">
                      +{session.durationMinutes}m
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
