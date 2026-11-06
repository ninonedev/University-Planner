"use client";

import { downloadICSFile, generateICSContent } from "@/lib/icsExporter";
import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Clock,
  MapPin,
  Globe,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  User,
  Calendar as CalendarIcon,
  ArrowRight,
  FileText,
  Radio,
  Plus,
  Download,
  Trash2,
} from "lucide-react";
import { ParsedClassSession } from "@/lib/icsParser";
import {
  COURSE_PALETTES,
  getSavedCourseColors,
  saveCourseColor,
  getThemeForCourse,
} from "@/lib/courseColors";

interface TimetableViewProps {
  classes: ParsedClassSession[];
  onOpenSyncModal: () => void;
  onOpenLectureNote?: (session: ParsedClassSession, colorThemeName: string) => void;
  onOpenBooks?: (subjectName: string) => void;
  onCourseColorChange?: (courseTitle: string, colorKey: string) => void;
  onAddSession?: (session: ParsedClassSession) => void;
  onDeleteSession?: (target: string | ParsedClassSession) => void;
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
// Dynamic hour bounds derived per schedule
const PIXELS_PER_HOUR = 116;

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getCalendarWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function formatDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function TimetableView({
  classes,
  onOpenSyncModal,
  onOpenLectureNote,
  onOpenBooks,
  onCourseColorChange,
  onAddSession,
  onDeleteSession,
}: TimetableViewProps) {
  const [selectedClass, setSelectedClass] = useState<ParsedClassSession | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showWeekends, setShowWeekends] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_planner_show_weekends");
      if (saved !== null) return saved === "true";
    }
    const todayDay = new Date().getDay();
    return todayDay === 0 || todayDay === 6;
  });

  const toggleWeekends = () => {
    setShowWeekends((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("uni_planner_show_weekends", String(next));
      }
      return next;
    });
  };

  const [isCalendarMenuOpen, setIsCalendarMenuOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFileName, setExportFileName] = useState("university-timetable.ics");
  const [exportLocation, setExportLocation] = useState("Downloads");
  const [newSessionForm, setNewSessionForm] = useState({
    course: "",
    courseType: "LECTURE",
    instructor: "",
    dateStr: formatDateStr(new Date()),
    startTime: "09:00",
    endTime: "10:30",
    room: "",
  });

  const handleSaveNewSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionForm.course || !newSessionForm.dateStr) return;

    const [sH, sM] = newSessionForm.startTime.split(":").map(Number);
    const [eH, eM] = newSessionForm.endTime.split(":").map(Number);
    const d = new Date(newSessionForm.dateStr);
    const dayOfWeek = (d.getDay() + 6) % 7;

    const createdSession: ParsedClassSession = {
      id: "custom-" + Date.now(),
      course: newSessionForm.course,
      courseType: newSessionForm.courseType,
      courseCodeId: newSessionForm.course.substring(0, 6).toUpperCase(),
      title: newSessionForm.course,
      instructor: newSessionForm.instructor || "Self",
      dayOfWeek,
      dateStr: newSessionForm.dateStr,
      startTime: newSessionForm.startTime,
      endTime: newSessionForm.endTime,
      startMinutes: sH * 60 + sM,
      endMinutes: eH * 60 + eM,
      room: newSessionForm.room || "Room TBA",
    };

    onAddSession?.(createdSession);
    setIsAddModalOpen(false);
    setNewSessionForm({
      course: "",
      courseType: "LECTURE",
      instructor: "",
      dateStr: formatDateStr(new Date()),
      startTime: "09:00",
      endTime: "10:30",
      room: "",
    });
  };

  const [courseColors, setCourseColors] = useState<Record<string, string>>({});

  useEffect(() => {
    setCourseColors(getSavedCourseColors());
  }, []);

  const handleSetCourseColor = (rawCourseName: string, colorName: string) => {
    const trimmedTitle = rawCourseName.trim();
    const courseKey = trimmedTitle.toUpperCase();
    saveCourseColor(courseKey, colorName);
    setCourseColors((prev) => {
      const next = { ...prev, [courseKey]: colorName };
      if (selectedClass?.course) {
        const altKey = selectedClass.course.trim().toUpperCase();
        saveCourseColor(altKey, colorName);
        next[altKey] = colorName;
      }
      return next;
    });

    if (onCourseColorChange) {
      onCourseColorChange(trimmedTitle, colorName);
    }
  };

  const [currentWeekMonday, setCurrentWeekMonday] = useState<Date>(() => getMonday(new Date()));

  const weekDays = useMemo(() => {
    const daysCount = showWeekends ? 7 : 5;
    return Array.from({ length: daysCount }, (_, i) => {
      const d = new Date(currentWeekMonday);
      d.setDate(currentWeekMonday.getDate() + i);
      return d;
    });
  }, [currentWeekMonday, showWeekends]);

  const calendarWeek = useMemo(() => getCalendarWeekNumber(currentWeekMonday), [currentWeekMonday]);

  const navigateWeek = (weeks: number) => {
    const next = new Date(currentWeekMonday);
    next.setDate(currentWeekMonday.getDate() + weeks * 7);
    setCurrentWeekMonday(next);
  };

  const jumpToToday = () => {
    setCurrentWeekMonday(getMonday(new Date()));
  };

  const todayStr = formatDateStr(new Date());

  
  // Automatically expand grid hours if there are early morning or late night sessions
  const { gridStartHour, gridEndHour } = useMemo(() => {
    let minH = 8;
    let maxH = 20;

    for (const c of classes) {
      if (typeof c.startMinutes === "number" && !isNaN(c.startMinutes)) {
        const h = Math.floor(c.startMinutes / 60);
        if (h < minH) minH = Math.max(0, h);
      }
      if (typeof c.endMinutes === "number" && !isNaN(c.endMinutes)) {
        const h = Math.ceil(c.endMinutes / 60);
        if (h > maxH) maxH = Math.min(24, h);
      }
    }

    return { gridStartHour: minH, gridEndHour: maxH };
  }, [classes]);

  const hoursList = useMemo(() => {
    const hours = [];
    for (let h = gridStartHour; h <= gridEndHour; h++) {
      hours.push(`${String(h).padStart(2, "0")}:00`);
    }
    return hours;
  }, [gridStartHour, gridEndHour]);

  // Live ticker for current time
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Compute live in-progress and up-next classes
  const liveStatus = useMemo(() => {
    if (!classes || classes.length === 0) return null;

    const now = currentTime;
    const currentDay = now.getDay();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    const todayDateStr = formatDateStr(now);

    const classesForToday = classes.filter((c) =>
      c.dateStr ? c.dateStr === todayDateStr : c.dayOfWeek === currentDay
    );

    // 1. Is any class in progress right now today?
    const active = classesForToday.find(
      (c) => currentMin >= c.startMinutes && currentMin <= c.endMinutes
    );

    if (active) {
      const minsLeft = Math.max(1, active.endMinutes - currentMin);
      return {
        type: "active" as const,
        session: active,
        timeLabel: `${minsLeft} min${minsLeft === 1 ? "" : "s"} remaining`,
      };
    }

    // 2. Is there an upcoming class today?
    const upcomingToday = classesForToday
      .filter((c) => c.startMinutes > currentMin)
      .sort((a, b) => a.startMinutes - b.startMinutes)[0];

    if (upcomingToday) {
      const minsUntil = upcomingToday.startMinutes - currentMin;
      const h = Math.floor(minsUntil / 60);
      const m = minsUntil % 60;
      return {
        type: "upcoming" as const,
        session: upcomingToday,
        timeLabel: h > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${minsUntil}m`,
      };
    }

    // 3. Search subsequent upcoming days
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    for (let offset = 1; offset <= 14; offset++) {
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + offset);
      const targetDay = targetDate.getDay();
      const targetDateStr = formatDateStr(targetDate);

      const onDay = classes
        .filter((c) => (c.dateStr ? c.dateStr === targetDateStr : c.dayOfWeek === targetDay))
        .sort((a, b) => a.startMinutes - b.startMinutes);

      if (onDay.length > 0) {
        const next = onDay[0];
        const dayLabel = offset === 1 ? "Tomorrow" : dayNames[targetDay];
        return {
          type: "upcoming" as const,
          session: next,
          timeLabel: `${dayLabel} at ${next.startTime}`,
        };
      }
    }

    // Fallback: earliest class of the week
    const fallback = [...classes].sort(
      (a, b) => a.dayOfWeek * 1440 + a.startMinutes - (b.dayOfWeek * 1440 + b.startMinutes)
    )[0];
    return {
      type: "upcoming" as const,
      session: fallback,
      timeLabel: `${dayNames[fallback.dayOfWeek]} at ${fallback.startTime}`,
    };
  }, [classes, currentTime]);

  return (
    <div className="space-y-4 w-full h-full min-h-0 animate-in fade-in duration-150 flex flex-col">
      {/* Top Header Card */}
      <div className="relative z-30 p-4 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-2xl shadow-xl flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-[0_0_15px_rgba(56,189,248,0.15)]">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
              Weekly Timetable
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Live scheduled sessions, room navigation, and study blocks.
            </p>
          </div>
        </div>

        {/* Navigation & Actions Glass Dock */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Week Pager Dock */}
          <div className="flex items-center p-1 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-xl shadow-lg">
            <button
              onClick={() => navigateWeek(-1)}
              className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="px-3 py-0.5 flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded-lg border border-sky-400/30 shadow-[0_0_10px_rgba(56,189,248,0.2)]">
                KW {calendarWeek}
              </span>
              <span className="text-xs font-medium text-zinc-200 hidden sm:inline">
                {weekDays[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} –{" "}
                {weekDays[weekDays.length - 1].toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            <button
              onClick={() => navigateWeek(1)}
              className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={jumpToToday}
            className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm"
          >
            Today
          </button>

          <button
            onClick={toggleWeekends}
            className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm ${
              showWeekends
                ? "bg-sky-500/20 border-sky-400/40 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.2)]"
                : "bg-white/[0.03] hover:bg-white/[0.08] border-white/10 text-zinc-400 hover:text-zinc-200"
            }`}
            title="Toggle Saturday & Sunday"
          >
            {showWeekends ? "7 Days" : "5 Days"}
          </button>

          {/* Add Session Button */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-xs font-semibold text-black transition cursor-pointer shadow-lg shadow-amber-500/25 active:scale-95"
            title="Add custom class or study block"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Session</span>
          </button>

          {/* Calendar Sync / Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsCalendarMenuOpen(!isCalendarMenuOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer backdrop-blur-md shadow-sm active:scale-95"
              title="Calendar sync & export options"
            >
              <CalendarIcon className="w-3.5 h-3.5 text-sky-400" />
              <span>Calendar</span>
              <ChevronDown
                className={`w-3 h-3 text-zinc-400 transition-transform duration-200 ${
                  isCalendarMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isCalendarMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-[90]"
                  onClick={() => setIsCalendarMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-zinc-950/95 border border-white/20 shadow-2xl p-1.5 z-[100] flex flex-col gap-1 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-100">
                  <button
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      onOpenSyncModal();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/10 text-left transition cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-400" />
                    <span>Sync via URL / Moodle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      setIsExportModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/10 text-left transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Export to .ics file</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live In-Progress / Up Next Glass Banner */}
      {liveStatus && (
        <div className="p-4 rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-2xl transition-all flex flex-wrap items-center justify-between gap-3 shadow-xl shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2.5 rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(56,189,248,0.2)]">
              {liveStatus.type === "active" ? (
                <Radio className="w-4 h-4 animate-pulse text-sky-400" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border ${
                    liveStatus.type === "active"
                      ? "border-sky-400/40 bg-sky-500/20 text-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.25)]"
                      : "border-amber-400/40 bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {liveStatus.type === "active" ? "● Live In-Progress" : "Up Next"}
                </span>

                <span className="text-xs font-semibold text-white">
                  {liveStatus.timeLabel}
                </span>

                <span className="text-[11px] text-zinc-400 font-mono">
                  ({liveStatus.session.startTime} – {liveStatus.session.endTime})
                </span>
              </div>

              <div className="flex items-center gap-2.5 truncate">
                <h3 className="text-sm font-bold text-white truncate">
                  {liveStatus.session.title || liveStatus.session.course}
                </h3>
                {liveStatus.session.room && (
                  <span className="flex items-center gap-1 text-xs text-zinc-300 shrink-0 bg-white/[0.04] px-2 py-0.5 rounded-md border border-white/10">
                    <MapPin className="w-3 h-3 text-rose-400" />
                    {liveStatus.session.room}
                  </span>
                )}
                {liveStatus.session.instructor && (
                  <span className="flex items-center gap-1 text-xs text-zinc-400 shrink-0">
                    <User className="w-3 h-3 text-zinc-400" />
                    {liveStatus.session.instructor}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenLectureNote && (
              <button
                onClick={() => {
                  const courseName = liveStatus.session.course || liveStatus.session.title;
                  const palette = getThemeForCourse(courseName);
                  onOpenLectureNote(liveStatus.session, palette.name);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-white transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm"
              >
                <FileText className="w-3.5 h-3.5 text-indigo-400" />
                <span>Open Notes</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid: Liquid Glass Container with Sticky Day Headers */}
      <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-4 backdrop-blur-2xl shadow-2xl flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="min-w-[980px] flex flex-col flex-1 min-h-0">
          {/* Pinned Day Headers */}
          <div
            className="grid gap-3 border-b border-white/10 pb-3 mb-3 shrink-0 pr-2"
            style={{
              gridTemplateColumns: showWeekends
                ? "64px repeat(7, minmax(0, 1fr))"
                : "64px repeat(5, minmax(0, 1fr))",
            }}
          >
            <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider flex items-center justify-center font-bold">
              TIME
            </div>
            {weekDays.map((dayDate, i) => {
              const dStr = formatDateStr(dayDate);
              const isToday = dStr === todayStr;

              return (
                <div
                  key={dStr}
                  className={`text-center py-2.5 rounded-2xl border transition-all ${
                    isToday
                      ? "bg-gradient-to-b from-sky-500/25 to-sky-600/10 border-sky-400/50 text-white shadow-[0_0_20px_rgba(56,189,248,0.25)] ring-1 ring-sky-400/40 backdrop-blur-md"
                      : "bg-white/[0.02] border-white/5 text-zinc-300 hover:border-white/10"
                  }`}
                >
                  <div className="text-xs font-bold tracking-wide">{DAY_NAMES[i]}</div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 ${
                      isToday ? "text-sky-300 font-semibold" : "text-zinc-500"
                    }`}
                  >
                    {String(dayDate.getDate()).padStart(2, "0")}/
                    {String(dayDate.getMonth() + 1).padStart(2, "0")}/
                    {String(dayDate.getFullYear()).slice(-2)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Time scale & Columns */}
          <div
            className="overflow-y-auto pr-1"
            style={{ height: "calc(100vh - 270px)", maxHeight: "calc(100vh - 270px)" }}
          >
            <div
              className="grid gap-3 relative"
              style={{
                gridTemplateColumns: showWeekends
                  ? "64px repeat(7, minmax(0, 1fr))"
                  : "64px repeat(5, minmax(0, 1fr))",
                height: `${(gridEndHour - gridStartHour) * PIXELS_PER_HOUR}px`,
              }}
            >
              {/* Left Hour Ruler */}
              <div className="relative border-r border-white/5 pr-2 select-none">
                {hoursList.map((timeLabel, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === hoursList.length - 1;

                  return (
                    <div
                      key={timeLabel}
                      className={`absolute text-[10px] font-mono text-zinc-400 font-medium right-2 select-none ${
                        isFirst
                          ? "top-1"
                          : isLast
                          ? "-translate-y-full mb-1"
                          : "-translate-y-1/2"
                      }`}
                      style={{
                        top: isFirst ? undefined : `${idx * PIXELS_PER_HOUR}px`,
                      }}
                    >
                      {timeLabel}
                    </div>
                  );
                })}
              </div>

              {/* Day Columns */}
              {weekDays.map((dayDate) => {
                const dStr = formatDateStr(dayDate);
                const rawDayClasses = classes.filter((c) => c.dateStr === dStr);
                const dayClasses = rawDayClasses.filter(
                  (c, i, arr) =>
                    i ===
                    arr.findIndex(
                      (other) =>
                        other.id === c.id ||
                        (other.title === c.title &&
                          other.startTime === c.startTime &&
                          other.endTime === c.endTime &&
                          other.room === c.room)
                    )
                );
                const isToday = dStr === todayStr;

                return (
                  <div
                    key={dStr}
                    className={`relative rounded-2xl border transition-all ${
                      isToday
                        ? "border-sky-500/20 bg-sky-950/15"
                        : "border-white/5 bg-white/[0.015]"
                    }`}
                  >
                    {/* Hour divider lines */}
                    {Array.from({ length: gridEndHour - gridStartHour }).map((_, idx) => (
                      <div
                        key={idx}
                        className="absolute w-full border-t border-white/[0.04] pointer-events-none"
                        style={{ top: `${idx * PIXELS_PER_HOUR}px` }}
                      />
                    ))}

                    {/* Edge-to-edge Live Current Time Indicator */}
                    {isToday && (() => {
                      const nowMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
                      const gridStartMinutes = gridStartHour * 60;
                      const gridEndMinutes = gridEndHour * 60;
                      if (nowMinutes < gridStartMinutes || nowMinutes > gridEndMinutes) return null;
                      const timeTopPixels = ((nowMinutes - gridStartMinutes) / 60) * PIXELS_PER_HOUR;

                      return (
                        <div
                          className="absolute -left-[1px] -right-[1px] z-30 pointer-events-none"
                          style={{ top: `${timeTopPixels}px` }}
                        >
                          <div className="relative w-full h-[2px] bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,1)]">
                            <div className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,1)]" />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Class Session Cards with Glass styling */}
                    {dayClasses.map((cls) => {
                      const topMinutes = Math.max(0, cls.startMinutes - gridStartHour * 60);
                      const durationMinutes = Math.max(25, cls.endMinutes - cls.startMinutes);
                      const topPixels = (topMinutes / 60) * PIXELS_PER_HOUR;
                      const heightPixels = Math.max(78, (durationMinutes / 60) * PIXELS_PER_HOUR - 6);

                      const overlapping = dayClasses
                        .filter((c) => c.startMinutes < cls.endMinutes && c.endMinutes > cls.startMinutes)
                        .sort((a, b) => a.id.localeCompare(b.id));
                      const totalCols = overlapping.length;
                      const colIndex = overlapping.findIndex((c) => c.id === cls.id);

                      const leftStyle =
                        totalCols > 1 ? `calc(${(colIndex * 100) / totalCols}% + 2px)` : "4px";
                      const widthStyle =
                        totalCols > 1 ? `calc(${100 / totalCols}% - 4px)` : "calc(100% - 8px)";

                      const courseName = (cls.title || cls.course).trim();
                      const theme = getThemeForCourse(courseName, courseColors);

                      return (
                        <div
                          key={cls.id}
                          onClick={() => setSelectedClass(cls)}
                          className={`absolute rounded-2xl p-2.5 border flex flex-col justify-between transition-all group cursor-pointer z-10 hover:z-20 select-none overflow-hidden hover:scale-[1.015] active:scale-[0.99] ${theme.bg} ${theme.border}`}
                          style={{
                            top: `${topPixels}px`,
                            height: `${heightPixels}px`,
                            left: leftStyle,
                            width: widthStyle,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1 leading-none mb-1">
                            <span
                              className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-lg border truncate max-w-[90px] shadow-sm ${theme.badgeBg}`}
                            >
                              {cls.courseCodeId || cls.course}
                            </span>
                            <span className="text-[9.5px] font-mono text-zinc-300 font-semibold drop-shadow-sm">
                              {cls.startTime}–{cls.endTime}
                            </span>
                          </div>

                          <div className="text-[11.5px] font-bold text-white leading-[15px] line-clamp-2 my-auto pr-0.5 drop-shadow-sm">
                            {cls.title}
                          </div>

                          {cls.room && (
                            <div className="flex items-center gap-1 text-[10px] text-zinc-200 mt-1 shrink-0">
                              <MapPin className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                              <span className="truncate font-semibold drop-shadow-sm">{cls.room}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Screen-Centered Course Detail Modal mounted via Portal */}
      {typeof document !== "undefined" &&
        selectedClass &&
        createPortal(
          (() => {
            const rawCourseName = (selectedClass.title || selectedClass.course).trim();
            const currentTheme = getThemeForCourse(rawCourseName, courseColors);

            return (
              <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-[999] backdrop-blur-md animate-in fade-in duration-150">
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-zinc-950/90 border border-white/15 rounded-3xl max-w-md text-white w-full p-6 shadow-2xl space-y-4 backdrop-blur-2xl"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                      COURSE DATE INFORMATION
                    </span>
                    <button
                      onClick={() => setSelectedClass(null)}
                      className="text-zinc-400 hover:text-white p-1 rounded-xl hover:bg-white/10 transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Header with Live Color Dots */}
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-black/60 border border-white/10 flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-md">
                      {selectedClass.courseType?.includes("LECTURE") ? "LE" : "EX"}
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-400 tracking-wider uppercase block">
                          {selectedClass.courseType || "LECTURE"}
                        </span>
                        <div className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1.5 rounded-full border border-white/10 shrink-0 backdrop-blur-md">
                          {Object.entries(COURSE_PALETTES).map(([key, pal]) => {
                            const isSelected = currentTheme.name.toLowerCase() === key.toLowerCase();
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => handleSetCourseColor(rawCourseName, key)}
                                className={`w-4 h-4 rounded-full shrink-0 transition-all cursor-pointer relative ${
                                  isSelected
                                    ? "ring-2 ring-white scale-110 shadow-sm opacity-100"
                                    : "opacity-60 hover:opacity-100 hover:scale-105"
                                }`}
                                style={{ backgroundColor: pal.dotHex }}
                                title={`Set ${pal.name} theme`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {selectedClass.courseCodeId && (
                        <span className="inline-block px-2.5 py-0.5 rounded-lg bg-white/[0.04] text-xs font-mono font-medium text-zinc-300 border border-white/5">
                          {selectedClass.courseCodeId}
                        </span>
                      )}
                      <h3 className="text-base font-bold text-white pt-1 leading-snug">
                        {selectedClass.title}
                      </h3>
                    </div>
                  </div>

                  {/* Course Instructor */}
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="flex items-start gap-3">
                      <User className="w-5 h-5 text-zinc-400 mt-0.5 shrink-0" />
                      <div>
                        <span className="text-sm font-bold text-white block">Course Instructor</span>
                        <span className="text-xs text-zinc-400">{selectedClass.instructor || "Not specified"}</span>
                      </div>
                    </div>

                    {selectedClass.url && (
                      <a
                        href={selectedClass.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-xs font-bold text-sky-400 hover:text-sky-300 transition"
                      >
                        <span>GO TO COURSE</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="border-t border-white/10" />

                  {/* Date & Time */}
                  <div className="flex items-start gap-3">
                    <CalendarIcon className="w-5 h-5 text-zinc-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-sm font-bold text-white block">
                        {new Date(selectedClass.dateStr + "T00:00:00").toLocaleDateString("en-US", {
                          weekday: "long",
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <span className="text-xs text-zinc-400 font-mono">
                        {selectedClass.startTime} – {selectedClass.endTime}
                      </span>
                    </div>
                  </div>

                  {/* Room Location */}
                  <div className="flex items-start gap-3 pt-1">
                    <MapPin className="w-5 h-5 text-rose-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-sm font-bold text-white block">Room</span>
                      <span className="text-xs text-zinc-200 font-semibold">{selectedClass.room}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-2 space-y-2">
                    <button
                      onClick={() => {
                        if (onOpenBooks) {
                          const targetSubject = (selectedClass.title || selectedClass.course || "").trim();
                          onOpenBooks(targetSubject);
                        }
                        setSelectedClass(null);
                      }}
                      className="w-full py-2.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 backdrop-blur-md active:scale-95">
                  <BookOpen className="w-4 h-4 text-sky-400" />
                      <span>Open Course Books & PDFs</span>
                    </button>

                    <button
                      onClick={() => {
                        if (onOpenLectureNote) {
                          onOpenLectureNote(selectedClass, currentTheme.name.toLowerCase());
                        }
                        setSelectedClass(null);
                      }}
                      className="w-full py-2.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 backdrop-blur-md active:scale-95"
                    >
                      <FileText className="w-4 h-4 text-indigo-400" />
                      <span>Open / Take Lecture Notes for this Class</span>
                    </button>

                    {onDeleteSession && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(selectedClass);
                          setSelectedClass(null);
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold transition cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Session</span>
                      </button>
                    )}

                    <button
                      onClick={() => setSelectedClass(null)}
                      className="w-full py-2 bg-black/40 hover:bg-white/5 border border-white/5 text-zinc-400 hover:text-white text-xs font-medium rounded-2xl transition cursor-pointer backdrop-blur-md"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}

      {/* Screen-Centered Add Modal mounted via Portal */}
      {typeof document !== "undefined" &&
        isAddModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/75 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-100">
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-950/90 border border-white/15 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="text-base font-bold text-white">Add Class Session</h3>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-zinc-400 hover:text-white p-1 rounded-xl hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewSession} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1 font-medium">Course Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Architecture"
                    value={newSessionForm.course}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, course: e.target.value })}
                    className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none focus:border-amber-400 backdrop-blur-md transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">Session Type</label>
                    <select
                      value={newSessionForm.courseType}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, courseType: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md cursor-pointer"
                    >
                      <option value="LECTURE" className="bg-zinc-900">Lecture</option>
                      <option value="EXERCISE / CLASS" className="bg-zinc-900">Exercise / Tutorial</option>
                      <option value="LAB / PRACTICAL" className="bg-zinc-900">Lab / Practical</option>
                      <option value="STUDY BLOCK" className="bg-zinc-900">Study Block</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">Date</label>
                    <input
                      type="date"
                      required
                      value={newSessionForm.dateStr}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, dateStr: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">Start Time</label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.startTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, startTime: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">End Time</label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.endTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, endTime: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">Room / Location</label>
                    <input
                      type="text"
                      placeholder="e.g. HS 3 / Online"
                      value={newSessionForm.room}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, room: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md transition"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-medium">Instructor</label>
                    <input
                      type="text"
                      placeholder="e.g. Prof. Miller"
                      value={newSessionForm.instructor}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, instructor: e.target.value })}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white outline-none backdrop-blur-md transition"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl border border-white/10 text-zinc-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 font-semibold text-black shadow-lg shadow-amber-500/25 transition cursor-pointer active:scale-95"
                  >
                    Save Session
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Screen-Centered Export Modal mounted via Portal */}
      {typeof document !== "undefined" &&
        isExportModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-zinc-950/90 border border-white/15 rounded-3xl shadow-2xl p-6 space-y-4 backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                    <Download className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-sm text-white">Export Timetable (.ics)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  className="p-1 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider">
                    File Name
                  </label>
                  <input
                    type="text"
                    value={exportFileName}
                    onChange={(e) => setExportFileName(e.target.value)}
                    placeholder="university-timetable.ics"
                    className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-400 backdrop-blur-md transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider">
                    Destination Directory
                  </label>
                  <select
                    value={exportLocation}
                    onChange={(e) => setExportLocation(e.target.value)}
                    className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-400 backdrop-blur-md cursor-pointer"
                  >
                    <option value="Downloads" className="bg-zinc-900">~/Downloads</option>
                    <option value="Documents" className="bg-zinc-900">~/Documents</option>
                    <option value="Desktop" className="bg-zinc-900">~/Desktop</option>
                    <option value="Uni-Planner Calendar" className="bg-zinc-900">~/Documents/Uni-Planner</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    let finalName = exportFileName.trim() || "university-timetable.ics";
                    if (!finalName.endsWith(".ics")) finalName += ".ics";

                    const icsData = generateICSContent(classes);
                    const blob = new Blob([icsData], { type: "text/calendar;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.setAttribute("download", finalName);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);

                    setIsExportModalOpen(false);

                    window.dispatchEvent(
                      new CustomEvent("app-notification", {
                        detail: {
                          title: "Calendar Exported",
                          body: `Saved "${finalName}" to ~/${exportLocation}/${finalName}`,
                          type: "info",
                        },
                      })
                    );
                  }}
                  className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black shadow-lg shadow-emerald-500/25 transition cursor-pointer active:scale-95"
                >
                  Export & Save
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
