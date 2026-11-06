"use client";

import React, { useState, useMemo } from "react";
import {
  Flame,
  Clock,
  CheckCircle2,
  TrendingUp,
  Calendar,
  Layers,
  Sparkles,
  BarChart3,
  BookOpen,
  Zap,
  Target,
  ArrowUpRight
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
}

interface AnalyticsViewProps {
  analyticsData: AnalyticsData;
  studySessions?: StudySessionItem[];
}

const COURSE_PALETTE = [
  { bar: "from-indigo-500 to-cyan-400", text: "text-indigo-400", badge: "bg-indigo-500/10 border-indigo-500/20" },
  { bar: "from-emerald-500 to-teal-400", text: "text-emerald-400", badge: "bg-emerald-500/10 border-emerald-500/20" },
  { bar: "from-amber-500 to-orange-400", text: "text-amber-400", badge: "bg-amber-500/10 border-amber-500/20" },
  { bar: "from-rose-500 to-pink-500", text: "text-rose-400", badge: "bg-rose-500/10 border-rose-500/20" },
  { bar: "from-purple-500 to-indigo-500", text: "text-purple-400", badge: "bg-purple-500/10 border-purple-500/20" },
  { bar: "from-sky-500 to-blue-600", text: "text-sky-400", badge: "bg-sky-500/10 border-sky-500/20" },
];

