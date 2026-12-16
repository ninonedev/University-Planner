"use client";

import React, { useState, useMemo, useEffect } from "react";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";
import { useAnimatedNumber, useGlidingIndicator } from "@/lib/motion";
import ConsistencyMatrix from "@/components/ConsistencyMatrix";
import {
  DEFAULT_CALIBRATION,
  StudyProfile,
  computeContinuityStreak,
  computeExamReadiness,
} from "@/lib/studyTelemetry";
import {
  Flame,
  Clock,
  CheckCircle2,
  Calendar,
  Sparkles,
  BarChart3,
  BookOpen,
  Zap,
  Target,
} from "lucide-react";

export interface StudySessionItem {
  id?: string;
  course: string;
  durationMinutes: number;
  date: string;
  timestamp?: number;
}

export interface AnalyticsData {
  courseBreakdown: {
    course: string;
    hours: string;
    minutes: number;
  }[];
  totalHours: string;
  totalBlocks: number;
  streakDays: number;
  bestStreakDays?: number;
}

interface AnalyticsViewProps {
  analyticsData: AnalyticsData;
  studySessions?: StudySessionItem[];
  studyProfile?: StudyProfile | null;
  examReadiness?: Array<{
    id: string;
    title: string;
    courseCode?: string;
    examDate: string;
    topics?: Array<{ id: string; name?: string; title?: string; completed: boolean }>;
  }>;
}

const COURSE_PALETTE = [
  { bar: "from-indigo-500 to-cyan-400", text: "text-zinc-300", badge: "bg-white/[0.08] border-white/20" },
  { bar: "from-emerald-500 to-teal-400", text: "text-emerald-400", badge: "bg-emerald-500/10 border-emerald-400/30" },
  { bar: "from-amber-500 to-orange-400", text: "text-amber-400", badge: "bg-amber-500/10 border-amber-400/30" },
  { bar: "from-rose-500 to-pink-500", text: "text-rose-400", badge: "bg-rose-500/10 border-rose-400/30" },
  { bar: "from-purple-500 to-indigo-500", text: "text-zinc-200", badge: "bg-white/[0.08] border-white/15" },
  { bar: "from-sky-500 to-blue-600", text: "text-sky-400", badge: "bg-sky-500/10 border-sky-400/30" },
];

