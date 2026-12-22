"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Compass,
  Calendar,
  Clock,
  MapPin,
  User,
  BookOpen,
  FileText,
  GraduationCap,
  CheckCircle2,
  Circle,
  Layers,
  Flame,
  Play,
  Plus,
  Trash2,
  FolderOpen,
  CalendarPlus,
} from "lucide-react";
import { getAllBooksFromDB, StoredBook } from "@/lib/pdfStorage";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";
import type { ParsedClassSession } from "@/lib/icsParser";
import type { ExamReadinessCourse } from "@/app/page";
import type { FlashcardDeck, StudySessionLog } from "@/lib/storage";

interface CourseHubViewProps {
  workspaceId?: string;
  initialCourse?: string | null;
  scheduleClasses: ParsedClassSession[];
  folders: Array<{ id: string; name: string; color?: string }>;
  onCreateSubject?: (name: string, color: string) => void;
  onDeleteSubject?: (courseName: string) => void;
  pages: Array<{
    id: string;
    title: string;
    markdown: string;
    folderId?: string;
    color?: string;
  }>;
  tasks: Array<{
    id: string;
    course: string;
    title: string;
    date: string;
    priority: "high" | "medium" | "low";
    done: boolean;
  }>;
  examReadiness: ExamReadinessCourse[];
  decks: FlashcardDeck[];
  studySessions: StudySessionLog[];
  onToggleTask: (taskId: string) => void;
  onJumpToPage: (pageId: string) => void;
  onOpenBook: (bookId: string) => void;
  onCreateNoteInFolder: (folderId?: string, courseName?: string) => void;
  onOpenLectureNote: (session: ParsedClassSession, colorThemeName: string) => void;
  onNavigateTab: (tab: any) => void;
  onGenerateStudyPlan?: (examId: string) => void;
}

