"use client";

import { downloadICSFile, generateICSContent } from "@/lib/icsExporter";
import { useState, useMemo, useEffect } from "react";
import { BookOpen, Clock, MapPin, Globe, ChevronLeft, ChevronRight, ChevronDown, 
  X, User, Calendar as CalendarIcon, ArrowRight, FileText, Sparkles, Radio , Plus, Download, Trash2 } from "lucide-react";
import { ParsedClassSession } from "@/lib/icsParser";
import { 
  COURSE_PALETTES, 
  getSavedCourseColors, 
  saveCourseColor, 
  getThemeForCourse 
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
const GRID_START_HOUR = 8;
const GRID_END_HOUR = 20;
const PIXELS_PER_HOUR = 112;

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
  onCourseColorChange 
, onAddSession, onDeleteSession}: TimetableViewProps) {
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
    // Save under both the full title and normalized course name to ensure all grid cards match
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

  const initialDate = useMemo(() => {
    const datesWithClasses = classes.map((c) => c.dateStr).filter(Boolean).sort();
    if (datesWithClasses.length > 0) {
      const [y, m, d] = datesWithClasses[0].split("-").map(Number);
      return new Date(y, m - 1, d);
    }
    return new Date();
  }, [classes]);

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

  const hoursList = useMemo(() => {
    const hours = [];
    for (let h = GRID_START_HOUR; h <= GRID_END_HOUR; h++) {
      hours.push(`${String(h).padStart(2, "0")}:00`);
    }
    return hours;
  }, []);

  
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

    // Filter strictly to classes scheduled for today
    const classesForToday = classes.filter(c => 
      c.dateStr ? c.dateStr === todayDateStr : c.dayOfWeek === currentDay
    );

    // 1. Is any class in progress right now today?
    const active = classesForToday.find(
      c => currentMin >= c.startMinutes && currentMin <= c.endMinutes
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
      .filter(c => c.startMinutes > currentMin)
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

    // 3. Search subsequent upcoming days (respecting specific calendar dateStr)
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    for (let offset = 1; offset <= 14; offset++) {
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + offset);
      const targetDay = targetDate.getDay();
      const targetDateStr = formatDateStr(targetDate);

      // Match against specific calendar date if available, otherwise day of the week
      const onDay = classes
        .filter(c => c.dateStr ? c.dateStr === targetDateStr : c.dayOfWeek === targetDay)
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
    const fallback = [...classes].sort((a, b) => (a.dayOfWeek * 1440 + a.startMinutes) - (b.dayOfWeek * 1440 + b.startMinutes))[0];
    return {
      type: "upcoming" as const,
      session: fallback,
      timeLabel: `${dayNames[fallback.dayOfWeek]} at ${fallback.startTime}`,
    };
  }, [classes, currentTime]);


  return (
    <div className="space-y-4 w-full h-full min-h-0 animate-in fade-in duration-150 flex flex-col">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2C2C2C] pb-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
              Weekly Timetable & Room Finder
            </h1>
            <p className="text-xs text-[#888]">Scheduled sessions with color-coded courses and room locations.</p>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-1 gap-1 shadow-sm">
            <button
              onClick={() => navigateWeek(-1)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="px-3 py-1 flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/80 px-2 py-0.5 rounded border border-blue-800/40">
                KW {calendarWeek}
              </span>
              <span className="text-xs font-medium text-[var(--text-main)]">
                {weekDays[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} –{" "}
                {weekDays[4].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </div>

            <button
              onClick={() => navigateWeek(1)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={jumpToToday}
            className="px-3 py-1.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition cursor-pointer"
          >
            Current Week
          </button>
          <button
            onClick={toggleWeekends}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              showWeekends
                ? "bg-blue-600/20 border-blue-500/40 text-blue-400"
                : "bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-muted)]"
            }`}
            title="Toggle Saturday & Sunday"
          >
            {showWeekends ? "7 Days" : "5 Days"}
          </button>

          
          {/* Primary Action: Add Session */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white transition cursor-pointer shadow-sm active:scale-95"
            title="Add custom class or study block"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Session</span>
          </button>

          {/* Calendar Sync / Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsCalendarMenuOpen(!isCalendarMenuOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition cursor-pointer shadow-sm"
              title="Calendar sync & export options"
            >
              <CalendarIcon className="w-3.5 h-3.5 text-blue-400" />
              <span>Calendar</span>
              <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
            </button>

            {isCalendarMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setIsCalendarMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] shadow-xl p-1 z-30 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      onOpenSyncModal();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] text-left transition"
                  >
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>Sync via URL / Moodle</span>
                  </button>

                                    <button
                    type="button"
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      setIsExportModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] text-left transition cursor-pointer"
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

      
      {/* Live In-Progress / Up Next Banner */}
      {liveStatus && (
        <div className="p-3.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] transition-all flex flex-wrap items-center justify-between gap-3 shadow-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-500 flex items-center justify-center">
              {liveStatus.type === "active" ? <Radio className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full border border-blue-500/30 bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  {liveStatus.type === "active" ? "● Live In-Progress" : "Up Next"}
                </span>

                <span className="text-xs font-semibold text-[var(--text-main)]">
                  {liveStatus.timeLabel}
                </span>

                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  ({liveStatus.session.startTime} – {liveStatus.session.endTime})
                </span>
              </div>

              <div className="flex items-center gap-2 truncate">
                <h3 className="text-sm font-bold text-[var(--text-main)] truncate">
                  {liveStatus.session.title || liveStatus.session.course}
                </h3>
                {liveStatus.session.room && (
                  <span className="flex items-center gap-1 text-xs text-[var(--text-muted)] shrink-0">
                    <MapPin className="w-3 h-3 text-[var(--text-muted)]" />
                    {liveStatus.session.room}
                  </span>
                )}
                {liveStatus.session.instructor && (
                  <span className="flex items-center gap-1 text-xs text-[var(--text-muted)] shrink-0">
                    <User className="w-3 h-3" />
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
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition cursor-pointer shadow-sm"
              >
                <FileText className="w-3.5 h-3.5 text-indigo-400" />
                <span>Open Notes</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid: Sticky Headers + Independently Scrollable Day-Grid */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 shadow-inner flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="min-w-[980px] flex flex-col flex-1 min-h-0">
          {/* Pinned Day Headers (never scroll out of view) */}
          <div className="grid gap-2.5 border-b border-[#2C2C30] pb-2.5 mb-2.5 shrink-0 pr-2" style={{ gridTemplateColumns: showWeekends ? "64px repeat(7, minmax(0, 1fr))" : "64px repeat(5, minmax(0, 1fr))" }}>
            <div className="text-[10px] font-mono text-[#666] flex items-center justify-center">TIME</div>
            {weekDays.map((dayDate, i) => {
              const dStr = formatDateStr(dayDate);
              const isToday = dStr === todayStr;

              return (
                <div
                  key={dStr}
                  className={`text-center py-2 rounded-xl border transition-all ${
                    isToday
                      ? "bg-blue-600 border-blue-500 text-white shadow-md ring-2 ring-blue-500/20"
                      : "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-main)]"
                  }`}
                >
                  <div className="text-xs font-bold tracking-wide">{DAY_NAMES[i]}</div>
                  <div className={`text-[10px] font-mono mt-0.5 ${isToday ? "text-blue-100 font-medium" : "text-[var(--text-muted)]"}`}>
                    {String(dayDate.getDate()).padStart(2, "0")}/{String(dayDate.getMonth() + 1).padStart(2, "0")}/{String(dayDate.getFullYear()).slice(-2)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Time scale & Columns: The ONLY scrollable region */}
          <div className="overflow-y-auto pr-1" style={{ height: "calc(100vh - 270px)", maxHeight: "calc(100vh - 270px)" }}>
            <div
              className="grid gap-2.5 relative"
            style={{
              gridTemplateColumns: showWeekends ? "64px repeat(7, minmax(0, 1fr))" : "64px repeat(5, minmax(0, 1fr))",
              height: `${(GRID_END_HOUR - GRID_START_HOUR) * PIXELS_PER_HOUR}px`
            }}
          >
            <div className="relative border-r border-[#27272A] pr-2 select-none">
              {hoursList.map((timeLabel, idx) => (
                <div
                  key={timeLabel}
                  className="absolute text-[10px] font-mono text-[#666] -translate-y-2 right-2"
                  style={{ top: `${idx * PIXELS_PER_HOUR}px` }}
                >
                  {timeLabel}
                </div>
              ))}
            </div>

            {weekDays.map((dayDate) => {
              const dStr = formatDateStr(dayDate);
              const rawDayClasses = classes.filter((c) => c.dateStr === dStr);
              // Deduplicate identical events from duplicate .ics imports
              const dayClasses = rawDayClasses.filter((c, i, arr) =>
                i === arr.findIndex((other) =>
                  (other.id === c.id) ||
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
                  className={`relative rounded-xl border border-dashed transition ${
                    isToday ? "border-blue-900/40 bg-blue-950/5" : "border-[var(--border-color)] bg-[var(--bg-surface)]/40"
                  }`}
                >
                  {Array.from({ length: GRID_END_HOUR - GRID_START_HOUR }).map((_, idx) => (
                    <div
                      key={idx}
                      className="absolute w-full border-t border-[#232326] pointer-events-none"
                      style={{ top: `${idx * PIXELS_PER_HOUR}px` }}
                    />
                  ))}

                  {/* Edge-to-edge Live Current Time Line for Today */}
                  {isToday && (() => {
                    const nowMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
                    const gridStartMinutes = GRID_START_HOUR * 60;
                    const gridEndMinutes = GRID_END_HOUR * 60;
                    if (nowMinutes < gridStartMinutes || nowMinutes > gridEndMinutes) return null;
                    const timeTopPixels = ((nowMinutes - gridStartMinutes) / 60) * PIXELS_PER_HOUR;

                    return (
                      <div
                        className="absolute -left-[1px] -right-[1px] z-30 pointer-events-none"
                        style={{ top: `${timeTopPixels}px` }}
                      >
                        <div className="relative w-full h-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]">
                          <div className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,1)]" />
                        </div>
                      </div>
                    );
                  })()}

                  

                  {dayClasses.map((cls) => {
                    const topMinutes = Math.max(0, cls.startMinutes - GRID_START_HOUR * 60);
                    const durationMinutes = Math.max(25, cls.endMinutes - cls.startMinutes);
                    const topPixels = (topMinutes / 60) * PIXELS_PER_HOUR;
                    const heightPixels = Math.max(76, (durationMinutes / 60) * PIXELS_PER_HOUR - 4);

                    // Overlap detection: find all classes that share this time slot
                    const overlapping = dayClasses
                      .filter((c) => c.startMinutes < cls.endMinutes && c.endMinutes > cls.startMinutes)
                      .sort((a, b) => a.id.localeCompare(b.id));
                    const totalCols = overlapping.length;
                    const colIndex = overlapping.findIndex((c) => c.id === cls.id);

                    const leftStyle = totalCols > 1
                      ? `calc(${(colIndex * 100) / totalCols}% + 2px)`
                      : "4px";
                    const widthStyle = totalCols > 1
                      ? `calc(${100 / totalCols}% - 4px)`
                      : "calc(100% - 8px)";

                    const courseName = (cls.title || cls.course).trim();
                    const theme = getThemeForCourse(courseName, courseColors);

                    return (
                      <div
                        key={cls.id}
                        onClick={() => setSelectedClass(cls)}
                        className={`absolute rounded-xl p-2 border shadow-md flex flex-col justify-between transition group cursor-pointer z-10 hover:z-20 select-none overflow-hidden ${theme.bg} ${theme.border}`}
                        style={{
                          top: `${topPixels}px`,
                          height: `${heightPixels}px`,
                          left: leftStyle,
                          width: widthStyle,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1 leading-none mb-1">
                          <span className={`text-[8.5px] font-mono font-bold px-1 py-0.5 rounded border truncate max-w-[80px] ${theme.badgeBg}`}>
                            {cls.courseCodeId || cls.course}
                          </span>
                          <span className="text-[9px] font-mono text-[var(--text-muted)] shrink-0 font-semibold">
                            {cls.startTime}–{cls.endTime}
                          </span>
                        </div>

                        <div className="text-[11px] font-semibold text-[var(--text-main)] leading-[14px] line-clamp-2 my-auto pr-0.5">
                          {cls.title}
                        </div>

                        {cls.room && (
                          <div className="flex items-center gap-1 text-[9.5px] text-[var(--text-main)] mt-1 shrink-0">
                            <MapPin className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                            <span className="truncate font-medium">{cls.room}</span>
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

      {/* Pop-up Course Detail Modal */}
      {selectedClass && (() => {
        const rawCourseName = (selectedClass.title || selectedClass.course).trim();
        const currentTheme = getThemeForCourse(rawCourseName, courseColors);

        return (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
            <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl max-w-md text-[var(--text-main)] w-full p-5 shadow-2xl space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#2D2D32] pb-3">
                <span className="text-xs font-bold tracking-widest text-[#AAA] uppercase">
                  COURSE DATE INFORMATION
                </span>
                <button
                  onClick={() => setSelectedClass(null)}
                  className="text-[#888] hover:text-[var(--text-main)] p-1 rounded-lg hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Course Header with Live Color Dots */}
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-black border border-[#333] flex items-center justify-center font-bold text-sm text-[var(--text-main)] shrink-0 shadow-md">
                  {selectedClass.courseType?.includes("LECTURE") ? "LE" : "EX"}
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#888] tracking-wider uppercase block">
                      {selectedClass.courseType || "LECTURE"}
                    </span>
                    <div className="flex items-center gap-2 bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-full border border-[var(--border-color)] text-[var(--text-main)] shrink-0">
                      {Object.entries(COURSE_PALETTES).map(([key, pal]) => {
                        const isSelected = currentTheme.name.toLowerCase() === key.toLowerCase();
                        const dotHex = key === "emerald" ? "#10b981" :
                                       key === "indigo" ? "#6366f1" :
                                       key === "blue" ? "#3b82f6" :
                                       key === "purple" ? "#a855f7" :
                                       key === "amber" ? "#f59e0b" :
                                       key === "rose" ? "#f43f5e" : "#06b6d4";

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleSetCourseColor(rawCourseName, key)}
                            className={`w-4 h-4 rounded-full shrink-0 transition-all cursor-pointer relative ${
                              isSelected
                                ? "ring-2 ring-white scale-110 shadow-sm opacity-100"
                                : "opacity-50 hover:opacity-100 hover:scale-105"
                            }`}
                            style={{ backgroundColor: dotHex }}
                            title={`Set ${pal.name} theme`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {selectedClass.courseCodeId && (
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-xs font-mono font-medium text-[var(--text-main)]">
                      {selectedClass.courseCodeId}
                    </span>
                  )}
                  <h3 className="text-base font-bold text-[var(--text-main)] pt-1 leading-snug">
                    {selectedClass.title}
                  </h3>
                </div>
              </div>

              {/* Course Instructor */}
              <div className="flex items-start justify-between gap-3 pt-1">
                <div className="flex items-start gap-3">
                  <User className="w-5 h-5 text-[#888] mt-0.5 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-[var(--text-main)] block">Course Instructor</span>
                    <span className="text-xs text-[#AAA]">{selectedClass.instructor || "Not specified"}</span>
                  </div>
                </div>

                {selectedClass.url && (
                  <a
                    href={selectedClass.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs font-bold text-[var(--text-main)] hover:text-blue-400 transition"
                  >
                    <span>GO TO COURSE</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="border-t border-[#2D2D32]" />

              {/* Date & Time */}
              <div className="flex items-start gap-3">
                <CalendarIcon className="w-5 h-5 text-[#888] mt-0.5 shrink-0" />
                <div>
                  <span className="text-sm font-bold text-[var(--text-main)] block">
                    {new Date(selectedClass.dateStr + "T00:00:00").toLocaleDateString("en-US", {
                      weekday: "long",
                      day: "2-digit",
                      month: "long",
                      year: "numeric"
                    })}
                  </span>
                  <span className="text-xs text-[#AAA] font-mono">
                    {selectedClass.startTime} – {selectedClass.endTime}
                  </span>
                </div>
              </div>

              {/* Room Location */}
              <div className="flex items-start gap-3 pt-1">
                <MapPin className="w-5 h-5 text-rose-400 mt-0.5 shrink-0" />
                <div>
                  <span className="text-sm font-bold text-[var(--text-main)] block">Room</span>
                  <span className="text-xs text-[var(--text-main)] font-semibold">{selectedClass.room}</span>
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
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <BookOpen className="w-4 h-4 text-[var(--text-main)]" />
                  <span>Open Course Books & PDFs</span>
                </button>

                <button
                  onClick={() => {
                    if (onOpenLectureNote) {
                      onOpenLectureNote(selectedClass, currentTheme.name.toLowerCase());
                    }
                    setSelectedClass(null);
                  }}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <FileText className="w-4 h-4" />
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
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold transition cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Session</span>
                  </button>
                )}

                <button
                  onClick={() => setSelectedClass(null)}
                  className="w-full py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs font-medium rounded-xl transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    
      {/* Create Session Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
              <h3 className="text-base font-semibold text-[var(--text-main)]">Add Class Session</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNewSession} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-medium">Course Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Software Architecture"
                  value={newSessionForm.course}
                  onChange={(e) => setNewSessionForm({ ...newSessionForm, course: e.target.value })}
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">Session Type</label>
                  <select
                    value={newSessionForm.courseType}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, courseType: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  >
                    <option value="LECTURE">Lecture</option>
                    <option value="EXERCISE / CLASS">Exercise / Tutorial</option>
                    <option value="LAB / PRACTICAL">Lab / Practical</option>
                    <option value="STUDY BLOCK">Study Block</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">Date</label>
                  <input
                    type="date"
                    required
                    value={newSessionForm.dateStr}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, dateStr: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">Start Time</label>
                  <input
                    type="time"
                    required
                    value={newSessionForm.startTime}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">End Time</label>
                  <input
                    type="time"
                    required
                    value={newSessionForm.endTime}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">Room / Location</label>
                  <input
                    type="text"
                    placeholder="e.g. HS 3 / Online"
                    value={newSessionForm.room}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, room: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-medium">Instructor</label>
                  <input
                    type="text"
                    placeholder="e.g. Prof. Miller"
                    value={newSessionForm.instructor}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, instructor: e.target.value })}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 font-semibold text-white shadow transition cursor-pointer"
                >
                  Save Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    
      {/* Interactive ICS Export Dialog */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Download className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Export Timetable (.ics)</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="p-1 rounded-md text-stone-400 hover:text-stone-200 hover:bg-white/5 transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 mb-1 uppercase tracking-wider">
                  File Name
                </label>
                <input
                  type="text"
                  value={exportFileName}
                  onChange={(e) => setExportFileName(e.target.value)}
                  placeholder="university-timetable.ics"
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-main)] focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 mb-1 uppercase tracking-wider">
                  Destination Directory
                </label>
                <select
                  value={exportLocation}
                  onChange={(e) => setExportLocation(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-main)] focus:outline-none focus:border-amber-500"
                >
                  <option value="Downloads">~/Downloads</option>
                  <option value="Documents">~/Documents</option>
                  <option value="Desktop">~/Desktop</option>
                  <option value="Uni-Planner Calendar">~/Documents/Uni-Planner</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-stone-400 hover:text-stone-200 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  let finalName = exportFileName.trim() || "university-timetable.ics";
                  if (!finalName.endsWith(".ics")) finalName += ".ics";

                  // Generate file and trigger standard browser download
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

                  // Dispatch in-app notification with the selected path & name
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
                className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm transition"
              >
                Export & Save
              </button>
            </div>
          </div>
        </div>
      )}

</div>
  );
}
