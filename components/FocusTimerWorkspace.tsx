"use client";

import React from "react";
import { Clock, Flame, BookOpen, Target, CheckCircle2, History, Sparkles } from "lucide-react";
import PomodoroTimer from "@/components/PomodoroTimer";

interface StudySessionLog {
  id: string;
  course: string;
  durationMinutes: number;
  date: string;
}

interface FocusTimerWorkspaceProps {
  courses: string[];
  initialCourse?: string;
  studySessions: StudySessionLog[];
  onSessionComplete: (session: StudySessionLog) => void;
  onNotify: (title: string, message: string, type: "timer") => void;
  toLocalDateString: (date: Date) => string;
}

export default function FocusTimerWorkspace({
  courses,
  initialCourse = "General Study",
  studySessions = [],
  onSessionComplete,
  onNotify,
  toLocalDateString,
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
        <div className="lg:col-span-7 flex flex-col items-center justify-center p-8 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-60" />
          
          <div className="w-full max-w-sm">
            <PomodoroTimer
              courses={courses}
              initialCourse={initialCourse}
              onSessionComplete={onSessionComplete}
              onNotify={onNotify}
              toLocalDateString={toLocalDateString}
            />
          </div>
        </div>

        {/* Right Column: Focus Insights & Session Log */}
        <div className="lg:col-span-5 space-y-4">
          {/* Quick Metrics */}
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

          {/* Recent Completed Sessions */}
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
                  No focus sessions recorded yet. Start your first session!
                </div>
              ) : (
                studySessions.slice(0, 5).map((session, idx) => (
                  <div
                    key={session.id || idx}
                    className="flex items-center justify-between p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)]/60 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-medium text-[var(--text-main)] truncate text-[11px]">
                        {session.course || "General Study"}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full shrink-0">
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
