"use client";

import {
  downloadICSFile,
  generateICSContent } from "@/lib/icsExporter";
import { useState, useMemo, useEffect, useRef, useLayoutEffect } from "react";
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
  Sparkles,
  RotateCw,
} from "lucide-react";
import { ParsedClassSession } from "@/lib/icsParser";
import { StudyProfile, DEFAULT_CALIBRATION } from "@/lib/studyTelemetry";
import {
  COURSE_PALETTES,
  getSavedCourseColors,
  saveCourseColor,
  getThemeForCourse,
} from "@/lib/courseColors";

interface TimetableViewProps {
  workspaceId?: string;
  classes: ParsedClassSession[];
  folders?: Array<{ id: string; name: string; color?: string }>;
  onOpenSyncModal: () => void;
  onOpenLectureNote?: (session: ParsedClassSession, colorThemeName: string) => void;
  onOpenBooks?: (subjectName: string) => void;
  onOpenCourseHub?: (courseName: string) => void;
  onCourseColorChange?: (courseTitle: string, colorKey: string) => void;
  onAddSession?: (session: ParsedClassSession) => void;
  onDeleteSession?: (target: string | ParsedClassSession) => void;
  workWeekOnly?: boolean;
  timeFormat?: "24h" | "12h";
  autoScroll?: boolean;
  dimPastClasses?: boolean;
  studyProfile?: StudyProfile | null;
  examReadiness?: Array<{ course: string; examDate?: string; date?: string; progress?: number; [key: string]: any }>;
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
  studyProfile,
  examReadiness = [],

  workspaceId,
  classes,
  folders = [],
  onOpenSyncModal,
  onOpenLectureNote,
  onOpenBooks,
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
  const [isGapFinderOpen, setIsGapFinderOpen] = useState(false);
  const [isGapCourseMenuOpen, setIsGapCourseMenuOpen] = useState(false);
  const [isSessionTypeMenuOpen, setIsSessionTypeMenuOpen] = useState(false);
  const [isSubjectMenuOpen, setIsSubjectMenuOpen] = useState(false);
  const [useCustomCourseTitle, setUseCustomCourseTitle] = useState(false);

  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    const add = (raw?: string) => {
      const clean = (raw || "").trim();
      if (!clean || clean.toUpperCase() === "GENERAL" || clean.toUpperCase() === "ALL") return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    (folders || []).forEach((f) => add(f.name));
    classes.forEach((c) => add(c.title || c.course));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [folders, classes]);
  const [isSessionDatePickerOpen, setIsSessionDatePickerOpen] = useState(false);
  const [sessionCalendarMonth, setSessionCalendarMonth] = useState<Date>(() => new Date());
  const [isStartTimeMenuOpen, setIsStartTimeMenuOpen] = useState(false);
  const [isEndTimeMenuOpen, setIsEndTimeMenuOpen] = useState(false);

