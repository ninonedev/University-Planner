import { useGlidingIndicator } from "@/lib/motion";
"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Clock,
  MapPin,
  Play,
  Sparkles,
  X,
  Filter,
  FileText,
  Plus,
  Trash2,
  Calendar,
  Kanban,
  List,
  CheckCircle2,
  Circle,
  ArrowRight,
  Pin,
  Search,
  BookOpen,
} from "lucide-react";
import { StoredBook, getAllBooksFromDB } from "@/lib/pdfStorage";

export type Priority = "high" | "medium" | "low";

export interface TaskAttachment {
  name: string;
  path: string;
}

export interface Task {
  id: string;
  course: string;
  title: string;
  date: string;
  priority: Priority;
  done: boolean;
  linkedNoteIds?: string[];
  linkedBookIds?: string[];
  attachments?: TaskAttachment[];
}

export interface NoteFolder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface PageDoc {
  id: string;
  title: string;
  color?: string;
  [key: string]: any;
}

interface PlannerViewProps {
  workspaceId?: string;
  scheduleClasses?: any[];
  onOpenCourseHub?: (courseName: string) => void;
  onOpenLectureNote?: (session: any, colorThemeName: string) => void;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  navigateMonth: (direction: number) => void;
  MONTH_NAMES: string[];
  availableYears: number[];
  courseFilter: string;
  setCourseFilter: (c: string) => void;
  distinctCourses: string[];
  plannerLayout: "board" | "month" | "list";
  setPlannerLayout: (layout: "board" | "month" | "list") => void;
  setIsSyllabusOpen?: (open: boolean) => void;
  handleAddTask: (e: React.FormEvent) => void;
  newCourse: string;
  setNewCourse: (course: string) => void;
  newTitle: string;
  setNewTitle: (title: string) => void;
  newPriority: Priority;
  setNewPriority: (p: Priority) => void;
  newTaskDate: string;
  setNewTaskDate: (date: string) => void;
  folders?: NoteFolder[];
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  visibleTasks: Task[];
  currentWeekDays?: Date[];
  monthGridDays: Date[];
  toLocalDateString: (d: Date) => string;
  onDropDay: (dateStr: string, taskId?: string) => void;
  toggleTask: (taskId: string) => void;
  handleJumpToPage?: (pageId: string) => void;
  handleOpenBook?: (bookId: string) => void;
  pages?: PageDoc[];
  activeTaskMenuId?: string | null;
  setActiveTaskMenuId?: React.Dispatch<React.SetStateAction<string | null>>;
  setLinkingTask?: (task: Task) => void;
  handleCreateNoteForTask?: (task: Task) => void;
  handleDeleteTask: (taskId: string) => void;
  priorityColor?: (p: Priority) => string;
}

