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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-1 pb-1">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white tracking-tight">Focus Timer</h2>
          <p className="text-xs text-zinc-400">
            Deliberate study intervals tagged by lecture and logged to your analytics.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div className="lg-tilt-card flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl apple-liquid-glass text-zinc-200 text-xs font-semibold tabular-nums">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
            <span>{todayFocusMinutes}m focused today</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Centered Timer + Companion Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pomodoro Core Engine */}
        <div className="lg-tilt-card apple-liquid-glass lg:col-span-7 flex flex-col items-center justify-center p-8 rounded-3xl relative z-20 shadow-2xl">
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
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 tabular-nums block">
                Today's Blocks
              </span>
              <span className="text-2xl font-bold tabular-nums tracking-tight text-white mt-1 block">
                {todaySessions.length}
              </span>
            </div>
            <div className="lg-tilt-card apple-liquid-glass p-4 rounded-3xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 tabular-nums block">
                Total Logged
              </span>
              <span className="text-2xl font-bold tabular-nums tracking-tight text-white mt-1 block">
                {totalSessionsCount}
              </span>
            </div>
          </div>

          <div className="lg-tilt-card apple-liquid-glass p-5 rounded-3xl space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <History className="w-3.5 h-3.5 text-zinc-300" /> Recent Sessions
              </span>
              <span className="text-[10px] text-zinc-400 tabular-nums">{studySessions.length} logged</span>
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
                    className="lg-tilt-card flex items-center justify-between p-2.5 rounded-2xl apple-liquid-glass text-xs hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
                  >
                    <span className="font-semibold truncate max-w-[170px] text-zinc-200" title={session.course}>
                      {session.course}
                    </span>
                    <span className="tabular-nums text-white font-bold text-[11px] px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/12">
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