  const parseHM = (val: string): { h: number; m: number } => {
    const [hStr, mStr] = (val || "09:00").split(":");
    const h = Math.min(23, Math.max(0, parseInt(hStr, 10) || 0));
    const m = Math.min(59, Math.max(0, parseInt(mStr, 10) || 0));
    return { h, m };
  };
  const formatHM = (h: number, m: number) =>
    `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const [startTimeDraft, setStartTimeDraft] = useState<string | null>(null);
  const [endTimeDraft, setEndTimeDraft] = useState<string | null>(null);

  const parseTypedTime = (raw: string, fallback: string, fmt: "24h" | "12h"): string => {
    const cleaned = raw.trim().toUpperCase();
    if (!cleaned) return fallback;
    const isPM = cleaned.includes("PM") || (cleaned.endsWith("P") && !cleaned.includes("AM"));
    const isAM = cleaned.includes("AM") || (cleaned.endsWith("A") && !cleaned.includes("PM"));
    const digitsOnly = cleaned.replace(/[^0-9:]/g, "");
    let h = 0;
    let m = 0;
    if (digitsOnly.includes(":")) {
      const [hPart, mPart] = digitsOnly.split(":");
      h = parseInt(hPart || "0", 10);
      m = parseInt((mPart || "0").slice(0, 2), 10);
    } else if (digitsOnly.length >= 3) {
      h = parseInt(digitsOnly.slice(0, digitsOnly.length - 2), 10);
      m = parseInt(digitsOnly.slice(-2), 10);
    } else if (digitsOnly.length > 0) {
      h = parseInt(digitsOnly, 10);
      m = 0;
    } else {
      return fallback;
    }
    if (isNaN(h) || isNaN(m)) return fallback;
    if (fmt === "12h") {
      const fallbackH = parseHM(fallback).h;
      if (isPM && h < 12) h += 12;
      else if (isAM && h === 12) h = 0;
      else if (!isAM && !isPM && h >= 1 && h <= 12 && fallbackH >= 12) {
        h = h === 12 ? 12 : h + 12;
      }
    }
    h = Math.min(23, Math.max(0, h));
    m = Math.min(59, Math.max(0, m));
    return formatHM(h, m);
  };

  const MODAL_MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const closeAllAddModalMenus = () => {
    setIsSubjectMenuOpen(false);
    setIsSessionTypeMenuOpen(false);
    setIsSessionDatePickerOpen(false);
    setIsStartTimeMenuOpen(false);
    setIsEndTimeMenuOpen(false);
  };
  const [isExportLocMenuOpen, setIsExportLocMenuOpen] = useState(false);
  const [gapRefreshSeed, setGapRefreshSeed] = useState(0);
  const [gapPeriodFilter, setGapPeriodFilter] = useState<"all" | "morning" | "midday" | "evening">("all");
  const [selectedGapCourse, setSelectedGapCourse] = useState<string>("");

  const availableGapCourses = useMemo(() => {
    const set = new Set<string>();
    (examReadiness || []).forEach((ex) => {
      if (ex.course?.trim()) set.add(ex.course.trim());
    });
    classes.forEach((c) => {
      if (c.courseType !== "STUDY_BLOCK") {
        const name = (c.title || c.course || "").trim();
        if (name) set.add(name);
      }
    });
    return Array.from(set);
  }, [classes, examReadiness]);

  const smartStudyGaps = useMemo(() => {
    if (!classes || classes.length === 0) return [];
    const cal = studyProfile?.calibration || DEFAULT_CALIBRATION;
    const blockDuration = Math.max(30, Math.min(90, cal.focusBlockMinutes || 50));
    const allowedDays = new Set<number>(
      Array.isArray(cal.weeklyStudyDays) && cal.weeklyStudyDays.length > 0
        ? cal.weeklyStudyDays
        : [1, 2, 3, 4, 5]
    );

    const now = new Date();
    const todayStr = formatDateStr(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const nowMs = now.getTime();
    const leadDays = cal.examLeadDays || 14;

    const urgentExam = (examReadiness || [])
      .map((ex) => {
        const rawDate = ex.examDate || ex.date || "";
        const ms = Date.parse(rawDate);
        const daysAway = isNaN(ms) ? 999 : Math.ceil((ms - nowMs) / 86400000);
        return { ...ex, daysAway };
      })
      .filter((ex) => ex.daysAway >= 0 && ex.daysAway <= leadDays)
      .sort((a, b) => a.daysAway - b.daysAway)[0];

    const defaultCourse =
      selectedGapCourse ||
      urgentExam?.course ||
      availableGapCourses[0] ||
      "Focused Study";

    type GapCategory = "morning" | "midday" | "evening";

    interface StudyGapItem {
      id: string;
      category: GapCategory;
      weekNumber: number;
      dayName: string;
      dateLabel: string;
      dateStr: string;
      startTime: string;
      endTime: string;
      startMinutes: number;
      endMinutes: number;
      course: string;
      reason: string;
      score: number;
    }

    const fmtMin = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

    const PERIOD_WINDOWS: Array<{ key: GapCategory; start: number; end: number; label: string }> = [
      { key: "morning", start: 9 * 60, end: 12 * 60, label: "Morning" },
      { key: "midday", start: 12 * 60, end: 17 * 60, label: "Midday" },
      { key: "evening", start: 17 * 60, end: 21 * 60 + 30, label: "Evening" },
    ];

    // Scan from today (or currentMonday if viewing a future week) across 14 days
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const scanStart = currentMonday > todayStart ? currentMonday : todayStart;

    const results: StudyGapItem[] = [];
    const shiftMinutes = (gapRefreshSeed % 2) * 30;

    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const d = new Date(scanStart);
      d.setDate(scanStart.getDate() + dayOffset);
      const jsDay = d.getDay();

      const dStr = formatDateStr(d);
      if (dStr < todayStr) continue;

      const dayClasses = classes
        .filter((c) => c.dateStr === dStr)
        .sort((a, b) => a.startMinutes - b.startMinutes);

      const isWeekendWithEvents = (jsDay === 0 || jsDay === 6) && dayClasses.length > 0;
      if (!allowedDays.has(jsDay) && !isWeekendWithEvents) continue;

      const mondayIdx = (jsDay + 6) % 7;
      const dayName = DAY_NAMES[mondayIdx];
      const dateLabel = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const weekNumber = getCalendarWeekNumber(d);

      for (const period of PERIOD_WINDOWS) {
        let bestCandidate: StudyGapItem | null = null;

        for (
          let cursor = period.start + shiftMinutes;
          cursor + blockDuration <= period.end;
          cursor += 30
        ) {
          if (dStr === todayStr && cursor < nowMinutes + 20) continue;
          const endCursor = cursor + blockDuration;

          const overlaps = dayClasses.some(
            (c) => cursor < c.endMinutes + 15 && endCursor > c.startMinutes - 15
          );
          if (overlaps) continue;

          // Score slots higher when adjacent to a campus class (eliminates dead gap time)
          const rightAfterClass = dayClasses.some(
            (c) => cursor >= c.endMinutes + 15 && cursor <= c.endMinutes + 45
          );
          const rightBeforeClass = dayClasses.some(
            (c) => endCursor >= c.startMinutes - 45 && endCursor <= c.startMinutes - 15
          );
          const isPeakMatch =
            (period.key === "morning" && cal.peakWindow === "morning") ||
            (period.key === "midday" && cal.peakWindow === "midday") ||
            (period.key === "evening" && (cal.peakWindow === "evening" || cal.peakWindow === "late_night"));

          let score = 10;
          let reason = `${period.label} open window`;
          if (rightAfterClass && rightBeforeClass) {
            score += 40;
            reason = "Between lectures";
          } else if (rightAfterClass) {
            score += 25;
            reason = "Right after class";
          } else if (rightBeforeClass) {
            score += 20;
            reason = "Before lecture";
          } else if (isPeakMatch) {
            score += 15;
            reason = `Calibrated ${period.label.toLowerCase()} peak`;
          }

          if (urgentExam && !selectedGapCourse) {
            reason += ` • Exam in ${urgentExam.daysAway}d`;
          }

          if (!bestCandidate || score > bestCandidate.score) {
            bestCandidate = {
              id: `gap_${dStr}_${period.key}_${cursor}`,
              category: period.key,
              weekNumber,
              dayName,
              dateLabel,
              dateStr: dStr,
              startTime: fmtMin(cursor),
              endTime: fmtMin(endCursor),
              startMinutes: cursor,
              endMinutes: endCursor,
              course: defaultCourse,
              reason,
              score,
            };
          }
        }

        if (bestCandidate) {
          results.push(bestCandidate);
        }
      }
    }

    return results;
  }, [classes, currentMonday, examReadiness, studyProfile, gapRefreshSeed, selectedGapCourse, availableGapCourses]);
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

  useEffect(() => {
    if (!isAddModalOpen && !isExportModalOpen) return;
    const handleTimetableEscapeCapture = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (isAddModalOpen) setIsAddModalOpen(false);
      if (isExportModalOpen) setIsExportModalOpen(false);
    };
    window.addEventListener("keydown", handleTimetableEscapeCapture, true);
    return () => window.removeEventListener("keydown", handleTimetableEscapeCapture, true);
  }, [isAddModalOpen, isExportModalOpen]);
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
    setSelectedClass((prev) => (prev ? { ...prev, color: colorKey } : null));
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

  const headerTrackRef = useRef<HTMLDivElement | null>(null);
  const bodyTrackRef = useRef<HTMLDivElement | null>(null);
  const prevColumnRectsRef = useRef<Record<string, { left: number; width: number }> | null>(null);

  const captureColumnRects = () => {
    const map: Record<string, { left: number; width: number }> = {};
    [headerTrackRef.current, bodyTrackRef.current].forEach((track, tIdx) => {
      if (!track) return;
      Array.from(track.children).forEach((el, cIdx) => {
        if (cIdx === 0) return;
        const rect = el.getBoundingClientRect();
        if (rect.width > 0) {
          map[tIdx + "-" + cIdx] = { left: rect.left, width: rect.width };
        }
      });
    });
    prevColumnRectsRef.current = map;
  };

  useLayoutEffect(() => {
    const prevMap = prevColumnRectsRef.current;
    if (!prevMap || Object.keys(prevMap).length === 0) return;
    prevColumnRectsRef.current = null;

    [headerTrackRef.current, bodyTrackRef.current].forEach((track, tIdx) => {
      if (!track) return;
      Array.from(track.children).forEach((el, cIdx) => {
        if (cIdx === 0) return;
        const prev = prevMap[tIdx + "-" + cIdx];
        if (!prev) return;
        const next = el.getBoundingClientRect();
        if (next.width <= 0) return;

        const dx = prev.left - next.left;
        const sx = prev.width / next.width;
        if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.005) return;

        const htmlEl = el as HTMLElement;
        htmlEl.style.transition = "none";
        htmlEl.style.transformOrigin = "left center";
        htmlEl.style.transform = "translate3d(" + dx + "px, 0, 0) scaleX(" + sx + ")";

        requestAnimationFrame(() => {
          htmlEl.style.transition = "transform 440ms cubic-bezier(0.22, 1, 0.36, 1)";
          htmlEl.style.transform = "translate3d(0, 0, 0) scaleX(1)";
        });
      });
    });
  }, [showWeekends]);

  const toggleWeekends = () => {
    captureColumnRects();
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

    const MIN_HOURS = 8;
    if (maxHour - minHour < MIN_HOURS) {
      minHour = Math.max(6, maxHour - MIN_HOURS);
    }
    if (maxHour - minHour < MIN_HOURS) {
      maxHour = Math.min(23, minHour + MIN_HOURS);
    }

    return { gridStartHour: minHour, gridEndHour: maxHour };
  }, [classesInCurrentWeek]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || !scrollContainerRef.current) return;
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const offsetMins = Math.max(0, currentMins - gridStartHour * 60 - 300);
    const targetScrollTop = (offsetMins / 60) * PIXELS_PER_HOUR;
    scrollContainerRef.current.scrollTo({ top: targetScrollTop, behavior: "smooth" });
  }, [autoScroll, gridStartHour]);

  const hoursList = useMemo(() => {
    const list: string[] = [];
    for (let h = gridStartHour; h <= gridEndHour; h++) {
      list.push(formatGridHour(h, timeFormat));
    }
    return list;
  }, [gridStartHour, gridEndHour, timeFormat]);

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
      const targetDayIndex = targetDate.getDay();
      const targetDay = targetDayIndex || 7;
      const targetDateStr = formatDateStr(targetDate);

      const onDay = classes
        .filter((c) => (c.dateStr ? c.dateStr === targetDateStr : c.dayOfWeek === targetDay))
        .sort((a, b) => a.startMinutes - b.startMinutes);

      if (onDay.length > 0) {
        const next = onDay[0];
        const dayLabel = offset === 1 ? "Tomorrow" : dayNames[targetDayIndex];
        return {
          type: "upcoming" as const,
          session: next,
          timeLabel: `${dayLabel} at ${next.startTime}`,
        };
      }
    }

    // Beyond 14 days: find the actual next future dated class instead of a past one
    const nextFuture = classes
      .filter((c) => c.dateStr && c.dateStr > todayFormatted)
      .sort((a, b) => {
        if (a.dateStr !== b.dateStr) return a.dateStr! < b.dateStr! ? -1 : 1;
        return a.startMinutes - b.startMinutes;
      })[0];

    if (nextFuture && nextFuture.dateStr) {
      const [y, m, d] = nextFuture.dateStr.split("-").map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const dateLabel = dt.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
      return {
        type: "upcoming" as const,
        session: nextFuture,
        timeLabel: `${dateLabel} at ${nextFuture.startTime}`,
      };
    }

    // No future dated classes found: fall back only to recurring classes (no dateStr)
    const recurringFallback = classes
      .filter((c) => !c.dateStr)
      .sort(
        (a, b) => a.dayOfWeek * 1440 + a.startMinutes - (b.dayOfWeek * 1440 + b.startMinutes)
      )[0];

    if (!recurringFallback) return null;

    return {
      type: "upcoming" as const,
      session: recurringFallback,
      timeLabel: `${dayNames[recurringFallback.dayOfWeek % 7]} at ${recurringFallback.startTime}`,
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

  const SESSION_TYPE_OPTIONS = [
    { value: "LECTURE", title: "Lecture", desc: "Regular university lecture session" },
    { value: "EXERCISE / CLASS", title: "Exercise / Tutorial", desc: "Problem sets, exercises, or seminar" },
    { value: "LAB / PRACTICAL", title: "Lab / Practical", desc: "Wet-lab or hands-on practical block" },
    { value: "STUDY BLOCK", title: "Study Block", desc: "Dedicated self-study or revision slot" },
  ];

  const EXPORT_LOCATION_OPTIONS = [
    { value: "Downloads", title: "~/Downloads", desc: "Default browser downloads folder" },
    { value: "Documents", title: "~/Documents", desc: "Personal documents directory" },
    { value: "Desktop", title: "~/Desktop", desc: "Quick access on your Desktop" },
    { value: "Uni-Planner Calendar", title: "~/Documents/Uni-Planner", desc: "Dedicated Uni Planner archive" },
  ];

  return (
    <div className="flex flex-col h-full w-full space-y-4 motion-view-enter select-none">
      {/* Top Header Row */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Weekly Timetable
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Schedule, smart study gaps, and calendar sync
            </p>
          </div>
        </div>

        {/* Action Controls Dock */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Week Pager Dock */}
          <div className="h-8 flex items-center px-1 rounded-xl apple-liquid-glass border border-white/12">
            <button
              type="button"
              onClick={() => navigateWeek(-1)}
              className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="px-2.5 flex items-center gap-2">
              <span className="tabular-nums text-[11px] font-bold text-sky-300 bg-sky-500/12 px-2 py-0.5 rounded-md border border-sky-400/25">
                KW {calendarWeek}
              </span>
              <span className="text-xs font-medium text-zinc-300 hidden sm:inline">
                {weekDays[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} –{" "}
                {weekDays[weekDays.length - 1].toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigateWeek(1)}
              className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            className="h-8 inline-flex items-center px-3 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer active:scale-95"
          >
            Today
          </button>

          <button
            type="button"
            onClick={toggleWeekends}
            className={`h-8 inline-flex items-center px-3 rounded-xl text-xs font-medium transition cursor-pointer active:scale-95 ${
              showWeekends
                ? "apple-liquid-glass-active text-white font-semibold"
                : "apple-liquid-pill text-zinc-300 hover:text-white"
            }`}
            title="Toggle Saturday & Sunday"
          >
            {showWeekends ? "7 Days" : "5 Days"}
          </button>

          {/* Smart Timetable Gap Finder */}
          {onAddSession && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsGapFinderOpen((prev) => !prev);
                  setIsGapCourseMenuOpen(false);
                }}
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill-emerald text-xs font-semibold cursor-pointer active:scale-95"
                title="Find open Morning, Midday, and Evening study gaps across the next 14 days"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>Smart Gaps</span>
                {smartStudyGaps.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-400/20 text-[10px] tabular-nums text-emerald-200 leading-none">
                    {smartStudyGaps.length}
                  </span>
                )}
              </button>

              {isGapFinderOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[90]"
                    onClick={() => {
                      setIsGapFinderOpen(false);
                      setIsGapCourseMenuOpen(false);
                    }}
                  />
                  <div
                    style={{ transformOrigin: "top right" }}
                    className="absolute right-0 mt-2 w-96 rounded-2xl apple-liquid-panel border border-white/[0.08] p-3.5 z-[100] shadow-[0_24px_60px_rgba(0,0,0,0.88)] motion-pop-origin"
                  >
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/10">
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Smart Study Gaps (Next 14 Days)</span>
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Morning (09–12), Midday (12–17) &amp; Evening (17–21:30)
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setGapRefreshSeed((s) => s + 1)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-emerald-300 hover:bg-white/10 transition cursor-pointer"
                          title="Shift & refresh available study gaps"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsGapFinderOpen(false);
                            setIsGapCourseMenuOpen(false);
                          }}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition cursor-pointer"
                          title="Close"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Course selector (Templates-style popover) + Morning / Midday / Evening filter tabs */}
                    <div className="flex flex-col gap-2 mb-2.5">
                      {availableGapCourses.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setIsGapCourseMenuOpen((prev) => !prev)}
                            className="w-full h-8 apple-liquid-pill rounded-xl px-2.5 text-[11px] text-zinc-200 hover:text-white flex items-center justify-between gap-2 transition cursor-pointer"
                          >
                            <span className="truncate">
                              {selectedGapCourse
                                ? `Subject: ${selectedGapCourse}`
                                : "Auto-Prioritize Nearest Exam / Course"}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                                isGapCourseMenuOpen ? "rotate-180 text-sky-300" : ""
                              }`}
                            />
                          </button>

                          {isGapCourseMenuOpen && (
                            <div
                              style={{ transformOrigin: "top center" }}
                              className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-1.5 z-[110] space-y-1 max-h-56 overflow-y-auto custom-scrollbar motion-pop-origin"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedGapCourse("");
                                  setIsGapCourseMenuOpen(false);
                                }}
                                className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-start gap-2.5 group ${
                                  !selectedGapCourse ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                                }`}
                              >
                                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                                  <Sparkles className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white">Auto-Prioritize</div>
                                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                                    Match nearest upcoming exam or active module
                                  </p>
                                </div>
                              </button>

                              {availableGapCourses.map((c) => {
                                const active = selectedGapCourse === c;
                                return (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => {
                                      setSelectedGapCourse(c);
                                      setIsGapCourseMenuOpen(false);
                                    }}
                                    className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-start gap-2.5 group ${
                                      active ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                                    }`}
                                  >
                                    <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                                      <BookOpen className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-white truncate">{c}</div>
                                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                                        Schedule study blocks for this course
                                      </p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="apple-liquid-glass grid grid-cols-4 gap-1 p-1 rounded-xl border border-white/10">
                        {(
                          [
                            { id: "all", label: "All" },
                            { id: "morning", label: "Morning" },
                            { id: "midday", label: "Midday" },
                            { id: "evening", label: "Evening" },
                          ] as const
                        ).map((tab) => {
                          const count =
                            tab.id === "all"
                              ? smartStudyGaps.length
                              : smartStudyGaps.filter((g) => g.category === tab.id).length;
                          const active = gapPeriodFilter === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setGapPeriodFilter(tab.id)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer flex items-center justify-center gap-1 ${
                                active
                                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                            >
                              <span>{tab.label}</span>
                              <span className="tabular-nums opacity-75">({count})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {smartStudyGaps.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-4 text-center">
                        {classes.length === 0
                          ? "Import an .ics university calendar or add classes first to detect optimal study gaps."
                          : "No open study gaps found on your calibrated study days over the next 2 weeks."}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3 max-h-80 overflow-y-auto custom-scrollbar pr-0.5">
                        {(["morning", "midday", "evening"] as const)
                          .filter((cat) => gapPeriodFilter === "all" || gapPeriodFilter === cat)
                          .map((cat) => {
                            const items = smartStudyGaps.filter((g) => g.category === cat);
                            if (items.length === 0) return null;
                            const heading =
                              cat === "morning"
                                ? "Morning (09:00 – 12:00)"
                                : cat === "midday"
                                ? "Midday (12:00 – 17:00)"
                                : "Evening (17:00 – 21:30)";
                            return (
                              <div key={cat} className="flex flex-col gap-1.5">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80 px-1">
                                  {heading}
                                </div>
                                {items.map((gap) => (
                                  <div
                                    key={gap.id}
                                    className="flex items-center justify-between gap-2 p-2 rounded-xl apple-liquid-pill transition"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                                        <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] tabular-nums text-emerald-300 shrink-0">
                                          KW{gap.weekNumber}
                                        </span>
                                        <span className="truncate">
                                          {gap.dayName} ({gap.dateLabel}) •{" "}
                                          {formatTimeString(gap.startTime, timeFormat)}–
                                          {formatTimeString(gap.endTime, timeFormat)}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-zinc-400 truncate">
                                        {gap.course} • {gap.reason}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onAddSession({
                                          id: `study_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                          course: gap.course,
                                          courseType: "STUDY_BLOCK",
                                          courseCodeId: "STUDY",
                                          title: `Focus: ${gap.course}`,
                                          instructor: "Self-Study",
                                          dayOfWeek: new Date(gap.dateStr + "T12:00:00").getDay(),
                                          dateStr: gap.dateStr,
                                          startTime: gap.startTime,
                                          endTime: gap.endTime,
                                          startMinutes: gap.startMinutes,
                                          endMinutes: gap.endMinutes,
                                          room: "Deep Focus",
                                          color: "emerald",
                                        });
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 transition cursor-pointer shrink-0"
                                    >
                                      + Insert
                                    </button>
                                  </div>
                                ))}
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Add Session Button (Cerulean Liquid Glass Primary CTA) */}
          <button
            type="button"
            onClick={() => {
              setIsSessionTypeMenuOpen(false);
              setIsAddModalOpen(true);
            }}
            className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-xl apple-liquid-pill-sky text-xs font-semibold cursor-pointer active:scale-95"
            title="Add custom class or study block"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] text-sky-300" />
            <span>Add Session</span>
          </button>

          {/* Calendar Sync / Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsCalendarMenuOpen(!isCalendarMenuOpen)}
              className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill text-xs font-medium transition cursor-pointer active:scale-95 ${
                isCalendarMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
              }`}
              title="Calendar sync & export options"
            >
              <CalendarIcon className={`w-3.5 h-3.5 transition-colors ${isCalendarMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
              <span>Calendar</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-200 ${
                  isCalendarMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"
                }`}
              />
            </button>

            {isCalendarMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-[90]"
                  onClick={() => setIsCalendarMenuOpen(false)}
                />
                <div
                  style={{ transformOrigin: "top right" }}
                  className="absolute right-0 mt-2 w-68 rounded-2xl apple-liquid-panel border border-white/[0.08] p-2 z-[100] space-y-1 shadow-[0_24px_60px_rgba(0,0,0,0.85)] motion-pop-origin"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      onOpenSyncModal();
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                      <Globe className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white">Sync via URL / Moodle</div>
                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                        Live KUSSS or university .ics feed
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsCalendarMenuOpen(false);
                      setIsExportLocMenuOpen(false);
                      setIsExportModalOpen(true);
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                      <Download className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white">Export to .ics file</div>
                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                        Download schedule for Apple Calendar
                      </p>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live In-Progress / Up Next Glass Banner */}
      {liveStatus && (
        <div className="p-3.5 rounded-2xl apple-liquid-panel flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg relative z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2 rounded-2xl border border-white/12 bg-white/[0.06] text-zinc-200 flex items-center justify-center shrink-0">
              {liveStatus.type === "active" ? (
                <Radio className="w-4 h-4 text-sky-300" />
              ) : (
                <Clock className="w-4 h-4 text-zinc-300" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[9.5px] tabular-nums uppercase tracking-wider font-bold px-2 py-0.5 rounded-lg border ${
                    liveStatus.type === "active"
                      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                      : "border-sky-400/35 bg-sky-500/15 text-sky-300"
                  }`}
                >
                  {liveStatus.type === "active" ? "● Live In-Progress" : "Up Next"}
                </span>

                <span className="text-xs font-bold text-white">
                  {liveStatus.timeLabel}
                </span>

                <span className="text-[11px] text-zinc-400 tabular-nums">
                  ({liveStatus.session.startTime} – {liveStatus.session.endTime})
                </span>
              </div>

              <div className="flex items-center gap-2.5 truncate">
                <h3 className="text-sm font-bold text-white truncate">
                  {liveStatus.session.title || liveStatus.session.course}
                </h3>
                {liveStatus.session.room && (
                  <span className="flex items-center gap-1 text-xs text-zinc-300 shrink-0 apple-liquid-pill px-2.5 py-0.5 rounded-lg">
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
                type="button"
                onClick={() => {
                  const courseName = liveStatus.session.course || liveStatus.session.title;
                  const palette = getThemeForCourse(courseName);
                  onOpenLectureNote(liveStatus.session, palette.name);
                }}
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-200 hover:text-white transition cursor-pointer active:scale-95"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-300" />
                <span>Open Notes</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Glass Workspace Frame */}
      <div className="flex-1 flex flex-col min-h-[620px] apple-liquid-panel rounded-2xl overflow-hidden p-4 relative z-10 shadow-lg">
        <div className="min-w-[980px] flex flex-col flex-1 min-h-0">
          {/* Pinned Day Headers */}
          <div
            ref={headerTrackRef}
            className="grid gap-3 border-b border-white/10 pb-3 mb-3 shrink-0 pr-2"
            style={{
              gridTemplateColumns: showWeekends
                ? "64px repeat(7, minmax(0, 1fr))"
                : "64px repeat(5, minmax(0, 1fr))",
            }}
          >
            <div className="text-[10px] tabular-nums text-zinc-400 uppercase tracking-wider flex items-center justify-center font-bold">
              TIME
            </div>
            {weekDays.map((dayDate, i) => {
              const dStr = formatDateStr(dayDate);
              const isToday = dStr === todayStr;

              const isWeekendCol = i >= 5;
              return (
                <div
                  key={dStr}
                  style={isWeekendCol ? { animationDelay: `${(i - 5) * 85}ms` } : undefined}
                  className={`text-center py-2 rounded-xl border transition-colors duration-150 ${
                    isWeekendCol ? "motion-weekend-enter" : ""
                  } ${
                    isToday
                      ? "border-sky-400/45 bg-sky-500/[0.08] text-white font-semibold"
                      : "border-transparent text-zinc-300"
                  }`}
                >
                  <div className="text-xs font-semibold tracking-wide">{DAY_NAMES[i]}</div>
                  <div
                    className={`text-[10px] tabular-nums mt-0.5 ${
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
            ref={scrollContainerRef}
            className="overflow-y-auto pr-1 custom-scrollbar flex-1 min-h-0"
          >
            <div
              ref={bodyTrackRef}
              className="grid gap-3 relative"
              style={{
                gridTemplateColumns: showWeekends
                  ? "64px repeat(7, minmax(0, 1fr))"
                  : "64px repeat(5, minmax(0, 1fr))",
                height: `max(100%, ${(gridEndHour - gridStartHour) * PIXELS_PER_HOUR}px)`,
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
                      className={`absolute text-[10px] tabular-nums text-zinc-400 font-medium right-2 select-none ${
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
              {weekDays.map((dayDate, dayIdx) => {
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

                const isWeekendCol = dayIdx >= 5;
                return (
                  <div
                    key={dStr}
                    style={isWeekendCol ? { animationDelay: `${(dayIdx - 5) * 85}ms` } : undefined}
                    className={`relative rounded-2xl border transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 ${
                      isWeekendCol ? "motion-weekend-enter" : ""
                    } ${
                      isToday
                        ? "border-sky-400/25 bg-sky-950/10 shadow-inner"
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

                    {/* Current Time Indicator */}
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

                    {/* Class Session Cards (Subject Colors Preserved) */}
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

                      const isStudyBlock = cls.courseType === "STUDY_BLOCK" || cls.courseCodeId === "STUDY";
                      const theme = getThemeForCourse(
                        cls.title,
                        courseColors,
                        cls.course,
                        (cls as any).color || (isStudyBlock ? "emerald" : undefined)
                      );

                      const sessionEndTotalMins = cls.endMinutes;
                      const nowTotalMins = currentTime.getHours() * 60 + currentTime.getMinutes();
                      const isPastDay = dStr < todayStr;
                      const isPastToday = isToday && nowTotalMins > sessionEndTotalMins;
                      const isPast = isPastDay || isPastToday;
                      const dimClass = isPast && dimPastClasses ? "opacity-35 hover:opacity-100 transition-opacity" : "";

                      return (
                        <div
                          key={cls.id}
                          onClick={() => setSelectedClass(cls)}
                          className={`group absolute rounded-2xl p-3 border flex flex-col justify-between transition-[transform,border-color,background-color] duration-150 cursor-pointer z-10 hover:z-20 select-none overflow-hidden active:scale-[0.99] shadow-lg ${theme.bg} ${theme.border} ${dimClass}`}
                          style={{
                            top: `${topPixels}px`,
                            height: `${heightPixels}px`,
                            left: leftStyle,
                            width: widthStyle,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1 leading-none mb-1">
                            <span
                              className={`text-[9px] tabular-nums font-bold px-2 py-0.5 rounded-lg border truncate max-w-[95px] shadow-sm ${theme.badgeBg}`}
                            >
                              {cls.courseCodeId || cls.course}
                            </span>
                            <span className="text-[9.5px] tabular-nums text-zinc-300 font-semibold drop-shadow-sm">
                              {formatTimeString(cls.startTime, timeFormat)}–{formatTimeString(cls.endTime, timeFormat)}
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

      {/* Screen-Centered Course Detail Modal */}
      {typeof document !== "undefined" &&
        selectedClass &&
        createPortal(
          (() => {
            const liveSelectedClass = classes.find((c) => c.id === selectedClass.id) || selectedClass;
            const rawCourseName = (liveSelectedClass.title || liveSelectedClass.course).trim();
            const isSelectedStudyBlock =
              liveSelectedClass.courseType === "STUDY_BLOCK" || liveSelectedClass.courseCodeId === "STUDY";
            const currentTheme = getThemeForCourse(
              liveSelectedClass.title,
              courseColors,
              liveSelectedClass.course,
              liveSelectedClass.color || (isSelectedStudyBlock ? "emerald" : undefined)
            );

            return (
              <div
                onClick={() => setSelectedClass(null)}
                className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[999]"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="apple-liquid-panel border border-white/[0.08] rounded-2xl max-w-md text-white w-full p-6 shadow-[0_24px_64px_rgba(0,0,0,0.88)] space-y-4 motion-pop-origin select-none"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-bold tracking-wider text-zinc-400 uppercase tabular-nums">
                      Course Date Information
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedClass(null)}
                      className="text-zinc-400 hover:text-white p-1.5 rounded-xl hover:bg-white/[0.08] transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Header with Live Subject Color Dots */}
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/12 flex items-center justify-center font-bold text-sm text-zinc-200 shrink-0 shadow-inner">
                      {selectedClass.courseType?.includes("LECTURE") ? "LE" : "EX"}
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-400 tracking-wider uppercase block tabular-nums">
                          {selectedClass.courseType || "LECTURE"}
                        </span>
                        <div className="flex items-center gap-1.5 bg-black/45 px-2.5 py-1.5 rounded-full border border-white/10 shrink-0">
                          {Object.entries(COURSE_PALETTES).map(([key, pal]) => {
                            const isSelected = currentTheme.name.toLowerCase() === key.toLowerCase();
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() =>
                                  handleSetCourseColor(rawCourseName, key, [
                                    selectedClass?.course || "",
                                    selectedClass?.courseCodeId || "",
                                  ])
                                }
                                className={`w-4 h-4 rounded-full shrink-0 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer relative ${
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
                        <span className="inline-block px-2.5 py-0.5 rounded-lg apple-liquid-pill text-xs tabular-nums font-medium text-sky-300">
                          {selectedClass.courseCodeId}
                        </span>
                      )}
                      <h3 className="text-base font-bold text-white pt-1 leading-snug">
                        {selectedClass.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {onOpenCourseHub && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = rawCourseName;
                              setSelectedClass(null);
                              onOpenCourseHub(target);
                            }}
                            className="h-7 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill hover:border-white/25 text-xs font-semibold text-sky-300 hover:text-white transition cursor-pointer active:scale-95"
                          >
                            <Compass className="w-3.5 h-3.5" />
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
                        className="flex items-center gap-1 text-xs font-bold text-zinc-300 hover:text-sky-300 transition"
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
                      <span className="text-xs text-zinc-400 tabular-nums">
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
                      className="w-full py-2.5 apple-liquid-pill hover:bg-white/[0.08] text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 active:scale-[0.99]"
                    >
                      <BookOpen className="w-4 h-4 text-zinc-300" />
                      <span>Open Course Books &amp; PDFs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenLectureNote) {
                          onOpenLectureNote(selectedClass, currentTheme.name.toLowerCase());
                        }
                        setSelectedClass(null);
                      }}
                      className="w-full py-2.5 apple-liquid-pill hover:bg-white/[0.08] text-white text-xs font-semibold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 active:scale-[0.99]"
                    >
                      <FileText className="w-4 h-4 text-zinc-300" />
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
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition cursor-pointer active:scale-[0.99]"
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
          <div
            onClick={() => {
              setIsAddModalOpen(false);
              closeAllAddModalMenus();
            }}
            className="fixed inset-0 z-[999] bg-black/80 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel border border-white/[0.08] rounded-2xl w-full max-w-md p-6 shadow-[0_24px_64px_rgba(0,0,0,0.88)] space-y-4 motion-pop-origin"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="text-base font-bold text-white">Add Class Session</h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    closeAllAddModalMenus();
                  }}
                  className="text-zinc-400 hover:text-white p-1.5 rounded-xl hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewSession} className="space-y-3.5 text-xs">
                <div className="space-y-2">
                  <div className="relative">
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                      Subject
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSessionTypeMenuOpen(false);
                        setIsSessionDatePickerOpen(false);
                        setIsStartTimeMenuOpen(false);
                        setIsEndTimeMenuOpen(false);
                        setIsSubjectMenuOpen((prev) => !prev);
                      }}
                      className={`w-full h-9 rounded-2xl px-3 text-xs flex items-center justify-between gap-2 border transition cursor-pointer ${
                        isSubjectMenuOpen
                          ? "apple-liquid-glass-active border-sky-400/40 text-white"
                          : "apple-liquid-pill border-white/10 text-white hover:bg-white/[0.07]"
                      }`}
                    >
                      <span className={`truncate ${!newSessionForm.course && !useCustomCourseTitle ? "text-zinc-500" : "text-white"}`}>
                        {useCustomCourseTitle
                          ? "Custom / Other"
                          : newSessionForm.course || "Select a subject..."}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                          isSubjectMenuOpen ? "rotate-180 text-sky-300" : ""
                        }`}
                      />
                    </button>

                    {isSubjectMenuOpen && (
                      <div
                        style={{ transformOrigin: "top left" }}
                        className="absolute left-0 top-full mt-1.5 w-full max-h-52 overflow-y-auto custom-scrollbar rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-1.5 z-50 space-y-0.5 motion-pop-origin"
                      >
                        {availableSubjects.map((subj) => {
                          const selected = !useCustomCourseTitle && newSessionForm.course === subj;
                          return (
                            <button
                              key={subj}
                              type="button"
                              onClick={() => {
                                setUseCustomCourseTitle(false);
                                setNewSessionForm((prev) => ({ ...prev, course: subj }));
                                setIsSubjectMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer truncate ${
                                selected
                                  ? "bg-sky-500/25 text-sky-200 font-semibold"
                                  : "text-zinc-200 hover:bg-white/[0.08] hover:text-white"
                              }`}
                            >
                              {subj}
                            </button>
                          );
                        })}
                        <div className="my-1 border-t border-white/10" />
                        <button
                          type="button"
                          onClick={() => {
                            setUseCustomCourseTitle(true);
                            setNewSessionForm((prev) => ({ ...prev, course: "" }));
                            setIsSubjectMenuOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                        >
                          + Custom / Other title...
                        </button>
                      </div>
                    )}
                  </div>

                  {(useCustomCourseTitle || availableSubjects.length === 0) && (
                    <input
                      type="text"
                      required
                      placeholder="e.g. Guest Lecture / Seminar"
                      value={newSessionForm.course}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, course: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/30 transition"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                      Session Type
                    </label>
                    <button
                      type="button"
                      onClick={() => { setIsSessionDatePickerOpen(false); setIsStartTimeMenuOpen(false); setIsEndTimeMenuOpen(false); setIsSessionTypeMenuOpen((prev) => !prev); }}
                      className="w-full h-9 apple-liquid-pill rounded-2xl px-3 text-xs text-white flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">
                        {SESSION_TYPE_OPTIONS.find((o) => o.value === newSessionForm.courseType)?.title || "Lecture"}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                          isSessionTypeMenuOpen ? "rotate-180 text-sky-300" : ""
                        }`}
                      />
                    </button>

                    {isSessionTypeMenuOpen && (
                      <div
                        style={{ transformOrigin: "top left" }}
                        className="absolute left-0 top-full mt-1.5 w-68 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-2 z-50 space-y-1 motion-pop-origin"
                      >
                        {SESSION_TYPE_OPTIONS.map((opt) => {
                          const selected = newSessionForm.courseType === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setNewSessionForm({ ...newSessionForm, courseType: opt.value });
                                setIsSessionTypeMenuOpen(false);
                              }}
                              className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-start gap-2.5 group ${
                                selected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                              }`}
                            >
                              <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                                <Clock className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">{opt.title}</div>
                                <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{opt.desc}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                      Date
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = newSessionForm.dateStr ? new Date(newSessionForm.dateStr + "T00:00:00") : new Date();
                        if (!Number.isNaN(parsed.getTime())) {
                          setSessionCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
                        }
                        setIsSessionTypeMenuOpen(false);
                        setIsStartTimeMenuOpen(false);
                        setIsEndTimeMenuOpen(false);
                        setIsSessionDatePickerOpen((prev) => !prev);
                      }}
                      className={`w-full h-9 rounded-2xl px-3 text-xs tabular-nums flex items-center justify-between gap-2 border transition cursor-pointer ${
                        isSessionDatePickerOpen
                          ? "apple-liquid-glass-active border-sky-400/40 text-white"
                          : "apple-liquid-pill border-white/10 text-white hover:bg-white/[0.07]"
                      }`}
                    >
                      <span className="truncate">
                        {newSessionForm.dateStr
                          ? newSessionForm.dateStr.split("-").reverse().join("/")
                          : "Select date"}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                          isSessionDatePickerOpen ? "rotate-180 text-sky-300" : ""
                        }`}
                      />
                    </button>

                    {isSessionDatePickerOpen && (
                      <div
                        style={{ transformOrigin: "top right" }}
                        className="absolute right-0 top-full mt-2 w-72 p-3.5 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] z-50"
                      >
                        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/10">
                          <button
                            type="button"
                            onClick={() =>
                              setSessionCalendarMonth(
                                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                              )
                            }
                            className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-semibold text-white tracking-wide">
                            {MODAL_MONTH_NAMES[sessionCalendarMonth.getMonth()]}{" "}
                            <span className="tabular-nums text-zinc-400">
                              {sessionCalendarMonth.getFullYear()}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSessionCalendarMonth(
                                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                              )
                            }
                            className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 mb-2.5">
                          {[
                            { label: "Today", offset: 0 },
                            { label: "Tomorrow", offset: 1 },
                          ].map((chip) => (
                            <button
                              key={chip.label}
                              type="button"
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + chip.offset);
                                setNewSessionForm({ ...newSessionForm, dateStr: formatDateStr(d) });
                                setIsSessionDatePickerOpen(false);
                              }}
                              className="flex-1 py-1 rounded-xl apple-liquid-pill hover:border-sky-400/35 text-[11px] font-medium text-zinc-300 hover:text-sky-200 transition cursor-pointer"
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center mb-1">
                          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                            <div key={d} className="text-[10px] font-semibold text-zinc-500 py-0.5">
                              {d}
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                          {(() => {
                            const year = sessionCalendarMonth.getFullYear();
                            const month = sessionCalendarMonth.getMonth();
                            const firstDay = new Date(year, month, 1);
                            const startOffset = (firstDay.getDay() + 6) % 7;
                            const daysInMonth = new Date(year, month + 1, 0).getDate();
                            const cells: Array<{ date: Date; inMonth: boolean }> = [];
                            for (let i = startOffset - 1; i >= 0; i--) {
                              cells.push({ date: new Date(year, month, -i), inMonth: false });
                            }
                            for (let d = 1; d <= daysInMonth; d++) {
                              cells.push({ date: new Date(year, month, d), inMonth: true });
                            }
                            while (cells.length % 7 !== 0) {
                              const nextIdx = cells.length - startOffset - daysInMonth + 1;
                              cells.push({ date: new Date(year, month + 1, nextIdx), inMonth: false });
                            }
                            return cells.map(({ date, inMonth }) => {
                              const ds = formatDateStr(date);
                              const isSelected = ds === newSessionForm.dateStr;
                              const isTodayCell = ds === formatDateStr(new Date());
                              return (
                                <button
                                  key={ds}
                                  type="button"
                                  onClick={() => {
                                    setNewSessionForm({ ...newSessionForm, dateStr: ds });
                                    setIsSessionDatePickerOpen(false);
                                  }}
                                  className={`h-7 rounded-lg text-[11px] tabular-nums transition cursor-pointer ${
                                    isSelected
                                      ? "bg-sky-500/30 text-sky-200 border border-sky-400/50 font-semibold"
                                      : isTodayCell
                                      ? "bg-white/[0.08] text-white font-semibold"
                                      : inMonth
                                      ? "text-zinc-200 hover:bg-white/[0.08]"
                                      : "text-zinc-600 hover:bg-white/[0.05]"
                                  }`}
                                >
                                  {date.getDate()}
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      {
                        key: "start" as const,
                        label: "Start Time",
                        value: newSessionForm.startTime || "09:00",
                        isOpen: isStartTimeMenuOpen,
                        toggle: () => {
                          setIsSessionTypeMenuOpen(false);
                          setIsSessionDatePickerOpen(false);
                          setIsEndTimeMenuOpen(false);
                          setIsStartTimeMenuOpen((prev) => !prev);
                        },
                        close: () => setIsStartTimeMenuOpen(false),
                        draft: startTimeDraft,
                        setDraft: setStartTimeDraft,
                        onChange: (next: string) =>
                          setNewSessionForm((prev) => ({ ...prev, startTime: next })),
                        align: "left-0",
                      },
                      {
                        key: "end" as const,
                        label: "End Time",
                        value: newSessionForm.endTime || "10:30",
                        isOpen: isEndTimeMenuOpen,
                        toggle: () => {
                          setIsSessionTypeMenuOpen(false);
                          setIsSessionDatePickerOpen(false);
                          setIsStartTimeMenuOpen(false);
                          setIsEndTimeMenuOpen((prev) => !prev);
                        },
                        close: () => setIsEndTimeMenuOpen(false),
                        draft: endTimeDraft,
                        setDraft: setEndTimeDraft,
                        onChange: (next: string) =>
                          setNewSessionForm((prev) => ({ ...prev, endTime: next })),
                        align: "right-0",
                      },
                    ]
                  ).map((field) => {
                    const { h, m } = parseHM(field.value);
                    const isPM = h >= 12;
                    const hours24 = Array.from({ length: 24 }, (_, i) => i);
                    const hours12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
                    const minutes = Array.from({ length: 60 }, (_, i) => i);

                    return (
                      <div key={field.key} className="relative">
                        <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                          {field.label}
                        </label>
                        <div
                          className={`w-full h-9 rounded-2xl pl-3 pr-1.5 text-xs tabular-nums flex items-center justify-between gap-1.5 border transition ${
                            field.isOpen
                              ? "apple-liquid-glass-active border-sky-400/40 text-white"
                              : "apple-liquid-pill border-white/10 text-white hover:bg-white/[0.07]"
                          }`}
                        >
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder={timeFormat === "12h" ? "09:00 AM" : "09:00"}
                            value={field.draft !== null ? field.draft : formatTimeString(field.value, timeFormat)}
                            onFocus={(e) => {
                              field.setDraft(formatTimeString(field.value, timeFormat));
                              e.target.select();
                            }}
                            onChange={(e) => field.setDraft(e.target.value)}
                            onBlur={() => {
                              if (field.draft !== null) {
                                field.onChange(parseTypedTime(field.draft, field.value, timeFormat));
                                field.setDraft(null);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (field.draft !== null) {
                                  field.onChange(parseTypedTime(field.draft, field.value, timeFormat));
                                  field.setDraft(null);
                                }
                                (e.target as HTMLInputElement).blur();
                              } else if (e.key === "Escape") {
                                field.setDraft(null);
                                field.close();
                              }
                            }}
                            className="w-full bg-transparent text-xs tabular-nums text-white placeholder-zinc-500 outline-none"
                          />
                          <button
                            type="button"
                            onClick={field.toggle}
                            title="Open time picker"
                            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer shrink-0"
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {field.isOpen && (
                          <div
                            className={`absolute ${field.align} top-full mt-1.5 w-48 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-2 z-50 space-y-2 motion-pop-origin`}
                          >
                            {timeFormat === "12h" && (
                              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-white/[0.04]">
                                {["AM", "PM"].map((period) => {
                                  const active = (period === "PM") === isPM;
                                  return (
                                    <button
                                      key={period}
                                      type="button"
                                      onClick={() => {
                                        const nextH =
                                          period === "PM"
                                            ? h < 12 ? h + 12 : h
                                            : h >= 12 ? h - 12 : h;
                                        field.onChange(formatHM(nextH, m));
                                      }}
                                      className={`py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                        active
                                          ? "bg-sky-500/25 text-sky-200"
                                          : "text-zinc-400 hover:text-white"
                                      }`}
                                    >
                                      {period}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-1.5">
                              <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-0.5 pr-0.5">
                                <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500 text-center pb-1">
                                  Hr
                                </div>
                                {(timeFormat === "12h" ? hours12 : hours24).map((hr) => {
                                  const target24 =
                                    timeFormat === "12h"
                                      ? isPM
                                        ? hr === 12 ? 12 : hr + 12
                                        : hr === 12 ? 0 : hr
                                      : hr;
                                  const active = h === target24;
                                  return (
                                    <button
                                      key={hr}
                                      type="button"
                                      onClick={() => field.onChange(formatHM(target24, m))}
                                      className={`w-full py-1 rounded-lg text-xs tabular-nums transition cursor-pointer ${
                                        active
                                          ? "bg-sky-500/25 text-sky-200 font-semibold"
                                          : "text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                                      }`}
                                    >
                                      {String(hr).padStart(2, "0")}
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-0.5 pr-0.5">
                                <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500 text-center pb-1">
                                  Min
                                </div>
                                {minutes.map((min) => {
                                  const active = m === min;
                                  return (
                                    <button
                                      key={min}
                                      type="button"
                                      onClick={() => {
                                        field.onChange(formatHM(h, min));
                                        field.close();
                                      }}
                                      className={`w-full py-1 rounded-lg text-xs tabular-nums transition cursor-pointer ${
                                        active
                                          ? "bg-sky-500/25 text-sky-200 font-semibold"
                                          : "text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                                      }`}
                                    >
                                      {String(min).padStart(2, "0")}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                      Room / Location
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. HS 3 / Online"
                      value={newSessionForm.room}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, room: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/30 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold uppercase tabular-nums text-[10px] tracking-wider">
                      Instructor
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Prof. Miller"
                      value={newSessionForm.instructor}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, instructor: e.target.value })}
                      className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/30 transition"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setIsSessionTypeMenuOpen(false);
                    }}
                    className="h-8 px-3.5 rounded-xl apple-liquid-pill text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="apple-liquid-pill h-8 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] -white/[0.08] text-sky-100 hover:text-white text-xs font-semibold transition cursor-pointer active:scale-95"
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
          <div
            onClick={() => {
              setIsExportModalOpen(false);
              setIsExportLocMenuOpen(false);
            }}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md apple-liquid-panel border border-white/[0.08] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.88)] p-6 space-y-4 motion-pop-origin"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white/[0.06] text-zinc-200 border border-white/12">
                    <Download className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-sm text-white">Export Timetable (.ics)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsExportModalOpen(false);
                    setIsExportLocMenuOpen(false);
                  }}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider tabular-nums">
                    File Name
                  </label>
                  <input
                    type="text"
                    value={exportFileName}
                    onChange={(e) => setExportFileName(e.target.value)}
                    placeholder="university-timetable.ics"
                    className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/30 transition"
                  />
                </div>

                <div className="relative">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider tabular-nums">
                    Destination Directory
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsExportLocMenuOpen((prev) => !prev)}
                    className="w-full h-9 apple-liquid-pill rounded-2xl px-3 text-xs text-white flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">
                      {EXPORT_LOCATION_OPTIONS.find((o) => o.value === exportLocation)?.title || `~/${exportLocation}`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                        isExportLocMenuOpen ? "rotate-180 text-sky-300" : ""
                      }`}
                    />
                  </button>

                  {isExportLocMenuOpen && (
                    <div
                      style={{ transformOrigin: "top center" }}
                      className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-2 z-50 space-y-1 motion-pop-origin"
                    >
                      {EXPORT_LOCATION_OPTIONS.map((opt) => {
                        const selected = exportLocation === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setExportLocation(opt.value);
                              setIsExportLocMenuOpen(false);
                            }}
                            className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-start gap-2.5 group ${
                              selected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                            }`}
                          >
                            <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                              <Download className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white">{opt.title}</div>
                              <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{opt.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setIsExportModalOpen(false);
                    setIsExportLocMenuOpen(false);
                  }}
                  className="h-8 px-3.5 text-xs font-semibold text-zinc-400 hover:text-white apple-liquid-pill rounded-xl transition cursor-pointer"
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
                    setIsExportLocMenuOpen(false);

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
                  className="h-8 inline-flex items-center gap-1.5 px-3.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 hover:text-white border border-sky-400/40 text-xs font-semibold rounded-xl transition cursor-pointer active:scale-95"
                >
                  Export &amp; Save
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
