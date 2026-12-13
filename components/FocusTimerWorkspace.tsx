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
    <div className="max-w-4xl w-full mx-auto py-4 space-y-6 select-none animate-in fade-in duration-200">
      {/* Workspace Header */}
      <div className="apple-liquid-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl relative overflow-hidden shadow-2xl">
        <div className="absolute -right-12 -top-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-1 relative">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.25)]">
              <Clock className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-white tracking-tight">Focus Timer & Deep Work</h2>
          </div>
          <p className="text-xs text-zinc-400 pl-10">
            Structure deliberate study blocks, tag by lecture, and automatically log focus analytics.
          </p>
        </div>

        <div className="flex items-center gap-3 relative self-start sm:self-auto">
          <div className="lg-tilt-card flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl apple-liquid-glass text-indigo-300 text-xs font-semibold shadow-sm">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>{todayFocusMinutes}m Focused Today</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Centered Timer + Companion Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pomodoro Core Engine */}
        <div className="apple-liquid-panel lg:col-span-7 flex flex-col items-center justify-center p-8 rounded-3xl relative overflow-hidden shadow-2xl">
          <div className="absolute -left-12 -top-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="w-full relative">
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
            <div className="lg-tilt-card apple-liquid-glass p-4 rounded-3xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono block">
                Today's Blocks
              </span>
              <span className="text-2xl font-bold font-mono tracking-tight text-white mt-1 block">
                {todaySessions.length}
              </span>
            </div>
            <div className="lg-tilt-card apple-liquid-glass p-4 rounded-3xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono block">
                Total Logged
              </span>
              <span className="text-2xl font-bold font-mono tracking-tight text-white mt-1 block">
                {totalSessionsCount}
              </span>
            </div>
          </div>

          <div className="apple-liquid-panel p-5 rounded-3xl space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <History className="w-3.5 h-3.5 text-indigo-400" /> Recent Sessions
              </span>
              <span className="text-[10px] text-zinc-400 font-mono">{studySessions.length} logged</span>
            </div>

            <div className="max-h-52 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {studySessions.length === 0 ? (
                <div className="lg-tilt-card text-[11px] text-zinc-400 py-6 text-center apple-liquid-glass rounded-2xl">
                  No sessions recorded yet today. Complete a focus interval to log your activity.
                </div>
              ) : (
                studySessions.slice(0, 10).map((session) => (
                  <div
                    key={session.id}
                    className="lg-tilt-card flex items-center justify-between p-2.5 rounded-2xl apple-liquid-glass text-xs hover:border-white/20 transition-all duration-150"
                  >
                    <span className="font-semibold truncate max-w-[170px] text-zinc-200" title={session.course}>
                      {session.course}
                    </span>
                    <span className="font-mono text-indigo-300 font-bold text-[11px] px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-400/20">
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
