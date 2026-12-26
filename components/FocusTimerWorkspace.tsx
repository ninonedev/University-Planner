"use client";

import React, { useEffect, useState } from "react";
import { Flame, History, Zap } from "lucide-react";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";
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

const PRESETS = [
  { label: "25 / 5", desc: "Classic", focus: 25, breakM: 5 },
  { label: "50 / 10", desc: "Deep Work", focus: 50, breakM: 10 },
  { label: "90 / 20", desc: "Flow", focus: 90, breakM: 20 },
];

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

  const todayStr = toLocalDateString(new Date());
  const todaySessions = studySessions.filter((s) => s.date === todayStr);
  const todayFocusMinutes = todaySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
  const totalSessionsCount = studySessions.length;
  const totalMinutes = studySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

  const formatDuration = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  const totalPhaseSeconds = Math.max(1, (timerMode === "focus" ? focusMins : breakMins) * 60);
  const elapsedPct = Math.min(100, Math.max(0, Math.round(((totalPhaseSeconds - timerSeconds) / totalPhaseSeconds) * 100)));

  return (
    <div className="w-full py-2 space-y-6 select-none motion-view-enter">
      {/* Workspace Header */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Focus Timer
            </h2>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Deep work sessions, Pomodoro cycles, and study logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl apple-liquid-pill text-zinc-200 text-xs font-semibold tabular-nums">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
            <span>{formatDuration(todayFocusMinutes)} focused today</span>
          </div>
        </div>
      </div>

      {/* Centered, Balanced Workspace Grid */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        {/* Left Column: Timer Card */}
        <div className="min-w-0 apple-liquid-panel rounded-2xl overflow-hidden flex flex-col">
          {/* Live Thin Progress Bar */}
          <div className="w-full h-1 bg-white/[0.04]">
            <div
              className={`h-full transition-all duration-500 ease-out ${
                timerMode === "focus" ? "bg-sky-400/75" : "bg-emerald-400/75"
              }`}
              style={{ width: `${elapsedPct}%` }}
            />
          </div>

          <div className="p-7 sm:p-9 flex flex-col items-center justify-center relative z-20">
            <div className="w-full max-w-md">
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

          {/* Quick Cycle Presets Footer */}
          <div className="px-6 py-3.5 border-t border-white/[0.06] bg-white/[0.015] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-sky-400/80" />
              Presets
            </span>
            <div className="flex items-center gap-1.5">
              {PRESETS.map((preset) => {
                const isActive = focusMins === preset.focus && breakMins === preset.breakM;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onDurationsChange(preset.focus, preset.breakM)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer tabular-nums ${
                      isActive
                        ? "bg-sky-400/15 border-sky-400/30 text-sky-200"
                        : "bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                    }`}
                    title={`${preset.desc}: ${preset.focus}m focus / ${preset.breakM}m break`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Stats & Recent Sessions */}
        <div className="min-w-0 space-y-4">
          <div className="apple-liquid-panel rounded-2xl grid grid-cols-3 divide-x divide-white/[0.06] overflow-hidden">
            <div className="px-4 py-3.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block">
                Today
              </span>
              <span className="text-xl font-bold tabular-nums tracking-tight text-white mt-0.5 block">
                {todaySessions.length}
              </span>
            </div>
            <div className="px-4 py-3.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block">
                Sessions
              </span>
              <span className="text-xl font-bold tabular-nums tracking-tight text-white mt-0.5 block">
                {totalSessionsCount}
              </span>
            </div>
            <div className="px-4 py-3.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block">
                Total
              </span>
              <span className="text-xl font-bold tabular-nums tracking-tight text-sky-300 mt-0.5 block">
                {formatDuration(totalMinutes)}
              </span>
            </div>
          </div>

          <div className="apple-liquid-panel rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <History className="w-3.5 h-3.5 text-zinc-400" /> Recent Sessions
              </span>
              <span className="text-[10px] text-zinc-500 tabular-nums">{studySessions.length} logged</span>
            </div>

            <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-white/[0.05]">
              {studySessions.length === 0 ? (
                <div className="text-[11px] text-zinc-500 py-10 px-4 text-center">
                  No sessions recorded yet. Complete a focus block to log it here.
                </div>
              ) : (
                studySessions.slice(0, 15).map((session) => {
                  const isGeneral =
                    !session.course || session.course.trim().toLowerCase() === "general study";
                  const theme = !isGeneral ? getThemeForCourse(session.course, courseColors) : null;
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${theme ? "" : "bg-sky-400/75"}`}
                          style={theme ? { backgroundColor: theme.dotHex } : undefined}
                        />
                        <div className="min-w-0">
                          <div className="font-medium truncate text-zinc-200" title={session.course}>
                            {session.course}
                          </div>
                          {session.date && (
                            <div className="text-[10px] text-zinc-500 tabular-nums">
                              {session.date === todayStr ? "Today" : session.date}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`tabular-nums font-semibold text-[11px] px-2 py-0.5 rounded-lg border shrink-0 ${
                          theme
                            ? theme.badgeBg
                            : "bg-sky-400/10 border-sky-400/20 text-sky-300"
                        }`}
                      >
                        +{session.durationMinutes}m
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
