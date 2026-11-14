"use client";

import {
  downloadICSFile,
  generateICSContent } from "@/lib/icsExporter";
import { useState,
  useMemo,
  useEffect,
  useRef } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Clock,
  Compass,
  MapPin,
  Play,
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
  workspaceId?: string;
  classes: ParsedClassSession[];
  onOpenSyncModal: () => void;
  onOpenLectureNote?: (session: ParsedClassSession, colorThemeName: string) => void;
  onOpenBooks?: (subjectName: string) => void;
  onOpenCourseHub?: (courseName: string) => void;
  onOpenCourseHub?: (courseName: string) => void;
  onCourseColorChange?: (courseTitle: string, colorKey: string) => void;
  onAddSession?: (session: ParsedClassSession) => void;
  onDeleteSession?: (target: string | ParsedClassSession) => void;
  workWeekOnly?: boolean;
  timeFormat?: "24h" | "12h";
  autoScroll?: boolean;
  dimPastClasses?: boolean;
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PIXELS_PER_HOUR = 116;

function formatTimeString(timeStr: string, fmt: "24h" | "12h" = "24h"): string {
  if (!timeStr || fmt === "24h") return timeStr;
  const [hStr, mStr] = timeStr.split(":");
  const h = parseInt(hStr, 10);
  if (isNaN(h)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr || "00"} ${period}`;
}

function formatGridHour(h: number, fmt: "24h" | "12h" = "24h"): string {
  if (fmt === "12h") {
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:00 ${period}`;
  }
  return `${String(h).padStart(2, "0")}:00`;
}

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
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function TimetableView({
  workWeekOnly = true,
  timeFormat = "24h",
  autoScroll = true,
  dimPastClasses = true,

  workspaceId,
  classes,
  onOpenSyncModal,
  onOpenLectureNote,
  onOpenBooks,
  onOpenCourseHub,
  onOpenCourseHub,
  onCourseColorChange,
  onAddSession,
  onDeleteSession,
}: TimetableViewProps) {
  const [currentMonday, setCurrentMonday] = useState<Date>(() => getMonday(new Date()));
  const [showWeekends, setShowWeekends] = useState(!workWeekOnly);

  useEffect(() => {
    setShowWeekends(!workWeekOnly);
  }, [workWeekOnly]);
  const [selectedClass, setSelectedClass] = useState<ParsedClassSession | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isCalendarMenuOpen, setIsCalendarMenuOpen] = useState(false);
  const [courseColors, setCourseColors] = useState<Record<string, string>>({});

  // Add Session modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSessionForm, setNewSessionForm] = useState({
    course: "",
    courseType: "LECTURE",
    dateStr: formatDateStr(new Date()),
    startTime: "09:00",
    endTime: "10:30",
    room: "",
    instructor: "",
  });

  // Export Modal state
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFileName, setExportFileName] = useState("university-timetable.ics");
  const [exportLocation, setExportLocation] = useState("Downloads");

  
  useEffect(() => {
    setCourseColors(getSavedCourseColors());
  }, [workspaceId, classes]);


  useEffect(() => {
    const handleSync = (e?: any) => {
      if (e?.detail?.colors) {
        setCourseColors(e.detail.colors);
      } else {
        setCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("focus", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("uni_planner_color_change" as any, handleSync);
    return () => {
      window.removeEventListener("focus", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("uni_planner_color_change" as any, handleSync);
    };
  }, []);

  const handleSetCourseColor = (courseTitle: string, colorKey: string, secondaryKeys: string[] = []) => {
    saveCourseColor(courseTitle, colorKey, secondaryKeys);
    const updated = getSavedCourseColors();
    setCourseColors(updated);
    if (onCourseColorChange) {
      onCourseColorChange(courseTitle, colorKey);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  const navigateWeek = (direction: number) => {
    setCurrentMonday((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + direction * 7);
      return next;
    });
  };

  const jumpToToday = () => {
    setCurrentMonday(getMonday(new Date()));
  };

  const toggleWeekends = () => {
    setShowWeekends((prev) => !prev);
  };

  const calendarWeek = useMemo(() => getCalendarWeekNumber(currentMonday), [currentMonday]);

  const weekDays = useMemo(() => {
    const count = showWeekends ? 7 : 5;
    const days: Date[] = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(currentMonday);
      d.setDate(currentMonday.getDate() + i);
      days.push(d);
    }
    return days;
  }, [currentMonday, showWeekends]);

  const todayStr = useMemo(() => formatDateStr(currentTime), [currentTime]);

  const weekDatesSet = useMemo(() => {
    return new Set(weekDays.map((d) => formatDateStr(d)));
  }, [weekDays]);

  const classesInCurrentWeek = useMemo(() => {
    return classes.filter((c) => {
      if (c.dateStr) return weekDatesSet.has(c.dateStr);
      const targetDayIndex = showWeekends ? 7 : 5;
      return c.dayOfWeek >= 1 && c.dayOfWeek <= targetDayIndex;
    });
  }, [classes, weekDatesSet, showWeekends]);

  const { gridStartHour, gridEndHour } = useMemo(() => {
    let minHour = 8;
    let maxHour = 18;

    if (classesInCurrentWeek.length > 0) {
      const earliestStart = Math.min(...classesInCurrentWeek.map((c) => c.startMinutes));
      const latestEnd = Math.max(...classesInCurrentWeek.map((c) => c.endMinutes));
      minHour = Math.max(6, Math.floor(earliestStart / 60));
      maxHour = Math.min(23, Math.ceil(latestEnd / 60) + 1);
    }

    return { gridStartHour: minHour, gridEndHour: Math.max(minHour + 6, maxHour) };
  }, [classesInCurrentWeek]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || !scrollContainerRef.current) return;
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const offsetMins = Math.max(0, currentMins - gridStartHour * 60 - 60);
    const targetScrollTop = (offsetMins / 60) * PIXELS_PER_HOUR;
    scrollContainerRef.current.scrollTo({ top: targetScrollTop, behavior: "smooth" });
  }, [autoScroll, gridStartHour]);

  const hoursList = useMemo(() => {
    const list: string[] = [];
    for (let h = gridStartHour; h <= gridEndHour; h++) {
      list.push(formatGridHour(h, timeFormat));
    }
    return list;
  }, [gridStartHour, gridEndHour]);

  const liveStatus = useMemo(() => {
    if (classes.length === 0) return null;
    const now = currentTime;
    const todayFormatted = formatDateStr(now);
    const dayOfWeek = now.getDay() || 7;
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const todaySessions = classes
      .filter((c) => (c.dateStr ? c.dateStr === todayFormatted : c.dayOfWeek === dayOfWeek))
      .sort((a, b) => a.startMinutes - b.startMinutes);

    const active = todaySessions.find(
      (c) => currentMins >= c.startMinutes && currentMins < c.endMinutes
    );
    if (active) {
      return {
        type: "active" as const,
        session: active,
        timeLabel: `Now until ${active.endTime}`,
      };
    }

    const nextToday = todaySessions.find((c) => c.startMinutes > currentMins);
    if (nextToday) {
      const waitMinutes = nextToday.startMinutes - currentMins;
      const waitLabel =
        waitMinutes > 60
          ? `in ${Math.floor(waitMinutes / 60)}h ${waitMinutes % 60}m`
          : `in ${waitMinutes}m`;
      return {
        type: "upcoming" as const,
        session: nextToday,
        timeLabel: `Today at ${nextToday.startTime} (${waitLabel})`,
      };
    }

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

    const fallback = [...classes].sort(
      (a, b) => a.dayOfWeek * 1440 + a.startMinutes - (b.dayOfWeek * 1440 + b.startMinutes)
    )[0];
    return {
      type: "upcoming" as const,
      session: fallback,
      timeLabel: `${dayNames[fallback.dayOfWeek]} at ${fallback.startTime}`,
    };
  }, [classes, currentTime]);

  const handleSaveNewSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddSession) return;

    const [sh, sm] = newSessionForm.startTime.split(":").map(Number);
    const [eh, em] = newSessionForm.endTime.split(":").map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;

    const targetDate = new Date(newSessionForm.dateStr + "T00:00:00");
    const dOfWeek = targetDate.getDay() === 0 ? 7 : targetDate.getDay();

    const created: ParsedClassSession = {
      id: `manual_${Date.now()}`,
      course: newSessionForm.course.trim(),
      title: newSessionForm.course.trim(),
      courseType: newSessionForm.courseType,
      courseCodeId: "CUSTOM",
      instructor: newSessionForm.instructor.trim() || "",
      dayOfWeek: dOfWeek,
      dateStr: newSessionForm.dateStr,
      startTime: newSessionForm.startTime || "",
      endTime: newSessionForm.endTime || "",
      startMinutes: startMins,
      endMinutes: endMins,
      room: newSessionForm.room.trim() || "",
    };

    onAddSession(created);
    setIsAddModalOpen(false);
  };

  return (
    <div className="flex flex-col h-full w-full space-y-4 animate-in fade-in duration-150 select-none">
      {/* Top Header Card — Identical layout to Course Library */}
      <div className="p-4 rounded-3xl apple-liquid-panel flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.15)]">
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

        {/* Action Controls Dock */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Week Pager Dock */}
          <div className="flex items-center p-1 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md">
                        {onOpenCourseHub && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = rawCourseName;
                              setSelectedClass(null);
                              onOpenCourseHub(target);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill hover:border-white/25 text-xs font-semibold text-indigo-300 hover:text-white transition cursor-pointer active:scale-95"
                          >
                            <Compass className="w-3 h-3" />
                            <span>Course Hub</span>
                          </button>
                        )}
                      </div>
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
                        className="flex items-center gap-1 text-xs font-bold text-indigo-400 hover:text-indigo-300 transition"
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
                      type="button"
                      onClick={() => {
                        if (onOpenBooks) {
                          const targetSubject = (selectedClass.title || selectedClass.course || "").trim();
                          onOpenBooks(targetSubject);
                        }
                        setSelectedClass(null);
                      }}
                      className="w-full py-2.5 apple-liquid-glass text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 active:scale-95 shadow-sm"
                    >
                      <BookOpen className="w-4 h-4 text-indigo-400" />
                      <span>Open Course Books & PDFs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenLectureNote) {
                          onOpenLectureNote(selectedClass, currentTheme.name.toLowerCase());
                        }
                        setSelectedClass(null);
                      }}
                      className="w-full py-2.5 apple-liquid-glass text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 active:scale-95 shadow-sm"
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
                      type="button"
                      onClick={() => setSelectedClass(null)}
                      className="w-full py-2 apple-liquid-pill text-zinc-400 hover:text-white text-xs font-semibold rounded-2xl transition cursor-pointer"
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

      {/* Screen-Centered Add Modal */}
      {typeof document !== "undefined" &&
        isAddModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/75 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-100">
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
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
                  <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                    Course Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Architecture"
                    value={newSessionForm.course}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, course: e.target.value })}
                    className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-400 outline-none focus:border-white/40 transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      Session Type
                    </label>
                    <select
                      value={newSessionForm.courseType}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, courseType: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white outline-none cursor-pointer bg-[#121217]"
                    >
                      <option value="LECTURE" className="bg-zinc-900">Lecture</option>
                      <option value="EXERCISE / CLASS" className="bg-zinc-900">Exercise / Tutorial</option>
                      <option value="LAB / PRACTICAL" className="bg-zinc-900">Lab / Practical</option>
                      <option value="STUDY BLOCK" className="bg-zinc-900">Study Block</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={newSessionForm.dateStr}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, dateStr: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white outline-none cursor-pointer bg-[#121217]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      Start Time
                    </label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.startTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, startTime: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white outline-none cursor-pointer bg-[#121217]"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      End Time
                    </label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.endTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, endTime: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white outline-none cursor-pointer bg-[#121217]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      Room / Location
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. HS 3 / Online"
                      value={newSessionForm.room}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, room: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-400 outline-none focus:border-white/40 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase font-mono text-[10px] tracking-wider">
                      Instructor
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Prof. Miller"
                      value={newSessionForm.instructor}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, instructor: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-400 outline-none focus:border-white/40 transition"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl apple-liquid-pill text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-3.5 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold rounded-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3)] transition cursor-pointer backdrop-blur-md active:scale-95"
                  >
                    Save Session
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Screen-Centered Export Modal */}
      {typeof document !== "undefined" &&
        isExportModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md apple-liquid-panel rounded-3xl shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 shadow-[0_0_15px_rgba(16,185,129,0.25)]">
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
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider font-mono">
                    File Name
                  </label>
                  <input
                    type="text"
                    value={exportFileName}
                    onChange={(e) => setExportFileName(e.target.value)}
                    placeholder="university-timetable.ics"
                    className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-400 outline-none focus:border-white/40 transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider font-mono">
                    Destination Directory
                  </label>
                  <select
                    value={exportLocation}
                    onChange={(e) => setExportLocation(e.target.value)}
                    className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white outline-none cursor-pointer bg-[#121217]"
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
                  className="px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white apple-liquid-pill rounded-xl transition cursor-pointer"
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
                  className="flex items-center gap-2 px-3.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-semibold rounded-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3)] transition cursor-pointer backdrop-blur-md active:scale-95"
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