export default function PlannerView({
  workspaceId,
  scheduleClasses = [],
  folders = [],
  onOpenCourseHub,
  onOpenLectureNote,
  selectedDate,
  setSelectedDate,
  navigateMonth,
  MONTH_NAMES,
  availableYears,
  courseFilter,
  setCourseFilter,
  distinctCourses,
  plannerLayout,
  setPlannerLayout,
  handleAddTask,
  newCourse,
  setNewCourse,
  newTitle,
  setNewTitle,
  newPriority,
  setNewPriority,
  newTaskDate,
  setNewTaskDate,
  tasks,
  setTasks,
  visibleTasks,
  monthGridDays,
  toLocalDateString,
  onDropDay,
  toggleTask,
  handleJumpToPage,
  handleOpenBook,
  pages = [],
  handleDeleteTask,
}: PlannerViewProps) {
  const {
    containerRef: layoutDockRef,
    setItemRef: setLayoutItemRef,
    rect: layoutPillRect,
  } = useGlidingIndicator<"board" | "month" | "list">(plannerLayout, []);
  const {
    containerRef: priorityDockRef,
    setItemRef: setPriorityItemRef,
    rect: priorityPillRect,
  } = useGlidingIndicator<Priority>(newPriority, []);
  const [activePickerTaskId, setActivePickerTaskId] = useState<string | null>(null);
  const [draggedPlannerTaskId, setDraggedPlannerTaskId] = useState<string | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const [dragOverPriorityCol, setDragOverPriorityCol] = useState<Priority | null>(null);
  const [pickerTab, setPickerTab] = useState<"notes" | "books">("notes");
  const [searchQuery, setSearchQuery] = useState("");
  const [libraryBooks, setLibraryBooks] = useState<StoredBook[]>([]);
  const pickerRef = useRef<HTMLDivElement>(null);
  const newCoursePickerRef = useRef<HTMLDivElement>(null);
  const [newCourseDropdownOpen, setNewCourseDropdownOpen] = useState(false);
  const [showDoneDrawer, setShowDoneDrawer] = useState(false);
  const donePickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = new Date();
    const todayLocalStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (newTaskDate && newTaskDate < todayLocalStr) {
      setNewTaskDate(todayLocalStr);
    }
  }, []);

  useEffect(() => {
    if (!showDoneDrawer) return;
    const handleOutside = (e: MouseEvent) => {
      if (donePickerRef.current && !donePickerRef.current.contains(e.target as Node)) {
        setShowDoneDrawer(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showDoneDrawer]);

  const existingCourses = useMemo(() => {
    const map = new Map<string, string>();
    const add = (raw?: string) => {
      const clean = (raw || "").trim();
      if (!clean || clean.toUpperCase() === "GENERAL" || clean.toUpperCase() === "ALL") return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    scheduleClasses.forEach((c: any) => add(c.title || c.course));
    folders.forEach((f) => {
      if (f.name.toLowerCase() !== "ai tutor sessions") add(f.name);
    });
    if (map.size === 0) {
      distinctCourses.forEach((c) => add(c));
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [scheduleClasses, folders, distinctCourses]);

  useEffect(() => {
    if (!newCourseDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (newCoursePickerRef.current && !newCoursePickerRef.current.contains(e.target as Node)) {
        setNewCourseDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [newCourseDropdownOpen]);

  useEffect(() => {
    let mounted = true;
    getAllBooksFromDB(workspaceId)
      .then((books) => {
        if (mounted) {
          setLibraryBooks(books.filter((b) => !b.trashed));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activePickerTaskId, workspaceId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setActivePickerTaskId(null);
        setSearchQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const togglePinNote = (taskId: string, noteId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const current = t.linkedNoteIds || [];
        const next = current.includes(noteId)
          ? current.filter((id) => id !== noteId)
          : [...current, noteId];
        return { ...t, linkedNoteIds: next };
      })
    );
  };

  const togglePinBook = (taskId: string, bookId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const current = t.linkedBookIds || [];
        const next = current.includes(bookId)
          ? current.filter((id) => id !== bookId)
          : [...current, bookId];
        return { ...t, linkedBookIds: next };
      })
    );
  };

  const openBookInViewer = (bookId: string) => {
    localStorage.setItem("uni_planner_active_book_id", bookId);
    if (handleOpenBook) {
      handleOpenBook(bookId);
    } else {
      window.dispatchEvent(new CustomEvent("uni_planner_open_book", { detail: { bookId } }));
    }
  };

  const priorityBadge = (p: Priority) => {
    switch (p) {
      case "high":
        return "bg-rose-500/10 border-rose-500/30 text-rose-400";
      case "medium":
        return "bg-amber-500/10 border-amber-500/30 text-amber-400";
      case "low":
        return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
      default:
        return "bg-white/5 border-white/10 text-zinc-400";
    }
  };

  const [briefingDismissed, setBriefingDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const autoOpen = localStorage.getItem("uni-planner-auto-briefing") !== "false";
      if (!autoOpen) return true;
      return sessionStorage.getItem("uni-planner-briefing-dismissed") === "1";
    } catch {
      return false;
    }
  });

  const updateBriefingDismissed = (dismissed: boolean) => {
    setBriefingDismissed(dismissed);
    try {
      if (dismissed) {
        sessionStorage.setItem("uni-planner-briefing-dismissed", "1");
      } else {
        sessionStorage.removeItem("uni-planner-briefing-dismissed");
      }
    } catch {}
  };
  const [briefingExpanded, setBriefingExpanded] = useState(false);
  const [openPicker, setOpenPicker] = useState<"monthYear" | "course" | "taskDate" | null>(null);
  const [taskCalendarMonth, setTaskCalendarMonth] = useState<Date>(() => {
    const parsed = newTaskDate ? new Date(newTaskDate + "T00:00:00") : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  });

  const monthYearPickerRef = useRef<HTMLDivElement | null>(null);
  const coursePickerRef = useRef<HTMLDivElement | null>(null);
  const taskDatePickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPicker) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        openPicker === "monthYear" &&
        monthYearPickerRef.current &&
        !monthYearPickerRef.current.contains(target)
      ) {
        setOpenPicker(null);
      } else if (
        openPicker === "course" &&
        coursePickerRef.current &&
        !coursePickerRef.current.contains(target)
      ) {
        setOpenPicker(null);
      } else if (
        openPicker === "taskDate" &&
        taskDatePickerRef.current &&
        !taskDatePickerRef.current.contains(target)
      ) {
        setOpenPicker(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPicker(null);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [openPicker]);

  const formattedTaskDateLabel = useMemo(() => {
    if (!newTaskDate) return "Select date";
    const parsed = new Date(newTaskDate + "T00:00:00");
    if (Number.isNaN(parsed.getTime())) return newTaskDate;
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [newTaskDate]);

  const taskPickerDays = useMemo(() => {
    const yr = taskCalendarMonth.getFullYear();
    const mo = taskCalendarMonth.getMonth();
    const firstOfMonth = new Date(yr, mo, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday-first
    const gridStart = new Date(yr, mo, 1 - startOffset);
    const cells: { date: Date; dateStr: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      cells.push({
        date: d,
        dateStr: toLocalDateString(d),
        inMonth: d.getMonth() === mo,
      });
    }
    return cells;
  }, [taskCalendarMonth, toLocalDateString]);

  const todayBriefing = useMemo(() => {
    const now = new Date();
    const todayStr = toLocalDateString(now);
    const nowMins = now.getHours() * 60 + now.getMinutes();

    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const getDaysUntil = (dateStr: string) => {
      const [y, m, d] = dateStr.split("-").map(Number);
      if (!y || !m || !d) return 0;
      const target = new Date(y, m - 1, d).getTime();
      return Math.round((target - todayMidnight) / 86400000);
    };

    const formatShortDate = (dateStr: string, daysUntil: number) => {
      if (daysUntil === 0) return "Today";
      if (daysUntil === 1) return "Tomorrow";
      const [y, m, d] = dateStr.split("-").map(Number);
      if (!y || !m || !d) return dateStr;
      return new Date(y, m - 1, d).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    };

    const sortedAll = [...(scheduleClasses || [])].sort((a: any, b: any) =>
      ((a.dateStr || "") + (a.startTime || "")).localeCompare((b.dateStr || "") + (b.startTime || ""))
    );

    const upcomingClasses: Array<{
      session: any;
      isToday: boolean;
      minsUntil: number;
      daysUntil: number;
      shortDate: string;
    }> = [];

    for (const c of sortedAll) {
      if (!c.dateStr) continue;
      if (c.dateStr === todayStr) {
        const [h, m] = (c.startTime || "00:00").split(":").map(Number);
        const startMins = h * 60 + m;
        const [eh, em] = (c.endTime || "23:59").split(":").map(Number);
        const endMins = eh * 60 + em;
        if (endMins >= nowMins) {
          upcomingClasses.push({
            session: c,
            isToday: true,
            minsUntil: startMins - nowMins,
            daysUntil: 0,
            shortDate: "Today",
          });
        }
      } else if (c.dateStr > todayStr) {
        const daysUntil = getDaysUntil(c.dateStr);
        upcomingClasses.push({
          session: c,
          isToday: false,
          minsUntil: 0,
          daysUntil,
          shortDate: formatShortDate(c.dateStr, daysUntil),
        });
      }
      if (upcomingClasses.length >= 3) break;
    }

    const first = upcomingClasses[0] || null;
    const openTasks = tasks.filter((t) => !t.done);
    const overdueTasks = openTasks.filter((t) => t.date && t.date < todayStr);
    const dueTodayTasks = openTasks.filter((t) => t.date === todayStr);
    const priorityTasks = [...overdueTasks, ...dueTodayTasks];
    const focusTasks =
      priorityTasks.length > 0
        ? priorityTasks.slice(0, 5)
        : [...openTasks]
            .sort((a, b) => (a.date || "9999-99-99").localeCompare(b.date || "9999-99-99"))
            .slice(0, 5);

    return {
      nextClass: first ? first.session : null,
      isToday: first ? first.isToday : false,
      minsUntil: first ? first.minsUntil : 0,
      daysUntil: first ? first.daysUntil : 0,
      shortDate: first ? first.shortDate : "",
      upcomingClasses,
      overdueCount: overdueTasks.length,
      dueTodayCount: dueTodayTasks.length,
      openTasksCount: openTasks.length,
      focusTasks,
      hasPriorityTasks: priorityTasks.length > 0,
      todayStr,
    };
  }, [scheduleClasses, tasks, toLocalDateString]);

  const filteredPages = pages.filter((p) =>
    (p.title || "Untitled Note").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredBooks = libraryBooks.filter(
    (b) =>
      (b.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.folderId || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-5 w-full pb-28 select-none animate-in fade-in duration-200">
      {/* Workspace Header */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="m9 16 2 2 4-4"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Academic Planner
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Monthly schedule, priority board, and study deadlines
            </p>
          </div>
        </div>
        {briefingDismissed && (
          <button
            type="button"
            onClick={() => updateBriefingDismissed(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-zinc-200 hover:text-white text-xs font-semibold transition cursor-pointer active:scale-95 shrink-0 self-start sm:self-auto"
            title="Show Today Briefing"
          >
            <Calendar className="w-3.5 h-3.5 text-sky-400" />
            <span>Today Briefing</span>
          </button>
        )}
      </div>

      {/* Morning Today Briefing Strip */}
      <div
        aria-hidden={briefingDismissed}
        style={{
          transition:
            "grid-template-rows 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, margin-bottom 360ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className={`grid ${
          briefingDismissed
            ? "grid-rows-[0fr] opacity-0 mb-0 pointer-events-none"
            : "grid-rows-[1fr] opacity-100 mb-3"
        }`}
      >
        <div className="overflow-hidden">
          <div
            style={{
              transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className={`rounded-2xl apple-liquid-panel border border-white/[0.10] relative overflow-hidden ${
              briefingDismissed ? "-translate-y-2" : "translate-y-0"
            }`}
          >
            {/* Slim Collapsed Header Row */}
            <div
              role="button"
              tabIndex={briefingDismissed ? -1 : 0}
              onClick={() => setBriefingExpanded((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setBriefingExpanded((prev) => !prev);
                }
              }}
              className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs relative z-10">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl apple-liquid-pill text-zinc-200 font-semibold">
                  <Calendar className="w-3.5 h-3.5 text-sky-400" />
                  Today Briefing
                </span>
                {todayBriefing.nextClass ? (
                  <span className="text-zinc-200 flex flex-wrap items-center gap-2">
                    <span>
                      {todayBriefing.isToday ? "Next:" : "Upcoming:"}{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCourseHub?.(
                            todayBriefing.nextClass.title || todayBriefing.nextClass.course
                          );
                        }}
                        className="font-bold text-white hover:text-sky-300 underline decoration-white/20 underline-offset-2 cursor-pointer"
                      >
                        {todayBriefing.nextClass.title || todayBriefing.nextClass.course}
                      </button>
                    </span>
                    <span className="tabular-nums text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 inline-flex items-center gap-1.5">
                      {todayBriefing.isToday && todayBriefing.minsUntil <= 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      {todayBriefing.isToday
                        ? todayBriefing.minsUntil <= 0
                          ? "In progress"
                          : todayBriefing.minsUntil < 60
                          ? `in ${todayBriefing.minsUntil}m`
                          : `in ${Math.floor(todayBriefing.minsUntil / 60)}h ${todayBriefing.minsUntil % 60}m`
                        : `${todayBriefing.shortDate} · ${todayBriefing.nextClass.startTime}${todayBriefing.daysUntil > 1 ? ` (in ${todayBriefing.daysUntil}d)` : ""}`}
                    </span>
                    {todayBriefing.nextClass.room && (
                      <span className="inline-flex items-center gap-1 tabular-nums text-[11px] text-zinc-400">
                        <MapPin className="w-3 h-3 text-zinc-400" />
                        {todayBriefing.nextClass.room}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-zinc-300">No upcoming classes in calendar.</span>
                )}
                {todayBriefing.overdueCount > 0 ? (
                  <span className="tabular-nums text-[11px] px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-300">
                    {todayBriefing.overdueCount} overdue
                  </span>
                ) : null}
                {todayBriefing.dueTodayCount > 0 ? (
                  <span className="tabular-nums text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300">
                    {todayBriefing.dueTodayCount} due today
                  </span>
                ) : todayBriefing.overdueCount === 0 && todayBriefing.openTasksCount > 0 ? (
                  <span className="tabular-nums text-[11px] px-2 py-0.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-300">
                    {todayBriefing.openTasksCount} open task{todayBriefing.openTasksCount === 1 ? "" : "s"}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2 relative z-10">
                {todayBriefing.nextClass && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const course =
                        todayBriefing.nextClass.title || todayBriefing.nextClass.course || "";
                      window.dispatchEvent(
                        new CustomEvent("start-pomodoro-course", { detail: { course } })
                      );
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-sky-500/15 border border-white/[0.08] hover:border-sky-400/30 text-zinc-200 hover:text-sky-200 text-xs font-medium transition cursor-pointer active:scale-95"
                    title="Start focus session for this course"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    Focus
                  </button>
                )}
                {todayBriefing.nextClass && onOpenLectureNote && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLectureNote(todayBriefing.nextClass, "indigo");
                    }}
                    className="px-3 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-zinc-100 hover:text-white text-xs font-semibold transition cursor-pointer active:scale-95"
                  >
                    Open Lecture Note
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBriefingExpanded((prev) => !prev);
                  }}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  title={briefingExpanded ? "Collapse briefing" : "Expand briefing"}
                >
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${briefingExpanded ? "rotate-180" : ""}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateBriefingDismissed(true);
                  }}
                  tabIndex={briefingDismissed ? -1 : 0}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  title="Dismiss briefing"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Expandable Action Panel */}
            <div
              style={{
                transition:
                  "grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease",
              }}
              className={`grid ${
                briefingExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <div className="px-3.5 pb-3.5 pt-2.5 border-t border-white/[0.06] grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {/* Left: Upcoming Schedule */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Upcoming Sessions
                      </span>
                      <span className="text-[10px] text-zinc-500 tabular-nums">
                        {todayBriefing.upcomingClasses.length} shown
                      </span>
                    </div>
                    {todayBriefing.upcomingClasses.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs text-zinc-400">
                        No upcoming sessions scheduled.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {todayBriefing.upcomingClasses.map((item, i) => {
                          const cName = item.session.title || item.session.course || "Class";
                          return (
                            <div
                              key={`${item.session.dateStr}-${item.session.startTime}-${i}`}
                              className="px-2.5 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                            >
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenCourseHub?.(cName)}
                                  className="text-xs font-semibold text-zinc-100 hover:text-sky-300 truncate block text-left cursor-pointer"
                                >
                                  {cName}
                                </button>
                                <div className="text-[11px] text-zinc-400 tabular-nums flex items-center gap-1.5 mt-0.5">
                                  <span>
                                    {item.shortDate} · {item.session.startTime}
                                    {item.session.endTime ? `–${item.session.endTime}` : ""}
                                  </span>
                                  {item.session.room && (
                                    <>
                                      <span className="text-zinc-600">•</span>
                                      <span className="truncate">{item.session.room}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {onOpenLectureNote && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenLectureNote(item.session, "indigo")}
                                    className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.08] text-[10px] font-medium text-zinc-200 transition cursor-pointer"
                                  >
                                    Note
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Actionable Tasks */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        {todayBriefing.hasPriorityTasks ? "Overdue & Due Today" : "Up Next Tasks"}
                      </span>
                      <span className="text-[10px] text-zinc-500 tabular-nums">
                        {todayBriefing.openTasksCount} open total
                      </span>
                    </div>
                    {todayBriefing.focusTasks.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs text-zinc-400">
                        All caught up — no open tasks.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {todayBriefing.focusTasks.map((t) => {
                          const isOverdue = !!t.date && t.date < todayBriefing.todayStr;
                          const isDueToday = t.date === todayBriefing.todayStr;
                          return (
                            <div
                              key={t.id}
                              className="px-2.5 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setTasks((prev) =>
                                    prev.map((item) =>
                                      item.id === t.id ? { ...item, done: !item.done } : item
                                    )
                                  )
                                }
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                              >
                                <span className="w-4 h-4 rounded-md border border-white/20 group-hover:border-sky-400/60 bg-white/[0.03] flex items-center justify-center shrink-0 transition-colors" />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-zinc-100 truncate">
                                    {t.title}
                                  </div>
                                  <div className="text-[10px] text-zinc-500 flex items-center gap-1.5">
                                    {t.course && <span className="truncate">{t.course}</span>}
                                    {t.date && (
                                      <span
                                        className={`tabular-nums ${
                                          isOverdue
                                            ? "text-rose-400"
                                            : isDueToday
                                            ? "text-amber-400"
                                            : "text-zinc-500"
                                        }`}
                                      >
                                        {isOverdue ? "Overdue · " : isDueToday ? "Today" : t.date}
                                        {isOverdue ? t.date : ""}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Glass Control Bar */}
      <div className="mb-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-2xl apple-liquid-panel shadow-lg relative z-30">

        {/* Month & Year Navigation */}
        <div className="relative flex items-center gap-2.5">
          <div className="apple-liquid-glass flex items-center gap-1 p-1 rounded-2xl border border-white/10 backdrop-blur-md">
            <button
              type="button"
              onClick={() => navigateMonth(-1)}
              className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateMonth(1)}
              className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div ref={monthYearPickerRef} className="relative">
            <button
              type="button"
              onClick={() => setOpenPicker((prev) => (prev === "monthYear" ? null : "monthYear"))}
              className={`flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border backdrop-blur-xl text-xs font-semibold transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.98] ${
                openPicker === "monthYear"
                  ? "apple-liquid-glass-active border-sky-400/40 text-white"
                  : "apple-liquid-glass hover:bg-white/[0.08] border-white/10 text-white"
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{MONTH_NAMES[selectedDate.getMonth()]}</span>
              <span className="tabular-nums text-zinc-400">{selectedDate.getFullYear()}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 ${
                  openPicker === "monthYear" ? "rotate-180 text-sky-300" : ""
                }`}
              />
            </button>

            {openPicker === "monthYear" && (
              <div style={{ transformOrigin: "top left" }} className="absolute left-0 mt-2.5 w-72 p-3.5 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                  <span className="text-[11px] tabular-nums uppercase tracking-wider text-zinc-400">
                    Jump to Period
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(new Date());
                      setOpenPicker(null);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-semibold text-sky-300 transition cursor-pointer"
                  >
                    Today
                  </button>
                </div>

                {/* Year Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-2.5 border-b border-white/10 no-scrollbar">
                  {availableYears.map((yr) => {
                    const active = selectedDate.getFullYear() === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setFullYear(yr);
                          setSelectedDate(d);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-xs tabular-nums font-semibold transition cursor-pointer shrink-0 ${
                          active
                            ? "apple-liquid-glass-active border-sky-400/40 text-sky-200"
                            : "apple-liquid-pill text-zinc-400 hover:text-white"
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>

                {/* 3x4 Month Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTH_NAMES.map((m, idx) => {
                    const active = selectedDate.getMonth() === idx;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setMonth(idx);
                          setSelectedDate(d);
                          setOpenPicker(null);
                        }}
                        className={`py-2 px-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                          active
                            ? "apple-liquid-glass-active border-sky-400/40 text-sky-200 font-semibold"
                            : "apple-liquid-pill text-zinc-300 hover:text-white"
                        }`}
                      >
                        {m.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Controls: Course Filter & Layout Switcher */}
        <div className="relative flex flex-wrap items-center gap-3">
          <div ref={coursePickerRef} className="relative">
            <button
              type="button"
              onClick={() => setOpenPicker((prev) => (prev === "course" ? null : "course"))}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border backdrop-blur-xl text-xs font-medium transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.98] ${
                openPicker === "course" || courseFilter !== "all"
                  ? "apple-liquid-glass-active border-sky-400/40 text-white"
                  : "apple-liquid-glass hover:bg-white/[0.08] border-white/10 text-zinc-300"
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="max-w-[130px] truncate">
                {courseFilter === "all" ? "All Courses" : courseFilter}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 ${
                  openPicker === "course" ? "rotate-180 text-sky-300" : ""
                }`}
              />
            </button>

            {openPicker === "course" && (
              <div style={{ transformOrigin: "top right" }} className="absolute right-0 mt-2.5 w-56 p-2 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 max-h-64 overflow-y-auto space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setCourseFilter("all");
                    setOpenPicker(null);
                  }}
                  className={`flex items-center justify-between w-full px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                    courseFilter === "all"
                      ? "bg-sky-500/20 text-sky-200 border border-sky-400/35"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>All Courses</span>
                  {courseFilter === "all" && <Check className="w-3.5 h-3.5 text-sky-300" />}
                </button>
                {distinctCourses.map((c) => {
                  const active = courseFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCourseFilter(c);
                        setOpenPicker(null);
                      }}
                      className={`flex items-center justify-between w-full px-3 py-2 rounded-xl text-xs tabular-nums transition cursor-pointer ${
                        active
                          ? "bg-sky-500/20 text-sky-200 border border-sky-400/35 font-semibold"
                          : "text-zinc-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="truncate">{c}</span>
                      {active && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(() => {
            const doneTasks = visibleTasks.filter((t) => t.done);
            const doneCount = doneTasks.length;
            return (
              <div ref={donePickerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowDoneDrawer((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs font-medium transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.98] ${
                    showDoneDrawer
                      ? "apple-liquid-glass-active border-emerald-400/40 text-emerald-200"
                      : "apple-liquid-pill text-zinc-300 hover:text-white"
                  }`}
                  title="View completed tasks for this period"
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      showDoneDrawer || doneCount > 0 ? "text-emerald-400" : "text-zinc-500"
                    }`}
                  />
                  <span>Done</span>
                  <span className="tabular-nums px-1.5 py-0.2 rounded-md bg-white/[0.06] border border-white/10 text-[10px] text-zinc-300">
                    {doneCount}
                  </span>
                </button>

                {showDoneDrawer && (
                  <div
                    style={{ transformOrigin: "top right" }}
                    className="absolute right-0 mt-2.5 w-80 sm:w-96 p-3 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 space-y-2.5"
                  >
                    <div className="flex items-center justify-between pb-2 px-1 border-b border-white/10">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        Completed ({doneCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDoneDrawer(false)}
                        className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        title="Close"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {doneTasks.length === 0 ? (
                      <div className="py-6 text-center text-xs text-zinc-500">
                        No completed tasks in this month or course filter.
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto pr-0.5 space-y-1.5 custom-scrollbar">
                        {doneTasks.map((task) => (
                          <div
                            key={task.id}
                            onClick={() => toggleTask(task.id)}
                            className="p-2.5 rounded-2xl apple-liquid-glass flex items-center justify-between gap-2.5 cursor-pointer group active:scale-[0.99] transition-[transform,border-color,background-color]"
                            title="Click anywhere on card to restore"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-zinc-300 line-through truncate group-hover:text-white transition-colors">
                                  {task.title}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  {task.course && (
                                    <span className="px-1.5 py-0.5 rounded-md apple-liquid-pill text-[10px] text-sky-300 truncate max-w-[150px]">
                                      {task.course}
                                    </span>
                                  )}
                                  <span className="text-[10px] tabular-nums text-zinc-500">
                                    {task.date}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTask(task.id);
                              }}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                              title="Delete permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          <div
            ref={layoutDockRef as React.RefObject<HTMLDivElement>}
            className="apple-liquid-glass relative flex items-center p-1 rounded-2xl border border-white/10 backdrop-blur-md"
          >
            {layoutPillRect.ready && (
              <div
                aria-hidden="true"
                style={{
                  transform: `translate3d(${layoutPillRect.left}px, ${layoutPillRect.top}px, 0)`,
                  width: `${layoutPillRect.width}px`,
                  height: `${layoutPillRect.height}px`,
                  transition:
                    "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="pointer-events-none absolute top-0 left-0 rounded-xl bg-sky-500/25 border border-sky-400/40 z-0 will-change-transform"
              />
            )}
            <button
              ref={setLayoutItemRef("month")}
              type="button"
              onClick={() => setPlannerLayout("month")}
              className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                plannerLayout === "month"
                  ? "text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Month</span>
            </button>
            <button
              ref={setLayoutItemRef("board")}
              type="button"
              onClick={() => setPlannerLayout("board")}
              className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                plannerLayout === "board"
                  ? "text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              ref={setLayoutItemRef("list")}
              type="button"
              onClick={() => setPlannerLayout("list")}
              className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                plannerLayout === "list"
                  ? "text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating Glass Task Creation Dock */}
      <form
        onSubmit={handleAddTask}
        className="mb-6 relative z-20 p-3 sm:p-4 rounded-2xl apple-liquid-panel hover:border-white/20 focus-within:border-sky-400/40 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
      >
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className=" apple-liquid-glass flex-1 flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/[0.02] border border-white/5 focus-within:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150">
            <Plus className="w-4 h-4 text-sky-400 shrink-0" />
            <input
              type="text"
              placeholder="Schedule an academic task, assignment, or reading..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full bg-transparent text-sm text-white placeholder-zinc-500 outline-none font-sans"
            />
          </div>

          <div ref={newCoursePickerRef} className="relative md:w-48 shrink-0">
            <button
              type="button"
              onClick={() => setNewCourseDropdownOpen((prev) => !prev)}
              className={`flex items-center justify-between gap-2 w-full px-3.5 py-2 rounded-2xl border text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer ${
                newCourseDropdownOpen || newCourse
                  ? "apple-liquid-glass-active border-sky-400/40 text-white"
                  : "apple-liquid-glass hover:bg-white/[0.07] border-white/10 text-zinc-400"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <BookOpen className={`w-3.5 h-3.5 shrink-0 ${newCourse ? "text-sky-400" : "text-zinc-500"}`} />
                <span className="truncate">{newCourse || "Select Course"}</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                  newCourseDropdownOpen ? "rotate-180 text-sky-300" : ""
                }`}
              />
            </button>

            {newCourseDropdownOpen && (
              <div
                style={{ transformOrigin: "top left" }}
                className="absolute left-0 mt-2.5 w-64 p-2 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 max-h-64 overflow-y-auto space-y-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setNewCourse("");
                    setNewCourseDropdownOpen(false);
                  }}
                  className={`flex items-center justify-between w-full px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                    !newCourse
                      ? "bg-sky-500/20 text-sky-200 border border-sky-400/35"
                      : "text-zinc-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>No Course</span>
                  {!newCourse && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                </button>

                {existingCourses.length === 0 ? (
                  <div className="px-3 py-2 text-[11px] text-zinc-500">
                    No courses found in Timetable or Notes yet.
                  </div>
                ) : (
                  existingCourses.map((courseName) => {
                    const active = newCourse === courseName;
                    return (
                      <button
                        key={courseName}
                        type="button"
                        onClick={() => {
                          setNewCourse(courseName);
                          setNewCourseDropdownOpen(false);
                        }}
                        className={`flex items-center justify-between gap-2 w-full px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                          active
                            ? "bg-sky-500/20 text-sky-200 border border-sky-400/35 font-semibold"
                            : "text-zinc-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className="truncate">{courseName}</span>
                        {active && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div ref={taskDatePickerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                const parsed = newTaskDate ? new Date(newTaskDate + "T00:00:00") : new Date();
                if (!Number.isNaN(parsed.getTime())) {
                  setTaskCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
                }
                setOpenPicker((prev) => (prev === "taskDate" ? null : "taskDate"));
              }}
              className={`flex items-center justify-between gap-2 w-full md:w-40 px-3.5 py-2 rounded-2xl border text-xs tabular-nums transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer ${
                openPicker === "taskDate"
                  ? "apple-liquid-glass-active border-sky-400/40 text-white"
                  : "apple-liquid-glass hover:bg-white/[0.07] border-white/10 text-zinc-200"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{formattedTaskDateLabel}</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                  openPicker === "taskDate" ? "rotate-180 text-sky-300" : ""
                }`}
              />
            </button>

            {openPicker === "taskDate" && (
              <div style={{ transformOrigin: "top right" }} className="absolute left-0 md:right-0 md:left-auto mt-2.5 w-72 p-3.5 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50">
                {/* Calendar Header */}
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setTaskCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-semibold text-white tracking-wide">
                    {MONTH_NAMES[taskCalendarMonth.getMonth()]}{" "}
                    <span className="tabular-nums text-zinc-400">
                      {taskCalendarMonth.getFullYear()}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTaskCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                    className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Jump Chips */}
                <div className="flex items-center gap-1.5 mb-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setNewTaskDate(toLocalDateString(now));
                      setOpenPicker(null);
                    }}
                    className="flex-1 py-1 rounded-xl apple-liquid-pill hover:border-sky-400/35 text-[11px] font-medium text-zinc-300 hover:text-sky-200 transition-colors duration-150 cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tmr = new Date();
                      tmr.setDate(tmr.getDate() + 1);
                      setNewTaskDate(toLocalDateString(tmr));
                      setOpenPicker(null);
                    }}
                    className="flex-1 py-1 rounded-xl apple-liquid-pill hover:border-sky-400/35 text-[11px] font-medium text-zinc-300 hover:text-sky-200 transition-colors duration-150 cursor-pointer"
                  >
                    Tomorrow
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1 mb-1 text-center">
                  {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((wd) => (
                    <span
                      key={wd}
                      className="text-[10px] tabular-nums uppercase text-zinc-500 py-0.5"
                    >
                      {wd}
                    </span>
                  ))}
                </div>

                {/* Day Cells */}
                <div className="grid grid-cols-7 gap-1">
                  {taskPickerDays.map(({ date, dateStr, inMonth }) => {
                    const isSelected = newTaskDate === dateStr;
                    const isToday = toLocalDateString(new Date()) === dateStr;
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => {
                          setNewTaskDate(dateStr);
                          setOpenPicker(null);
                        }}
                        className={`h-8 rounded-xl text-xs tabular-nums transition cursor-pointer flex items-center justify-center ${
                          isSelected
                            ? "apple-liquid-glass-active border-sky-400/45 text-sky-200 font-bold"
                            : isToday
                            ? "apple-liquid-pill border-sky-400/35 text-sky-300 font-semibold"
                            : inMonth
                            ? "text-zinc-200 hover:bg-white/[0.08] border border-transparent"
                            : "text-zinc-600 hover:bg-white/[0.04] border border-transparent"
                        }`}
                      >
                        {date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            ref={priorityDockRef as React.RefObject<HTMLDivElement>}
            className="apple-liquid-glass relative flex items-center p-1 rounded-2xl border border-white/10 backdrop-blur-md"
          >
            {priorityPillRect.ready && (
              <div
                aria-hidden="true"
                style={{
                  transform: `translate3d(${priorityPillRect.left}px, ${priorityPillRect.top}px, 0)`,
                  width: `${priorityPillRect.width}px`,
                  height: `${priorityPillRect.height}px`,
                  transition:
                    "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 260ms ease, border-color 260ms ease, box-shadow 260ms ease",
                }}
                className={`pointer-events-none absolute top-0 left-0 rounded-xl border z-0 will-change-transform ${
                  newPriority === "high"
                    ? "bg-rose-500/30 border-rose-500/50 shadow-[0_0_14px_rgba(244,63,94,0.28)]"
                    : newPriority === "medium"
                    ? "bg-amber-500/30 border-amber-500/50 shadow-[0_0_14px_rgba(245,158,11,0.25)]"
                    : "bg-emerald-500/30 border-emerald-500/50 shadow-[0_0_14px_rgba(16,185,129,0.25)]"
                }`}
              />
            )}
            {(["low", "medium", "high"] as Priority[]).map((p) => (
              <button
                ref={setPriorityItemRef(p)}
                key={p}
                type="button"
                onClick={() => setNewPriority(p)}
                className={`relative z-10 px-2.5 py-1 rounded-xl text-[11px] font-semibold uppercase tracking-wider transition-colors duration-200 cursor-pointer ${
                  newPriority === p
                    ? p === "high"
                      ? "text-rose-200"
                      : p === "medium"
                      ? "text-amber-200"
                      : "text-emerald-200"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="apple-liquid-pill-sky flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl text-sky-200 hover:text-white text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </div>
      </form>

      {/* VIEW MODE 1: MONTH CALENDAR GRID */}
      {plannerLayout === "month" && (
        <div className="rounded-2xl apple-liquid-panel overflow-hidden p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-2 pb-3 mb-2 border-b border-white/10 text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
              <span key={dayName} className="text-[11px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                {dayName}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {monthGridDays.map((d) => {
              const dateStr = toLocalDateString(d);
              const isToday = toLocalDateString(new Date()) === dateStr;
              const isCurrentMonth = d.getMonth() === selectedDate.getMonth();
              const dayTasks = visibleTasks.filter((t) => t.date === dateStr);

              const isDropTarget = dragOverDateStr === dateStr;

              return (
                <div
                  key={dateStr}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverDateStr !== dateStr) setDragOverDateStr(dateStr);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverDateStr === dateStr) {
                      setDragOverDateStr(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData("text/plain") || draggedPlannerTaskId || undefined;
                    setDragOverDateStr(null);
                    setDraggedPlannerTaskId(null);
                    if (droppedId) onDropDay(dateStr, droppedId);
                  }}
                  className={`min-h-[105px] p-2.5 rounded-2xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 flex flex-col justify-between ${
                    isDropTarget
                      ? "apple-liquid-glass-active border-sky-400 ring-2 ring-sky-400/40 scale-[1.01]"
                      : isToday
                      ? "apple-liquid-glass-active border-sky-400/40"
                      : isCurrentMonth
                      ? "apple-liquid-glass"
                      : "rounded-2xl bg-black/25 border border-white/[0.04] opacity-45"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs tabular-nums font-bold ${
                        isToday ? "text-sky-300 font-bold" : "text-zinc-400"
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {dayTasks.length > 3 && (
                      <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-lg apple-liquid-pill text-zinc-300">
                        {dayTasks.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 my-1 overflow-y-auto max-h-[75px] scrollbar-none">
                    {dayTasks.slice(0, 3).map((t) => (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", t.id);
                          setDraggedPlannerTaskId(t.id);
                        }}
                        onDragEnd={() => {
                          setDraggedPlannerTaskId(null);
                          setDragOverDateStr(null);
                        }}
                        onClick={() => toggleTask(t.id)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-medium truncate cursor-grab active:cursor-grabbing transition-colors duration-150 flex items-center gap-1.5 ${
                          draggedPlannerTaskId === t.id ? "opacity-40 " : ""
                        }${
                          t.done
                            ? "bg-white/[0.02] border-white/[0.06] line-through text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-400"
                            : t.priority === "high"
                            ? "bg-rose-500/[0.12] border-rose-400/30 text-rose-200 hover:bg-rose-500/[0.22] hover:border-rose-400/50 hover:text-white"
                            : t.priority === "medium"
                            ? "bg-amber-500/[0.12] border-amber-400/30 text-amber-200 hover:bg-amber-500/[0.22] hover:border-amber-400/50 hover:text-white"
                            : "bg-emerald-500/[0.12] border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/[0.22] hover:border-emerald-400/50 hover:text-white"
                        }`}
                        title={t.course ? `${t.title} · ${t.course}` : t.title}
                      >
                        <span className="truncate">{t.title}</span>
                      </div>
                    ))}
                    {dayTasks.length > 3 && (
                      <div className="text-[10px] text-zinc-500 tabular-nums text-center">
                        +{dayTasks.length - 3} more
                      </div>
                    )}
                  </div>

                  <div className="h-1" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW MODE 2: KANBAN BOARD */}
      {plannerLayout === "board" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(["high", "medium", "low"] as Priority[]).map((colPriority) => {
            const colTasks = visibleTasks.filter((t) => !t.done && t.priority === colPriority);
            const colColor =
              colPriority === "high"
                ? "border-rose-500/20 text-rose-400"
                : colPriority === "medium"
                ? "border-amber-500/20 text-amber-400"
                : "border-emerald-500/20 text-emerald-400";

            const isColDropTarget = dragOverPriorityCol === colPriority;

            return (
              <div
                key={colPriority}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverPriorityCol !== colPriority) setDragOverPriorityCol(colPriority);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverPriorityCol === colPriority) {
                    setDragOverPriorityCol(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId = e.dataTransfer.getData("text/plain") || draggedPlannerTaskId;
                  setDragOverPriorityCol(null);
                  setDraggedPlannerTaskId(null);
                  if (droppedId) {
                    setTasks((prev) =>
                      prev.map((item) => (item.id === droppedId ? { ...item, priority: colPriority } : item))
                    );
                  }
                }}
                className={`p-4 rounded-2xl min-h-[360px] apple-liquid-panel flex flex-col transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 ${
                  isColDropTarget ? "ring-2 ring-sky-400/50 bg-sky-500/[0.06] scale-[1.005]" : ""
                }`}
              >
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/[0.07]">
                  <h3 className={`text-xs tabular-nums uppercase font-bold tracking-wider ${colColor}`}>
                    {colPriority} Priority
                  </h3>
                  <span className="text-xs tabular-nums text-zinc-500">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 flex flex-col overflow-y-auto">
                  {colTasks.length === 0 ? (
                    <div className="text-center text-xs text-zinc-500 flex-1 flex items-center justify-center">
                      No {colPriority} tasks scheduled
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const linkedNotes = (task.linkedNoteIds || [])
                        .map((id) => pages.find((p) => p.id === id))
                        .filter(Boolean) as PageDoc[];

                      const linkedBooks = (task.linkedBookIds || [])
                        .map((id) => libraryBooks.find((b) => b.id === id))
                        .filter(Boolean) as StoredBook[];

                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", task.id);
                            setDraggedPlannerTaskId(task.id);
                          }}
                          onDragEnd={() => {
                            setDraggedPlannerTaskId(null);
                            setDragOverPriorityCol(null);
                          }}
                          onClick={() => toggleTask(task.id)}
                          className={`p-4 rounded-2xl border transition-[transform,border-color,background-color] duration-150 cursor-pointer active:scale-[0.99] group ${
                            draggedPlannerTaskId === task.id
                              ? "opacity-45 scale-[0.98] border-white/[0.10]"
                              : task.done
                              ? "bg-black/25 border-white/[0.03] opacity-50"
                              : "apple-liquid-glass"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="mt-0.5 shrink-0">
                              {task.done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <Circle className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 transition-colors" />
                              )}
                            </span>
                            <div className="flex-1 min-w-0">
                              <h4
                                className={`text-sm font-medium ${
                                  task.done ? "line-through text-zinc-500" : "text-white"
                                }`}
                              >
                                {task.title}
                              </h4>
                              <div className="flex items-center gap-2 mt-2">
                                {task.course && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const matched = existingCourses.find(
                                        (c) => c.toLowerCase() === task.course.trim().toLowerCase()
                                      );
                                      if (matched) onOpenCourseHub?.(matched);
                                    }}
                                    className="px-2 py-0.5 rounded-md text-[10px] tabular-nums apple-liquid-pill hover:bg-white/[0.1] text-sky-300 transition cursor-pointer"
                                    title="Open in Course Hub"
                                  >
                                    {task.course}
                                  </button>
                                )}
                                <span className="text-[11px] tabular-nums text-zinc-400">
                                  {task.date}
                                </span>
                              </div>

                              {(linkedNotes.length > 0 || linkedBooks.length > 0) && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                                  {linkedNotes.map((note) => (
                                    <span
                                      key={note.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleJumpToPage?.(note.id);
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] apple-liquid-pill text-zinc-200 hover:text-white cursor-pointer"
                                    >
                                      <FileText className="w-3 h-3 text-zinc-300" />
                                      <span className="truncate max-w-[110px]">
                                        {note.title || "Untitled"}
                                      </span>
                                    </span>
                                  ))}
                                  {linkedBooks.map((book) => (
                                    <span
                                      key={book.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openBookInViewer(book.id);
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] apple-liquid-pill text-zinc-200 hover:text-white cursor-pointer"
                                    >
                                      <BookOpen className="w-3 h-3 text-zinc-300" />
                                      <span className="truncate max-w-[110px]">{book.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTask(task.id);
                              }}
                              className="text-zinc-500 hover:text-rose-400 p-1 transition cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW MODE 3: STRUCTURED LIST */}
      {plannerLayout === "list" && (
        <div className="p-6 rounded-2xl apple-liquid-panel space-y-3 relative overflow-visible">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <List className="w-4 h-4 text-sky-400" />
              All Scheduled Events & Tasks
            </h3>
            <span className="text-xs tabular-nums text-zinc-400">
              {visibleTasks.filter((t) => !t.done).length} Active
            </span>
          </div>

          {visibleTasks.filter((t) => !t.done).length === 0 ? (
            <div className="text-center py-16 text-xs text-zinc-500">
              No active tasks. Completed tasks remain logged in Month view.
            </div>
          ) : (
            visibleTasks.filter((t) => !t.done).map((task) => {
              const isPickerOpen = activePickerTaskId === task.id;
              const linkedNotes = (task.linkedNoteIds || [])
                .map((id) => pages.find((p) => p.id === id))
                .filter(Boolean) as PageDoc[];

              const linkedBooks = (task.linkedBookIds || [])
                .map((id) => libraryBooks.find((b) => b.id === id))
                .filter(Boolean) as StoredBook[];

              const totalPinned = linkedNotes.length + linkedBooks.length;

              return (
                <div
                  key={task.id}
                  onClick={() => toggleTask(task.id)}
                  className={`relative flex flex-col p-3.5 sm:p-4 rounded-2xl border transition-[transform,border-color,background-color] duration-150 gap-2.5 cursor-pointer active:scale-[0.995] group ${
                    task.done
                      ? "bg-black/25 border-white/[0.03] opacity-50"
                      : "apple-liquid-glass hover:border-white/20"
                  }`}
                >
                  <div className="flex items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="shrink-0">
                        {task.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 transition-colors" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`text-sm ${
                            task.done ? "line-through text-zinc-500" : "text-white"
                          }`}
                        >
                          {task.title}
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          {task.course && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] tabular-nums apple-liquid-pill text-sky-300">
                              {task.course}
                            </span>
                          )}
                          <span className="text-[11px] tabular-nums text-zinc-400">
                            {task.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] tabular-nums uppercase font-bold ${priorityBadge(
                          task.priority
                        )}`}
                      >
                        {task.priority}
                      </span>

                      {/* Unified Pin Picker Button */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setActivePickerTaskId(isPickerOpen ? null : task.id);
                            setSearchQuery("");
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium transition cursor-pointer backdrop-blur-md active:scale-95 border ${
                            isPickerOpen || totalPinned > 0
                              ? "apple-liquid-glass-active border-sky-400/35 text-sky-200"
                              : "bg-white/[0.02] hover:bg-white/[0.06] border-white/5 text-zinc-400 hover:text-white"
                          }`}
                          title="Pin notes or whole books from your library"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline text-[11px]">
                            {totalPinned > 0 ? `${totalPinned} Pinned` : "Pin Note / Book"}
                          </span>
                        </button>

                        {/* Floating Dual-Tab Picker Dropdown (Rendered Upward) */}
                        {isPickerOpen && (
                          <div
                            ref={pickerRef}
                            className="apple-liquid-glass absolute right-0 bottom-full mb-2 w-80 p-3 rounded-2xl border border-white/[0.08] backdrop-blur-2xl shadow-lg z-50 space-y-2.5 motion-pop-origin"
                          >
                            <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                                <Pin className="w-3.5 h-3.5 text-zinc-300" />
                                Pin Existing Material
                              </span>
                              <button
                                type="button"
                                onClick={() => setActivePickerTaskId(null)}
                                className="text-zinc-400 hover:text-white p-0.5"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Dual Segmented Tabs */}
                            <div className="apple-liquid-glass flex items-center p-1 rounded-xl border border-white/10">
                              <button
                                type="button"
                                onClick={() => setPickerTab("notes")}
                                className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                                  pickerTab === "notes"
                                    ? "bg-sky-500/25 border border-sky-400/40 text-sky-200"
                                    : "text-zinc-400 hover:text-white"
                                }`}
                              >
                                <FileText className="w-3 h-3" />
                                <span>Notes ({pages.length})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPickerTab("books")}
                                className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                                  pickerTab === "books"
                                    ? "bg-sky-500/25 border border-sky-400/40 text-sky-200"
                                    : "text-zinc-400 hover:text-white"
                                }`}
                              >
                                <BookOpen className="w-3 h-3 text-zinc-300" />
                                <span>Books ({libraryBooks.length})</span>
                              </button>
                            </div>

                            {/* Search Input */}
                            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl apple-liquid-glass text-xs">
                              <Search className="w-3 h-3 text-zinc-400 shrink-0" />
                              <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={
                                  pickerTab === "notes"
                                    ? "Search notes..."
                                    : "Search books / PDFs..."
                                }
                                className="w-full bg-transparent text-white placeholder-zinc-500 outline-none text-xs"
                                autoFocus
                              />
                            </div>

                            {/* Content List */}
                            <div className="max-h-48 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
                              {pickerTab === "notes" ? (
                                filteredPages.length === 0 ? (
                                  <div className="text-center py-4 text-[11px] text-zinc-500">
                                    {pages.length === 0
                                      ? "No notes found in workspace"
                                      : "No matching notes"}
                                  </div>
                                ) : (
                                  filteredPages.map((page) => {
                                    const isPinned = (task.linkedNoteIds || []).includes(page.id);
                                    return (
                                      <button
                                        key={page.id}
                                        type="button"
                                        onClick={() => togglePinNote(task.id, page.id)}
                                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs transition cursor-pointer border ${
                                          isPinned
                                            ? "bg-white/[0.08] border-white/[0.10] text-zinc-100"
                                            : "bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-zinc-300 hover:text-white"
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 truncate">
                                          <FileText className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                          <span className="truncate">
                                            {page.title || "Untitled Note"}
                                          </span>
                                        </div>
                                        <span
                                          className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                                            isPinned
                                              ? "bg-white/[0.08] text-zinc-100 font-bold"
                                              : "text-zinc-500"
                                          }`}
                                        >
                                          {isPinned ? "Pinned" : "Pin"}
                                        </span>
                                      </button>
                                    );
                                  })
                                )
                              ) : filteredBooks.length === 0 ? (
                                <div className="text-center py-4 text-[11px] text-zinc-500">
                                  {libraryBooks.length === 0
                                    ? "No books found in Library"
                                    : "No matching books"}
                                </div>
                              ) : (
                                filteredBooks.map((book) => {
                                  const isPinned = (task.linkedBookIds || []).includes(book.id);
                                  return (
                                    <button
                                      key={book.id}
                                      type="button"
                                      onClick={() => togglePinBook(task.id, book.id)}
                                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs transition cursor-pointer border ${
                                        isPinned
                                          ? "bg-white/[0.08] border-white/[0.10] text-zinc-100"
                                          : "bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-zinc-300 hover:text-white"
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 truncate">
                                        <BookOpen className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                        <div className="truncate min-w-0">
                                          <div className="truncate">{book.name}</div>
                                          {book.folderId && (
                                            <div className="text-[10px] text-zinc-500 tabular-nums">
                                              {book.folderId}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <span
                                        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded shrink-0 ${
                                          isPinned
                                            ? "bg-white/[0.08] text-zinc-100 font-bold"
                                            : "text-zinc-500"
                                        }`}
                                      >
                                        {isPinned ? "Pinned" : "Pin"}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Pinned Notes & Books Badges */}
                  {(linkedNotes.length > 0 || linkedBooks.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.04]">
                      <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-500 flex items-center gap-1">
                        <Pin className="w-3 h-3 text-zinc-300" />
                        Pinned:
                      </span>

                      {/* Pinned Notes */}
                      {linkedNotes.map((note) => (
                        <div
                          key={note.id}
                          className="group/pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs bg-white/[0.06] border border-white/12 hover:border-white/20 text-amber-300 transition"
                        >
                          <FileText className="w-3 h-3 text-zinc-300" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJumpToPage?.(note.id);
                            }}
                            className="hover:underline truncate max-w-[150px] cursor-pointer text-left"
                            title="Open note in Notes view"
                          >
                            {note.title || "Untitled Note"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePinNote(task.id, note.id);
                            }}
                            className="text-zinc-500 hover:text-rose-400 p-0.5 rounded cursor-pointer transition"
                            title="Unpin note"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {/* Pinned Books */}
                      {linkedBooks.map((book) => (
                        <div
                          key={book.id}
                          className="group/pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs bg-white/[0.06] border border-white/12 hover:border-indigo-500/45 text-amber-300 transition"
                        >
                          <BookOpen className="w-3 h-3 text-zinc-300" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openBookInViewer(book.id);
                            }}
                            className="hover:underline truncate max-w-[150px] cursor-pointer text-left"
                            title="Open book in Library viewer"
                          >
                            {book.name}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePinBook(task.id, book.id);
                            }}
                            className="text-zinc-500 hover:text-rose-400 p-0.5 rounded cursor-pointer transition"
                            title="Unpin book"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
