"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Flame,
  History,
  Pause,
  Play,
  RotateCcw,
  Target,
  Zap,
  BarChart3,
  BookOpen,
  SlidersHorizontal,
} from "lucide-react";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";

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

const DAILY_TARGET_KEY = "uni_planner_daily_focus_target";
const INTENTION_KEY = "uni_planner_focus_intention";

function formatDuration(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() =>
    getSavedCourseColors()
  );
  const [dailyTarget, setDailyTarget] = useState<number>(50);
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState("50");
  const [intention, setIntention] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [customFocus, setCustomFocus] = useState(String(focusMins));
  const [customBreak, setCustomBreak] = useState(String(breakMins));

  useEffect(() => {
    setCustomFocus(String(focusMins));
    setCustomBreak(String(breakMins));
  }, [focusMins, breakMins]);

  const applyCustomDurations = () => {
    const f = Math.min(180, Math.max(1, parseInt(customFocus, 10) || focusMins));
    const b = Math.min(60, Math.max(1, parseInt(customBreak, 10) || breakMins));
    setCustomFocus(String(f));
    setCustomBreak(String(b));
    onDurationsChange(f, b);
    setShowCustom(false);
  };

  useEffect(() => {
    try {
      const savedTarget = localStorage.getItem(DAILY_TARGET_KEY);
      if (savedTarget) {
        const parsed = parseInt(savedTarget, 10);
        if (!Number.isNaN(parsed) && parsed >= 5 && parsed <= 720) {
          setDailyTarget(parsed);
          setTargetInput(String(parsed));
        }
      }
      const savedIntention = localStorage.getItem(INTENTION_KEY);
      if (savedIntention) setIntention(savedIntention);
    } catch {
      // ignore storage errors
    }
  }, []);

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

  const handleIntentionChange = (val: string) => {
    setIntention(val);
    try {
      localStorage.setItem(INTENTION_KEY, val);
    } catch {
      // ignore
    }
  };

  const commitTarget = () => {
    const parsed = parseInt(targetInput, 10);
    if (!Number.isNaN(parsed) && parsed >= 5 && parsed <= 720) {
      setDailyTarget(parsed);
      try {
        localStorage.setItem(DAILY_TARGET_KEY, String(parsed));
      } catch {
        // ignore
      }
    } else {
      setTargetInput(String(dailyTarget));
    }
    setEditingTarget(false);
  };

  const todayStr = toLocalDateString(new Date());

  const {
    todaySessions,
    todayFocusMinutes,
    totalMinutes,
    streakDays,
    last7Days,
    courseBreakdown,
  } = useMemo(() => {
    const todayList = studySessions.filter((s) => s.date === todayStr);
    const todayMins = todayList.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const totalMins = studySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

    // Date -> minutes map
    const byDate = new Map<string, number>();
    for (const s of studySessions) {
      if (!s.date) continue;
      byDate.set(s.date, (byDate.get(s.date) || 0) + (s.durationMinutes || 0));
    }

    // Current streak (allowing today to be 0 if yesterday has study time)
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    const todayHas = (byDate.get(toLocalDateString(cursor)) || 0) > 0;
    if (!todayHas) {
      cursor.setDate(cursor.getDate() - 1);
    }
    for (let i = 0; i < 365; i++) {
      const key = toLocalDateString(cursor);
      if ((byDate.get(key) || 0) > 0) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    // Last 7 days strip
    const days: { dateKey: string; label: string; minutes: number; isToday: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = toLocalDateString(d);
      const weekday = d.toLocaleDateString(undefined, { weekday: "short" });
      days.push({
        dateKey: key,
        label: i === 0 ? "Today" : weekday.slice(0, 3),
        minutes: byDate.get(key) || 0,
        isToday: i === 0,
      });
    }

    // Course breakdown
    const byCourse = new Map<string, { minutes: number; count: number }>();
    for (const s of studySessions) {
      const name = s.course?.trim() || "General Study";
      const prev = byCourse.get(name) || { minutes: 0, count: 0 };
      byCourse.set(name, {
        minutes: prev.minutes + (s.durationMinutes || 0),
        count: prev.count + 1,
      });
    }
    const breakdown = Array.from(byCourse.entries())
      .map(([course, data]) => ({ course, ...data }))
      .sort((a, b) => b.minutes - a.minutes);

    return {
      todaySessions: todayList,
      todayFocusMinutes: todayMins,
      totalMinutes: totalMins,
      streakDays: streak,
      last7Days: days,
      courseBreakdown: breakdown,
    };
  }, [studySessions, todayStr, toLocalDateString]);

  const targetPct = Math.min(100, Math.round((todayFocusMinutes / Math.max(1, dailyTarget)) * 100));
  const maxDayMins = Math.max(dailyTarget, ...last7Days.map((d) => d.minutes), 30);

  // Circular SVG Ring math
  const totalPhaseSeconds = Math.max(1, (timerMode === "focus" ? focusMins : breakMins) * 60);
  const progress = Math.min(1, Math.max(0, (totalPhaseSeconds - timerSeconds) / totalPhaseSeconds));
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const courseOptions = useMemo(() => {
    const base = ["General Study", ...courses.filter((c) => c && c.trim())];
    return Array.from(new Set(base));
  }, [courses]);

  const activeCourseLabel = timerCourse?.trim() || "General Study";

  return (
    <div className="w-full pb-12 lg:pb-2 lg:h-[calc(100dvh-84px)] lg:flex lg:flex-col lg:overflow-hidden space-y-5 select-none motion-view-enter">
      {/* Workspace Header */}
      <div className="shrink-0 pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg
              className="w-4 h-4 text-sky-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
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

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill text-zinc-200 text-xs font-semibold tabular-nums">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
            <span>{formatDuration(todayFocusMinutes)} focused today</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar lg:pr-1.5 lg:pb-4">
          {/* Split Focus Console */}
          <div className="apple-liquid-panel rounded-2xl p-6 grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-6 items-center">
            {/* Left: Circular Ring & Controls */}
            <div className="flex flex-col items-center gap-4">
              {/* Mode Toggle */}
              <div className="apple-liquid-glass relative grid grid-cols-2 p-1 rounded-xl w-[224px]">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] transition-transform duration-200 ease-out ${
                    timerMode === "break" ? "translate-x-full" : "translate-x-0"
                  }`}
                >
                  <div className="apple-liquid-pill w-full h-full rounded-lg" />
                </div>
                <button
                  type="button"
                  onClick={() => onModeChange("focus")}
                  className={`relative z-10 px-3 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer tabular-nums ${
                    timerMode === "focus"
                      ? "text-white font-semibold"
                      : "font-medium text-zinc-400 hover:text-white"
                  }`}
                >
                  Focus ({focusMins}m)
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("break")}
                  className={`relative z-10 px-3 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer tabular-nums ${
                    timerMode === "break"
                      ? "text-white font-semibold"
                      : "font-medium text-zinc-400 hover:text-white"
                  }`}
                >
                  Break ({breakMins}m)
                </button>
              </div>

              {/* SVG Progress Ring */}
              <div className="relative w-[212px] h-[212px] flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 212 212">
                  <circle
                    cx="106"
                    cy="106"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="106"
                    cy="106"
                    r={radius}
                    fill="none"
                    stroke={timerMode === "focus" ? "rgba(56,189,248,0.8)" : "rgba(52,211,153,0.8)"}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-linear"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[44px] font-semibold tracking-tight text-white tabular-nums leading-none">
                    {formatClock(timerSeconds)}
                  </span>
                  <span className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        timerRunning
                          ? timerMode === "focus"
                            ? "bg-sky-400 animate-pulse"
                            : "bg-emerald-400 animate-pulse"
                          : "bg-zinc-500"
                      }`}
                    />
                    {timerRunning ? (timerMode === "focus" ? "Focusing" : "Resting") : "Paused"}
                  </span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleRunning}
                  className={`h-10 px-6 rounded-xl inline-flex items-center gap-2 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-95 ${
                    timerMode === "focus"
                      ? "apple-liquid-pill-sky text-sky-200 hover:text-sky-100"
                      : "apple-liquid-pill text-emerald-200 hover:text-emerald-100 !border-emerald-400/45 !bg-emerald-500/15 hover:!bg-emerald-500/25 !shadow-[inset_0_1px_0_rgba(167,243,208,0.28),0_0_18px_-4px_rgba(52,211,153,0.42)] hover:!shadow-[inset_0_1px_0_rgba(167,243,208,0.38),0_0_22px_-2px_rgba(52,211,153,0.55)]"
                  }`}
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {timerRunning ? "Pause" : "Start"}
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  title="Reset timer"
                  className="h-10 w-10 rounded-xl inline-flex items-center justify-center apple-liquid-pill text-zinc-300 hover:text-white transition-all duration-150 cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Right: Session Controls & Targets */}
            <div className="min-w-0 space-y-5 xl:border-l xl:border-white/[0.06] xl:pl-6">
              {/* Daily Target */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-sky-400" />
                    Daily Target
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-zinc-400">
                      {todayFocusMinutes} /{" "}
                      {editingTarget ? (
                        <input
                          type="number"
                          min={5}
                          max={720}
                          autoFocus
                          value={targetInput}
                          onChange={(e) => setTargetInput(e.target.value)}
                          onBlur={commitTarget}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitTarget();
                            if (e.key === "Escape") {
                              setTargetInput(String(dailyTarget));
                              setEditingTarget(false);
                            }
                          }}
                          className="w-14 px-1.5 py-0.5 rounded bg-white/[0.08] border border-sky-400/40 text-white text-xs outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingTarget(true)}
                          className="underline decoration-dotted decoration-white/25 hover:text-white cursor-pointer"
                          title="Click to edit daily target (minutes)"
                        >
                          {dailyTarget}m
                        </button>
                      )}
                    </span>
                    <span className="text-sky-300 font-semibold">{targetPct}%</span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400/75 transition-all duration-500 ease-out"
                    style={{ width: `${targetPct}%` }}
                  />
                </div>
              </div>

              {/* Session Goal */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-zinc-400 block">
                  Session Goal
                </label>
                <input
                  type="text"
                  value={intention}
                  onChange={(e) => handleIntentionChange(e.target.value)}
                  placeholder="What are you working on?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] focus:border-sky-400/40 text-xs text-white placeholder-zinc-500 outline-none transition-colors"
                />
              </div>

              {/* Cycle Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                    <Zap className={`w-3 h-3 ${timerMode === "break" ? "text-emerald-400/80" : "text-sky-400/80"}`} />
                    Cycle Presets
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustom((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                      showCustom || !PRESETS.some((p) => p.focus === focusMins && p.breakM === breakMins)
                        ? timerMode === "break"
                          ? "text-emerald-300 bg-emerald-400/10"
                          : "text-sky-300 bg-sky-400/10"
                        : "text-zinc-500 hover:text-zinc-200"
                    }`}
                    title="Set custom focus & break minutes"
                  >
                    <SlidersHorizontal className="w-2.5 h-2.5" />
                    Custom
                  </button>
                </div>

                {showCustom && (
                  <div className="apple-liquid-glass rounded-xl p-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <label className="flex items-center gap-1.5 text-zinc-400">
                      Focus
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={customFocus}
                        onChange={(e) => setCustomFocus(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && applyCustomDurations()}
                        className="w-12 px-1.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-white text-center tabular-nums outline-none focus:border-sky-400/40"
                      />
                      <span className="text-zinc-500">m</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-zinc-400">
                      Break
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={customBreak}
                        onChange={(e) => setCustomBreak(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && applyCustomDurations()}
                        className="w-12 px-1.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-white text-center tabular-nums outline-none focus:border-emerald-400/40"
                      />
                      <span className="text-zinc-500">m</span>
                    </label>
                    <button
                      type="button"
                      onClick={applyCustomDurations}
                      className={`ml-auto px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                        timerMode === "break"
                          ? "apple-liquid-pill text-emerald-200 !border-emerald-400/40 !bg-emerald-500/15 hover:!bg-emerald-500/25"
                          : "apple-liquid-pill-sky text-sky-200"
                      }`}
                    >
                      Apply
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  {PRESETS.map((preset) => {
                    const isActive = focusMins === preset.focus && breakMins === preset.breakM;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onDurationsChange(preset.focus, preset.breakM)}
                        className={`px-3 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                          isActive
                            ? timerMode === "break"
                              ? "apple-liquid-pill text-emerald-200 !border-emerald-400/40 !bg-emerald-500/15 !shadow-[inset_0_1px_0_rgba(167,243,208,0.22),0_0_14px_-4px_rgba(52,211,153,0.35)]"
                              : "apple-liquid-pill-sky text-sky-200"
                            : "apple-liquid-pill text-zinc-300 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-semibold tabular-nums">{preset.label}</div>
                        <div className="text-[10px] text-zinc-500">{preset.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick-Switch Course Chips */}
              <div className="space-y-2">
                <span className="text-[11px] font-medium text-zinc-400 block">
                  Active Course
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {courseOptions.map((c) => {
                    const isSelected = activeCourseLabel.toLowerCase() === c.toLowerCase();
                    const isGeneral = c.toLowerCase() === "general study";
                    const theme = !isGeneral ? getThemeForCourse(c, courseColors) : null;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onCourseChange(c)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? "apple-liquid-pill-sky text-sky-100"
                            : "apple-liquid-pill text-zinc-400 hover:text-white"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme ? "" : "bg-sky-400/75"}`}
                          style={theme ? { backgroundColor: theme.dotHex } : undefined}
                        />
                        <span>{c}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Lower Progressive Analytics Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* 7-Day Focus Strip */}
            <div className="apple-liquid-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                  Last 7 Days
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {formatDuration(last7Days.reduce((a, d) => a + d.minutes, 0))} total
                </span>
              </div>

              <div className="h-32 grid grid-cols-7 gap-2 items-end pt-2">
                {last7Days.map((day) => {
                  const pct = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxDayMins) * 100)) : 4;
                  return (
                    <div
                      key={day.dateKey}
                      className="h-full flex flex-col items-center justify-end gap-1.5 group"
                      title={`${day.label} (${day.dateKey}): ${formatDuration(day.minutes)}`}
                    >
                      <span className="text-[10px] text-zinc-500 tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                        {day.minutes > 0 ? `${day.minutes}m` : "0m"}
                      </span>
                      <div className="w-full max-w-[30px] flex-1 flex items-end bg-white/[0.03] rounded-lg overflow-hidden">
                        <div
                          className={`w-full rounded-lg transition-all duration-500 ${
                            day.minutes === 0
                              ? "bg-white/[0.05]"
                              : day.isToday
                                ? "bg-sky-400/75"
                                : "bg-sky-400/35 group-hover:bg-sky-400/55"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          day.isToday ? "text-sky-300" : "text-zinc-500"
                        }`}
                      >
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Time by Course */}
            <div className="apple-liquid-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                  Time by Course
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {formatDuration(totalMinutes)} logged
                </span>
              </div>

              {courseBreakdown.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-xs text-zinc-500 text-center">
                  Complete a focus block to see your course distribution.
                </div>
              ) : (
                <div className="space-y-3 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                  {courseBreakdown.map((item) => {
                    const pct = totalMinutes > 0 ? Math.round((item.minutes / totalMinutes) * 100) : 0;
                    const isGeneral = item.course.toLowerCase() === "general study";
                    const theme = !isGeneral ? getThemeForCourse(item.course, courseColors) : null;
                    return (
                      <div key={item.course} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${theme ? "" : "bg-sky-400/75"}`}
                              style={theme ? { backgroundColor: theme.dotHex } : undefined}
                            />
                            <span className="text-zinc-200 truncate" title={item.course}>
                              {item.course}
                            </span>
                          </span>
                          <span className="text-zinc-400 tabular-nums shrink-0 text-[11px]">
                            {formatDuration(item.minutes)} · {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${theme ? "" : "bg-sky-400/75"}`}
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              ...(theme ? { backgroundColor: theme.dotHex, opacity: 0.85 } : {}),
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Pinned Overview & Sessions Rail */}
        <aside className="min-w-0 space-y-4 lg:flex lg:flex-col lg:h-full lg:min-h-0">
          {/* Overview Card */}
          <div className="shrink-0 apple-liquid-panel rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Overview
              </span>
              <span className="text-xs font-semibold text-sky-300 tabular-nums">
                {targetPct}% goal
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Today</span>
                <span className="text-lg font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {todaySessions.length}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Streak</span>
                <span className="text-lg font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {streakDays}d
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Total</span>
                <span className="text-lg font-bold text-sky-300 tabular-nums leading-tight mt-0.5 block">
                  {formatDuration(totalMinutes)}
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-400/75 transition-all duration-500"
                style={{ width: `${targetPct}%` }}
              />
            </div>
          </div>

          {/* Scrollable Recent Sessions Card */}
          <div className="apple-liquid-panel rounded-2xl overflow-hidden flex flex-col lg:max-h-full lg:min-h-0">
            <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <History className="w-3.5 h-3.5 text-zinc-400" />
                Recent Sessions
              </span>
              <span className="text-[10px] text-zinc-500 tabular-nums">
                {studySessions.length} logged
              </span>
            </div>

            <div className="max-h-72 lg:max-h-[calc(100dvh-290px)] overflow-y-auto custom-scrollbar divide-y divide-white/[0.05]">
              {studySessions.length === 0 ? (
                <div className="text-[11px] text-zinc-500 py-10 px-4 text-center">
                  No sessions recorded yet. Complete a focus block to log it here.
                </div>
              ) : (
                studySessions.map((session) => {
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
        </aside>
      </div>
    </div>
  );
}
