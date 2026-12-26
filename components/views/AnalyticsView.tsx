"use client";

import React, { useState, useMemo, useEffect } from "react";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";
import { useAnimatedNumber } from "@/lib/motion";
import ConsistencyMatrix from "@/components/ConsistencyMatrix";
import {
  DEFAULT_CALIBRATION,
  StudyProfile,
  computeContinuityStreak,
  computeExamReadiness,
} from "@/lib/studyTelemetry";
import {
  BarChart3,
  BookOpen,
  History,
  Sparkles,
  Flame,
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

const RANGE_OPTIONS: Array<{ key: "7d" | "30d" | "all"; label: string }> = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "all", label: "All Time" },
];

export default function AnalyticsView({
  analyticsData,
  studySessions = [],
  studyProfile = null,
  examReadiness = [],
}: AnalyticsViewProps) {
  const [timeRange, setTimeRange] = useState<"all" | "7d" | "30d">("all");
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() =>
    getSavedCourseColors()
  );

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
      courseBreakdown: Object.entries(totals)
        .map(([course, mins]) => ({
          course,
          hours: (mins / 60).toFixed(1),
          minutes: mins,
        }))
        .sort((a, b) => b.minutes - a.minutes),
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

  const maxDayMinutes = Math.max(calibration.dailyFocusMinutes || 30, ...last7Days.map((d) => d.minutes), 30);
  const animatedBlocks = useAnimatedNumber(currentStats.totalBlocks, 260);
  const animatedStreak = useAnimatedNumber(continuity.currentStreak, 260);
  const totalMinutesNum = currentStats.courseBreakdown.reduce((acc, c) => acc + c.minutes, 0);
  const avgSessionMins =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0) / filteredSessions.length
        )
      : 25;

  const sortedBreakdown = useMemo(
    () => [...currentStats.courseBreakdown].sort((a, b) => b.minutes - a.minutes),
    [currentStats.courseBreakdown]
  );

  const rangeIndex = timeRange === "7d" ? 0 : timeRange === "30d" ? 1 : 2;
  const last7Total = last7Days.reduce((a, b) => a + b.minutes, 0);

  return (
    <div className="w-full pb-10 lg:pb-0 lg:h-full lg:max-h-full lg:flex lg:flex-col lg:overflow-hidden gap-4 select-none motion-view-enter">
      {/* Header Bar */}
      <div className="shrink-0 pb-3 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              <line x1="18" x2="18" y1="20" y2="10" />
              <line x1="12" x2="12" y1="20" y2="4" />
              <line x1="6" x2="6" y1="20" y2="14" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Analytics
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Focused study hours, streaks, and course balance
            </p>
          </div>
        </div>

        {/* Sliding Liquid Glass Range Toggle */}
        <div className="apple-liquid-glass relative grid grid-cols-3 p-1 rounded-xl w-full sm:w-[270px] self-start sm:self-auto shrink-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] transition-transform duration-200 ease-out"
            style={{ transform: `translateX(${rangeIndex * 100}%)` }}
          >
            <div className="apple-liquid-pill w-full h-full rounded-lg" />
          </div>
          {RANGE_OPTIONS.map((opt) => {
            const isActive = timeRange === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTimeRange(opt.key)}
                className={`relative z-10 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "text-white font-semibold"
                    : "font-medium text-zinc-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start lg:items-stretch lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* Left Main Column */}
        <div className="min-w-0 flex flex-col gap-4 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          {/* Upper Charts Row */}
          <div className="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* 7-Day Study Rhythm */}
            <div className="apple-liquid-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                  7-Day Study Rhythm
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {last7Total}m past week
                </span>
              </div>

              <div className="h-28 grid grid-cols-7 gap-2 items-end pt-1">
                {last7Days.map((day) => {
                  const pct =
                    day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxDayMinutes) * 100)) : 4;
                  return (
                    <div
                      key={day.date}
                      className="h-full flex flex-col items-center justify-end gap-1.5 group"
                      title={`${day.dayName} (${day.date}): ${day.minutes}m`}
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
                                ? "bg-sky-400/80"
                                : "bg-sky-400/40 group-hover:bg-sky-400/60"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          day.isToday ? "text-sky-300" : "text-zinc-500"
                        }`}
                      >
                        {day.isToday ? "Today" : day.dayName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Course Time Allocation */}
            <div className="apple-liquid-panel rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                  Course Time Allocation
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {sortedBreakdown.length} {sortedBreakdown.length === 1 ? "course" : "courses"}
                </span>
              </div>

              {sortedBreakdown.length === 0 ? (
                <div className="h-28 flex flex-col items-center justify-center text-center gap-1.5">
                  <Sparkles className="w-5 h-5 text-zinc-500" />
                  <p className="text-xs text-zinc-400">No focus sessions in this range.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-28 overflow-y-auto custom-scrollbar pr-1">
                  {sortedBreakdown.map((item) => {
                    const isGeneral =
                      !item.course || item.course.trim().toLowerCase() === "general study";
                    const theme = !isGeneral ? getThemeForCourse(item.course, courseColors) : null;
                    const pct =
                      totalMinutesNum > 0 ? Math.round((item.minutes / totalMinutesNum) * 100) : 0;

                    return (
                      <div key={item.course} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                theme ? "" : "bg-sky-400/75"
                              }`}
                              style={theme ? { backgroundColor: theme.dotHex } : undefined}
                            />
                            <span className="text-zinc-200 truncate" title={item.course}>
                              {item.course}
                            </span>
                          </span>
                          <span className="text-zinc-400 tabular-nums shrink-0 text-[11px]">
                            {item.hours}h · {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              theme ? "" : "bg-sky-400/75"
                            }`}
                            style={{
                              width: `${item.minutes > 0 ? Math.max(4, pct) : 0}%`,
                              ...(theme ? { backgroundColor: theme.dotHex, opacity: 0.85 } : {}),
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {sortedBreakdown.length > 0 && (
                <div className="mt-auto pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-zinc-500">Total focused</span>
                  <span className="text-zinc-200 font-semibold">
                    {currentStats.totalHours}h{" "}
                    <span className="text-zinc-500 font-normal">({totalMinutesNum}m)</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 12-Week Consistency Matrix */}
          <ConsistencyMatrix studySessions={studySessions} calibration={calibration} />

          {/* Recent Focus Blocks */}
          <div className="apple-liquid-panel rounded-2xl overflow-hidden flex flex-col lg:min-h-0">
            <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-zinc-400" />
                  Recent Focus Blocks
                </h3>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  Completed sessions logged from Focus Timer
                </p>
              </div>
              <span className="text-[10px] text-zinc-500 tabular-nums">
                {studySessions.length} logged
              </span>
            </div>

            <div className="p-3 space-y-2.5 max-h-[396px] lg:max-h-full lg:min-h-0 overflow-y-auto custom-scrollbar">
              {studySessions.length === 0 ? (
                <div className="py-6 px-3 text-center text-[11px] text-zinc-500">
                  Completed Focus Timer blocks automatically appear here.
                </div>
              ) : (
                studySessions.map((session, i) => {
                  const isGeneral =
                    !session.course || session.course.trim().toLowerCase() === "general study";
                  const theme = !isGeneral
                    ? getThemeForCourse(session.course, courseColors)
                    : null;
                  return (
                    <div
                      key={session.id || i}
                      className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05] flex items-center justify-between gap-3 text-xs hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            theme ? "" : "bg-sky-400/75"
                          }`}
                          style={theme ? { backgroundColor: theme.dotHex } : undefined}
                        />
                        <span
                          className="font-semibold text-zinc-100 truncate"
                          title={session.course}
                        >
                          {session.course || "General Study"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[10px] text-zinc-500 tabular-nums">
                          {session.date}
                        </span>
                        <span
                          className={`tabular-nums font-semibold text-[10px] px-2 py-0.5 rounded-lg border ${
                            theme
                              ? theme.badgeBg
                              : "bg-sky-400/10 border-sky-400/20 text-sky-300"
                          }`}
                        >
                          +{session.durationMinutes}m
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Pinned Overview & Exam Readiness Rail */}
        <aside className="min-w-0 flex flex-col gap-4 lg:h-full lg:min-h-0 lg:overflow-hidden">
          {/* Compact 2x2 Overview Card */}
          <div className="shrink-0 apple-liquid-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Overview
              </span>
              <span className="text-[11px] text-amber-300/90 tabular-nums flex items-center gap-1">
                <Flame className="w-3 h-3" />
                Best: {bestStreakDays}d
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Study Time</span>
                <span className="text-xl font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {currentStats.totalHours}
                  <span className="text-[11px] font-medium text-zinc-500 ml-1">h</span>
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">25m Sprints</span>
                <span className="text-xl font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {animatedBlocks}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Streak</span>
                <span
                  className={`text-xl font-bold tabular-nums leading-tight mt-0.5 block ${
                    continuity.currentStreak > 0 ? "text-amber-300" : "text-white"
                  }`}
                >
                  {animatedStreak}
                  <span className="text-[11px] font-medium text-zinc-500 ml-1">d</span>
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Avg Block</span>
                <span className="text-xl font-bold text-sky-300 tabular-nums leading-tight mt-0.5 block">
                  {avgSessionMins}
                  <span className="text-[11px] font-medium text-zinc-500 ml-1">m</span>
                </span>
              </div>
            </div>

            {continuity.needsEveningNudge && (
              <p className="text-[11px] text-amber-200/80 pt-0.5">
                {continuity.currentStreak > 0
                  ? "Log 1 focus block before midnight to keep your streak alive."
                  : "Log a focus block today to start a new streak."}
              </p>
            )}
          </div>

          {/* Exam Readiness Index (hugs content, scrolls when tall) */}
          <div className="apple-liquid-panel rounded-2xl overflow-hidden flex flex-col lg:min-h-0">
            <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-zinc-200">Exam Readiness</h3>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  Syllabus (65%) + focus (35%)
                </p>
              </div>
              <span className="text-[10px] text-zinc-500 tabular-nums">
                {examReadinessIndex.length} {examReadinessIndex.length === 1 ? "exam" : "exams"}
              </span>
            </div>

            <div className="p-3 space-y-2.5 max-h-[396px] lg:max-h-full lg:min-h-0 overflow-y-auto custom-scrollbar">
              {examReadinessIndex.length === 0 ? (
                <div className="py-6 px-3 text-center text-[11px] text-zinc-500">
                  No upcoming exams scheduled. Add exams in Grades to track readiness.
                </div>
              ) : (
                examReadinessIndex.map((item) => {
                  const badgeClass =
                    item.status === "On Track"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                      : item.status === "Priority"
                        ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                        : "bg-sky-500/15 text-sky-200 border-sky-400/30";
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-semibold text-zinc-100 truncate"
                          title={item.title}
                        >
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-lg border shrink-0 ${badgeClass}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-400/75 transition-[width] duration-300"
                          style={{ width: `${item.readinessPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] tabular-nums text-zinc-400">
                        <span>
                          {item.totalTopics > 0
                            ? `${item.readinessPct}% ready · ${item.completedTopics}/${item.totalTopics} topics`
                            : "Focus only · No topics added"}
                        </span>
                        <span>
                          {item.daysRemaining === 0 ? "Today" : `${item.daysRemaining}d left`}
                        </span>
                      </div>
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