export default function AnalyticsView({ analyticsData, studySessions = [],
  studyProfile = null,
  examReadiness = [],
}: AnalyticsViewProps) {
  const [timeRange, setTimeRange] = useState<"all" | "7d" | "30d">("all");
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

  // Filter study sessions based on time range
  const filteredSessions = useMemo(() => {
    if (timeRange === "all" || studySessions.length === 0) return studySessions;
    const now = new Date();
    const daysLimit = timeRange === "7d" ? 7 : 30;
    const cutoff = new Date(now.getTime() - daysLimit * 24 * 60 * 60 * 1000);

    return studySessions.filter((s) => {
      if (!s.date) return false;
      const sessionDate = new Date(s.date.includes("T") ? s.date : `${s.date}T12:00:00`);
      return !isNaN(sessionDate.getTime()) && sessionDate >= cutoff;
    });
  }, [studySessions, timeRange]);

  // Aggregate stats based on active filter
  const currentStats = useMemo(() => {
    if (timeRange === "all" || studySessions.length === 0) {
      return {
        totalHours: analyticsData.totalHours,
        totalBlocks: analyticsData.totalBlocks,
        streakDays: analyticsData.streakDays,
        courseBreakdown: analyticsData.courseBreakdown,
      };
    }

    const totals: Record<string, number> = {};
    let totalMinutes = 0;
    const daysStudied = new Set<string>();

    filteredSessions.forEach((s) => {
      totals[s.course] = (totals[s.course] || 0) + s.durationMinutes;
      totalMinutes += s.durationMinutes;
      daysStudied.add(s.date);
    });

    const toLocalKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    let computedStreak = 0;
    const cursor = daysStudied.has(toLocalKey(today))
      ? new Date(today)
      : daysStudied.has(toLocalKey(yesterday))
      ? new Date(yesterday)
      : null;

    if (cursor) {
      while (daysStudied.has(toLocalKey(cursor))) {
        computedStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    return {
      totalHours: (totalMinutes / 60).toFixed(1),
      totalBlocks: Math.round(totalMinutes / 25),
      streakDays: computedStreak,
      courseBreakdown: Object.entries(totals).map(([course, mins]) => ({
        course,
        hours: (mins / 60).toFixed(1),
        minutes: mins,
      })),
    };
  }, [timeRange, filteredSessions, analyticsData, studySessions.length]);

  const calibration = studyProfile?.calibration || DEFAULT_CALIBRATION;

  const continuity = useMemo(
    () => computeContinuityStreak(studySessions, calibration),
    [studySessions, calibration]
  );

  const examReadinessIndex = useMemo(() => {
    const normalized = (examReadiness || []).map((e) => ({
      id: e.id,
      title: e.title,
      course: e.courseCode || e.title,
      date: e.examDate,
      topics: (e.topics || []).map((t) => ({
        id: t.id,
        title: t.name || t.title || "",
        completed: Boolean(t.completed),
      })),
    }));
    return computeExamReadiness(normalized, studySessions, calibration);
  }, [examReadiness, studySessions, calibration]);

  // All-time longest consecutive study streak (in days)
  const bestStreakDays = useMemo(() => {
    const uniqueDates = Array.from(
      new Set(
        studySessions
          .map((s) => s.date)
          .filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
      )
    ).sort();

    if (uniqueDates.length === 0) {
      return Math.max(currentStats.streakDays, analyticsData.bestStreakDays ?? 0);
    }

    const parseLocalNoon = (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(y, m - 1, d, 12, 0, 0).getTime();
    };

    let longest = 1;
    let currentRun = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const diffDays = Math.round(
        (parseLocalNoon(uniqueDates[i]) - parseLocalNoon(uniqueDates[i - 1])) / 86400000
      );
      if (diffDays === 1) {
        currentRun += 1;
        if (currentRun > longest) longest = currentRun;
      } else if (diffDays > 1) {
        currentRun = 1;
      }
    }

    return Math.max(longest, currentStats.streakDays, analyticsData.bestStreakDays ?? 0);
  }, [studySessions, currentStats.streakDays, analyticsData.bestStreakDays]);

  // Last 7 days distribution
  const last7Days = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const dayName = d.toLocaleDateString("en-US", { weekday: "short" });

      const dayMins = studySessions
        .filter((s) => s.date === dateStr)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

      days.push({
        date: dateStr,
        dayName,
        minutes: dayMins,
        isToday: i === 0,
      });
    }
    return days;
  }, [studySessions]);

  const maxDayMinutes = Math.max(1, ...last7Days.map((d) => d.minutes));
  const animatedBlocks = useAnimatedNumber(currentStats.totalBlocks, 260);
  const animatedStreak = useAnimatedNumber(continuity.currentStreak, 260);
  const {
    containerRef: rangeDockRef,
    setItemRef: setRangeItemRef,
    rect: rangePillRect,
  } = useGlidingIndicator<"7d" | "30d" | "all">(timeRange, []);
  const totalMinutesNum = currentStats.courseBreakdown.reduce((acc, c) => acc + c.minutes, 0);

  return (
    <div className="space-y-6 w-full max-w-6xl mx-auto pb-12 select-none motion-view-enter">
      {/* Top Header & Range Filters */}
      <div className="apple-liquid-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl relative overflow-hidden shadow-2xl">
        <div className="absolute -right-16 -top-16 w-56 h-56 bg-sky-500/[0.08] rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/[0.06] border border-white/12 text-sky-300">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Focus & Productivity Insights
            </h1>
          </div>
          <p className="text-xs text-zinc-400 pl-10">
            Focus hours, session consistency, and exam readiness.
          </p>
        </div>

        {/* Liquid Glass Filter Segmented Pill */}
        <div
          ref={rangeDockRef as React.RefObject<HTMLDivElement>}
          className="apple-liquid-glass relative flex items-center p-1 rounded-2xl border border-white/10 backdrop-blur-md self-start sm:self-auto shadow-inner"
        >
          {rangePillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${rangePillRect.left}px, ${rangePillRect.top}px, 0)`,
                width: `${rangePillRect.width}px`,
                height: `${rangePillRect.height}px`,
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-xl apple-liquid-glass-active border-sky-400/35 shadow-md z-0 will-change-transform"
            />
          )}
          {(["7d", "30d", "all"] as const).map((range) => {
            const isActive = timeRange === range;
            return (
              <button
                ref={setRangeItemRef(range)}
                key={range}
                type="button"
                onClick={() => setTimeRange(range)}
                className={`relative z-10 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? "text-sky-200"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {range === "7d" ? "Last 7 Days" : range === "30d" ? "Past 30 Days" : "All Time"}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Time */}
        <div onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className="lg-tilt-card apple-liquid-glass relative p-5 rounded-3xl hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-sky-500/10 rounded-full blur-2xl group-hover:bg-sky-500/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 pointer-events-none" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider tabular-nums text-[10px]">Study Time</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-white">
              {currentStats.totalHours}
            </span>
            <span className="text-xs font-semibold text-zinc-400">hours</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">
            {timeRange === "all" ? "Total focused duration" : `Filtered for ${timeRange}`}
          </span>
        </div>

        {/* Blocks Completed */}
        <div onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className="lg-tilt-card apple-liquid-glass relative p-5 rounded-3xl hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 pointer-events-none" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider tabular-nums text-[10px]">Pomodoro Blocks</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-white">
              {animatedBlocks}
            </span>
            <span className="text-xs font-semibold text-zinc-400">sprints</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">25-minute study intervals</span>
        </div>

        {/* Active Days / Streak */}
        <div onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className="lg-tilt-card apple-liquid-glass relative p-5 rounded-3xl hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 pointer-events-none" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider tabular-nums text-[10px]">Study Streak</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-amber-300">
              {animatedStreak}
            </span>
            <span className="text-xs font-semibold text-zinc-400">days</span>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] tabular-nums text-amber-200/80">
            <span>Best Streak:</span>
            <span className="font-semibold text-amber-300">
              {bestStreakDays} {bestStreakDays === 1 ? "day" : "days"}
            </span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">{continuity.needsEveningNudge ? "Target open — log 1 block before midnight" : continuity.currentStreak > 0 ? "Continuity active" : "Complete a focus block today"}</span>
        </div>

        {/* Focus Efficiency */}
        <div onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className="lg-tilt-card apple-liquid-glass relative p-5 rounded-3xl hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-sky-500/[0.08] rounded-full blur-2xl group-hover:bg-sky-500/15 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 pointer-events-none" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider tabular-nums text-[10px]">Average Session</span>
            <Target className="w-4 h-4 text-sky-300" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-white">
              {studySessions.length > 0
                ? Math.round(
                    studySessions.reduce((acc, s) => acc + s.durationMinutes, 0) /
                      studySessions.length
                  )
                : 25}
            </span>
            <span className="text-xs font-semibold text-zinc-400">mins / block</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">Standard interval pace</span>
        </div>
      </div>

      {/* Middle Row: 7-Day Rhythm Visualizer & Course Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 7-Day Rhythm Visualizer */}
        <div className="apple-liquid-panel lg:col-span-5 p-6 rounded-3xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                7-Day Study Rhythm
              </h3>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {last7Days.reduce((a, b) => a + b.minutes, 0)}m past week
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Daily minutes logged over the last seven calendar days.
            </p>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-6 pb-2">
            {last7Days.map((day) => {
              const heightPct = day.minutes > 0 ? Math.max(16, (day.minutes / maxDayMinutes) * 100) : 6;
              return (
                <div key={day.date} className="flex flex-col items-center h-full justify-end gap-2 group">
                  <span className="text-[10px] tabular-nums font-medium text-zinc-400 group-hover:text-sky-300 transition-colors">
                    {day.minutes > 0 ? `${day.minutes}m` : "-"}
                  </span>
                  <div className="apple-liquid-glass w-full rounded-xl h-full flex items-end p-1 border border-white/5 overflow-hidden shadow-inner">
                    <div
                      className={`w-full rounded-lg transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 duration-500 ${
                        day.minutes > 0
                          ? day.isToday
                            ? "bg-gradient-to-t from-sky-600 to-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.28)]"
                            : "bg-gradient-to-t from-sky-700/65 to-sky-400/75"
                          : "bg-white/[0.03]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] tabular-nums tracking-tight uppercase ${
                      day.isToday ? "text-sky-300 font-bold" : "text-zinc-500"
                    }`}
                  >
                    {day.dayName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Course Distribution Breakdown */}
        <div className="apple-liquid-panel lg:col-span-7 p-6 rounded-3xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-400" />
                Course Time Allocation
              </h3>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {currentStats.courseBreakdown.length} Active Courses
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Proportional distribution of focused study investment per course.
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {currentStats.courseBreakdown.length === 0 ? (
              <div className="lg-tilt-card text-center py-10 px-4 rounded-2xl apple-liquid-glass">
                <Sparkles className="w-6 h-6 text-zinc-300/60 mx-auto mb-2" />
                <p className="text-xs text-zinc-400">No focus sprints recorded for this duration.</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Launch the Focus Timer from the sidebar to log your first session.
                </p>
              </div>
            ) : (
              currentStats.courseBreakdown.map((item) => {
                const isGeneral =
                  !item.course || item.course.trim().toLowerCase() === "general study";
                const theme = !isGeneral ? getThemeForCourse(item.course, courseColors) : null;
                const pct =
                  totalMinutesNum > 0
                    ? Math.round((item.minutes / totalMinutesNum) * 100)
                    : 0;

                return (
                  <div key={item.course} className="space-y-1.5 group">
                    <div className="flex justify-between items-center text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[10px] tabular-nums font-semibold truncate max-w-[240px] ${
                            theme
                              ? theme.badgeBg
                              : "apple-liquid-pill text-zinc-200 border-white/12"
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: theme ? theme.dotHex : "#38bdf8" }}
                          />
                          <span className="truncate">{item.course}</span>
                        </span>
                        <span className="text-[11px] tabular-nums text-zinc-400 shrink-0">{pct}%</span>
                      </div>
                      <span className="tabular-nums text-zinc-300 font-medium shrink-0">
                        {item.hours}h <span className="text-zinc-500 text-[11px]">({item.minutes}m)</span>
                      </span>
                    </div>

                    <div className="w-full bg-black/40 h-2.5 rounded-full overflow-hidden border border-white/5 p-0.5 shadow-inner">
                      <div
                        className="h-full rounded-full transition-[width] duration-500 shadow-sm"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: theme ? theme.dotHex : "#38bdf8",
                          opacity: 0.85,
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Executive Telemetry: 12-Week Consistency Matrix & Exam Readiness Index */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ConsistencyMatrix studySessions={studySessions} calibration={calibration} />
        </div>

        <div className="apple-liquid-panel p-6 rounded-3xl shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Exam Readiness Index</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Syllabus coverage (65%) + linked focus (35%)
              </p>
            </div>
          </div>

          {examReadinessIndex.length === 0 ? (
            <div className="lg-tilt-card flex-1 flex items-center justify-center text-center py-6 px-3 text-xs text-zinc-500 apple-liquid-glass rounded-2xl">
              No upcoming exams scheduled. Add exams in Exams &amp; Grades to track live readiness.
            </div>
          ) : (
            <div className="space-y-3">
              {examReadinessIndex.map((item) => {
                const badgeClass =
                  item.status === "On Track"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                    : item.status === "Priority"
                    ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                    : "bg-sky-500/15 text-sky-200 border-sky-400/30";
                return (
                  <div
                    key={item.id}
                    className="lg-tilt-card apple-liquid-glass p-3.5 rounded-2xl space-y-2 border border-white/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate" title={item.title}>
                        {item.title}
                      </span>
                      <span className={`text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-lg border shrink-0 ${badgeClass}`}>
                        {item.status}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-[width] duration-500"
                        style={{ width: `${Math.max(4, item.readinessPct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] tabular-nums text-zinc-400">
                      <span>{item.readinessPct}% ready · {item.completedTopics}/{item.totalTopics} topics</span>
                      <span>{item.daysRemaining === 0 ? "Today" : `${item.daysRemaining}d left`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: Recent Logged Sessions */}
      <div className="apple-liquid-panel p-6 rounded-3xl shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Recent Focus Blocks Log
          </h3>
          <span className="text-[11px] text-zinc-400 tabular-nums">
            Showing latest {Math.min(8, studySessions.length)} of {studySessions.length} sessions
          </span>
        </div>

        {studySessions.length === 0 ? (
          <div className="lg-tilt-card text-center py-6 text-xs text-zinc-500 apple-liquid-glass rounded-2xl">
            Sessions completed in Focus Timer automatically record here with timestamp, course, and duration.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {studySessions.slice(0, 8).map((session, i) => (
              <div
                key={session.id || i}
                className="lg-tilt-card apple-liquid-glass p-3.5 rounded-2xl flex flex-col justify-between hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] tabular-nums text-zinc-400">{session.date}</span>
                  <span className="text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    +{session.durationMinutes}m
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 min-w-0">
                  {(() => {
                    const isGeneral =
                      !session.course || session.course.trim().toLowerCase() === "general study";
                    const dotColor = isGeneral
                      ? "#38bdf8"
                      : getThemeForCourse(session.course, courseColors).dotHex;
                    return (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                    );
                  })()}
                  <span className="text-xs font-semibold text-white truncate" title={session.course}>
                    {session.course || "General Study"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