function normalizeMatch(str: string): string {
  return (str || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function matchesCourse(candidate: string | undefined, target: string): boolean {
  const a = normalizeMatch(candidate || "");
  const b = normalizeMatch(target);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    new RegExp(`(^|[^a-z0-9])${escapeRx(b)}([^a-z0-9]|$)`).test(a) ||
    new RegExp(`(^|[^a-z0-9])${escapeRx(a)}([^a-z0-9]|$)`).test(b)
  );
}

export default function CourseHubView({
  workspaceId,
  initialCourse,
  scheduleClasses,
  folders,
  onCreateSubject,
  onDeleteSubject,
  pages,
  tasks,
  examReadiness,
  decks,
  studySessions,
  onToggleTask,
  onJumpToPage,
  onOpenBook,
  onCreateNoteInFolder,
  onOpenLectureNote,
  onNavigateTab,
  onGenerateStudyPlan,
}: CourseHubViewProps) {
  const [isNewSubjectOpen, setIsNewSubjectOpen] = useState(false);
  const [coursePendingDelete, setCoursePendingDelete] = useState<string | null>(null);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState("sky");
  const SUBJECT_COLORS = [
    { key: "sky", hex: "#38bdf8" },
    { key: "emerald", hex: "#34d399" },
    { key: "violet", hex: "#a78bfa" },
    { key: "amber", hex: "#fbbf24" },
    { key: "rose", hex: "#fb7185" },
    { key: "indigo", hex: "#818cf8" },
    { key: "cyan", hex: "#22d3ee" },
  ];
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [bookmarks, setBookmarks] = useState<Record<string, number>>({});
  const [selectedCourse, setSelectedCourse] = useState<string>(initialCourse || "");
  const lastCourseKey = `uni_planner_last_course_${workspaceId || "default"}`;
  const [lastUsedCourse, setLastUsedCourse] = useState<string>(() => {
    try {
      return localStorage.getItem(lastCourseKey) || "";
    } catch {
      return "";
    }
  });
  const [slideDir, setSlideDir] = useState<1 | -1>(1);

  const rememberCourse = (courseName: string, pinNow = false) => {
    const clean = (courseName || "").trim();
    if (!clean) return;
    const prevIdx = courseList.indexOf(selectedCourse);
    const nextIdx = courseList.indexOf(clean);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      setSlideDir(nextIdx > prevIdx ? 1 : -1);
    }
    setSelectedCourse(clean);
    if (pinNow) setLastUsedCourse(clean);
    try {
      localStorage.setItem(lastCourseKey, clean);
    } catch {}
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(lastCourseKey) || "";
      setLastUsedCourse(saved);
      if (saved) setSelectedCourse(saved);
    } catch {}
  }, [lastCourseKey]);
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() => getSavedCourseColors());

  useEffect(() => {
    const handleColorChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ colors?: Record<string, string> }>;
      if (customEvent.detail?.colors) {
        setCourseColors(customEvent.detail.colors);
      } else {
        setCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("uni_planner_color_change", handleColorChange);
    return () => window.removeEventListener("uni_planner_color_change", handleColorChange);
  }, []);
  const appliedInitialCourseRef = useRef<string | null>(null);

  useEffect(() => {
    getAllBooksFromDB(workspaceId)
      .then((all) => setBooks(all.filter((b) => !b.trashed)))
      .catch(() => setBooks([]));

    try {
      const bmRaw = localStorage.getItem("uni_planner_book_bookmarks");
      if (bmRaw) setBookmarks(JSON.parse(bmRaw));
    } catch {}
  }, [workspaceId]);

  const courseList = useMemo(() => {
    const map = new Map<string, string>();
    const addCourse = (raw?: string) => {
      const clean = (raw || "").trim();
      if (!clean || clean.toUpperCase() === "GENERAL" || clean.toUpperCase() === "ALL") return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };

    scheduleClasses.forEach((c) => addCourse(c.title || c.course));
    folders.forEach((f) => {
      if (f.name.toLowerCase() !== "ai tutor sessions") addCourse(f.name);
    });
    examReadiness.forEach((e) => addCourse(e.title || e.courseCode));

    const sorted = Array.from(map.values()).sort((a, b) => a.localeCompare(b));
    if (lastUsedCourse) {
      const matchIdx = sorted.findIndex(
        (c) => normalizeMatch(c) === normalizeMatch(lastUsedCourse)
      );
      if (matchIdx > 0) {
        const [pinned] = sorted.splice(matchIdx, 1);
        sorted.unshift(pinned);
      }
    }
    return sorted;
  }, [scheduleClasses, folders, examReadiness, lastUsedCourse]);

  useEffect(() => {
    if (!initialCourse) {
      appliedInitialCourseRef.current = null;
      return;
    }
    if (courseList.length > 0 && appliedInitialCourseRef.current !== initialCourse) {
      const exact = courseList.find(
        (c) => normalizeMatch(c) === normalizeMatch(initialCourse) || matchesCourse(c, initialCourse)
      );
      if (exact) {
        appliedInitialCourseRef.current = initialCourse;
        rememberCourse(exact);
      }
    }
  }, [initialCourse, courseList]);

  useEffect(() => {
    if (courseList.length === 0) {
      setSelectedCourse("");
      return;
    }
    if (!selectedCourse || !courseList.includes(selectedCourse)) {
      setSelectedCourse(courseList[0]);
    }
  }, [courseList, selectedCourse]);

  const activeCourse = selectedCourse || courseList[0] || "";

  const courseData = useMemo(() => {
    if (!activeCourse) {
      return {
        sessions: [],
        nextSession: null,
        matchedFolder: null,
        coursePages: [],
        courseBooks: [],
        courseTasks: [],
        completedCourseTasks: [],
        matchedExam: null,
        courseDecks: [],
        totalMinutes: 0,
      };
    }

    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;

    const sessions = scheduleClasses
      .filter((c) => matchesCourse(c.title || c.course, activeCourse))
      .sort((a, b) => (a.dateStr + a.startTime).localeCompare(b.dateStr + b.startTime));

    const upcoming = sessions.find((s) => (s.dateStr || "") >= todayStr) || null;
    const nextSession = upcoming || sessions[sessions.length - 1] || null;
    const isNextSessionPast = Boolean(nextSession && !upcoming);

    const matchedFolder =
      folders.find((f) => matchesCourse(f.name, activeCourse)) || null;

    const coursePages = pages.filter(
      (p) =>
        (matchedFolder && p.folderId === matchedFolder.id) ||
        matchesCourse(p.title, activeCourse)
    );

    const expectedBookFolderId =
      "course-" + activeCourse.toLowerCase().replace(/\s+/g, "-");
    const courseBooks = books.filter(
      (b) =>
        b.folderId === expectedBookFolderId ||
        matchesCourse(b.folderId, activeCourse) ||
        matchesCourse(b.name, activeCourse)
    );

    const courseTasks = tasks
      .filter((t) => !t.done && (matchesCourse(t.course, activeCourse) || matchesCourse(t.title, activeCourse)))
      .sort((a, b) => a.date.localeCompare(b.date));

    const completedCourseTasks = tasks
      .filter((t) => t.done && (matchesCourse(t.course, activeCourse) || matchesCourse(t.title, activeCourse)))
      .sort((a, b) => b.date.localeCompare(a.date));

    const matchedExam =
      examReadiness.find(
        (e) =>
          matchesCourse(e.title, activeCourse) ||
          matchesCourse(e.courseCode, activeCourse) ||
          (matchedFolder && e.linkedFolderId === matchedFolder.id)
      ) || null;

    const courseDecks = decks.filter(
      (d) => matchesCourse(d.course, activeCourse) || matchesCourse(d.title, activeCourse)
    );

    const totalMinutes = studySessions
      .filter((s) => matchesCourse(s.course, activeCourse))
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

    return {
      sessions,
      nextSession,
      isNextSessionPast,
      matchedFolder,
      coursePages,
      courseBooks,
      courseTasks,
      completedCourseTasks,
      matchedExam,
      courseDecks,
      totalMinutes,
    };
  }, [
    activeCourse,
    scheduleClasses,
    folders,
    pages,
    books,
    tasks,
    examReadiness,
    decks,
    studySessions,
  ]);

  const theme = useMemo(
    () =>
      getThemeForCourse(
        activeCourse,
        courseColors,
        courseData.matchedExam?.courseCode
      ),
    [activeCourse, courseColors, courseData.matchedExam]
  );

  const examProgress = useMemo(() => {
    const exam = courseData.matchedExam;
    if (!exam || !exam.topics || exam.topics.length === 0) return null;
    const done = exam.topics.filter((t) => t.completed).length;
    return {
      done,
      total: exam.topics.length,
      pct: Math.round((done / exam.topics.length) * 100),
    };
  }, [courseData.matchedExam]);

  if (courseList.length === 0) {
    return (
      <div className="w-full max-w-4xl mx-auto py-12 animate-in fade-in duration-150 select-none">
        <div className="apple-liquid-panel rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl apple-liquid-glass mx-auto flex items-center justify-center text-zinc-300">
            <Compass className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white tracking-tight">No Courses Yet</h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Import a university <span className="tabular-nums text-zinc-200">.ics</span> schedule in Timetable or create a subject folder in Notes to populate Course Hub.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            {onCreateSubject && (
              <button
                type="button"
                onClick={() => setIsNewSubjectOpen(true)}
                className="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-95"
              >
                + New Subject
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab("timetable")}
              className="px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-100 text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-95"
            >
              Open Timetable
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("notes")}
              className="px-4 py-2 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-xs font-medium text-zinc-200 transition-colors duration-150 cursor-pointer active:scale-95"
            >
              Open Notes
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 pb-16 animate-in fade-in duration-150 select-none">
      {/* Unified Workspace Header + Course Selector Strip */}
      <div className="space-y-3.5">
        <div className="pb-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-8 h-8 rounded-xl apple-liquid-pill inline-flex items-center justify-center shrink-0">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: theme.dotHex }} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
                {activeCourse}
              </h1>
              <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
                Course overview, linked notes, slides, and exam prep
              </p>
            </div>
            {courseData.matchedExam?.courseCode && (
              <span className="px-2 py-0.5 rounded-lg apple-liquid-pill text-[10px] tabular-nums text-zinc-300">
                {courseData.matchedExam.courseCode}
              </span>
            )}
            {courseData.matchedExam?.ects && (
              <span className="px-2 py-0.5 rounded-lg apple-liquid-pill text-[10px] tabular-nums text-zinc-300">
                {courseData.matchedExam.ects} ECTS
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onCreateSubject && (
              <button
                type="button"
                onClick={() => setIsNewSubjectOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-zinc-200 hover:text-white text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-95"
                title="Create a new subject"
              >
                <span>+ New Subject</span>
              </button>
            )}
            {onDeleteSubject && selectedCourse && (
              <button
                type="button"
                onClick={() => setCoursePendingDelete(selectedCourse)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 border border-rose-500/25 text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-95"
                title="Delete selected course"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("start-pomodoro-course", { detail: { course: activeCourse } })
                )
              }
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 text-xs font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] transition-colors duration-150 cursor-pointer active:scale-95"
              title="Start Focus Timer for this course"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Focus</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateNoteInFolder(courseData.matchedFolder?.id, activeCourse)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-zinc-200 hover:text-white text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Course Note</span>
            </button>
          </div>
        </div>

        {/* Scrollbar-free Platinum Course Pill Dock */}
        <div className="flex items-center gap-2 overflow-x-auto pr-14 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_calc(100%-88px),transparent)] [-webkit-mask-image:linear-gradient(to_right,black_calc(100%-88px),transparent)]">
          {courseList.map((courseName) => {
            const isSelected = courseName === activeCourse;
            const cTheme = getThemeForCourse(courseName, courseColors);
            return (
              <button
                key={courseName}
                type="button"
                onClick={() => rememberCourse(courseName)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs transition-colors duration-150 shrink-0 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? "apple-liquid-glass-active text-white font-semibold border-sky-400/35"
                    : "apple-liquid-pill text-zinc-400 hover:text-white"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cTheme.dotHex }}
                />
                <span className="truncate max-w-[220px]">{courseName}</span>
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes chSwooshNext {
          from { opacity: 0; transform: translate3d(20px, 0, 0); }
          to   { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes chSwooshPrev {
          from { opacity: 0; transform: translate3d(-20px, 0, 0); }
          to   { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .ch-swoosh-next {
          animation: chSwooshNext 231ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .ch-swoosh-prev {
          animation: chSwooshPrev 231ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .ch-swoosh-next, .ch-swoosh-prev { animation: none; }
        }
      `}</style>

      <div
        key={activeCourse}
        className={`space-y-5 ${slideDir === 1 ? "ch-swoosh-next" : "ch-swoosh-prev"}`}
      >
      {/* KPI Strip */}
      <div className="rounded-2xl apple-liquid-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
        <div className="px-5 py-3.5 flex flex-col justify-between">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
            Slides & Books
          </span>
          <div className="text-2xl font-bold tabular-nums text-white tracking-tight my-0.5">
            {courseData.courseBooks.length}
          </div>
          <span className="text-[11px] text-zinc-500">PDFs in subject shelf</span>
        </div>

        <div className="px-5 py-3.5 flex flex-col justify-between">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
            Lecture Notes
          </span>
          <div className="text-2xl font-bold tabular-nums text-white tracking-tight my-0.5">
            {courseData.coursePages.length}
          </div>
          <span className="text-[11px] text-zinc-500">Linked notebook pages</span>
        </div>

        <div className="px-5 py-3.5 flex flex-col justify-between">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
            Focused Study
          </span>
          <div className="text-2xl font-bold tabular-nums text-emerald-400 tracking-tight my-0.5">
            {(courseData.totalMinutes / 60).toFixed(1)}h
          </div>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {courseData.totalMinutes} mins logged
          </span>
        </div>

        <div className="px-5 py-3.5 flex flex-col justify-between">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
            Exam Readiness
          </span>
          <div className="text-2xl font-bold tabular-nums text-white tracking-tight my-0.5">
            {examProgress ? `${examProgress.pct}%` : "—"}
          </div>
          <span className="text-[11px] text-zinc-500 truncate">
            {courseData.matchedExam
              ? `Exam: ${courseData.matchedExam.examDate}`
              : "No exam linked"}
          </span>
        </div>
      </div>

      {/* 2x2 Unified Course Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Quadrant 1: Upcoming Lecture & Schedule */}
        <div className="p-4 rounded-2xl apple-liquid-panel space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-zinc-300" />
                <h2 className="text-sm font-semibold text-white">Upcoming Lecture</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("timetable")}
                className="text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Timetable
              </button>
            </div>

            {courseData.nextSession ? (
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-[10px] tabular-nums font-medium text-sky-300">
                    {courseData.nextSession.courseType || "SESSION"}
                  </span>
                  <span className="text-xs tabular-nums text-zinc-400">
                    {courseData.nextSession.dateStr}
                    {courseData.isNextSessionPast && (
                      <span className="ml-1.5 text-[10px] text-zinc-500 font-medium">(Last)</span>
                    )}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">
                  {courseData.nextSession.title}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-sky-400" />
                    {courseData.nextSession.startTime} – {courseData.nextSession.endTime}
                  </span>
                  {courseData.nextSession.room && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-zinc-400" />
                      {courseData.nextSession.room}
                    </span>
                  )}
                  {courseData.nextSession.instructor &&
                    courseData.nextSession.instructor !== "Not specified" && (
                      <span className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-zinc-400" />
                        {courseData.nextSession.instructor}
                      </span>
                    )}
                </div>

                <div className="pt-1 flex justify-start">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLectureNote(courseData.nextSession!, theme.name.toLowerCase())
                    }
                    className="inline-flex items-center px-4 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-xs font-semibold text-white transition-colors cursor-pointer active:scale-95"
                  >
                    Open Session Note
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-zinc-500">
                No timetable sessions matched for this course.
              </div>
            )}
          </div>

          {courseData.sessions.length > 1 && (
            <div className="text-[11px] tabular-nums text-zinc-500 pt-1">
              {courseData.sessions.length} total sessions in semester calendar
            </div>
          )}
        </div>

        {/* Quadrant 2: Course Books & Slides */}
        <div className="p-4 rounded-2xl apple-liquid-panel space-y-2.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-zinc-300" />
              <h2 className="text-sm font-semibold text-white">Books & Slides</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("coursebooks")}
              className="text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              Library
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {courseData.courseBooks.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No PDFs or slide decks on this course shelf yet.
              </div>
            ) : (
              courseData.courseBooks.map((book) => {
                const savedPage = bookmarks[book.id] || 1;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="w-full p-3 rounded-2xl apple-liquid-glass flex items-center justify-between gap-3 text-left transition-colors duration-150 active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-300 shrink-0">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {book.name}
                        </div>
                        <div className="text-[10px] tabular-nums text-zinc-400">
                          {(book.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                        </div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-xl apple-liquid-pill text-[10px] tabular-nums text-zinc-200 shrink-0">
                      Page {savedPage}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Quadrant 3: Lecture Notes */}
        <div className="p-4 rounded-2xl apple-liquid-panel space-y-2.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-zinc-300" />
              <h2 className="text-sm font-semibold text-white">Lecture Notes</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("notes")}
              className="text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              All Notes
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {courseData.coursePages.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <p className="text-xs text-zinc-500">No notes in this course folder yet.</p>
                <button
                  type="button"
                  onClick={() => onCreateNoteInFolder(courseData.matchedFolder?.id, activeCourse)}
                  className="px-3 py-1.5 rounded-xl apple-liquid-pill text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
                >
                  Create First Note
                </button>
              </div>
            ) : (
              courseData.coursePages.map((pg) => {
                const words = (pg.markdown || "").trim().split(/\s+/).filter(Boolean).length;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => onJumpToPage(pg.id)}
                    className="w-full p-3 rounded-2xl apple-liquid-glass flex items-center justify-between gap-3 text-left transition-colors duration-150 active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">
                        {pg.title || "Untitled Page"}
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {(pg.markdown || "").replace(/[#>*`-]/g, "").trim().slice(0, 75) ||
                          "Empty page"}
                      </p>
                    </div>
                    <span className="text-[10px] tabular-nums text-zinc-400 shrink-0">
                      {words}w
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Quadrant 4: Exam Mastery, Deadlines & Flashcards */}
        <div className="p-4 rounded-2xl apple-liquid-panel space-y-2.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-zinc-300" />
              <h2 className="text-sm font-semibold text-white">Exam Readiness & Deadlines</h2>
            </div>
            <div className="flex items-center gap-2.5">
              {courseData.matchedExam && onGenerateStudyPlan && (
                <button
                  type="button"
                  onClick={() => onGenerateStudyPlan(courseData.matchedExam!.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-[11px] font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer active:scale-95"
                  title="Schedule spaced topic reviews onto Academic Planner"
                >
                  <CalendarPlus className="w-3 h-3" />
                  <span>Generate Plan</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab("grades")}
                className="ml-1.5 text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Grades
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {examProgress && (
              <div className="py-1 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-zinc-400" />
                    Topic Checklist ({examProgress.done}/{examProgress.total})
                  </span>
                  <span className="tabular-nums font-semibold text-white">{examProgress.pct}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-200"
                    style={{ width: `${examProgress.pct}%` }}
                  />
                </div>
              </div>
            )}

            {(courseData.courseTasks.length > 0 || courseData.completedCourseTasks.length > 0) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400">
                    Course Deadlines ({courseData.courseTasks.length})
                  </span>
                  {courseData.completedCourseTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCompletedTasks((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                        showCompletedTasks
                          ? "apple-liquid-glass-active border-emerald-400/40 text-emerald-200"
                          : "apple-liquid-pill text-zinc-300 hover:text-white"
                      }`}
                    >
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                      <span className="tabular-nums">Done ({courseData.completedCourseTasks.length})</span>
                    </button>
                  )}
                </div>

                {courseData.courseTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onToggleTask(task.id)}
                    className="p-2.5 rounded-2xl apple-liquid-glass flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Circle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate text-zinc-200">{task.title}</span>
                    </div>
                    <span className="text-[10px] tabular-nums text-zinc-400 shrink-0">
                      {task.date}
                    </span>
                  </div>
                ))}

                {showCompletedTasks &&
                  courseData.completedCourseTasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => onToggleTask(task.id)}
                      className="p-2.5 rounded-2xl apple-liquid-glass opacity-75 hover:opacity-100 flex items-center justify-between gap-2 text-xs cursor-pointer transition-opacity"
                      title="Click to restore task"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate line-through text-zinc-400">{task.title}</span>
                      </div>
                      <span className="text-[10px] tabular-nums text-zinc-500 shrink-0">
                        {task.date}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {courseData.courseDecks.length > 0 && (
              <div className="flex items-center justify-between p-2.5 rounded-2xl apple-liquid-glass text-xs">
                <span className="flex items-center gap-2 text-white font-medium">
                  <Layers className="w-3.5 h-3.5 text-zinc-300" />
                  {courseData.courseDecks.length} Flashcard Deck(s)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab("flashcards")}
                  className="text-[11px] font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Practice
                </button>
              </div>
            )}

            {!examProgress &&
              courseData.courseTasks.length === 0 &&
              courseData.completedCourseTasks.length === 0 &&
              courseData.courseDecks.length === 0 && (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No exams, tasks, or flashcard decks linked to this course yet.
                </div>
              )}
          </div>
        </div>
      </div>

      </div>

      {coursePendingDelete && onDeleteSubject && (
        <div
          onClick={() => setCoursePendingDelete(null)}
          className="fixed inset-0 z-[999] bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="apple-liquid-panel border border-white/[0.08] rounded-2xl w-full max-w-sm p-5 shadow-[0_24px_64px_rgba(0,0,0,0.88)] space-y-4 motion-pop-origin"
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-white tracking-tight">Delete Course?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Remove <span className="text-white font-medium">{coursePendingDelete}</span> from your subjects? Notes and PDFs linked to this name won&apos;t be erased.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCoursePendingDelete(null)}
                className="px-3.5 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = coursePendingDelete;
                  setCoursePendingDelete(null);
                  onDeleteSubject(target);
                  const next = courseList.find((c) => c !== target) || "";
                  setSelectedCourse(next);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 hover:text-white transition cursor-pointer active:scale-95"
              >
                Delete Course
              </button>
            </div>
          </div>
        </div>
      )}

      {isNewSubjectOpen && onCreateSubject && (
        <div
          onClick={() => setIsNewSubjectOpen(false)}
          className="fixed inset-0 z-[999] bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="apple-liquid-panel border border-white/[0.08] rounded-2xl w-full max-w-sm p-5 shadow-[0_24px_64px_rgba(0,0,0,0.88)] space-y-4 motion-pop-origin"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">New Subject</h3>
              <button
                type="button"
                onClick={() => setIsNewSubjectOpen(false)}
                className="text-zinc-400 hover:text-white px-2 py-0.5 rounded-lg hover:bg-white/[0.08] text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newSubjectName.trim();
                if (!clean) return;
                onCreateSubject(clean, newSubjectColor);
                rememberCourse(clean, true);
                setNewSubjectName("");
                setNewSubjectColor("sky");
                setIsNewSubjectOpen(false);
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold uppercase text-[10px] tracking-wider">
                  Subject Name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Analytical Chemistry"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  className="w-full apple-liquid-pill rounded-2xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-sky-400/40 transition"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1.5 font-semibold uppercase text-[10px] tracking-wider">
                  Color
                </label>
                <div className="flex items-center gap-2">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setNewSubjectColor(c.key)}
                      className={`w-6 h-6 rounded-full transition cursor-pointer ${
                        newSubjectColor === c.key
                          ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950 scale-110"
                          : "opacity-70 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.key}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsNewSubjectOpen(false)}
                  className="h-8 px-3.5 rounded-xl apple-liquid-pill text-zinc-400 hover:text-white text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 text-sky-200 border border-sky-400/40 text-xs font-semibold cursor-pointer"
                >
                  Create Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