export default function AnalyticsView({ analyticsData, studySessions = [] }: AnalyticsViewProps) {
  const [timeRange, setTimeRange] = useState<"all" | "7d" | "30d">("all");

  // Filter study sessions based on time range
  const filteredSessions = useMemo(() => {
    if (timeRange === "all" || studySessions.length === 0) return studySessions;
    const now = new Date();
    const daysLimit = timeRange === "7d" ? 7 : 30;
    const cutoff = new Date(now.getTime() - daysLimit * 24 * 60 * 60 * 1000);

    return studySessions.filter((s) => {
      const sessionDate = new Date(s.date);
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

    return {
      totalHours: (totalMinutes / 60).toFixed(1),
      totalBlocks: Math.round(totalMinutes / 25),
      streakDays: daysStudied.size,
      courseBreakdown: Object.entries(totals).map(([course, mins]) => ({
        course,
        hours: (mins / 60).toFixed(1),
        minutes: mins,
      })),
    };
  }, [timeRange, filteredSessions, analyticsData, studySessions.length]);

  // Last 7 days distribution
  const last7Days = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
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
  const totalMinutesNum = currentStats.courseBreakdown.reduce((acc, c) => acc + c.minutes, 0);

  return (
    <div className="space-y-6 w-full max-w-6xl mx-auto pb-12 select-none animate-in fade-in duration-200">
      {/* Top Header & Range Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white/[0.03] dark:bg-white/[0.02] border border-white/10 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.35)] relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)]">
              Focus & Productivity Insights
            </h1>
          </div>
          <p className="text-xs text-[var(--text-muted,#888)] pl-9">
            Real-time analytics synthesized from your Pomodoro focus intervals and active study blocks.
          </p>
        </div>

        {/* Liquid Glass Filter Pills */}
        <div className="relative flex items-center p-1 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md self-start sm:self-auto">
          {(["7d", "30d", "all"] as const).map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
                timeRange === range
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30 scale-[1.02]"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {range === "7d" ? "Last 7 Days" : range === "30d" ? "Past 30 Days" : "All Time"}
            </button>
          ))}
        </div>
      </div>

      {/* Hero Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Time */}
        <div className="relative p-5 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-lg hover:border-indigo-500/30 transition-all duration-300 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-indigo-500/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-all duration-300" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider font-mono text-[10px]">Study Time</span>
            <Clock className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-white">
              {currentStats.totalHours}
            </span>
            <span className="text-xs font-semibold text-zinc-400">hours</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">
            {timeRange === "all" ? "Total focused duration" : `Filtered for ${timeRange}`}
          </span>
        </div>

        {/* Blocks Completed */}
        <div className="relative p-5 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-lg hover:border-emerald-500/30 transition-all duration-300 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all duration-300" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider font-mono text-[10px]">Pomodoro Blocks</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-white">
              {currentStats.totalBlocks}
            </span>
            <span className="text-xs font-semibold text-zinc-400">sprints</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">25-minute study intervals</span>
        </div>

        {/* Active Days / Streak */}
        <div className="relative p-5 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-lg hover:border-amber-500/30 transition-all duration-300 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all duration-300" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider font-mono text-[10px]">Active Days</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-amber-300">
              {currentStats.streakDays}
            </span>
            <span className="text-xs font-semibold text-zinc-400">days</span>
          </div>
          <span className="text-[11px] text-zinc-400 mt-2 block">Consistency tracked</span>
        </div>

        {/* Focus Efficiency */}
        <div className="relative p-5 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl shadow-lg hover:border-purple-500/30 transition-all duration-300 group overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-purple-500/10 rounded-full blur-2xl group-hover:bg-purple-500/20 transition-all duration-300" />
          <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
            <span className="uppercase tracking-wider font-mono text-[10px]">Average Session</span>
            <Target className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-white">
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

      {/* Interactive Middle Row: 7-Day Activity Rhythm & Course Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 7-Day Rhythm Visualizer */}
        <div className="lg:col-span-5 p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                7-Day Study Rhythm
              </h3>
              <span className="text-[11px] text-zinc-400 font-mono">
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
                  <span className="text-[10px] font-mono font-medium text-zinc-400 group-hover:text-indigo-300 transition-colors">
                    {day.minutes > 0 ? `${day.minutes}m` : "-"}
                  </span>
                  <div className="w-full bg-white/[0.04] rounded-xl h-full flex items-end p-1 border border-white/5 overflow-hidden">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${
                        day.minutes > 0
                          ? day.isToday
                            ? "bg-gradient-to-t from-indigo-600 to-cyan-400 shadow-[0_0_12px_rgba(99,102,241,0.5)]"
                            : "bg-gradient-to-t from-indigo-600/70 to-indigo-400/80"
                          : "bg-white/[0.02]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-mono tracking-tight uppercase ${
                      day.isToday ? "text-indigo-400 font-bold" : "text-zinc-500"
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
        <div className="lg:col-span-7 p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                Course Time Allocation
              </h3>
              <span className="text-[11px] text-zinc-400 font-mono">
                {currentStats.courseBreakdown.length} Active Courses
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Proportional distribution of focused study investment per course.
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {currentStats.courseBreakdown.length === 0 ? (
              <div className="text-center py-10 px-4 rounded-2xl bg-white/[0.02] border border-white/5">
                <Sparkles className="w-6 h-6 text-indigo-400/60 mx-auto mb-2" />
                <p className="text-xs text-zinc-400">No focus sprints recorded for this duration.</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Launch the Focus Timer from the sidebar to log your first session.
                </p>
              </div>
            ) : (
              currentStats.courseBreakdown.map((item, idx) => {
                const palette = COURSE_PALETTE[idx % COURSE_PALETTE.length];
                const pct =
                  totalMinutesNum > 0
                    ? Math.round((item.minutes / totalMinutesNum) * 100)
                    : 0;

                return (
                  <div key={item.course} className="space-y-1.5 group">
                    <div className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-mono font-semibold uppercase ${palette.badge} ${palette.text}`}
                        >
                          {item.course}
                        </span>
                        <span className="text-[11px] text-zinc-400">{pct}%</span>
                      </div>
                      <span className="font-mono text-zinc-300 font-medium">
                        {item.hours}h <span className="text-zinc-500 text-[11px]">({item.minutes}m)</span>
                      </span>
                    </div>

                    <div className="w-full bg-white/[0.04] h-2.5 rounded-full overflow-hidden border border-white/5 p-0.5">
                      <div
                        className={`bg-gradient-to-r ${palette.bar} h-full rounded-full transition-all duration-500 shadow-sm`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Logged Sessions */}
      <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Recent Focus Blocks Log
          </h3>
          <span className="text-[11px] text-zinc-400 font-mono">
            Showing latest {Math.min(8, studySessions.length)} of {studySessions.length} sessions
          </span>
        </div>

        {studySessions.length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500">
            Sessions completed in Focus Timer automatically record here with timestamp, course, and duration.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {studySessions.slice(0, 8).map((session, i) => (
              <div
                key={session.id || i}
                className="p-3.5 rounded-2xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 hover:border-white/15 transition-all duration-200 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-zinc-500">{session.date}</span>
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    +{session.durationMinutes}m
                  </span>
                </div>
                <div className="mt-2 text-xs font-semibold text-white truncate" title={session.course}>
                  {session.course || "General Study"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
