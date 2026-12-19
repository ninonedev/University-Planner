"use client";

import React, { useEffect, useState } from "react";
import { Clock, Flame, History, Timer } from "lucide-react";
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

  return (
    <div className="w-full py-2 space-y-6 select-none motion-view-enter">
      {/* Workspace Header */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-emerald inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/></svg>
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
            <span>{todayFocusMinutes}m focused today</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Centered Timer + Companion Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Pomodoro Core Engine */}
        <div className="apple-liquid-glass lg:col-span-7 flex flex-col items-center justify-center p-8 rounded-2xl relative z-20 shadow-lg h-full">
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
          <div className="apple-liquid-panel rounded-2xl grid grid-cols-2 divide-x divide-white/[0.06] overflow-hidden">
            <div className="px-5 py-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 tabular-nums block">
                Today's Blocks
              </span>
              <span className="text-2xl font-bold tabular-nums tracking-tight text-white mt-1 block">
                {todaySessions.length}
              </span>
            </div>
            <div className="px-5 py-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 tabular-nums block">
                Total Logged
              </span>
              <span className="text-2xl font-bold tabular-nums tracking-tight text-white mt-1 block">
                {totalSessionsCount}
              </span>
            </div>
          </div>

          <div className=" apple-liquid-glass p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <History className="w-3.5 h-3.5 text-zinc-300" /> Recent Sessions
              </span>
              <span className="text-[10px] text-zinc-400 tabular-nums">{studySessions.length} logged</span>
            </div>

            <div className="max-h-52 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {studySessions.length === 0 ? (
                <div className=" text-[11px] text-zinc-400 py-6 text-center apple-liquid-glass rounded-2xl">
                  No sessions recorded yet today. Complete a focus interval to log your activity.
                </div>
              ) : (
                studySessions.slice(0, 10).map((session) => {
                  const isGeneral =
                    !session.course || session.course.trim().toLowerCase() === "general study";
                  const theme = !isGeneral ? getThemeForCourse(session.course, courseColors) : null;
                  return (
                    <div
                      key={session.id}
                      className=" flex items-center justify-between gap-2 p-2.5 rounded-2xl apple-liquid-glass text-xs hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {theme ? (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: theme.dotHex }}
                          />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-sky-400/70 shrink-0" />
                        )}
                        <span className="font-semibold truncate max-w-[165px] text-zinc-200" title={session.course}>
                          {session.course}
                        </span>
                      </div>
                      <span
                        className={`tabular-nums font-bold text-[11px] px-2 py-0.5 rounded-lg border shrink-0 ${
                          theme
                            ? theme.badgeBg
                            : "bg-white/[0.06] border-white/12 text-white"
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
