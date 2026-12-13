"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  ArrowUpRight,
  Sparkles,
  FolderOpen,
  CalendarPlus,
} from "lucide-react";
import { getAllBooksFromDB, StoredBook } from "@/lib/pdfStorage";
import { getThemeForCourse } from "@/lib/courseColors";
import type { ParsedClassSession } from "@/lib/icsParser";
import type { ExamReadinessCourse } from "@/app/page";
import type { FlashcardDeck, StudySessionLog } from "@/lib/storage";

interface CourseHubViewProps {
  workspaceId?: string;
  initialCourse?: string | null;
  scheduleClasses: ParsedClassSession[];
  folders: Array<{ id: string; name: string; color?: string }>;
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
  onCreateNoteInFolder: (folderId?: string) => void;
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
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [bookmarks, setBookmarks] = useState<Record<string, number>>({});
  const [selectedCourse, setSelectedCourse] = useState<string>(initialCourse || "");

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
    tasks.forEach((t) => addCourse(t.course));

    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [scheduleClasses, folders, examReadiness, tasks]);

  useEffect(() => {
    if (initialCourse && courseList.length > 0) {
      const exact = courseList.find(
        (c) => normalizeMatch(c) === normalizeMatch(initialCourse) || matchesCourse(c, initialCourse)
      );
      if (exact) setSelectedCourse(exact);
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
        matchedExam: null,
        courseDecks: [],
        totalMinutes: 0,
      };
    }

    const nowLocal = new Date(); const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;

    const sessions = scheduleClasses
      .filter((c) => matchesCourse(c.title || c.course, activeCourse))
      .sort((a, b) => (a.dateStr + a.startTime).localeCompare(b.dateStr + b.startTime));

    const nextSession =
      sessions.find((s) => (s.dateStr || "") >= todayStr) || sessions[0] || null;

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
      .filter((t) => matchesCourse(t.course, activeCourse) || matchesCourse(t.title, activeCourse))
      .sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));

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
      matchedFolder,
      coursePages,
      courseBooks,
      courseTasks,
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
        undefined,
        courseData.matchedExam?.courseCode,
        courseData.matchedFolder?.color
      ),
    [activeCourse, courseData.matchedExam, courseData.matchedFolder]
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
        <div className="apple-liquid-panel rounded-3xl p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl apple-liquid-glass lg-tilt-card mx-auto flex items-center justify-center text-indigo-400">
            <Compass className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-white tracking-tight">No Courses Detected Yet</h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Import your university <span className="font-mono text-zinc-200">.ics</span> schedule in Timetable or create a subject folder in Lecture Notes to automatically populate your Unified Course Hub.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigateTab("timetable")}
              className="px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] transition cursor-pointer active:scale-95"
            >
              Open Timetable
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("notes")}
              className="px-4 py-2 rounded-xl apple-liquid-pill hover:bg-white/[0.08] text-xs font-medium text-zinc-200 transition cursor-pointer active:scale-95"
            >
              Go to Notes
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-4 pb-16 animate-in fade-in duration-150 select-none">
      {/* Top Workspace Header & Course Selector Strip */}
      <div className="p-5 rounded-3xl apple-liquid-panel space-y-4 relative overflow-hidden">

        <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3">
            <div className="apple-liquid-glass p-2.5 rounded-2xl bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-white tracking-tight">
                  {activeCourse}
                </h1>
                {courseData.matchedExam?.courseCode && (
                  <span className="px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-300">
                    {courseData.matchedExam.courseCode}
                  </span>
                )}
                {courseData.matchedExam?.ects && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[10px] font-mono text-amber-300">
                    {courseData.matchedExam.ects} ECTS
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Unified subject cockpit aggregating lectures, slides, notes, deadlines, and exam mastery.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("start-pomodoro-course", { detail: { course: activeCourse } })
                )
              }
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] transition cursor-pointer active:scale-95"
              title="Start Pomodoro Focus Timer for this course"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Focus</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateNoteInFolder(courseData.matchedFolder?.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] transition cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Course Note</span>
            </button>
          </div>
        </div>

        {/* Course Pills Dock */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar relative z-10">
          {courseList.map((courseName) => {
            const isSelected = courseName === activeCourse;
            const cTheme = getThemeForCourse(courseName);
            return (
              <button
                key={courseName}
                type="button"
                onClick={() => setSelectedCourse(courseName)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 shrink-0 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? "apple-liquid-glass-active text-white font-semibold shadow-lg"
                    : "apple-liquid-pill text-zinc-300 hover:text-white hover:border-white/25"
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

      {/* Hero KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl apple-liquid-glass lg-tilt-card flex flex-col justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Slides & Books
          </span>
          <div className="text-2xl font-extrabold font-mono text-white my-1">
            {courseData.courseBooks.length}
          </div>
          <span className="text-[11px] text-zinc-400">PDFs in subject shelf</span>
        </div>

        <div className="p-4 rounded-2xl apple-liquid-glass lg-tilt-card flex flex-col justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Lecture Notes
          </span>
          <div className="text-2xl font-extrabold font-mono text-indigo-300 my-1">
            {courseData.coursePages.length}
          </div>
          <span className="text-[11px] text-zinc-400">Linked notebook pages</span>
        </div>

        <div className="p-4 rounded-2xl apple-liquid-glass lg-tilt-card flex flex-col justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Focused Study
          </span>
          <div className="text-2xl font-extrabold font-mono text-emerald-300 my-1">
            {(courseData.totalMinutes / 60).toFixed(1)}h
          </div>
          <span className="text-[11px] text-zinc-400">
            {courseData.totalMinutes} mins logged
          </span>
        </div>

        <div className="p-4 rounded-2xl apple-liquid-glass lg-tilt-card flex flex-col justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Exam Readiness
          </span>
          <div className="text-2xl font-extrabold font-mono text-amber-300 my-1">
            {examProgress ? `${examProgress.pct}%` : "—"}
          </div>
          <span className="text-[11px] text-zinc-400 truncate">
            {courseData.matchedExam
              ? `Exam: ${courseData.matchedExam.examDate}`
              : "No exam target linked"}
          </span>
        </div>
      </div>

      {/* 2x2 Unified Course Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Quadrant 1: Next Lecture & Schedule */}
        <div className="p-5 rounded-3xl apple-liquid-panel space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                <h2 className="text-sm font-bold text-white">Upcoming Lecture & Schedule</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("timetable")}
                className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
              >
                <span>Timetable</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {courseData.nextSession ? (
              <div className="p-4 rounded-2xl apple-liquid-glass lg-tilt-card space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-[10px] font-mono font-semibold text-sky-300">
                    {courseData.nextSession.courseType || "SESSION"}
                  </span>
                  <span className="text-xs font-mono text-zinc-300">
                    {courseData.nextSession.dateStr}
                  </span>
                </div>
                <div className="text-sm font-bold text-white">
                  {courseData.nextSession.title}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 font-mono">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-sky-400" />
                    {courseData.nextSession.startTime} – {courseData.nextSession.endTime}
                  </span>
                  {courseData.nextSession.room && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-amber-400" />
                      {courseData.nextSession.room}
                    </span>
                  )}
                  {courseData.nextSession.instructor &&
                    courseData.nextSession.instructor !== "Not specified" && (
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3 text-indigo-400" />
                        {courseData.nextSession.instructor}
                      </span>
                    )}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLectureNote(courseData.nextSession!, theme.name.toLowerCase())
                    }
                    className="w-full py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-white transition cursor-pointer active:scale-[0.99]"
                  >
                    Open / Create Session Note
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl apple-liquid-glass lg-tilt-card text-center text-xs text-zinc-400">
                No timetable sessions matched for this course.
              </div>
            )}
          </div>

          {courseData.sessions.length > 1 && (
            <div className="text-[11px] font-mono text-zinc-400 pt-1">
              {courseData.sessions.length} total sessions in semester calendar
            </div>
          )}
        </div>

        {/* Quadrant 2: Course Library & Slides */}
        <div className="p-5 rounded-3xl apple-liquid-panel space-y-3 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-bold text-white">Course Books & Slides</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("coursebooks")}
              className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
            >
              <span>Library</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {courseData.courseBooks.length === 0 ? (
              <div className="p-6 rounded-2xl apple-liquid-glass lg-tilt-card text-center text-xs text-zinc-400">
                No PDFs or slide decks uploaded to this course shelf yet.
              </div>
            ) : (
              courseData.courseBooks.map((book) => {
                const savedPage = bookmarks[book.id] || 1;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="w-full p-3 rounded-2xl apple-liquid-glass lg-tilt-card flex items-center justify-between gap-3 text-left transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-purple-500/15 border border-purple-400/25 text-purple-300 shrink-0">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate group-hover:text-indigo-300 transition">
                          {book.name}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-400">
                          {(book.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                        </div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-xl apple-liquid-pill text-[10px] font-mono text-indigo-300 shrink-0">
                      Page {savedPage}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Quadrant 3: Lecture Notes */}
        <div className="p-5 rounded-3xl apple-liquid-panel space-y-3 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-bold text-white">Lecture Notes</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("notes")}
              className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
            >
              <span>All Notes</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {courseData.coursePages.length === 0 ? (
              <div className="p-6 rounded-2xl apple-liquid-glass lg-tilt-card text-center space-y-2">
                <p className="text-xs text-zinc-400">No notes in this course folder yet.</p>
                <button
                  type="button"
                  onClick={() => onCreateNoteInFolder(courseData.matchedFolder?.id)}
                  className="px-3 py-1.5 rounded-xl apple-liquid-pill text-xs font-semibold text-indigo-300 hover:text-white transition cursor-pointer"
                >
                  + Create First Note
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
                    className="w-full p-3 rounded-2xl apple-liquid-glass lg-tilt-card flex items-center justify-between gap-3 text-left transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate group-hover:text-indigo-300 transition">
                        {pg.title || "Untitled Page"}
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {(pg.markdown || "").replace(/[#>*`-]/g, "").trim().slice(0, 75) ||
                          "Empty page"}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                      {words}w
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Quadrant 4: Exam Mastery, Deadlines & Flashcards */}
        <div className="p-5 rounded-3xl apple-liquid-panel space-y-3 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">Exam Readiness & Deadlines</h2>
            </div>
            <div className="flex items-center gap-2">
              {courseData.matchedExam && onGenerateStudyPlan && (
                <button
                  type="button"
                  onClick={() => onGenerateStudyPlan(courseData.matchedExam!.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-semibold text-emerald-200 transition cursor-pointer active:scale-95"
                  title="Schedule spaced topic reviews onto Academic Planner"
                >
                  <CalendarPlus className="w-3 h-3" />
                  <span>Generate Plan</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab("grades")}
                className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
              >
                <span>Cockpit</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
            {examProgress && (
              <div className="p-3 rounded-2xl apple-liquid-glass lg-tilt-card space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    Topic Checklist ({examProgress.done}/{examProgress.total})
                  </span>
                  <span className="font-mono font-bold text-amber-300">{examProgress.pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/40 border border-white/5 overflow-hidden p-[1px]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
                    style={{ width: `${examProgress.pct}%` }}
                  />
                </div>
              </div>
            )}

            {courseData.courseTasks.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 px-1">
                  Course Deadlines ({courseData.courseTasks.length})
                </div>
                {courseData.courseTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onToggleTask(task.id)}
                    className="p-2.5 rounded-2xl apple-liquid-glass lg-tilt-card flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {task.done ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      )}
                      <span
                        className={`truncate ${
                          task.done ? "line-through text-zinc-500" : "text-zinc-200"
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                      {task.date}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {courseData.courseDecks.length > 0 && (
              <div className="flex items-center justify-between p-2.5 rounded-2xl apple-liquid-glass lg-tilt-card text-xs">
                <span className="flex items-center gap-2 text-indigo-300 font-medium">
                  <Layers className="w-3.5 h-3.5" />
                  {courseData.courseDecks.length} Active Recall Deck(s)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab("flashcards")}
                  className="text-[11px] font-semibold text-white hover:text-indigo-300 transition cursor-pointer"
                >
                  Practice →
                </button>
              </div>
            )}

            {!examProgress &&
              courseData.courseTasks.length === 0 &&
              courseData.courseDecks.length === 0 && (
                <div className="p-6 rounded-2xl apple-liquid-glass lg-tilt-card text-center text-xs text-zinc-400">
                  <Sparkles className="w-4 h-4 text-amber-400/70 mx-auto mb-1.5" />
                  No exams, tasks, or flashcard decks linked to this course yet.
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
