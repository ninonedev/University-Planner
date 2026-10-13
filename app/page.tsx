"use client";

import LectureWorkspace from "@/components/LectureWorkspace";
import { getAllBooksFromDB, restoreBookFromDB, deleteBookFromDB, StoredBook } from "@/lib/pdfStorage";
import TimetableView from "@/components/TimetableView";
import { CourseBooksView } from "@/components/CourseBooksView";
import MoodleSyncModal from "@/components/MoodleSyncModal";
import { ParsedClassSession, ParsedUniversitySchedule } from "@/lib/icsParser";


import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { GoogleGenAI, Type } from "@google/genai";
import JSZip from "jszip";
import { Calendar, CheckSquare, Sparkles, BookOpen, Send, LayoutGrid, Clock, Plus, Trash2, MoreVertical, FileText, X, FilePlus, Trash, RotateCcw, Columns3, ListFilter, ChevronLeft, ChevronRight, CalendarDays, Download, Filter, HelpCircle, Lightbulb, ListChecks, Search, Play, Pause, RotateCw, GraduationCap, FileUp, GripVertical, Bot, User, PanelLeftClose, PanelLeft, PanelRightClose, PanelRight, Keyboard, Undo2, CheckCircle2, FileSpreadsheet, FlaskConical, Bookmark, AlertCircle, Flame, Bell, Hourglass, Loader2, HardDrive, UploadCloud, File, Settings, ChevronUp, CheckCheck, Terminal, ArrowRight, Command, BarChart2, Wifi, WifiOff, Archive, Paperclip, Layers, Check, Award, Link2, ExternalLink, Folder, FolderPlus, FolderOpen, Palette, ChevronDown, Edit2, ListTodo, Star, BookMarked } from "lucide-react";
import type { EditorHandle } from "@/components/Editor";
import { 
  initFilesystem, 
  saveLocalTasks, 
  loadLocalTasks, 
  saveLocalGrades, 
  loadLocalGrades, 
  saveNoteFile,
  saveStudySessions,
  loadStudySessions,
  saveDecks,
  loadDecks,
  saveAttachmentFile,
  StudySessionLog,
  FlashcardDeck,
  Flashcard,
  NoteFolder
} from "@/lib/storage";
import { extractTextFromPdf } from "@/lib/pdf";

function GeminiIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4E95FF" />
          <stop offset="50%" stopColor="#8F71FF" />
          <stop offset="100%" stopColor="#FF75C3" />
        </linearGradient>
      </defs>
      <path 
        d="M12 2C12 7.52285 7.52285 12 2 12C7.52285 12 12 16.4771 12 22C12 16.4771 16.4771 12 22 12C16.4771 12 12 7.52285 12 2Z" 
        fill="url(#gemini-grad)" 
      />
    </svg>
  );
}


  const handleRestoreSession = (sessionToRestore: ParsedClassSession) => {
    setTrashedSessions((prev) => {
      const nextTrash = prev.filter((s) => s !== sessionToRestore && s.id !== sessionToRestore.id);
      localStorage.setItem("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
      return nextTrash;
    });
    setScheduleClasses((prev) => {
      const nextClasses = [...prev, sessionToRestore];
      localStorage.setItem("uni_planner_classes", JSON.stringify(nextClasses));
      if (typeof syncExamsFromCalendar === "function") syncExamsFromCalendar(nextClasses);
      return nextClasses;
    });
  };

  const handlePermanentDeleteSession = (sessionToDelete: ParsedClassSession) => {
    setTrashedSessions((prev) => {
      const nextTrash = prev.filter((s) => s !== sessionToDelete && s.id !== sessionToDelete.id);
      localStorage.setItem("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
      return nextTrash;
    });
  };

  const COLOR_SWATCHES = [
  { name: "indigo", label: "Indigo", bg: "bg-indigo-500", text: "text-indigo-400", border: "border-indigo-500/50" },
  { name: "violet", label: "Violet", bg: "bg-purple-500", text: "text-purple-400", border: "border-purple-500/50" },
  { name: "rose", label: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/50" },
  { name: "amber", label: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/50" },
  { name: "emerald", label: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/50" },
  { name: "cyan", label: "Cyan", bg: "bg-cyan-500", text: "text-cyan-400", border: "border-cyan-500/50" },
  { name: "slate", label: "Slate", bg: "bg-zinc-500", text: "text-[var(--text-muted)]", border: "border-zinc-500/50" }
];

const BlockNoteEditor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-48 text-sm text-[#777]">
      Loading editor...
    </div>
  ),
});

type Priority = "high" | "medium" | "low";

interface TaskAttachment {
  name: string;
  path: string;
}

interface Task {
  id: string;
  course: string;
  title: string;
  date: string;
  priority: Priority;
  done: boolean;
  linkedNoteIds?: string[];
  attachments?: TaskAttachment[];
}

interface QuickTodoItem {
  id: string;
  text: string;
  done: boolean;
}

interface PageDoc {
  id: string;
  title: string;
  jsonContent: string;
  markdown: string;
  folderId?: string;
  color?: string;
  linkedTaskId?: string;
}

interface CourseGradeItem {
  id: string;
  name: string;
  weight: number;
  score: number | null;
}


export interface ExamTopicItem {
  id: string;
  name: string;
  completed: boolean;
}

export interface ExamReadinessCourse {
  id: string;
  courseCode: string;
  title: string;
  examDate: string; // YYYY-MM-DD
  confidence: number; // 1 to 5
  linkedFolderId?: string;
  topics: ExamTopicItem[];
}

interface CourseGrade {
  id: string;
  courseCode: string;
  targetGrade: number;
  items: CourseGradeItem[];
}

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

interface InAppAlert {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  type: "timer" | "task" | "exam" | "info";
}

interface DiagnosticQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const ACTIVE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.8-flash"
];

function playChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {}
}

async function callGeminiSafe(fn: (modelName: string) => Promise<any>) {
  if (!navigator.onLine) {
    throw new Error("Offline: Connect to Wi-Fi to use AI features.");
  }
  let lastErr = null;
  for (const model of ACTIVE_MODELS) {
    try {
      return await fn(model);
    } catch (err: any) {
      lastErr = err;
      const isTransient = err?.status === 503 || err?.message?.includes("503") || err?.message?.includes("high demand") || err?.status === 404;
      if (isTransient) {
        await new Promise((res) => setTimeout(res, 800));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function toLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getDaysDifference(targetDateStr: string): number {
  const [tY, tM, tD] = targetDateStr.split("-").map(Number);
  const target = new Date(tY, tM - 1, tD);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffTime = target.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

const TEMPLATES = {
  cornell: `# Cornell Notes System\n\n### Essential Question\nWhat is the core question or problem addressed in this lecture?\n\n### Questions & Cues\n- Primary theorem or concept:\n- Potential exam question:\n\n### Lecture Notes\n- Detailed explanations and working diagrams...\n\n### Summary\n*2-3 sentence overview of the lecture.*`,
  lab: `# Laboratory Experiment Outline\n\n## 1. Objective & Hypothesis\nState measurable objectives.\n\n## 2. Methodology & Variables\nList equipment, controls, and variables.\n\n## 3. Data & Error Analysis\nRecord and interpret observations.`,
  reading: `# Academic Reading & Chapter Breakdown\n\n## Core Argument\nPrimary thesis of the text.\n\n## Key Evidence\n1. Point 1...\n2. Point 2...\n\n## Critical Reflection\nStrengths, weaknesses, and syllabus connections.`
};

export default function UniPlanner() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTab, setActiveTab] = useState<"planner" | "notes" | "grades" | "analytics" | "todos" | "timetable" | "coursebooks">("planner");

  // === Restored Timetable, Books & Sync State ===
  const [scheduleClasses, setScheduleClasses] = useState<ParsedClassSession[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("uni_planner_classes");
        return saved ? JSON.parse(saved) : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [selectedBookSubject, setSelectedBookSubject] = useState<string | undefined>(undefined);

  const handleImportSchedule = (data: ParsedUniversitySchedule) => {
    setScheduleClasses(data.classes);
    const added = syncExamsFromCalendar(data.classes);
    if (added > 0) { triggerInAppNotification("Exams Detected", `${added} upcoming exam(s) synced from timetable.`, "exam"); }
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_classes", JSON.stringify(data.classes));
    }
  };

  const handleOpenLectureNote = (session: ParsedClassSession, colorThemeName: string) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const sessionDate = session.dateStr || todayStr;
    
    let rawSubject = (session.title || session.course || "General").trim();

    const formatName = (str: string) => {
      if (str === str.toUpperCase() && str.length > 3) {
        return str
          .toLowerCase()
          .split(" ")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");
      }
      return str;
    };

    const subjectName = formatName(rawSubject);
    const noteTitle = `${subjectName} - ${sessionDate}`;
    const generatedFolderId = "folder-" + Date.now();
    let targetFolderId = generatedFolderId;

    const chosenColor = (session as any).color || colorThemeName || "indigo";

    setFolders((prevFolders) => {
      const existingFolder = prevFolders.find(
        (f) => f.name.trim().toLowerCase() === subjectName.toLowerCase()
      );
      if (existingFolder) {
        targetFolderId = existingFolder.id;
        const shouldUpdateColor = existingFolder.color !== chosenColor;
        const shouldUncollapse = existingFolder.collapsed;
        if (shouldUncollapse || shouldUpdateColor) {
          return prevFolders.map((f) =>
            f.id === existingFolder.id
              ? { ...f, collapsed: false, color: chosenColor }
              : f
          );
        }
        return prevFolders;
      }
      const newFolder: NoteFolder = {
        id: generatedFolderId,
        name: subjectName,
        color: chosenColor,
        collapsed: false,
      };
      return [...prevFolders, newFolder];
    });

    const instructorLine = session.instructor && session.instructor !== "Not specified"
      ? `**Instructor / Lecturer:** ${session.instructor}  \n`
      : "";
    const courseCodeLine = session.courseCodeId
      ? `**Course ID:** ${session.courseCodeId}  \n`
      : "";
    const descriptionSection = session.description && session.description.trim().length > 0
      ? `\n### Session Overview\n> ` + session.description.trim().replace(/\r?\n/g, "\n> ") + `\n`
      : "";

    const templateMarkdown = `# ${noteTitle}\n\n**Course:** ${subjectName}  \n${courseCodeLine}${instructorLine}**Date:** ${sessionDate}  \n**Time:** ${session.startTime || ""} - ${session.endTime || ""}  \n**Location / Room:** ${session.room || "TBA"}  \n${descriptionSection}\n---\n\n### Key Concepts & Objectives\n- \n\n### Detailed Lecture Notes\n- \n\n### Summary & Takeaways\n- \n\n### Action Items\n- [ ] Review lecture slides\n- [ ] Complete follow-up exercises\n`;

    setPages((prevPages) => {
      const existingPage = prevPages.find(
        (p) =>
          p.folderId === targetFolderId &&
          (p.title.trim().toLowerCase() === noteTitle.toLowerCase() ||
           p.title.trim().toLowerCase() === sessionDate.toLowerCase())
      );
      if (existingPage) {
        setActivePageId(existingPage.id);
        setActiveTab("notes");
        return prevPages;
      }
      const newPage: PageDoc = {
        id: "page-" + Date.now(),
        title: noteTitle,
        folderId: targetFolderId,
        color: chosenColor,
        markdown: templateMarkdown,
        jsonContent: "",
      };
      setActivePageId(newPage.id);
      setActiveTab("notes");
      try {
        saveNoteFile(newPage.id, newPage.title, templateMarkdown, "");
      } catch (e) {
        console.warn("Could not save note to file:", e);
      }
      return [...prevPages, newPage];
    });

    setTimeout(() => {
      if (editorRef.current) {
        editorRef.current.loadMarkdown(templateMarkdown);
      }
    }, 120);
  };

  const handleOpenBooks = (subjectName: string) => {
    setSelectedBookSubject(subjectName);
    setActiveTab("coursebooks");
  };
  const [activeTaskMenuId, setActiveTaskMenuId] = useState<string | null>(null);
  const [plannerLayout, setPlannerLayout] = useState<"board" | "month" | "list">("board");
  
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(false);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(false);

  // Tasks State
  const [quickTodos, setQuickTodos] = useState<QuickTodoItem[]>([]);
  const [newTodoInput, setNewTodoInput] = useState("");
  const [todoFilter, setTodoFilter] = useState<"all" | "active" | "completed">("all");

  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [isOnline, setIsOnline] = useState(true);

  const [notifications, setNotifications] = useState<InAppAlert[]>([]);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const [activeBanner, setActiveBanner] = useState<InAppAlert | null>(null);

  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<"dark" | "creme" | "white">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("uni_planner_theme") as "dark" | "creme" | "white" | null;
    const initial = saved || "dark";
    setCurrentTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);
  }, []);

  const handleApplyTheme = (themeName: "dark" | "creme" | "white") => {
    setCurrentTheme(themeName);
    localStorage.setItem("uni_planner_theme", themeName);
    document.documentElement.setAttribute("data-theme", themeName);
  };
  const toolsMenuRef = useRef<HTMLDivElement>(null);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [courseFilter, setCourseFilter] = useState<string>("ALL");

  const [pages, setPages] = useState<PageDoc[]>([]);
  const [folders, setFolders] = useState<NoteFolder[]>([]);
  const [trashedPages, setTrashedPages] = useState<PageDoc[]>([]);
  const [trashedFolders, setTrashedFolders] = useState<NoteFolder[]>([]);
  const [trashedExams, setTrashedExams] = useState<ExamReadinessCourse[]>([]);
  const [trashedBooks, setTrashedBooks] = useState<StoredBook[]>([]);
  const [trashedSessions, setTrashedSessions] = useState<ParsedClassSession[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("uni_planner_trashed_sessions");
        return saved ? JSON.parse(saved) : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [activePageId, setActivePageId] = useState<string>("");
  const [loaded, setLoaded] = useState(false);
  const [isNotesDropdownOpen, setIsNotesDropdownOpen] = useState(true);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderModalMode, setFolderModalMode] = useState<"create" | "rename">("create");
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("indigo");

  const [colorPickerTarget, setColorPickerTarget] = useState<{ id: string; type: "folder" | "page" } | null>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);

  const [courseGrades, setCourseGrades] = useState<CourseGrade[]>([]);
  const [examReadiness, setExamReadiness] = useState<ExamReadinessCourse[]>([
    {
      id: "exam-1",
      courseCode: "CS 201",
      title: "Data Structures & Algorithms",
      examDate: "2026-11-15",
      confidence: 3,
      topics: [
        { id: "top-1", name: "Red-Black & AVL Tree Rotations", completed: true },
        { id: "top-2", name: "Dijkstra & A* Pathfinding Complexity", completed: true },
        { id: "top-3", name: "Dynamic Programming Memoization vs Tabulation", completed: false },
        { id: "top-4", name: "Graph Minimum Spanning Trees (Kruskal/Prim)", completed: false }
      ]
    },
    {
      id: "exam-2",
      courseCode: "MATH 104",
      title: "Linear Algebra & Vector Spaces",
      examDate: "2026-11-28",
      confidence: 2,
      topics: [
        { id: "top-5", name: "Eigenvalues, Eigenvectors & Diagonalization", completed: true },
        { id: "top-6", name: "Gram-Schmidt Orthogonalization", completed: false },
        { id: "top-7", name: "Singular Value Decomposition (SVD)", completed: false }
      ]
    }
  ]);
  const [newTopicText, setNewTopicText] = useState<Record<string, string>>({});
  const [linkingExam, setLinkingExam] = useState<ExamReadinessCourse | null>(null);

  // === Auto-sync exams from Timetable (.ics calendar) ===
  const syncExamsFromCalendar = (sessions?: ParsedClassSession[]) => {
    const list = sessions || scheduleClasses;
    if (!list || list.length === 0) return 0;

    const examKeywords = ["exam", "klausur", "prüfung", "pruefung", "midterm", "final", "abschlussprüfung", "teilklausur"];
    const detected: ExamReadinessCourse[] = [];

    list.forEach((session) => {
      const titleLower = (session.title || "").toLowerCase();
      const typeLower = (session.courseType || "").toLowerCase();
      const isExam = typeLower === "exam" || examKeywords.some(kw => titleLower.includes(kw));

      if (isExam && session.dateStr) {
        // Prevent duplicate if already exists in active or trashed exams
        const alreadyActive = examReadiness.some(e => e.examDate === session.dateStr && (e.courseCode === (session.courseCodeId || session.course) || e.title === session.title));
        const alreadyTrashed = trashedExams.some(e => e.examDate === session.dateStr && (e.courseCode === (session.courseCodeId || session.course) || e.title === session.title));
        const alreadyInBatch = detected.some(e => e.examDate === session.dateStr && e.title === session.title);

        if (!alreadyActive && !alreadyTrashed && !alreadyInBatch) {
          const code = (session.courseCodeId || session.course || "EXAM").toUpperCase().slice(0, 10);
          detected.push({
            id: "exam-cal-" + Math.random().toString(36).substring(2, 9),
            courseCode: code,
            title: session.title || "University Exam",
            examDate: session.dateStr,
            confidence: 3,
            topics: [
              { id: "top-cal-1-" + Date.now(), name: "Review Core Lecture Material", completed: false },
              { id: "top-cal-2-" + Date.now(), name: "Practice Past Exams & Problem Sets", completed: false }
            ]
          });
        }
      }
    });

    if (detected.length > 0) {
      setExamReadiness(prev => [...prev, ...detected]);
    }
    return detected.length;
  };


  const [studySessions, setStudySessions] = useState<StudySessionLog[]>([]);
  const [timerCourse, setTimerCourse] = useState<string>("GENERAL");

  const [linkingTask, setLinkingTask] = useState<Task | null>(null);

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activeReviewDeck, setActiveReviewDeck] = useState<FlashcardDeck | null>(null);
  const [reviewCardIndex, setReviewCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [generatingDeck, setGeneratingDeck] = useState(false);

  const [diagnosticExam, setDiagnosticExam] = useState<(Task & { daysRemaining: number }) | null>(null);
  const [diagnosticQuestions, setDiagnosticQuestions] = useState<DiagnosticQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isSyllabusOpen, setIsSyllabusOpen] = useState(false);
  const [syllabusText, setSyllabusText] = useState("");
  const [parsingSyllabus, setParsingSyllabus] = useState(false);
  const [isCountdownDrawerOpen, setIsCountdownDrawerOpen] = useState(false);

  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfFile, setPdfFile] = useState<globalThis.File | null>(null);
  const [pdfExtracting, setPdfExtracting] = useState(false);
  const [pdfProcessingAi, setPdfProcessingAi] = useState(false);
  const [isPdfDragging, setIsPdfDragging] = useState(false);

  const [generatingPlanForId, setGeneratingPlanForId] = useState<string | null>(null);
  const [activeExamPlan, setActiveExamPlan] = useState<{ title: string; course: string; content: string } | null>(null);

  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");

  const [newTitle, setNewTitle] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [newTaskDate, setNewTaskDate] = useState<string>(toLocalDateString(new Date()));

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const editorRef = useRef<EditorHandle>(null);

  const triggerInAppNotification = (title: string, body: string, type: "timer" | "task" | "exam" | "info" = "info") => {
    playChime();
    const newAlert: InAppAlert = {
      id: "alert-" + Date.now(),
      title,
      body,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      read: false,
      type
    };

    setNotifications((prev) => [newAlert, ...prev]);
    setActiveBanner(newAlert);

    setTimeout(() => {
      setActiveBanner((cur) => (cur?.id === newAlert.id ? null : cur));
    }, 5500);
  };

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setIsToolsMenuOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target as Node)) {
        setIsNotificationCenterOpen(false);
      }
      if (colorPickerRef.current && !colorPickerRef.current.contains(event.target as Node)) {
        setColorPickerTarget(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    async function loadData() {
      await initFilesystem();

      const diskTasks = await loadLocalTasks();
      let loadedTasks: Task[] = [];
      if (diskTasks) {
        loadedTasks = diskTasks;
        setTasks(diskTasks);
      } else {
        const today = new Date();
        const inThreeDays = new Date(today);
        inThreeDays.setDate(today.getDate() + 3);
        loadedTasks = [
          { id: "1", course: "CS 201", title: "Midterm: Binary Search Trees & Graphs", date: toLocalDateString(inThreeDays), priority: "high", done: false, linkedNoteIds: [] },
          { id: "2", course: "MATH 150", title: "Linear Algebra Problem Set 4", date: toLocalDateString(today), priority: "medium", done: false, linkedNoteIds: [] },
        ];
        setTasks(loadedTasks);
      }

      const todayStr = toLocalDateString(new Date());
      const dueToday = loadedTasks.filter((t) => t.date === todayStr && !t.done);
      if (dueToday.length > 0) {
        setTimeout(() => {
          triggerInAppNotification(
            "Due Today Reminder",
            `You have ${dueToday.length} task${dueToday.length > 1 ? "s" : ""} due today: ${dueToday[0].title}`,
            "task"
          );
        }, 1200);
      }

            const savedReadiness = localStorage.getItem("uni_planner_exam_readiness");
      if (savedReadiness) {
        try { setExamReadiness(JSON.parse(savedReadiness)); } catch (e) {}
      }
      const diskGrades = await loadLocalGrades();
      if (diskGrades) {
        setCourseGrades(diskGrades);
      } else {
        setCourseGrades([
          {
            id: "grade-1",
            courseCode: "CS 201",
            targetGrade: 90,
            items: [
              { id: "g1", name: "Problem Sets", weight: 30, score: 92 },
              { id: "g2", name: "Midterm Exam", weight: 30, score: 85 },
              { id: "g3", name: "Final Project", weight: 40, score: null },
            ]
          }
        ]);
      }

      const savedSessions = await loadStudySessions();
      if (savedSessions) setStudySessions(savedSessions);

      const savedDecks = await loadDecks();
      if (savedDecks) setDecks(savedDecks);

      const savedTodos = localStorage.getItem("uni_planner_quick_todos");
      if (savedTodos) {
        try { setQuickTodos(JSON.parse(savedTodos)); } catch (e) {}
      } else {
        setQuickTodos([
          { id: "t1", text: "Print lecture syllabus", done: true },
          { id: "t2", text: "Review Chapter 4 notes for 15 mins", done: false },
          { id: "t3", text: "Send lab partner question 2 solution", done: false }
        ]);
      }

      const savedPages = localStorage.getItem("uni_planner_pages");
      const savedFolders = localStorage.getItem("uni_planner_folders");
      const savedTrash = localStorage.getItem("uni_planner_trash");
            const savedTrashedExams = localStorage.getItem("uni_planner_trashed_exams");
      if (savedTrashedExams) {
        try { setTrashedExams(JSON.parse(savedTrashedExams)); } catch (e) {}
      }
      const savedTrashedFolders = localStorage.getItem("uni_planner_trashed_folders");
      const savedLayout = localStorage.getItem("uni_planner_layout");

      if (savedFolders) {
        try { setFolders(JSON.parse(savedFolders)); } catch (e) { console.error(e); }
      }

      if (savedTrash) {
        try { setTrashedPages(JSON.parse(savedTrash)); } catch (e) { console.error(e); }
      }

      if (savedTrashedFolders) {
        try { setTrashedFolders(JSON.parse(savedTrashedFolders)); } catch (e) { console.error(e); }
      }

      if (savedLayout === "list" || savedLayout === "board" || savedLayout === "month") {
        setPlannerLayout(savedLayout);
      }

      if (savedPages) {
        try {
          const parsed: PageDoc[] = JSON.parse(savedPages);
          if (parsed.length > 0) {
            setPages(parsed);
            setActivePageId(parsed[0].id);
          }
        } catch (e) { console.error(e); }
      } else {
        const defaultPage: PageDoc = {
          id: "page-1",
          title: "Lecture Notes & Brainstorming",
          jsonContent: "",
          markdown: "# Lecture Notes\n\nStart typing notes using `/` commands...",
          color: "indigo"
        };
        setPages([defaultPage]);
        setActivePageId(defaultPage.id);
      }

      setLoaded(true);
    }

    loadData();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setSaveStatus("saving");

    const timer = setTimeout(() => {
      saveLocalTasks(tasks);
      saveLocalGrades(courseGrades);
      localStorage.setItem("uni_planner_exam_readiness", JSON.stringify(examReadiness));
      saveStudySessions(studySessions);
      saveDecks(decks);
      localStorage.setItem("uni_planner_layout", plannerLayout);
      localStorage.setItem("uni_planner_pages", JSON.stringify(pages));
      localStorage.setItem("uni_planner_folders", JSON.stringify(folders));
      localStorage.setItem("uni_planner_quick_todos", JSON.stringify(quickTodos));
      localStorage.setItem("uni_planner_trash", JSON.stringify(trashedPages));
      localStorage.setItem("uni_planner_trashed_folders", JSON.stringify(trashedFolders));
      localStorage.setItem("uni_planner_trashed_exams", JSON.stringify(trashedExams));
      setSaveStatus("saved");
    }, 400);

    return () => clearTimeout(timer);
  }, [tasks, plannerLayout, pages, folders, quickTodos, trashedPages, trashedFolders, trashedExams, examReadiness, courseGrades, studySessions, decks, loaded]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            const nextMode = timerMode === "focus" ? "break" : "focus";
            setTimerMode(nextMode);

            if (nextMode === "break") {
              const newSession: StudySessionLog = {
                id: "sess-" + Date.now(),
                course: timerCourse,
                durationMinutes: 25,
                date: toLocalDateString(new Date())
              };
              setStudySessions((prev) => [...prev, newSession]);
              triggerInAppNotification("Focus Block Complete!", `Logged 25m for ${timerCourse}. Take a 5-minute break!`, "timer");
            } else {
              triggerInAppNotification("Break Finished", "Ready to study? Time for your next focus session.", "timer");
            }

            return nextMode === "focus" ? 25 * 60 : 5 * 60;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [timerRunning, timerMode, timerCourse]);

  // Tasks ACTIONS
  const handleAddQuickTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoInput.trim()) return;

    const newItem: QuickTodoItem = {
      id: "todo-" + Date.now(),
      text: newTodoInput.trim(),
      done: false
    };

    setQuickTodos([newItem, ...quickTodos]);
    setNewTodoInput("");
  };

  const handleToggleQuickTodo = (id: string) => {
    setQuickTodos(quickTodos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const handleDeleteQuickTodo = (id: string) => {
    setQuickTodos(quickTodos.filter((t) => t.id !== id));
  };

  const handlePromoteTodoToPlanner = (todo: QuickTodoItem) => {
    const newTask: Task = {
      id: Date.now().toString(),
      course: "",
      title: todo.text,
      date: toLocalDateString(new Date()),
      priority: "medium",
      done: false,
      linkedNoteIds: [],
      attachments: []
    };
    setTasks([newTask, ...tasks]);
    handleDeleteQuickTodo(todo.id);
    triggerInAppNotification("Promoted to Planner", `Scheduled "${todo.text}" for today!`, "task");
  };

  const handleClearCompletedTodos = () => {
    setQuickTodos(quickTodos.filter((t) => !t.done));
  };

  // FOLDER MANAGEMENT MODAL
  const handleOpenCreateFolderModal = () => {
    setFolderModalMode("create");
    setFolderNameInput("");
    setFolderColorInput("indigo");
    setIsFolderModalOpen(true);
  };

  const handleOpenRenameFolderModal = (folder: NoteFolder, e: React.MouseEvent) => {
    e.stopPropagation();
    setFolderModalMode("rename");
    setTargetFolderId(folder.id);
    setFolderNameInput(folder.name);
    setFolderColorInput(folder.color);
    setIsFolderModalOpen(true);
  };

  const handleSaveFolderModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderNameInput.trim()) return;

    if (folderModalMode === "create") {
      const newFolder: NoteFolder = {
        id: "f-" + Date.now(),
        name: folderNameInput.trim(),
        color: folderColorInput,
        collapsed: false
      };
      setFolders((prev) => [...prev, newFolder]);
      triggerInAppNotification("Folder Created", `Created "${newFolder.name}"`, "info");
    } else if (folderModalMode === "rename" && targetFolderId) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === targetFolderId
            ? { ...f, name: folderNameInput.trim(), color: folderColorInput }
            : f
        )
      );
      triggerInAppNotification("Folder Updated", `Updated folder settings.`, "info");
    }

    setIsFolderModalOpen(false);
    setFolderNameInput("");
    setTargetFolderId(null);
  };

  const handleToggleFolderCollapse = (folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, collapsed: !f.collapsed } : f))
    );
  };

  const handleDeleteFolder = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const folderToDelete = folders.find((f) => f.id === folderId);
    if (!folderToDelete) return;

    const childPages = pages.filter((p) => p.folderId === folderId);
    setTrashedFolders((prev) => [folderToDelete, ...prev]);
    setTrashedPages((prev) => [...childPages, ...prev]);

    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setPages((prev) => prev.filter((p) => p.folderId !== folderId));

    if (childPages.some((p) => p.id === activePageId)) {
      const remaining = pages.filter((p) => p.folderId !== folderId);
      if (remaining.length > 0) {
        setActivePageId(remaining[0].id);
      }
    }

    triggerInAppNotification(
      "Folder Moved to Trash",
      `"${folderToDelete.name}" and ${childPages.length} note${childPages.length === 1 ? "" : "s"} moved to Trash.`,
      "info"
    );
  };

  const handleRestoreFolder = (folder: NoteFolder) => {
    const folderPagesToRestore = trashedPages.filter((p) => p.folderId === folder.id);
    setTrashedFolders((prev) => prev.filter((f) => f.id !== folder.id));
    setFolders((prev) => [...prev, folder]);
    setTrashedPages((prev) => prev.filter((p) => p.folderId !== folder.id));
    setPages((prev) => [...prev, ...folderPagesToRestore]);

    if (folderPagesToRestore.length > 0) {
      setActivePageId(folderPagesToRestore[0].id);
      setActiveTab("notes");
    }

    triggerInAppNotification(
      "Folder Restored",
      `Restored "${folder.name}" with ${folderPagesToRestore.length} notes!`,
      "info"
    );
  };

  const handlePermanentDeleteFolder = (folderId: string) => {
    setTrashedFolders((prev) => prev.filter((f) => f.id !== folderId));
    setTrashedPages((prev) => prev.filter((p) => p.folderId !== folderId));
    triggerInAppNotification("Folder Deleted Permanently", "Folder and notes removed.", "info");
  };

  const handleEmptyAllTrash = async () => {
    // 1. Immediately wipe trashed sessions
    setTrashedSessions([]);
    try {
      localStorage.removeItem("uni_planner_trashed_sessions");
      localStorage.setItem("uni_planner_trashed_sessions", "[]");
    } catch (e) {
      console.error(e);
    }

    console.log("[Trash] Executing purge...");

    try {
      // 1. Immediately wipe React state
      setTrashedPages([]);
      setTrashedFolders([]);
      setTrashedExams([]);

      // 2. Immediately overwrite localStorage trash stores
      localStorage.setItem("uni_planner_trash", JSON.stringify([]));
      localStorage.setItem("uni_planner_trashed_folders", JSON.stringify([]));
      localStorage.setItem("uni_planner_trashed_exams", JSON.stringify([]));

      // 3. Purge custom book folders
      try {
        const rawFolders = localStorage.getItem("uni_planner_book_custom_folders");
        if (rawFolders) {
          const parsed = JSON.parse(rawFolders);
          const activeOnly = parsed.filter((f: any) => !f.trashed);
          localStorage.setItem("uni_planner_book_custom_folders", JSON.stringify(activeOnly));
        }
      } catch (e) {
        console.error("Failed to clean custom folders:", e);
      }

      // 4. Purge IndexedDB books if present
      if (Array.isArray(trashedBooks) && trashedBooks.length > 0) {
        for (const b of trashedBooks) {
          try {
            await deleteBookFromDB(b.id);
          } catch (err) {
            console.error("Failed to delete book:", b.id, err);
          }
        }
        if (typeof loadTrashedBooks === "function") {
          await loadTrashedBooks();
        }
      }

      // 5. Broadcast update event and notify
      window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
      triggerInAppNotification("Trash Emptied", "All trashed items have been permanently deleted.", "info");
    } catch (err) {
      console.error("Empty trash failed:", err);
      // Fallback direct storage clean
      localStorage.setItem("uni_planner_trash", "[]");
      localStorage.setItem("uni_planner_trashed_folders", "[]");
      localStorage.setItem("uni_planner_trashed_exams", "[]");
      setTrashedPages([]);
      setTrashedFolders([]);
      setTrashedExams([]);
    }
  
  };

  const handleChangeColor = (targetId: string, type: "folder" | "page", colorName: string) => {
    if (type === "folder") {
      setFolders((prev) => prev.map((f) => (f.id === targetId ? { ...f, color: colorName } : f)));
    } else {
      setPages((prev) => prev.map((p) => (p.id === targetId ? { ...p, color: colorName } : p)));
    }
    setColorPickerTarget(null);
  };

  const handleMovePageToFolder = (pageId: string, targetFolderId?: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, folderId: targetFolderId } : p))
    );
  };

  const handleCreatePageInFolder = (folderId?: string) => {
    const parentFolder = folders.find((f) => f.id === folderId);
    const newPage: PageDoc = {
      id: "page-" + Date.now(),
      title: "Untitled Page",
      jsonContent: "",
      markdown: "",
      folderId: folderId,
      color: parentFolder ? parentFolder.color : "indigo"
    };

    setPages((prev) => [...prev, newPage]);
    setActivePageId(newPage.id);
    setActiveTab("notes");
    saveNoteFile(newPage.id, newPage.title, "", "");
    return newPage;
  };

  const handleCreateNoteForTask = (task: Task) => {
    const matchingFolder = folders.find((f) => f.name.toUpperCase().includes(task.course.toUpperCase()));
    const newPageTitle = `[${task.course}] Notes: ${task.title}`;
    const newPage: PageDoc = {
      id: "page-" + Date.now(),
      title: newPageTitle,
      jsonContent: "",
      markdown: `# ${newPageTitle}\n\nDedicated study note for task deadline on **${task.date}**.\n\n- Key concepts:\n- Working solutions:\n`,
      folderId: matchingFolder?.id,
      color: matchingFolder ? matchingFolder.color : "indigo",
      linkedTaskId: task.id
    };

    setPages((prev) => [...prev, newPage]);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? { ...t, linkedNoteIds: Array.from(new Set([...(t.linkedNoteIds || []), newPage.id])) }
          : t
      )
    );

    setActivePageId(newPage.id);
    setActiveTab("notes");
    saveNoteFile(newPage.id, newPage.title, newPage.markdown, "");
    triggerInAppNotification("Note Linked", `Created dedicated note for "${task.title}".`, "info");
  };

  const handleToggleNoteLinkToTask = (taskId: string, noteId: string) => {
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

    setPages((prev) =>
      prev.map((p) => {
        if (p.id !== noteId) return p;
        return { ...p, linkedTaskId: p.linkedTaskId === taskId ? undefined : taskId };
      })
    );
  };

  const handleAssignActiveNoteToTask = (taskId: string) => {
    if (!activePage) return;
    handleToggleNoteLinkToTask(taskId, activePage.id);
    triggerInAppNotification("Updated Link", "Note connection updated.", "info");
  };

  const handleGenerateFlashcardsFromNote = async () => {
    if (!activePage?.markdown?.trim()) {
      triggerInAppNotification("Note Empty", "Add some lecture notes before generating flashcards.", "info");
      return;
    }
    setGeneratingDeck(true);

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const prompt = `Generate 8 high-yield active recall flashcards from these lecture notes. Return strict JSON.
Lecture content:
${activePage.markdown}`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  answer: { type: Type.STRING },
                },
                required: ["question", "answer"],
              },
            },
          },
        })
      );

      if (response.text) {
        const rawCards = JSON.parse(response.text) as { question: string; answer: string }[];
        const todayStr = toLocalDateString(new Date());

        const newDeck: FlashcardDeck = {
          id: "deck-" + Date.now(),
          course: "REVIEW",
          title: `${activePage.title || "Note"} Deck`,
          cards: rawCards.map((c, i) => ({
            id: `card-${Date.now()}-${i}`,
            question: c.question,
            answer: c.answer,
            easeFactor: 2.5,
            intervalDays: 1,
            nextReviewDate: todayStr,
          })),
        };

        setDecks((prev) => [newDeck, ...prev]);
        setActiveReviewDeck(newDeck);
        setReviewCardIndex(0);
        setIsFlipped(false);
        triggerInAppNotification("Flashcards Generated", `Created deck with ${newDeck.cards.length} cards!`, "info");
      }
    } catch (err: any) {
      triggerInAppNotification("Generation Failed", err?.message || "Could not generate flashcards.", "info");
    } finally {
      setGeneratingDeck(false);
    }
  };

  const handleGradeCard = (rating: "again" | "hard" | "good" | "easy") => {
    if (!activeReviewDeck) return;
    const currentCard = activeReviewDeck.cards[reviewCardIndex];
    let newInterval = currentCard.intervalDays;
    let newEase = currentCard.easeFactor;

    if (rating === "again") {
      newInterval = 1;
      newEase = Math.max(1.3, newEase - 0.2);
    } else if (rating === "hard") {
      newInterval = Math.max(1, Math.round(newInterval * 1.2));
      newEase = Math.max(1.3, newEase - 0.15);
    } else if (rating === "good") {
      newInterval = Math.round(newInterval * newEase);
    } else if (rating === "easy") {
      newInterval = Math.round(newInterval * newEase * 1.3);
      newEase += 0.15;
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + newInterval);
    const updatedCard: Flashcard = {
      ...currentCard,
      easeFactor: newEase,
      intervalDays: newInterval,
      nextReviewDate: toLocalDateString(nextDate),
    };

    const updatedCards = activeReviewDeck.cards.map((c, idx) => (idx === reviewCardIndex ? updatedCard : c));
    const updatedDeck = { ...activeReviewDeck, cards: updatedCards };

    setActiveReviewDeck(updatedDeck);
    setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));

    if (reviewCardIndex + 1 < activeReviewDeck.cards.length) {
      setReviewCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    } else {
      triggerInAppNotification("Review Complete!", "All cards in this session reviewed.", "info");
      setActiveReviewDeck(null);
    }
  };

  const handleAttachFileToTask = async (taskId: string, file: globalThis.File) => {
    const savedPath = await saveAttachmentFile(file);
    const newAttachment: TaskAttachment = { name: file.name, path: savedPath };

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, attachments: [...(t.attachments || []), newAttachment] } : t
      )
    );
    triggerInAppNotification("Rubric Attached", `Attached ${file.name} to task.`, "task");
  };

  const handleStartExamDiagnostic = async (item: Task & { daysRemaining: number }) => {
    setDiagnosticExam(item);
    setGeneratingQuiz(true);
    setDiagnosticQuestions([]);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setCurrentQuestionIndex(0);

    const linkedIds = item.linkedNoteIds || [];
    let groundedContent = pages
      .filter((p) => linkedIds.includes(p.id))
      .map((p) => `### Note: ${p.title}\n${p.markdown}`)
      .join("\n\n");

    if (!groundedContent.trim()) {
      groundedContent = pages
        .filter((p) => p.title.toLowerCase().includes(item.course.toLowerCase()) || p.markdown.includes(item.course))
        .map((p) => `### Note: ${p.title}\n${p.markdown}`)
        .join("\n\n");
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const prompt = `You are a university professor creating an exam readiness test.
Exam title: "${item.title}" (${item.course}).
Create a 5-question multiple choice readiness test STRICTLY based on the following course study notes:

${groundedContent || "Core curriculum concepts for " + item.course}

Return JSON array with properties:
- question (string)
- options (array of 4 strings)
- correctAnswer (number index 0-3)
- explanation (short string with exact reference to concepts)`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswer: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ["question", "options", "correctAnswer", "explanation"],
              },
            },
          },
        })
      );

      if (response.text) {
        setDiagnosticQuestions(JSON.parse(response.text));
      }
    } catch (err: any) {
      triggerInAppNotification("Quiz Error", err?.message || "Failed to generate diagnostic test.", "info");
      setDiagnosticExam(null);
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const calculatedReadinessScore = useMemo(() => {
    if (!quizSubmitted || diagnosticQuestions.length === 0) return 0;
    let correct = 0;
    diagnosticQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswer) correct++;
    });
    return Math.round((correct / diagnosticQuestions.length) * 100);
  }, [quizSubmitted, diagnosticQuestions, selectedAnswers]);

  const handleExportWorkspaceBackup = async () => {
    try {
      const zip = new JSZip();
      zip.file("tasks.json", JSON.stringify(tasks, null, 2));
      zip.file("grades.json", JSON.stringify(courseGrades, null, 2));
      zip.file("study_analytics.json", JSON.stringify(studySessions, null, 2));
      zip.file("flashcards.json", JSON.stringify(decks, null, 2));
      zip.file("folders.json", JSON.stringify(folders, null, 2));
      zip.file("quick_todos.json", JSON.stringify(quickTodos, null, 2));

      const notesFolder = zip.folder("Notes");
      pages.forEach((page) => {
        const safeTitle = (page.title || "Untitled").replace(/[/\\?%*:|"<>]/g, "_");
        notesFolder?.file(`${safeTitle}.md`, page.markdown || "");
        notesFolder?.file(`${page.id}.json`, JSON.stringify(page, null, 2));
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateStr = toLocalDateString(new Date());
      link.href = url;
      link.download = `UniPlanner_Backup_${dateStr}.zip`;
      link.click();
      URL.revokeObjectURL(url);
      triggerInAppNotification("Backup Complete", "Downloaded UniPlanner .zip archive.", "info");
    } catch (err) {
      triggerInAppNotification("Backup Error", "Failed to package backup.", "info");
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmd = e.metaKey || e.ctrlKey;

      if (isCmd && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (isCmd && e.key === "\\") {
        e.preventDefault();
        setIsLeftSidebarOpen((prev) => !prev);
      } else if (isCmd && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setIsRightSidebarOpen((prev) => !prev);
      } else if (isCmd && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreatePageInFolder();
      } else if (isCmd && e.key === "1") {
        e.preventDefault();
        setActiveTab("planner");
      } else if (isCmd && e.key === "2") {
        e.preventDefault();
        setActiveTab("notes");
      } else if (isCmd && e.key === "3") {
        e.preventDefault();
        setActiveTab("grades");
      } else if (isCmd && e.key === "4") {
        e.preventDefault();
        setActiveTab("analytics");
      } else if (isCmd && e.key === "5") {
        e.preventDefault();
        setActiveTab("todos");
      } else if (isCmd && e.key === "/") {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const distinctCourses = useMemo(() => {
    const list = Array.from(new Set(tasks.map((t) => t.course.trim().toUpperCase()))).filter(Boolean);
    return ["ALL", ...list.sort()];
  }, [tasks]);

  const distinctCoursesOnly = useMemo(() => {
    const list = Array.from(new Set(tasks.map((t) => t.course.trim().toUpperCase()))).filter(Boolean);
    return list.length > 0 ? list.sort() : ["GENERAL", "CS 101", "MATH 150"];
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    if (courseFilter === "ALL") return tasks;
    return tasks.filter((t) => t.course.trim().toUpperCase() === courseFilter);
  }, [tasks, courseFilter]);

  const upcomingHighPriorityDeadlines = useMemo(() => {
    return tasks
      .filter((t) => !t.done && (t.priority === "high" || /exam|midterm|final|quiz|test|project/i.test(t.title)))
      .map((t) => ({ ...t, daysRemaining: getDaysDifference(t.date) }))
      .filter((t) => t.daysRemaining >= 0)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [tasks]);

  const nearestExam = upcomingHighPriorityDeadlines[0] || null;

  const filteredQuickTodos = useMemo(() => {
    if (todoFilter === "active") return quickTodos.filter((t) => !t.done);
    if (todoFilter === "completed") return quickTodos.filter((t) => t.done);
    return quickTodos;
  }, [quickTodos, todoFilter]);

  const analyticsData = useMemo(() => {
    const totals: Record<string, number> = {};
    let totalMinutes = 0;
    const daysStudied = new Set<string>();

    studySessions.forEach((s) => {
      totals[s.course] = (totals[s.course] || 0) + s.durationMinutes;
      totalMinutes += s.durationMinutes;
      daysStudied.add(s.date);
    });

    return {
      courseBreakdown: Object.entries(totals).map(([course, mins]) => ({
        course,
        hours: (mins / 60).toFixed(1),
        minutes: mins
      })),
      totalHours: (totalMinutes / 60).toFixed(1),
      totalBlocks: Math.round(totalMinutes / 25),
      streakDays: daysStudied.size
    };
  }, [studySessions]);

  const currentWeekDays = useMemo(() => {
    const monday = getMonday(selectedDate);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      days.push(d);
    }
    return days;
  }, [selectedDate]);

  const monthGridDays = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startDate = getMonday(firstDay);
    const days = [];
    const cur = new Date(startDate);

    while (cur <= lastDay || days.length % 7 !== 0) {
      days.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }, [selectedDate]);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  const unreadAlertsCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const incompleteTodosCount = useMemo(() => quickTodos.filter((t) => !t.done).length, [quickTodos]);

  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleDocChange = (json: string, markdown: string) => {
    if (!activePage) return;
    
    // 1. Keep data updated in memory without re-rendering the entire 3000-line page tree
    activePage.jsonContent = json;
    activePage.markdown = markdown;

    // 2. Debounce writing to disk/storage
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    const targetId = activePage.id;
    const targetTitle = activePage.title;
    autoSaveTimerRef.current = setTimeout(() => {
      saveNoteFile(targetId, targetTitle, markdown, json);
    }, 1000);
  };

  const handleMoveToTrash = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (pages.length <= 1) {
      triggerInAppNotification("Notebook Warning", "Cannot delete the only remaining notebook.", "info");
      return;
    }
    const pageToDelete = pages.find((p) => p.id === id);
    if (!pageToDelete) return;

    setTrashedPages((prev) => [pageToDelete, ...prev]);
    const filtered = pages.filter((p) => p.id !== id);
    setPages(filtered);

    if (activePageId === id) {
      setActivePageId(filtered[0].id);
    }

    triggerInAppNotification("Notebook Trashed", `"${pageToDelete.title}" was moved to trash.`, "info");
  };

  const handleRestorePage = (page: PageDoc) => {
    if (page.folderId) {
      const parentTrashedFolder = trashedFolders.find((f) => f.id === page.folderId);
      if (parentTrashedFolder) {
        setTrashedFolders((prev) => prev.filter((f) => f.id !== parentTrashedFolder.id));
        setFolders((prev) => [...prev, parentTrashedFolder]);
      }
    }

    setTrashedPages((prev) => prev.filter((p) => p.id !== page.id));
    setPages((prev) => [...prev, page]);
    setActivePageId(page.id);
    setActiveTab("notes");
    triggerInAppNotification("Restored", `Restored "${page.title}"`, "info");
  };

  const handlePermanentDelete = (id: string) => {
    setTrashedPages((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUpdatePageTitle = (title: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === activePageId ? { ...p, title } : p))
    );
    if (activePage) {
      saveNoteFile(activePage.id, title, activePage.markdown, activePage.jsonContent);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const cleanCourse = newCourse.trim().toUpperCase() === "GENERAL" ? "" : newCourse.trim().toUpperCase();
    const newTask: Task = {
      id: Date.now().toString(),
      course: cleanCourse,
      title: newTitle.trim(),
      date: newTaskDate,
      priority: newPriority,
      done: false,
      linkedNoteIds: [],
      attachments: [],
    };

    setTasks([...tasks, newTask]);
    setNewTitle("");
    setNewCourse("");
    triggerInAppNotification("Task Scheduled", `"${newTask.title}" added for ${newTask.date}`, "task");
  };

  const handleDeleteTask = (id: string) => {
    const taskToDelete = tasks.find((t) => t.id === id);
    if (!taskToDelete) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextDone = !target.done;

    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: nextDone } : t)));
    if (nextDone) {
      triggerInAppNotification("Task Completed", `Marked "${target.title}" as complete!`, "task");
    }
  };

  const handleMoveTaskDate = (id: string, newDateStr: string) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    setTasks(tasks.map((t) => (t.id === id ? { ...t, date: newDateStr } : t)));
  };

  const navigateMonth = (direction: number) => {
    const next = new Date(selectedDate);
    next.setMonth(selectedDate.getMonth() + direction);
    setSelectedDate(next);
  };

  const onDragStart = (taskId: string) => setDraggedTaskId(taskId);
  const onDropDay = (targetDateStr: string) => {
    if (!draggedTaskId) return;
    handleMoveTaskDate(draggedTaskId, targetDateStr);
    setDraggedTaskId(null);
  };

  const handleJumpToTask = (task: Task) => {
    setSelectedDate(new Date(task.date));
    setActiveTab("planner");
    setCourseFilter("ALL");
    setIsSearchOpen(false);

    setTimeout(() => {
      const el = document.getElementById(`task-card-${task.id}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  };

  const handleJumpToPage = (pageId: string) => {
    setActivePageId(pageId);
    setActiveTab("notes");
    setIsSearchOpen(false);
  };

  const handleProcessPdfSlides = async () => {
    if (!pdfFile) return;

    setPdfExtracting(true);
    let extractedText = "";

    try {
      extractedText = await extractTextFromPdf(pdfFile);
    } catch (e) {
      triggerInAppNotification("PDF Error", "Could not extract text from this PDF.", "info");
      setPdfExtracting(false);
      return;
    }

    setPdfExtracting(false);
    setPdfProcessingAi(true);

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const prompt = `You are an elite academic professor. Transform these lecture slides into an organized study note:
${extractedText}`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
        })
      );

      if (response.text) {
        const cleanName = pdfFile.name.replace(/\.[^/.]+$/, "");
        const newPage = handleCreatePageInFolder();
        newPage.title = cleanName;
        
        if (editorRef.current) {
          await editorRef.current.loadMarkdown(response.text);
        } else {
          setPages((prev) =>
            prev.map((p) => (p.id === newPage.id ? { ...p, title: cleanName, markdown: response.text } : p))
          );
        }

        saveNoteFile(newPage.id, cleanName, response.text, "");
        setIsPdfModalOpen(false);
        setPdfFile(null);
        triggerInAppNotification("PDF Processed", `Created study note from ${pdfFile.name}`, "info");
      }
    } catch (err: any) {
      triggerInAppNotification("AI Error", err?.message || "Failed to structure PDF.", "info");
    } finally {
      setPdfProcessingAi(false);
    }
  };

  const handleGenerateExamPrepPlan = async (item: Task & { daysRemaining: number }) => {
    setGeneratingPlanForId(item.id);
    setActiveExamPlan(null);

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const prompt = `Create a practical ${item.daysRemaining}-day exam revision plan for ${item.course}: ${item.title}.`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
        })
      );

      if (response.text) {
        setActiveExamPlan({
          title: item.title,
          course: item.course,
          content: response.text,
        });
      }
    } catch (err: any) {
      triggerInAppNotification("AI Warning", err?.message || "Unable to draft prep plan.", "info");
    } finally {
      setGeneratingPlanForId(null);
    }
  };

  const handleSavePlanToNotes = () => {
    if (!activeExamPlan) return;
    const newPage = handleCreatePageInFolder();
    newPage.title = `${activeExamPlan.course} Prep: ${activeExamPlan.title}`;
    if (editorRef.current) {
      editorRef.current.loadMarkdown(activeExamPlan.content);
    }
    setIsCountdownDrawerOpen(false);
    setActiveTab("notes");
    triggerInAppNotification("Plan Saved", "Saved exam plan into notebook!", "info");
  };

  const handleSendChatMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || aiPrompt;
    if (!textToSend.trim()) return;

    const updatedHistory: ChatMessage[] = [
      ...chatMessages,
      { role: "user", text: textToSend }
    ];
    setChatMessages(updatedHistory);
    setAiPrompt("");
    setLoadingAi(true);

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const systemInstruction = `You are an elite academic tutor.
Active Note: "${activePage?.title || "Untitled"}"
Active Content: ${activePage?.markdown || "None"}`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: updatedHistory.map((m) => ({ role: m.role, parts: [{ text: m.text }] })) as any,
          config: { systemInstruction, temperature: 0.7 },
        })
      );

      if (response.text) {
        setChatMessages([...updatedHistory, { role: "model", text: response.text }]);
      }
    } catch (err: any) {
      setChatMessages([...updatedHistory, { role: "model", text: err?.message || "Could not connect to Gemini." }]);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExportICS = () => {
    if (tasks.length === 0) {
      triggerInAppNotification("Export Calendar", "No assignments to export.", "info");
      return;
    }
    const icsEvents = tasks.map((t) => {
      const cleanDate = t.date.replace(/-/g, "");
      return [
        "BEGIN:VEVENT",
        `UID:${t.id}@uniplanner`,
        `DTSTAMP:${cleanDate}T090000Z`,
        `DTSTART;VALUE=DATE:${cleanDate}`,
        `SUMMARY:[${t.course}] ${t.title}`,
        `DESCRIPTION:Priority: ${t.priority.toUpperCase()}\\nCompleted: ${t.done ? "Yes" : "No"}`,
        "END:VEVENT"
      ].join("\r\n");
    }).join("\r\n");

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Uni Planner//Semester Schedule//EN",
      icsEvents,
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "University_Schedule.ics";
    link.click();
    URL.revokeObjectURL(url);
    triggerInAppNotification("Export Complete", "Exported .ics calendar successfully.", "info");
  };

  const handleExportMarkdown = () => {
    if (!activePage) return;
    const blob = new Blob([activePage.markdown || ""], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(activePage.title || "Note").replace(/\s+/g, "_")}.md`;
    link.click();
    URL.revokeObjectURL(url);
    triggerInAppNotification("Export Note", `Saved "${activePage.title}.md" to downloads.`, "info");
  };

  const handleExtractSyllabus = async () => {
    if (!syllabusText.trim()) return;
    setParsingSyllabus(true);

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      });

      const prompt = `Extract all assignments and exams with fields course, title, date (YYYY-MM-DD), and priority (high, medium, low) from:\n${syllabusText}`;

      const response = await callGeminiSafe((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  course: { type: Type.STRING },
                  title: { type: Type.STRING },
                  date: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
                },
                required: ["course", "title", "date", "priority"],
              },
            },
          },
        })
      );

      if (response.text) {
        const parsed = JSON.parse(response.text) as Omit<Task, "id" | "done">[];
        const newFormattedTasks: Task[] = parsed.map((item, index) => ({
          id: (Date.now() + index).toString(),
          course: item.course.toUpperCase(),
          title: item.title,
          date: item.date,
          priority: item.priority || "medium",
          done: false,
          linkedNoteIds: [],
          attachments: [],
        }));

        setTasks((prev) => [...prev, ...newFormattedTasks]);
        setSyllabusText("");
        setIsSyllabusOpen(false);
        triggerInAppNotification("Syllabus Parsed", `Added ${newFormattedTasks.length} milestones.`, "task");
      }
    } catch (err: any) {
      triggerInAppNotification("Syllabus Error", err?.message || "Unable to parse syllabus.", "info");
    } finally {
      setParsingSyllabus(false);
    }
  };

  const formatTimer = () => {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const priorityColor = (p: Priority) => {
    switch (p) {
      case "high": return "bg-rose-950/80 text-rose-300 border-rose-800/60";
      case "medium": return "bg-amber-950/70 text-amber-300 border-amber-800/60";
      case "low": return "bg-emerald-950/70 text-emerald-300 border-emerald-800/60";
    }
  };

  const availableYears = [2025, 2026, 2027, 2028];

  const filteredSearchPages = pages.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.markdown.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredSearchTasks = tasks.filter((t) =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.course.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const commandActions = [
    {
      id: "cmd-pomodoro-toggle",
      title: timerRunning ? "Pause Pomodoro Timer" : `Start 25m Focus Block (${timerCourse})`,
      category: "Timer",
      icon: timerRunning ? Pause : Play,
      action: () => setTimerRunning(!timerRunning)
    },
    {
      id: "cmd-view-todos",
      title: "View Tasks",
      category: "Tasks",
      icon: ListTodo,
      action: () => setActiveTab("todos")
    },
    {
      id: "cmd-new-note",
      title: "Create New Lecture Note",
      category: "Notes",
      icon: FilePlus,
      action: () => handleCreatePageInFolder()
    },
    {
      id: "cmd-new-folder",
      title: "Create New Notes Folder",
      category: "Notes",
      icon: FolderPlus,
      action: () => handleOpenCreateFolderModal()
    },
    {
      id: "cmd-flashcards",
      title: "Generate Flashcard Deck from Note",
      category: "Study",
      icon: Layers,
      action: () => handleGenerateFlashcardsFromNote()
    },
    {
      id: "cmd-import-pdf",
      title: "Import PDF Slide Deck",
      category: "Tools",
      icon: FileUp,
      action: () => setIsPdfModalOpen(true)
    },
    {
      id: "cmd-analytics",
      title: "View Study Time & Course Hours",
      category: "Analytics",
      icon: BarChart2,
      action: () => setActiveTab("analytics")
    },
    {
      id: "cmd-backup",
      title: "Download Full Workspace Backup (.zip)",
      category: "Export",
      icon: Archive,
      action: () => handleExportWorkspaceBackup()
    }
  ];

  const filteredCommands = useMemo(() => {
    if (!searchQuery.trim()) return commandActions;
    const query = searchQuery.toLowerCase();
    return commandActions.filter(
      (cmd) => cmd.title.toLowerCase().includes(query) || cmd.category.toLowerCase().includes(query)
    );
  }, [searchQuery, timerRunning, timerCourse]);

  const activeTabMeta = useMemo(() => {
    switch (activeTab) {
      case "planner": return { label: "Planner", icon: Calendar, color: "text-emerald-400" };
      case "notes": return { label: "Notes", icon: FileText, color: "text-indigo-400" };
      case "grades": return { label: "Exams & Grades", icon: GraduationCap, color: "text-amber-400" };
      case "analytics": return { label: "Analytics", icon: BarChart2, color: "text-cyan-400" };
      case "todos": return { label: "Tasks", icon: ListTodo, color: "text-teal-400" };
      case "timetable": return { label: "Timetable", icon: Calendar, color: "text-sky-400" };
      case "coursebooks": return { label: "Library", icon: FileText, color: "text-purple-400" };
      default: return { label: "Planner", icon: Calendar, color: "text-emerald-400" };
    }
  }, [activeTab]);

  const TabIcon = activeTabMeta.icon;

  const getSwatch = (colorName?: string) => {
    return COLOR_SWATCHES.find((s) => s.name === colorName) || COLOR_SWATCHES[0];
  };

  
  const loadTrashedBooks = async () => {
    try {
      const all = await getAllBooksFromDB();
      setTrashedBooks(all.filter((b) => b.trashed));
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem("uni_planner_trashed_sessions");
      if (saved) {
        setTrashedSessions(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load trashed sessions:", e);
    }
  }, [isTrashOpen]);

  useEffect(() => {
    loadTrashedBooks();
    const handleBooksUpdate = () => loadTrashedBooks();
    window.addEventListener("uni_planner_books_updated", handleBooksUpdate);
    return () => window.removeEventListener("uni_planner_books_updated", handleBooksUpdate);
  }, []);

  const safeTrashedCount =
    (trashedPages?.length || 0) +
    (trashedFolders?.length || 0) +
    (trashedExams?.length || 0) +
    (trashedBooks?.length || 0) +
    (trashedSessions?.length || 0);
  const totalTrashCount = safeTrashedCount;

  return (
    <div className="flex h-screen bg-[var(--bg-app)] text-[var(--text-main)] font-sans antialiased overflow-hidden transition-colors duration-200">
      {/* Collapsible Left Sidebar */}
      {isLeftSidebarOpen && (
        <aside className="w-64 border-r border-[var(--border-color)] bg-[var(--bg-sidebar)] flex flex-col justify-between p-4 select-none shrink-0 transition-all duration-200 relative">
          <div className="space-y-4">
            <div className="flex items-center justify-between px-2 text-[#9B9B9B]">
              <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-main)]">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>Uni Planner</span>
              </div>
              <button
                onClick={() => setIsLeftSidebarOpen(false)}
                className="p-1 rounded hover:bg-[#2A2A2A] text-[#777] hover:text-[var(--text-main)] transition cursor-pointer"
                title="Collapse sidebar (⌘\)"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Command & Search Bar */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-color)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                <span>Commands & Search...</span>
              </div>
              <span className="text-[10px] font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[#777]">⌘K</span>
            </button>

            {/* Workspace Navigation Views */}
            <div className="space-y-1">
              <span className="text-[10px] font-mono tracking-wider text-[#666] px-2 uppercase">WORKSPACE</span>
              <button
                onClick={() => setActiveTab("planner")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                  activeTab === "planner" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>Planner</span>
                </div>
                <span className="text-[10px] font-mono text-[#666]">⌘1</span>
              </button>
              {/* Nested Lecture Notes with Collapsible Folders & Pages Dropdown */}
              <div className="space-y-1">
                <div
                  onClick={() => {
                    setActiveTab("notes");
                    setIsNotesDropdownOpen(!isNotesDropdownOpen);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                    activeTab === "notes" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-400" />
                    <span>Notes</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-[#666]">⌘2</span>
                    {isNotesDropdownOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#777]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#777]" />
                    )}
                  </div>
                </div>

                {/* Collapsible Dropdown Menu */}
                {isNotesDropdownOpen && (
                  <div className="pl-2 pr-1 pt-1 pb-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg space-y-2 mt-1 shadow-inner">
                    {/* Header with Quick Actions */}
                    <div className="flex items-center justify-between px-2 pt-1">
                      <span className="text-[9px] font-mono tracking-wider text-[#777] uppercase">Folders & Pages</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenCreateFolderModal();
                          }}
                          className="text-[#888] hover:text-[var(--text-main)] p-0.5 rounded hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                          title="Add Folder"
                        >
                          <FolderPlus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCreatePageInFolder();
                          }}
                          className="text-[#888] hover:text-[var(--text-main)] p-0.5 rounded hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                          title="Add Root Page (⌘N)"
                        >
                          <FilePlus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Folders List: Restricted to 3 visible items with scroll */}
                    <div className="max-h-[96px] overflow-y-auto space-y-0.5 pr-1 text-xs">
                      {folders.length === 0 && (
                        <div className="text-[10px] text-[#666] px-2 py-1">No folders yet. Click + to add!</div>
                      )}
                      {folders.map((folder) => {
                        const folderPages = pages.filter((p) => p.folderId === folder.id);
                        const swatch = getSwatch(folder.color);

                        return (
                          <div key={folder.id} className="space-y-0.5">
                            <div
                              onClick={() => handleToggleFolderCollapse(folder.id)}
                              className="group flex items-center justify-between px-1.5 py-1 rounded text-xs cursor-pointer hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                {folder.collapsed ? (
                                  <ChevronRight className="w-3 h-3 text-[#666]" />
                                ) : (
                                  <ChevronDown className="w-3 h-3 text-[#666]" />
                                )}
                                <span className={`w-2 h-2 rounded-full ${swatch.bg} shrink-0`} />
                                <span className="font-semibold truncate text-[11px] text-[var(--text-main)]">{folder.name}</span>
                                <span className="text-[9px] font-mono text-[#666]">({folderPages.length})</span>
                              </div>

                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                <button
                                  onClick={(e) => handleOpenRenameFolderModal(folder, e)}
                                  className="p-0.5 text-[#777] hover:text-[var(--text-main)] cursor-pointer"
                                  title="Edit Folder"
                                >
                                  <Edit2 className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCreatePageInFolder(folder.id);
                                  }}
                                  className="p-0.5 text-[#777] hover:text-emerald-400 cursor-pointer"
                                  title="Add Note to Folder"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  onClick={(e) => handleDeleteFolder(folder.id, e)}
                                  className="p-0.5 text-[#777] hover:text-rose-400 cursor-pointer"
                                  title="Move to Trash"
                                >
                                  <Trash className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>

                            {!folder.collapsed && (
                              <div className="pl-3.5 space-y-0.5 border-l border-[var(--border-color)] ml-2 my-0.5">
                                {folderPages.map((page) => {
                                  const pageSwatch = getSwatch(page.color || folder.color);
                                  const isActive = activeTab === "notes" && activePageId === page.id;

                                  return (
                                    <div
                                      key={page.id}
                                      onClick={() => {
                                        setActivePageId(page.id);
                                        setActiveTab("notes");
                                      }}
                                      className={`group flex items-center justify-between px-1.5 py-0.5 rounded text-[11px] cursor-pointer transition ${
                                        isActive ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5 truncate">
                                        <span className={`w-1.5 h-1.5 rounded-full ${pageSwatch.bg} shrink-0`} />
                                        <span className="truncate">{page.title || "Untitled"}</span>
                                      </div>

                                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setColorPickerTarget({ id: page.id, type: "page" });
                                          }}
                                          className="p-0.5 text-[#666] hover:text-[var(--text-main)] cursor-pointer"
                                        >
                                          <Palette className="w-2 h-2" />
                                        </button>
                                        {pages.length > 1 && (
                                          <button
                                            onClick={(e) => handleMoveToTrash(page.id, e)}
                                            className="p-0.5 text-[#666] hover:text-red-400 cursor-pointer"
                                          >
                                            <Trash className="w-2 h-2" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Unfiled Notes List: Restricted to 3 visible items with scroll */}
                    {pages.filter((p) => !p.folderId).length > 0 && (
                      <div className="pt-1 space-y-0.5 border-t border-[var(--border-color)]">
                        <span className="text-[9px] font-mono text-[#666] uppercase px-1">Unfiled Notes</span>
                        <div className="max-h-[80px] overflow-y-auto space-y-0.5 pr-1">
                          {pages
                            .filter((p) => !p.folderId)
                            .map((page) => {
                              const pageSwatch = getSwatch(page.color);
                              const isActive = activeTab === "notes" && activePageId === page.id;

                              return (
                                <div
                                  key={page.id}
                                  onClick={() => {
                                    setActivePageId(page.id);
                                    setActiveTab("notes");
                                  }}
                                  className={`group flex items-center justify-between px-1.5 py-0.5 rounded text-[11px] cursor-pointer transition ${
                                    isActive ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 truncate">
                                    <span className={`w-1.5 h-1.5 rounded-full ${pageSwatch.bg} shrink-0`} />
                                    <span className="truncate">{page.title || "Untitled"}</span>
                                  </div>

                                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setColorPickerTarget({ id: page.id, type: "page" });
                                      }}
                                      className="p-0.5 text-[#666] hover:text-[var(--text-main)] cursor-pointer"
                                    >
                                      <Palette className="w-2 h-2" />
                                    </button>
                                    {pages.length > 1 && (
                                      <button
                                        onClick={(e) => handleMoveToTrash(page.id, e)}
                                        className="p-0.5 text-[#666] hover:text-red-400 cursor-pointer"
                                      >
                                        <Trash className="w-2 h-2" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                onClick={() => setActiveTab("grades")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                  activeTab === "grades" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-amber-400" />
                  <span>Exam Readiness</span>
                </div>
                <span className="text-[10px] font-mono text-[#666]">⌘3</span>
              </button>
              <button
                onClick={() => setActiveTab("analytics")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                  activeTab === "analytics" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-cyan-400" />
                  <span>Analytics</span>
                </div>
                <span className="text-[10px] font-mono text-[#666]">⌘4</span>
              </button>

              {/* Added: Tasks in Workspace Navigation */}
              <button
                onClick={() => setActiveTab("todos")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                  activeTab === "todos" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-teal-400" />
                  <span>Tasks</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {incompleteTodosCount > 0 && (
                    <span className="w-4 h-4 rounded-full bg-teal-500/20 text-teal-300 text-[10px] font-bold flex items-center justify-center font-mono">
                      {incompleteTodosCount}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-[#666]">⌘5</span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab("timetable")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === "timetable" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-sky-400" />
                  <span>Timetable</span>
                </div>
                <span className="text-[10px] font-mono text-[#666]">⌘6</span>
              </button>
              <button
                onClick={() => {
                  setSelectedBookSubject(undefined);
                  setActiveTab("coursebooks");
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === "coursebooks" ? "bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-purple-400" />
                  <span>Library</span>
                </div>
                <span className="text-[10px] font-mono text-[#666]">⌘7</span>
              </button>
            </div>

            {/* Pomodoro Focus */}
            <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-main)]">
                  {timerMode === "focus" ? "🎯 Focus Session" : "☕ Short Break"}
                </span>
                <span className="font-mono text-indigo-400 text-sm font-bold">{formatTimer()}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-1 rounded text-[11px] text-[var(--text-main)]">
                <span className="text-[#777] font-mono">Course:</span>
                <select
                  value={timerCourse}
                  onChange={(e) => setTimerCourse(e.target.value)}
                  className="bg-transparent text-[var(--text-main)] outline-none cursor-pointer text-xs w-full font-semibold"
                >
                  {distinctCoursesOnly.map((c) => (
                    <option key={c} value={c} className="bg-[var(--bg-card)] text-[var(--text-main)]">{c}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-1 pt-1">
                <button
                  onClick={() => setTimerRunning(!timerRunning)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[11px] text-[var(--text-main)] transition font-medium cursor-pointer"
                >
                  {timerRunning ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
                  <span>{timerRunning ? "Pause" : "Start"}</span>
                </button>
                <button
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(timerMode === "focus" ? 25 * 60 : 5 * 60);
                  }}
                  className="p-1.5 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Unified Footer */}
          <div className="pt-2 border-t border-[var(--border-color)] relative" ref={toolsMenuRef}>
            {isToolsMenuOpen && (
              <div className="absolute bottom-12 left-0 w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1.5 space-y-0.5 z-40 animate-in fade-in slide-in-from-bottom-2 duration-150">
                <button
                  onClick={() => { setIsPdfModalOpen(true); setIsToolsMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-lg text-xs text-[var(--text-main)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
                >
                  <FileUp className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span>Import PDF Slide Deck</span>
                </button>

                <button
                  onClick={() => { handleExportWorkspaceBackup(); setIsToolsMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-lg text-xs text-[var(--text-main)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
                >
                  <Archive className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Backup Workspace (.zip)</span>
                </button>

                <button
                  onClick={() => { setIsShortcutsOpen(true); setIsToolsMenuOpen(false); }}
                  className="w-full flex items-center justify-between p-2 rounded-lg text-xs text-[var(--text-main)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Keyboard className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Shortcuts Hub</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#777]">⌘/</span>
                </button>

                {/* Theme Selector */}
                <div className="px-2 py-1.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#888]">
                    <span>Theme</span>
                    <span className="capitalize font-mono text-[10px] text-[var(--text-muted)]">{currentTheme}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-[var(--bg-surface)] p-1 rounded-lg border border-[var(--border-color)]">
                    <button
                      type="button"
                      onClick={() => handleApplyTheme("dark")}
                      className={`flex items-center justify-center gap-1.5 py-1 px-1.5 rounded text-[11px] font-medium transition cursor-pointer ${
                        currentTheme === "dark"
                          ? "bg-[var(--bg-card)] text-[var(--text-main)] font-semibold shadow-sm"
                          : "text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-[var(--bg-card)] border border-zinc-500 shrink-0" />
                      <span>Dark</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyTheme("creme")}
                      className={`flex items-center justify-center gap-1.5 py-1 px-1.5 rounded text-[11px] font-medium transition cursor-pointer ${
                        currentTheme === "creme"
                          ? "bg-[#EFE9DE] text-[#2D2721] shadow-sm font-semibold"
                          : "text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-[#F7F4EE] border border-[#C5BBAA] shrink-0" />
                      <span>Creme</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyTheme("white")}
                      className={`flex items-center justify-center gap-1.5 py-1 px-1.5 rounded text-[11px] font-medium transition cursor-pointer ${
                        currentTheme === "white"
                          ? "bg-white text-zinc-900 shadow-sm font-semibold"
                          : "text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-white border border-zinc-300 shrink-0" />
                      <span>White</span>
                    </button>
                  </div>
                </div>

                <div className="h-px bg-[var(--border-color)] my-1" />

                <button
                  onClick={() => { setIsTrashOpen(true); setIsToolsMenuOpen(false); }}
                  className="w-full flex items-center justify-between p-2 rounded-lg text-xs text-[var(--text-main)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span>Trash</span>
                  </div>
                  {(safeTrashedCount > 0 || (trashedPages?.length || 0) > 0 || (trashedFolders?.length || 0) > 0 || (trashedBooks?.length || 0) > 0) && (
                    <span className="bg-[var(--bg-surface)] text-[var(--text-muted)] text-[10px] px-1.5 py-0.5 rounded-full font-mono">
                      {totalTrashCount}
                    </span>
                  )}
                </button>
              </div>
            )}

            <button
              onClick={() => setIsToolsMenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between p-2 rounded-lg text-xs transition cursor-pointer border ${
                isToolsMenuOpen 
                  ? "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-main)] font-semibold" 
                  : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Settings className={`w-3.5 h-3.5 ${isToolsMenuOpen ? "text-indigo-400" : "text-[#777]"}`} />
                <span className="font-medium">Settings & Tools</span>
              </div>
              <div className="flex items-center gap-1.5">
                {totalTrashCount > 0 && !isToolsMenuOpen && (
                  <span className="bg-[var(--bg-surface)] text-[var(--text-muted)] text-[9px] px-1.5 py-0.5 rounded-full font-mono">
                    {totalTrashCount}
                  </span>
                )}
                <ChevronUp className={`w-3.5 h-3.5 text-[#666] transition-transform duration-200 ${isToolsMenuOpen ? "rotate-180" : ""}`} />
              </div>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden relative">
        <section className="flex-1 flex flex-col overflow-y-auto p-4 md:p-6 lg:p-8 border-r border-[var(--border-color)] bg-[var(--bg-app)]">
          
          {/* Top Bar Header */}
          <div className="w-full flex items-center justify-between gap-4 mb-6 pb-2 border-b border-[var(--border-color)]/80">
            <div className="flex items-center gap-2.5">
              {!isLeftSidebarOpen && (
                <button
                  onClick={() => setIsLeftSidebarOpen(true)}
                  className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer border border-[var(--border-color)] shadow-sm"
                  title="Open sidebar (⌘\)"
                >
                  <PanelLeft className="w-4 h-4 text-indigo-400" />
                </button>
              )}

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-color)] text-[11px] font-mono text-[var(--text-muted)]">
                <HardDrive className={`w-3 h-3 ${saveStatus === "saving" ? "text-amber-400 animate-spin" : "text-emerald-400"}`} />
                <span className="hidden sm:inline">{saveStatus === "saving" ? "Saving..." : "Saved to Disk ✓"}</span>
              </div>

              {!isOnline && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/60 border border-rose-800 text-[11px] font-mono text-rose-300">
                  <WifiOff className="w-3 h-3 text-rose-400" />
                  <span className="hidden sm:inline">Offline Mode</span>
                </div>
              )}
            </div>

            {/* Active Workspace Label */}
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-color)] shadow-sm select-none">
              <TabIcon className={`w-3.5 h-3.5 ${activeTabMeta.color}`} />
              <span className="text-xs font-semibold text-[var(--text-main)] tracking-wide">{activeTabMeta.label}</span>
            </div>

            {/* Right Header Buttons */}
            <div className="flex items-center gap-2">
              {nearestExam && (
                <button
                  onClick={() => setIsCountdownDrawerOpen(true)}
                  className={`hidden md:flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer shadow-sm group ${
                    nearestExam.daysRemaining <= 1
                      ? "bg-rose-950/70 border-rose-700/80 text-rose-200 animate-pulse"
                      : nearestExam.daysRemaining <= 5
                      ? "bg-amber-950/60 border-amber-700/70 text-amber-200"
                      : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] hover:border-indigo-500/70"
                  }`}
                >
                  <Flame className={`w-3.5 h-3.5 ${nearestExam.daysRemaining <= 1 ? "text-rose-400" : "text-amber-400"}`} />
                  <span className="font-bold">D-{nearestExam.daysRemaining}</span>
                  <span className="truncate max-w-[120px] text-[var(--text-main)]">{nearestExam.title}</span>
                </button>
              )}

              {/* Notification Center */}
              <div className="relative" ref={notifDropdownRef}>
                <button
                  onClick={() => setIsNotificationCenterOpen((prev) => !prev)}
                  className={`p-1.5 rounded-lg border transition cursor-pointer relative ${
                    isNotificationCenterOpen 
                      ? "bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-main)]" 
                      : "bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] border-[var(--border-color)]"
                  }`}
                  title="Notification Center"
                >
                  <Bell className="w-4 h-4 text-amber-400" />
                  {unreadAlertsCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center animate-pulse">
                      {unreadAlertsCount}
                    </span>
                  )}
                </button>

                {isNotificationCenterOpen && (
                  <div className="absolute right-0 top-10 w-80 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-color)]">
                      <div className="flex items-center gap-2">
                        <Bell className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-xs font-semibold text-[var(--text-main)]">Notifications</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {notifications.length > 0 && (
                          <button
                            onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer font-medium"
                          >
                            Mark read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            onClick={() => setNotifications([])}
                            className="text-[10px] text-[#777] hover:text-rose-400 transition cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto overflow-x-hidden pr-0.5">
                      {notifications.length === 0 ? (
                        <div className="text-center py-6 text-xs text-[#666]">No notifications yet.</div>
                      ) : (
                        notifications.map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-2.5 rounded-xl border text-xs space-y-1 transition ${
                              notif.read ? "bg-[var(--bg-surface)]/60 border-[var(--border-color)] opacity-75 text-[var(--text-muted)]" : "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-main)] font-medium"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[var(--text-main)]">{notif.title}</span>
                              <span className="text-[10px] text-[#777] font-mono">{notif.time}</span>
                            </div>
                            <p className="text-[11px] text-[#AAA] leading-relaxed">{notif.body}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {!isRightSidebarOpen && (
                <button
                  onClick={() => setIsRightSidebarOpen(true)}
                  className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] hover:scale-105 transition cursor-pointer border border-[var(--border-color)] shadow-sm flex items-center justify-center group"
                  title="Open Gemini Assistant (⌘J)"
                >
                  <GeminiIcon className="w-4 h-4 drop-shadow-[0_0_8px_rgba(142,113,255,0.4)] group-hover:scale-110 transition-transform" />
                </button>
              )}
            </div>
          </div>

          {/* Centered Main Workspace Body */}
          <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col">

            {/* TAB 1: ACADEMIC PLANNER */}
            {activeTab === "planner" && (
              <div className="space-y-6 w-full">
                <header className="flex flex-wrap justify-between items-center gap-4 bg-[var(--bg-card)] border border-[var(--border-color)] p-4 rounded-xl shadow-sm">
                  <div className="flex items-center gap-2">
                    <button onClick={() => navigateMonth(-1)} className="p-1.5 rounded-md bg-[var(--bg-card)] hover:bg-[#333] text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer">
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <select
                      value={selectedDate.getMonth()}
                      onChange={(e) => {
                        const next = new Date(selectedDate);
                        next.setMonth(Number(e.target.value));
                        setSelectedDate(next);
                      }}
                      className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-semibold rounded-md px-3 py-1.5 outline-none cursor-pointer"
                    >
                      {MONTH_NAMES.map((m, idx) => (<option key={m} value={idx}>{m}</option>))}
                    </select>

                    <select
                      value={selectedDate.getFullYear()}
                      onChange={(e) => {
                        const next = new Date(selectedDate);
                        next.setFullYear(Number(e.target.value));
                        setSelectedDate(next);
                      }}
                      className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-semibold rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
                    >
                      {availableYears.map((yr) => (<option key={yr} value={yr}>{yr}</option>))}
                    </select>

                    <button onClick={() => navigateMonth(1)} className="p-1.5 rounded-md bg-[var(--bg-card)] hover:bg-[#333] text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer">
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button onClick={() => setSelectedDate(new Date())} className="text-xs px-2.5 py-1.5 rounded-md bg-[var(--bg-card)] text-[var(--text-main)] hover:text-[var(--text-main)] transition font-medium cursor-pointer">
                      Today
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[#333] px-2.5 py-1 rounded-md text-xs">
                      <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="bg-transparent text-[var(--text-main)] text-xs outline-none cursor-pointer">
                        {distinctCourses.map((c) => (<option key={c} value={c} className="bg-[var(--bg-card)] text-[var(--text-main)]">{c === "ALL" ? "All Courses" : c}</option>))}
                      </select>
                    </div>

                    <div className="flex items-center bg-[var(--bg-card)] border border-[#333] rounded-lg p-0.5 text-xs">
                      <button onClick={() => setPlannerLayout("board")} className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${plannerLayout === "board" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"}`}>Week</button>
                      <button onClick={() => setPlannerLayout("month")} className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${plannerLayout === "month" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"}`}>Month</button>
                      <button onClick={() => setPlannerLayout("list")} className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${plannerLayout === "list" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"}`}>All Tasks</button>
                    </div>

                    <button onClick={() => setIsSyllabusOpen(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-medium text-white transition cursor-pointer">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Import Syllabus</span>
                    </button>
                  </div>
                </header>

                {/* Task Add Form */}
                <form onSubmit={handleAddTask} className="flex flex-wrap gap-2.5 p-3.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl w-full shadow-sm">
                  <div className="relative">
                    <input
                      type="text"
                      list="available-courses-list"
                      placeholder="Subject (optional)"
                      value={newCourse}
                      onChange={(e) => setNewCourse(e.target.value)}
                      className="w-36 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] outline-none focus:border-indigo-500 placeholder:text-[var(--text-muted)]"
                    />
                    <datalist id="available-courses-list">
                      {Array.from(new Set([
                        ...folders.map(f => f.name.toUpperCase()),
                        ...tasks.map(t => t.course).filter(c => Boolean(c) && !c.includes("GENERAL"))
                      ])).map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </datalist>
                  </div>
                  <input type="text" placeholder="Assignment or task title..." value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="flex-1 min-w-[200px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] outline-none focus:border-indigo-500" />
                  <select value={newPriority} onChange={(e) => setNewPriority(e.target.value as Priority)} className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-main)] outline-none cursor-pointer">
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                  <input type="date" value={newTaskDate} onChange={(e) => setNewTaskDate(e.target.value)} className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-main)] outline-none cursor-pointer" />
                  <button type="submit" className="flex items-center gap-1.5 bg-white hover:bg-neutral-200 text-black px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Add Task
                  </button>
                </form>

                {/* Week Kanban */}
                {plannerLayout === "board" && (
                  <div className="grid grid-flow-col auto-cols-[minmax(210px,1fr)] xl:auto-cols-[minmax(230px,1fr)] gap-3.5 w-full overflow-x-auto pb-4">
                    {currentWeekDays.map((dayDate) => {
                      const dateStr = toLocalDateString(dayDate);
                      const dayTasks = visibleTasks.filter((t) => t.date === dateStr);
                      const isToday = toLocalDateString(new Date()) === dateStr;

                      return (
                        <div
                          key={dateStr}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => onDropDay(dateStr)}
                          className={`border rounded-xl p-3 flex flex-col min-h-[390px] transition ${
                            isToday ? "bg-[var(--bg-surface)] border-indigo-500/60 shadow-sm ring-2 ring-indigo-500/20" : "bg-[var(--bg-surface)] border-[var(--border-color)]"
                          }`}
                        >
                          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2 mb-3">
                            <div>
                              <span className="text-xs font-semibold block text-[var(--text-main)]">
                                {dayDate.toLocaleDateString("en-US", { weekday: "short" })}
                              </span>
                              <span className="text-[10px] text-[var(--text-muted)]">
                                {dayDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-hover)] text-[var(--text-muted)] border border-[var(--border-color)]">
                              {dayTasks.length}
                            </span>
                          </div>

                          <div className="space-y-2.5 flex-1 overflow-y-auto">
                            {dayTasks.map((task) => {
                              const linkedNotes = pages.filter((p) => (task.linkedNoteIds || []).includes(p.id));

                              return (
                                <div
                                  id={`task-card-${task.id}`}
                                  key={task.id}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    const file = e.dataTransfer.files?.[0];
                                    if (file) handleAttachFileToTask(task.id, file);
                                  }}
                                  className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg p-2.5 space-y-2 transition group shadow-sm"
                                >
                                  <div className="flex items-start gap-2">
                                    <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} className="rounded border-[#444] bg-[#2A2A2A] text-indigo-500 w-3.5 h-3.5 cursor-pointer mt-0.5" />
                                    <span className={`text-xs leading-snug flex-1 ${task.done ? "line-through text-[#666]" : "text-[var(--text-main)]"}`}>{task.title}</span>
                                  </div>

                                  {/* Explicit Linked Lecture Notes Chips */}
                                  {linkedNotes.length > 0 && (
                                    <div className="space-y-1 pt-0.5">
                                      {linkedNotes.map((note) => {
                                        const noteSwatch = getSwatch(note.color);

                                        return (
                                          <button
                                            key={note.id}
                                            onClick={() => handleJumpToPage(note.id)}
                                            className="w-full flex items-center justify-between gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-[10px] px-2 py-0.5 rounded text-left transition cursor-pointer truncate"
                                          >
                                            <div className="flex items-center gap-1.5 truncate">
                                              <span className={`w-1.5 h-1.5 rounded-full ${noteSwatch.bg} shrink-0`} />
                                              <span className="truncate">{note.title}</span>
                                            </div>
                                            <ExternalLink className="w-2.5 h-2.5 shrink-0 text-[var(--text-muted)]" />
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Attached Rubric / PDF files */}
                                  {task.attachments && task.attachments.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {task.attachments.map((att, idx) => (
                                        <div key={idx} className="flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] text-[9px] px-1.5 py-0.5 rounded truncate max-w-full" title={att.name}>
                                          <Paperclip className="w-2.5 h-2.5 shrink-0" />
                                          <span className="truncate">{att.name}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {/* Task Actions Footer */}
                                  <div className="pt-1.5 border-t border-[var(--border-color)] space-y-1.5">
                                    <div className="flex items-start justify-between gap-1.5">
                                      <div className="flex-1 min-w-0">
                                        {task.course && task.course.trim().toUpperCase() !== "GENERAL" ? (
                                          <span 
                                            className="inline-block text-[9.5px] leading-snug bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 px-1.5 py-0.5 rounded font-mono font-medium break-words whitespace-normal"
                                            title={task.course}
                                          >
                                            {task.course}
                                          </span>
                                        ) : null}
                                      </div>
                                      
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveTaskMenuId(prev => prev === task.id ? null : task.id);
                                        }}
                                        className={`p-1 rounded-md shrink-0 transition cursor-pointer ${activeTaskMenuId === task.id ? "bg-[var(--bg-surface-hover)] text-[var(--text-main)]" : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"}`}
                                        title="Task Options"
                                      >
                                        <MoreVertical className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    {/* Action drawer embedded cleanly inside the card without clipping */}
                                    {activeTaskMenuId === task.id && (
                                      <div 
                                        className="mt-2 pt-2 border-t border-dashed border-[var(--border-color)] space-y-1.5"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="flex items-center justify-around gap-1 bg-[var(--bg-surface)] p-1.5 rounded-lg text-xs">
                                          <button
                                            onClick={() => { setActiveTaskMenuId(null); setLinkingTask(task); }}
                                            className="p-1.5 rounded hover:bg-[var(--bg-card)] text-indigo-600 dark:text-indigo-400 transition cursor-pointer"
                                            title="Link Lecture Notes"
                                          >
                                            <Link2 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={() => { setActiveTaskMenuId(null); handleCreateNoteForTask(task); }}
                                            className="p-1.5 rounded hover:bg-[var(--bg-card)] text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                                            title="Create New Note for Task"
                                          >
                                            <FilePlus className="w-3.5 h-3.5" />
                                          </button>
                                          <label className="p-1.5 rounded hover:bg-[var(--bg-card)] text-sky-600 dark:text-sky-400 transition cursor-pointer" title="Attach PDF / Rubric">
                                            <Paperclip className="w-3.5 h-3.5" />
                                            <input
                                              type="file"
                                              className="hidden"
                                              onChange={(e) => {
                                                setActiveTaskMenuId(null);
                                                const file = e.target.files?.[0];
                                                if (file) handleAttachFileToTask(task.id, file);
                                              }}
                                            />
                                          </label>
                                          <button
                                            onClick={() => { setActiveTaskMenuId(null); handleDeleteTask(task.id); }}
                                            className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition cursor-pointer"
                                            title="Delete Task"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>

                                        <div className="pt-1.5 flex items-center justify-between gap-1.5 text-[10px] px-1 border-t border-[var(--border-color)]">
                                          <span className="text-[var(--text-muted)] text-[10px] font-medium shrink-0">Subject:</span>
                                          <input
                                            type="text"
                                            list={`sub-list-${task.id}`}
                                            placeholder="None (click or type)"
                                            value={task.course === "GENERAL" ? "" : (task.course || "")}
                                            onChange={(e) => {
                                              const val = e.target.value.toUpperCase();
                                              setTasks(prev => prev.map(t => t.id === task.id ? { ...t, course: val } : t));
                                            }}
                                            className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded px-2 py-0.5 text-[10px] text-[var(--text-main)] outline-none focus:border-indigo-500"
                                          />
                                          <datalist id={`sub-list-${task.id}`}>
                                            {Array.from(new Set(folders.map(f => f.name.toUpperCase()))).map(subj => (
                                              <option key={subj} value={subj} />
                                            ))}
                                          </datalist>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Month View */}
                {plannerLayout === "month" && (
                  <div className="border border-[var(--border-color)] rounded-xl overflow-hidden bg-[#1B1B1B] w-full shadow-md">
                    <div className="grid grid-cols-7 border-b border-[var(--border-color)] text-center text-xs font-semibold text-[#888] py-2.5 bg-[var(--bg-card)]">
                      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (<div key={d}>{d}</div>))}
                    </div>
                    <div className="grid grid-cols-7">
                      {monthGridDays.map((d, idx) => {
                        const dStr = toLocalDateString(d);
                        const dayTasks = visibleTasks.filter((t) => t.date === dStr);
                        const isSelectedMonth = d.getMonth() === selectedDate.getMonth();
                        const isToday = toLocalDateString(new Date()) === dStr;

                        return (
                          <div
                            key={idx}
                            onClick={() => { setSelectedDate(d); setNewTaskDate(dStr); }}
                            className={`min-h-[110px] p-2.5 border-b border-r border-[var(--border-color)] transition flex flex-col justify-between hover:bg-[var(--bg-card)] cursor-pointer ${
                              !isSelectedMonth ? "bg-[var(--bg-card)] opacity-35" : "bg-[#1B1B1B]"
                            } ${isToday ? "ring-1 ring-inset ring-indigo-500/80 bg-[#1D1D24]" : ""}`}
                          >
                            <span className={`text-xs font-mono px-1.5 py-0.5 rounded w-max ${isToday ? "bg-indigo-600 text-white font-bold" : "text-[var(--text-main)]"}`}>{d.getDate()}</span>
                            <div className="space-y-1">
                              {dayTasks.slice(0, 3).map((t) => (
                                <div key={t.id} className="truncate text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-color)] truncate">{t.title}</div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* All Tasks List */}
                {plannerLayout === "list" && (
                  <div className="space-y-2.5 w-full">
                    {visibleTasks.length === 0 ? (
                      <div className="text-center py-12 text-xs text-[#666] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl">
                        No tasks found. Add a task above to populate your workspace!
                      </div>
                    ) : (
                      visibleTasks.map((task) => {
                        const linkedNotes = pages.filter((p) => (task.linkedNoteIds || []).includes(p.id));

                        return (
                          <div key={task.id} className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-color)] transition w-full shadow-sm">
                            <div className="flex items-center gap-3.5">
                              <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} className="rounded border-[#444] bg-[#2A2A2A] text-indigo-500 w-4 h-4 cursor-pointer" />
                              <div>
                                <span className={`text-sm ${task.done ? "line-through text-[#666]" : "text-[var(--text-main)]"}`}>{task.title}</span>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] bg-[#2E2836] text-purple-300 px-1.5 py-0.5 rounded font-mono font-medium">{task.course}</span>
                                  <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded border ${priorityColor(task.priority)}`}>{task.priority}</span>
                                  <span className="text-[10px] text-[#888] font-mono">{task.date}</span>

                                  {linkedNotes.length > 0 && (
                                    <span className="flex items-center gap-1 text-[10px] text-indigo-400 font-mono">
                                      <FileText className="w-2.5 h-2.5" />
                                      <span>{linkedNotes.length} notes linked</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setLinkingTask(task)}
                                className="text-[#777] hover:text-indigo-400 p-1.5 cursor-pointer"
                                title="Connect Notes"
                              >
                                <Link2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleCreateNoteForTask(task)}
                                className="text-[#777] hover:text-emerald-400 p-1.5 cursor-pointer"
                                title="Create note for this task"
                              >
                                <FilePlus className="w-4 h-4" />
                              </button>
                              <button onClick={() => handleDeleteTask(task.id)} className="text-[#666] hover:text-red-400 p-1.5 transition cursor-pointer">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: NOTEBOOK PAGES */}
            {activeTab === "notes" && (
              <div className="flex flex-col h-full w-full space-y-4">
                <header className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-[#888]">DOCUMENT</span>

                    {/* Move to Folder Dropdown */}
                    <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] px-2.5 py-1 rounded-lg text-xs text-[var(--text-main)] shadow-sm">
                      <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="text-[11px] text-[#777]">Folder:</span>
                      <select
                        value={activePage?.folderId || ""}
                        onChange={(e) => handleMovePageToFolder(activePage.id, e.target.value || undefined)}
                        className="bg-transparent text-[var(--text-main)] text-xs outline-none cursor-pointer max-w-[130px] truncate"
                      >
                        <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">Root (No Folder)</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">{f.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Change Note Color Button */}
                    <button
                      onClick={() => setColorPickerTarget({ id: activePage.id, type: "page" })}
                      className="flex items-center gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] px-2.5 py-1 rounded-lg text-xs text-[var(--text-main)] transition cursor-pointer shadow-sm"
                      title="Change Note Color"
                    >
                      <Palette className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="text-[11px] text-[var(--text-main)]">Color</span>
                      <span className={`w-2 h-2 rounded-full ${getSwatch(activePage?.color).bg} ml-0.5`} />
                    </button>

                    {/* Link Active Note to an Academic Task */}
                    <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] px-2.5 py-1 rounded-lg text-xs text-[var(--text-main)] shadow-sm">
                      <Link2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="text-[11px] text-[#777]">Task:</span>
                      <select
                        value={activePage?.linkedTaskId || ""}
                        onChange={(e) => handleAssignActiveNoteToTask(e.target.value)}
                        className="bg-transparent text-[var(--text-main)] text-xs outline-none cursor-pointer max-w-[140px] truncate"
                      >
                        <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">None (Unlinked)</option>
                        {tasks.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                            [{t.course}] {t.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleGenerateFlashcardsFromNote}
                      disabled={generatingDeck}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      {generatingDeck ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
                      <span>Generate Flashcard Deck</span>
                    </button>

                    <button
                      onClick={handleExportMarkdown}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] transition cursor-pointer shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Export .md</span>
                    </button>
                  </div>
                </header>

                <div className="flex items-center gap-2 border-b border-transparent focus-within:border-[var(--border-color)] pb-1">
                  <span className={`w-3 h-3 rounded-full ${getSwatch(activePage?.color).bg} shrink-0`} />
                  <input
                    type="text"
                    value={activePage?.title || ""}
                    onChange={(e) => handleUpdatePageTitle(e.target.value)}
                    placeholder="Untitled Page"
                    className="w-full bg-transparent text-2xl font-bold text-[var(--text-main)] outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-2 pb-2 border-b border-[var(--border-color)]">
                  <button
                    onClick={() => handleSendChatMessage("Summarize the top key takeaways and core formulas from this lecture note.")}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
                  >
                    <ListChecks className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Key Takeaways</span>
                  </button>
                  <button
                    onClick={() => handleSendChatMessage("Generate a 5-question active recall test with answers based strictly on this note.")}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Active Recall Quiz</span>
                  </button>
                  <button
                    onClick={() => handleSendChatMessage("Explain the most complicated concept in this note using an everyday analogy (Feynman Technique).")}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Explain Like I'm 5</span>
                  </button>
                </div>

                <div className="flex-1 mt-1">
                  {loaded && activePage && (
                    <LectureWorkspace key={activePage?.id} noteId={activePage?.id}>
<BlockNoteEditor
                      ref={editorRef}
                      key={activePage.id}
                      initialContentJson={activePage.jsonContent || undefined}
                      initialMarkdown={activePage.markdown || undefined}
                      onChangeDoc={handleDocChange}
                    />
</LectureWorkspace>
                  )}
                </div>
              </div>
            )}

        {activeTab === "timetable" && (
          <div className="flex-1 h-full overflow-hidden">
            <TimetableView
            classes={scheduleClasses}
            onAddSession={(newSession) => {
              const updated = [...scheduleClasses, newSession];
              setScheduleClasses(updated);
              localStorage.setItem("uni_planner_classes", JSON.stringify(updated));
              syncExamsFromCalendar(updated);
            }}
            onDeleteSession={(target: any) => {
              if (!target) return;

              // 1. Directly add to trashedSessions and persist
              const sessionToTrash = typeof target === "object" ? target : scheduleClasses.find(c => c.id === target);
              if (sessionToTrash) {
                setTrashedSessions((prevTrash) => {
                  const updatedTrash = [sessionToTrash, ...prevTrash];
                  localStorage.setItem("uni_planner_trashed_sessions", JSON.stringify(updatedTrash));
                  return updatedTrash;
                });
              }

              // 2. Remove from active timetable classes
              const targetId = typeof target === "string" ? target : target?.id;
              const targetName = typeof target === "object" ? ((target.title || target.course || "").trim().toLowerCase()) : "";
              const targetDate = typeof target === "object" ? target.dateStr : "";
              const targetStart = typeof target === "object" ? target.startTime : "";

              setScheduleClasses((prev) => {
                const updated = prev.filter((c) => {
                  if (targetId && c.id && c.id === targetId) return false;
                  if (targetName && targetDate && targetStart) {
                    const cName = (c.title || c.course || "").trim().toLowerCase();
                    if (cName === targetName && c.dateStr === targetDate && c.startTime === targetStart) {
                      return false;
                    }
                  }
                  if (typeof target === "string" && (c.id === target || (c.course + "_" + c.dateStr + "_" + c.startTime) === target)) {
                    return false;
                  }
                  return true;
                });
                localStorage.setItem("uni_planner_classes", JSON.stringify(updated));
                if (typeof syncExamsFromCalendar === "function") {
                  syncExamsFromCalendar(updated);
                }
                return updated;
              });
            }}
              onOpenSyncModal={() => setIsSyncModalOpen(true)}
              onOpenLectureNote={handleOpenLectureNote}
              onOpenBooks={handleOpenBooks}
            />
          </div>
        )}

        {activeTab === "coursebooks" && (
          <div className="flex-1 h-full overflow-hidden">
            <CourseBooksView
              courses={Array.from(
                new Set(
                  scheduleClasses
                    .map((c) => {
                      const candidate = (c.title || c.course || "").trim();
                      // If title has a full description or courseCode, prioritize it cleanly
                      return candidate;
                    })
                    .filter(Boolean)
                )
              )}
              initialSubject={selectedBookSubject}
            />
          </div>
        )}

        <MoodleSyncModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          onImportSuccess={handleImportSchedule}
        />

            {/* TAB 3: EXAM READINESS COCKPIT */}
            {activeTab === "grades" && (
              <div className="space-y-6 w-full pb-10">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold text-[var(--text-main)] flex items-center gap-2.5">
                      <GraduationCap className="w-6 h-6 text-amber-400" />
                      Exam Preparation & Readiness Cockpit
                    </h1>
                    <p className="text-xs text-[#888] mt-1">
                      Track upcoming countdowns, measure personal confidence levels, and master review topic checklists.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const count = syncExamsFromCalendar();
                        if (count > 0) {
                          triggerInAppNotification("Exams Synced", `${count} exam(s) imported from calendar.`, "exam");
                        } else {
                          triggerInAppNotification("Calendar Up to Date", "No new exams found in timetable.", "info");
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 bg-[var(--bg-card)] hover:bg-[#303030] text-[var(--text-main)] font-medium text-xs rounded-lg border border-[var(--border-color)] transition"
                      title="Scan imported .ics timetable for exam sessions"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                      <span>Sync Calendar</span>
                    </button>
                    <button
                      onClick={() => {
                        const newId = "exam-" + Date.now();
                      const newExam: ExamReadinessCourse = {
                        id: newId,
                        courseCode: "NEW COURSE",
                        title: "New Subject Exam",
                        examDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
                        confidence: 3,
                        topics: [
                          { id: "top-" + Date.now(), name: "First Review Chapter", completed: false }
                        ]
                      };
                      setExamReadiness([...examReadiness, newExam]);
                    }}
                    className="flex items-center gap-2 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs rounded-lg transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Exam Target</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(() => {
                    const totalExams = examReadiness.length;
                    const allTopics = examReadiness.flatMap(e => e.topics);
                    const completedTopics = allTopics.filter(t => t.completed).length;
                    const overallPercent = allTopics.length > 0 ? Math.round((completedTopics / allTopics.length) * 100) : 0;
                    const avgConf = totalExams > 0 ? (examReadiness.reduce((sum, e) => sum + e.confidence, 0) / totalExams).toFixed(1) : "0";

                    return (
                      <>
                        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                          <span className="text-xs text-[#888] uppercase font-mono">Enrolled Targets</span>
                          <div className="text-2xl font-bold text-amber-400 font-mono">{totalExams} Exams</div>
                          <span className="text-[11px] text-[#666]">Active revision modules</span>
                        </div>
                        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                          <span className="text-xs text-[#888] uppercase font-mono">Topics Mastered</span>
                          <div className="text-2xl font-bold text-emerald-400 font-mono">{completedTopics} / {allTopics.length} ({overallPercent}%)</div>
                          <span className="text-[11px] text-[#666]">Across all revision checklists</span>
                        </div>
                        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                          <span className="text-xs text-[#888] uppercase font-mono">Average Confidence</span>
                          <div className="text-2xl font-bold text-indigo-400 font-mono">★ {avgConf} / 5.0</div>
                          <span className="text-[11px] text-[#666]">Self-assessed preparedness</span>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="space-y-5">
                  {examReadiness.map((exam) => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const examDateObj = new Date(exam.examDate + "T00:00:00");
                    const diffTime = examDateObj.getTime() - today.getTime();
                    const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    const totalCount = exam.topics.length;
                    const finishedCount = exam.topics.filter(t => t.completed).length;
                    const pct = totalCount > 0 ? Math.round((finishedCount / totalCount) * 100) : 0;

                    const readinessBadge =
                      exam.confidence >= 4
                        ? { label: "Exam Ready", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" }
                        : exam.confidence === 3
                        ? { label: "In Progress", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" }
                        : { label: "Needs Urgent Work", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };

                    return (
                      <div key={exam.id} className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-5 space-y-5 shadow-sm transition hover:border-[var(--border-color)]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <input
                                type="text"
                                value={exam.courseCode}
                                onChange={(e) => {
                                  const val = e.target.value.toUpperCase();
                                  setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, courseCode: val } : x));
                                }}
                                className="bg-[var(--bg-card)] border border-[#333] rounded px-2.5 py-1 text-sm font-bold text-amber-400 w-28 outline-none"
                              />
                              <input
                                type="text"
                                value={exam.title}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, title: val } : x));
                                }}
                                className="bg-transparent hover:bg-[var(--bg-card)] focus:bg-[var(--bg-card)] border border-transparent focus:border-[#333] rounded px-2 py-1 text-sm font-semibold text-[var(--text-main)] outline-none"
                              />
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${readinessBadge.color}`}>
                                {readinessBadge.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-[#888] pt-1">
                              <span className="flex items-center gap-1.5 font-mono">
                                <Hourglass className="w-3.5 h-3.5 text-amber-400" />
                                {daysRemaining > 0 ? (
                                  <span className="text-amber-400 font-semibold">{daysRemaining} days left</span>
                                ) : daysRemaining === 0 ? (
                                  <span className="text-rose-400 font-bold">Exam is TODAY!</span>
                                ) : (
                                  <span className="text-[var(--text-muted)]">Passed ({Math.abs(daysRemaining)} days ago)</span>
                                )}
                              </span>
                              <span>•</span>
                              <input
                                type="date"
                                value={exam.examDate}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, examDate: val } : x));
                                }}
                                className="bg-[var(--bg-card)] border border-[#333] rounded px-2 py-0.5 text-xs text-[var(--text-main)] outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="flex flex-col items-end gap-1">
                              <span className="text-[10px] text-[#777] uppercase font-mono">Readiness Rating</span>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((starVal) => (
                                  <button
                                    key={starVal}
                                    onClick={() => {
                                      setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, confidence: starVal } : x));
                                    }}
                                    className="p-0.5 hover:scale-110 transition"
                                  >
                                    <Star
                                      className={`w-4 h-4 ${
                                        starVal <= exam.confidence ? "text-amber-400 fill-amber-400" : "text-[#444]"
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                setExamReadiness(examReadiness.filter(x => x.id !== exam.id));
                                setTrashedExams(prev => [...prev, exam]);
                                triggerInAppNotification("Moved to Trash", `"${exam.title}" sent to trash bin.`, "info");
                              }}
                              className="text-[#666] hover:text-rose-400 p-1.5 transition"
                              title="Move Exam to Trash"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#888] font-mono">Checklist Coverage: {finishedCount}/{totalCount} Topics</span>
                            <span className="text-[var(--text-main)] font-mono font-bold">{pct}%</span>
                          </div>
                          <div className="w-full h-2 bg-[var(--bg-card)] rounded-full overflow-hidden border border-[var(--border-color)]">
                            <div
                              className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Topics Checklist */}
                        <div className="space-y-2">
                          <span className="text-[11px] font-semibold text-[#888] uppercase tracking-wider block">
                            Key Review Chapters & Exam Topics
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {exam.topics.map((topic) => (
                              <div
                                key={topic.id}
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition ${
                                  topic.completed ? "bg-[#1B221B] border-emerald-900/40 text-[var(--text-main)]" : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)]"
                                }`}
                              >
                                <button
                                  onClick={() => {
                                    setExamReadiness(examReadiness.map(x => {
                                      if (x.id !== exam.id) return x;
                                      return {
                                        ...x,
                                        topics: x.topics.map(t => t.id === topic.id ? { ...t, completed: !t.completed } : t)
                                      };
                                    }));
                                  }}
                                  className="flex items-center gap-2.5 flex-1 text-left"
                                >
                                  <div className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                                    topic.completed ? "bg-emerald-500 border-emerald-500 text-black" : "border-[#444] hover:border-[#666]"
                                  }`}>
                                    {topic.completed && <Check className="w-3 h-3 stroke-[3]" />}
                                  </div>
                                  <span className={topic.completed ? "line-through text-[var(--text-muted)]" : ""}>
                                    {topic.name}
                                  </span>
                                </button>
                                <button
                                  onClick={() => {
                                    setExamReadiness(examReadiness.map(x => {
                                      if (x.id !== exam.id) return x;
                                      return {
                                        ...x,
                                        topics: x.topics.filter(t => t.id !== topic.id)
                                      };
                                    }));
                                  }}
                                  className="text-[#555] hover:text-rose-400 p-1 transition"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {/* Add New Topic Input */}
                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              placeholder="Add chapter, theorem, or question to study..."
                              value={newTopicText[exam.id] || ""}
                              onChange={(e) => setNewTopicText({ ...newTopicText, [exam.id]: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && (newTopicText[exam.id] || "").trim()) {
                                  const text = newTopicText[exam.id].trim();
                                  setExamReadiness(examReadiness.map(x => {
                                    if (x.id !== exam.id) return x;
                                    return {
                                      ...x,
                                      topics: [...x.topics, { id: "top-" + Date.now(), name: text, completed: false }]
                                    };
                                  }));
                                  setNewTopicText({ ...newTopicText, [exam.id]: "" });
                                }
                              }}
                              className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[#666] outline-none focus:border-amber-500/60"
                            />
                            <button
                              onClick={() => {
                                const text = (newTopicText[exam.id] || "").trim();
                                if (!text) return;
                                setExamReadiness(examReadiness.map(x => {
                                  if (x.id !== exam.id) return x;
                                  return {
                                    ...x,
                                    topics: [...x.topics, { id: "top-" + Date.now(), name: text, completed: false }]
                                  };
                                }));
                                setNewTopicText({ ...newTopicText, [exam.id]: "" });
                              }}
                              className="px-3 py-1.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-xs rounded-lg font-medium transition cursor-pointer shadow-sm"
                            >
                              Add Topic
                            </button>
                            {/* Exact Linked Folder Action */}
                            {exam.linkedFolderId && folders.some(f => f.id === exam.linkedFolderId) ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    const folderId = exam.linkedFolderId!;
                                    const firstPage = pages.find(p => p.folderId === folderId);
                                    if (firstPage) {
                                      setActivePageId(firstPage.id);
                                    }
                                    setActiveTab("notes");
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1B2234] hover:bg-[var(--bg-card)] text-indigo-300 border border-indigo-500/40 text-xs rounded-lg font-medium transition shadow-sm"
                                  title="Open course folder in notes"
                                >
                                  <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                  <span className="truncate max-w-[140px] font-medium">
                                    {folders.find(f => f.id === exam.linkedFolderId)?.name || "Course Folder"}
                                  </span>
                                </button>
                                <button
                                  onClick={() => setLinkingExam(exam)}
                                  className="p-1.5 text-[#777] hover:text-[var(--text-main)] rounded hover:bg-[var(--bg-card)] transition"
                                  title="Change linked folder"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setLinkingExam(exam)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] border border-[var(--border-color)] text-xs rounded-lg font-medium transition"
                                title="Connect this exam to its subject notes folder"
                              >
                                <Folder className="w-3.5 h-3.5 text-indigo-400" />
                                <span>Link Folder</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: STUDY ANALYTICS DASHBOARD */}
            {activeTab === "analytics" && (
              <div className="space-y-6 w-full">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--text-main)]">Study Session & Focus Analytics</h1>
                  <p className="text-xs text-[#888]">Visual tracking of focused study hours per course logged via Pomodoro.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                    <span className="text-xs text-[#888] uppercase font-mono">Total Study Time</span>
                    <div className="text-2xl font-bold text-indigo-400 font-mono">{analyticsData.totalHours} hrs</div>
                    <span className="text-[11px] text-[#666]">Across all recorded sessions</span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                    <span className="text-xs text-[#888] uppercase font-mono">Focus Blocks Completed</span>
                    <div className="text-2xl font-bold text-emerald-400 font-mono">{analyticsData.totalBlocks} blocks</div>
                    <span className="text-[11px] text-[#666]">25-minute Pomodoro sprints</span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                    <span className="text-xs text-[#888] uppercase font-mono">Study Consistency</span>
                    <div className="text-2xl font-bold text-amber-400 font-mono">🔥 {analyticsData.streakDays} Days</div>
                    <span className="text-[11px] text-[#666]">Active learning days logged</span>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4 shadow-sm">
                  <h3 className="text-sm font-semibold text-[var(--text-main)]">Hours Dedicated Per Course</h3>
                  {analyticsData.courseBreakdown.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[#666]">No focus blocks logged yet. Select a course in the left sidebar and complete a 25m sprint!</div>
                  ) : (
                    <div className="space-y-3">
                      {analyticsData.courseBreakdown.map((item) => (
                        <div key={item.course} className="space-y-1.5">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-mono font-bold text-purple-300">{item.course}</span>
                            <span className="font-mono text-[var(--text-main)]">{item.hours} hrs ({item.minutes}m)</span>
                          </div>
                          <div className="w-full bg-[var(--bg-card)] h-2 rounded-full overflow-hidden border border-[var(--border-color)]">
                            <div
                              className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, (item.minutes / Math.max(1, Number(analyticsData.totalHours) * 60)) * 100)}%`
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: TasksS PRIMARY DASHBOARD */}
            {activeTab === "todos" && (
              <div className="space-y-6 w-full">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
                  <div>
                    <h1 className="text-2xl font-bold text-[var(--text-main)]">Tasks List</h1>
                    <p className="text-xs text-[#888]">Quick action items, errands, and micro-tasks for your day.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {quickTodos.some((t) => t.done) && (
                      <button
                        onClick={handleClearCompletedTodos}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] hover:bg-[#2C2C30] border border-[var(--border-color)] text-xs text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer"
                      >
                        Clear Completed
                      </button>
                    )}





                  </div>
                </div>

                {/* Quick Add Form */}
                <form onSubmit={handleAddQuickTodo} className="flex gap-2 p-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-sm">
                  <input
                    type="text"
                    placeholder="What do you need to do today? (e.g. Email professor, print assignment rubric...)"
                    value={newTodoInput}
                    onChange={(e) => setNewTodoInput(e.target.value)}
                    className="flex-1 bg-[var(--bg-card)] border border-[#333] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-teal-500"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-[var(--text-main)] px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer shadow-md"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </form>

                {/* Filter and Progress Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface)] border border-[var(--border-color)] p-3 rounded-xl shadow-sm">
                  <div className="flex items-center gap-1 bg-[var(--bg-card)] p-1 rounded-lg border border-[var(--border-color)] text-xs">
                    <button
                      onClick={() => setTodoFilter("all")}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "all" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
                    >
                      All ({quickTodos.length})
                    </button>
                    <button
                      onClick={() => setTodoFilter("active")}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "active" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
                    >
                      Active ({incompleteTodosCount})
                    </button>
                    <button
                      onClick={() => setTodoFilter("completed")}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "completed" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
                    >
                      Completed ({quickTodos.filter(t => t.done).length})
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
                    <span>
                      {quickTodos.length > 0
                        ? `${Math.round(((quickTodos.length - incompleteTodosCount) / quickTodos.length) * 100)}% Complete`
                        : "0% Complete"}
                    </span>
                    <div className="w-24 bg-[var(--bg-card)] h-2 rounded-full overflow-hidden border border-[var(--border-color)]">
                      <div
                        className="bg-teal-500 h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${quickTodos.length > 0 ? ((quickTodos.length - incompleteTodosCount) / quickTodos.length) * 100 : 0}%`
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* To-Do Items List */}
                <div className="space-y-2">
                  {filteredQuickTodos.length === 0 ? (
                    <div className="text-center py-16 text-xs text-[#666] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl">
                      {todoFilter === "completed"
                        ? "No completed tasks yet."
                        : "No tasks right now. Add one above to get started!"}
                    </div>
                  ) : (
                    filteredQuickTodos.map((todo) => (
                      <div
                        key={todo.id}
                        className={`group flex items-center justify-between p-3.5 rounded-xl border text-xs transition ${
                          todo.done
                            ? "bg-[var(--bg-card)] border-[var(--border-color)] opacity-60"
                            : "bg-[var(--bg-card)] border-[var(--border-color)] hover:border-[var(--border-color)] text-[var(--text-main)] shadow-sm"
                        }`}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0 pr-2">
                          <input
                            type="checkbox"
                            checked={todo.done}
                            onChange={() => handleToggleQuickTodo(todo.id)}
                            className="rounded border-[#444] bg-[#2A2A2A] text-teal-500 w-4 h-4 cursor-pointer"
                          />
                          <span className={`text-sm break-all ${todo.done ? "line-through text-[#666]" : "text-[var(--text-main)]"}`}>
                            {todo.text}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handlePromoteTodoToPlanner(todo)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--bg-card)] hover:bg-[#323238] border border-[var(--border-color)] text-emerald-400 text-[11px] transition cursor-pointer"
                            title="Schedule on Academic Planner"
                          >
                            <Calendar className="w-3 h-3" />
                            <span className="hidden sm:inline">Add to Planner</span>
                          </button>
                          <button
                            onClick={() => handleDeleteQuickTodo(todo.id)}
                            className="p-1.5 text-[#666] hover:text-rose-400 transition cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}



                </div>
              </div>
            )}
          </div>
        </section>

        {/* Gemini Tutor Right Sidebar */}
        {isRightSidebarOpen && (
          <section className="w-80 bg-[var(--bg-surface)] border-l border-[var(--border-color)] flex flex-col justify-between p-4 shrink-0 transition-all duration-200">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <GeminiIcon className="w-4 h-4 drop-shadow-[0_0_6px_rgba(142,113,255,0.4)]" />
                <h2 className="text-sm font-semibold bg-gradient-to-r from-[#4E95FF] via-[#8F71FF] to-[#FF75C3] bg-clip-text text-transparent font-medium">
                  Gemini Tutor
                </h2>
              </div>
              <button 
                onClick={() => setIsRightSidebarOpen(false)} 
                className="p-1 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                title="Collapse assistant (⌘J)"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-3 space-y-3 pr-1 text-xs leading-relaxed">
              {chatMessages.length === 0 ? (
                <div className="text-center text-[var(--text-muted)] pt-12 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center mx-auto shadow-inner text-[var(--text-main)]">
                    <GeminiIcon className="w-6 h-6" />
                  </div>
                  <p className="max-w-[200px] mx-auto text-[var(--text-muted)]">Ask questions about your syllabus, exam plans, or lecture notes.</p>
                </div>
              ) : (
                chatMessages.map((msg, i) => (
                  <div key={i} className={`p-3 rounded-xl border leading-relaxed whitespace-pre-wrap ${msg.role === "user" ? "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] ml-4" : "bg-[var(--bg-card)]/60 border-[var(--border-color)] text-[var(--text-main)] mr-2"}`}>
                    <div className="flex items-center gap-1.5 mb-1 text-[10px] font-mono text-[var(--text-muted)]">
                      {msg.role === "user" ? <User className="w-3 h-3" /> : <GeminiIcon className="w-3 h-3" />}
                      <span>{msg.role === "user" ? "You" : "Gemini"}</span>
                    </div>
                    {msg.text}
                  </div>
                ))
              )}
              {loadingAi && (
                <div className="flex items-center gap-2 text-indigo-500 dark:text-indigo-400 text-xs italic pl-1">
                  <GeminiIcon className="w-3.5 h-3.5 animate-spin" />
                  <span>Gemini is thinking...</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            <div className="relative">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                placeholder="Ask Gemini a question..."
                className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-md py-2 pl-3 pr-8 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] outline-none focus:border-indigo-500"
              />
              <button onClick={() => handleSendChatMessage()} className="absolute right-2 top-2 text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer">
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* Floating Top-Right Notification Banner */}
        {activeBanner && (
          <div className="absolute top-6 right-6 z-50 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-card)] border border-amber-500/50 shadow-2xl min-w-[300px] max-w-sm backdrop-blur-md">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 shrink-0 mt-0.5"><Bell className="w-4 h-4" /></div>
              <div className="flex-1 pr-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-main)]">{activeBanner.title}</span>
                  <span className="text-[10px] text-[#777] font-mono">{activeBanner.time}</span>
                </div>
                <p className="text-[11px] text-[#AAA] mt-0.5 leading-snug">{activeBanner.body}</p>
              </div>
              <button onClick={() => setActiveBanner(null)} className="text-[#666] hover:text-[var(--text-main)] transition cursor-pointer p-0.5"><X className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        )}
      </main>

      {/* DEDICATED IN-APP FOLDER MODAL */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveFolderModal}
            className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-indigo-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">
                  {folderModalMode === "create" ? "Create New Folder" : "Edit Folder"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFolderModalOpen(false)}
                className="text-[#777] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-[#888] block mb-1">FOLDER NAME</label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Physics 101, Data Structures..."
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  className="w-full bg-[var(--bg-card)] border border-[#333] rounded-xl px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-[#888] block mb-2">FOLDER COLOR BADGE</label>
                <div className="grid grid-cols-7 gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      type="button"
                      key={swatch.name}
                      onClick={() => setFolderColorInput(swatch.name)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition cursor-pointer ${
                        folderColorInput === swatch.name
                          ? "border-white bg-[#2B2B33]"
                          : "border-transparent hover:bg-[var(--bg-card)]"
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full ${swatch.bg}`} />
                      <span className="text-[9px] text-[var(--text-muted)] capitalize">{swatch.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setIsFolderModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shadow-md"
              >
                {folderModalMode === "create" ? "Create Folder" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QUICK COLOR PICKER POPUP */}
      {colorPickerTarget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div ref={colorPickerRef} className="bg-[var(--bg-card)] border border-[#333] rounded-2xl p-4 shadow-2xl space-y-3 w-64 animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2 text-xs font-semibold text-[var(--text-main)]">
              <span>Choose Color Badge</span>
              <button onClick={() => setColorPickerTarget(null)} className="text-[#777] hover:text-[var(--text-main)] cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.name}
                  onClick={() => handleChangeColor(colorPickerTarget.id, colorPickerTarget.type, swatch.name)}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-[#2A2A30] transition cursor-pointer"
                >
                  <span className={`w-5 h-5 rounded-full ${swatch.bg} shadow-md`} />
                  <span className="text-[10px] text-[var(--text-main)] font-mono capitalize">{swatch.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

{/* TRASH MANAGEMENT MODAL */}
      {isTrashOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-[var(--text-muted)]" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Trash ({totalTrashCount})</h3>
              </div>
              <div className="flex items-center gap-2">
                {totalTrashCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log("[Trash] Empty button clicked!");
                      handleEmptyAllTrash();
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Empty Trash</span>
                  </button>
                )}
                <button onClick={() => setIsTrashOpen(false)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto overflow-x-hidden pr-0.5">
              {totalTrashCount === 0 ? (
                <div className="text-center py-8 text-xs text-[#555]">Trash is empty.</div>
              ) : (
                <>
                  {trashedFolders.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                          <Folder className="w-3.5 h-3.5" />
                          <span>Folders</span>
                        </div>
                        <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded-full font-mono">
                          {trashedFolders.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedFolders.map((folder) => {
                          const noteCount = trashedPages.filter((p) => p.folderId === folder.id).length;
                          const swatch = getSwatch(folder.color);

                          return (
                            <div key={folder.id} className="flex items-center justify-between p-2.5 bg-[#1F1F24] border border-[#2E2E35] rounded-xl text-xs hover:border-[#3E3E48] transition">
                              <div className="flex items-center gap-2.5 truncate">
                                <span className={`w-2 h-2 rounded-full ${swatch.bg} shrink-0`} />
                                <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span className="truncate text-white font-medium">{folder.name}</span>
                                <span className="text-[10px] text-[#71717A] font-mono">({noteCount} {noteCount === 1 ? "note" : "notes"})</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleRestoreFolder(folder)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg transition flex items-center gap-1.5 cursor-pointer text-xs font-medium"
                                  title="Restore Folder"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  onClick={() => handlePermanentDeleteFolder(folder.id)}
                                  className="p-1.5 text-[#71717A] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trashedSessions.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#27272A]/70">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Timetable Sessions</span>
                        </div>
                        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-0.5 rounded-full font-mono">
                          {trashedSessions.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedSessions.map((session, sIdx) => {
                          const sTitle = session.title || session.course || "Untitled Session";
                          return (
                            <div key={session.id || sIdx} className="flex items-center justify-between p-2.5 bg-[#1F1F24] border border-[#2E2E35] rounded-xl text-xs hover:border-[#3E3E48] transition">
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0">
                                  <Calendar className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex flex-col truncate">
                                  <span className="truncate text-white font-medium">{sTitle}</span>
                                  <span className="text-[10px] text-[#71717A] font-mono">{session.dateStr} • {session.startTime} - {session.endTime}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleRestoreSession(session)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg transition flex items-center gap-1.5 cursor-pointer text-xs font-medium"
                                  title="Restore Session"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  onClick={() => handlePermanentDeleteSession(session)}
                                  className="p-1.5 text-[#71717A] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trashedPages.filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId)).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#27272A]/70">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                          <FileText className="w-3.5 h-3.5" />
                          <span>Notes</span>
                        </div>
                        <span className="text-[10px] bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.5 rounded-full font-mono">
                          {trashedPages.filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId)).length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedPages
                          .filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId))
                          .map((page) => (
                            <div key={page.id} className="flex items-center justify-between p-2.5 bg-[#1F1F24] border border-[#2E2E35] rounded-xl text-xs hover:border-[#3E3E48] transition">
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400 shrink-0">
                                  <FileText className="w-3.5 h-3.5" />
                                </div>
                                <span className="truncate text-white font-medium">{page.title || "Untitled Page"}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleRestorePage(page)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg transition flex items-center gap-1.5 cursor-pointer text-xs font-medium"
                                  title="Restore Note"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  onClick={() => handlePermanentDelete(page.id)}
                                  className="p-1.5 text-[#71717A] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                                  {trashedBooks.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono text-[#777] uppercase px-1">Books & PDFs ({trashedBooks.length})</span>
                  <div className="space-y-1">
                    {trashedBooks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-[var(--bg-card)] border border-[#333] text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <BookOpen className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span className="truncate text-[var(--text-main)] font-medium">{b.name}</span>
                          <span className="text-[10px] text-[var(--text-muted)]">({(b.sizeBytes / (1024 * 1024)).toFixed(1)} MB)</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={async () => {
                              await restoreBookFromDB(b.id);
                              await loadTrashedBooks();
                              window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
                              triggerInAppNotification("Book Restored", `Restored "${b.name}".`, "info");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-hover)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs text-[var(--text-main)] cursor-pointer transition font-medium"
                          >
                            Restore
                          </button>
                          <button
                            onClick={async () => {
                              if (confirm(`Permanently remove "${b.name}"? This cannot be undone.`)) {
                                await deleteBookFromDB(b.id);
                                await loadTrashedBooks();
                                window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
                                triggerInAppNotification("Deleted", `Permanently deleted "${b.name}".`, "info");
                              }
                            }}
                            className="p-1 rounded hover:bg-rose-500/20 text-[#888] hover:text-rose-400 cursor-pointer"
                            title="Delete Permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {trashedExams.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-mono text-[#777] uppercase px-1">Trashed Exam Targets</span>
                      {trashedExams.map((exam) => (
                        <div key={exam.id} className="flex items-center justify-between p-2.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-xs">
                          <div className="flex items-center gap-2 truncate">
                            <GraduationCap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="font-semibold text-amber-400">{exam.courseCode}:</span>
                            <span className="truncate text-[var(--text-main)]">{exam.title}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => {
                                setTrashedExams(prev => prev.filter(x => x.id !== exam.id));
                                setExamReadiness(prev => [...prev, exam]);
                                triggerInAppNotification("Exam Restored", `"${exam.title}" restored to cockpit.`, "exam");
                              }}
                              className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 rounded-lg transition flex items-center gap-1 cursor-pointer text-xs font-medium"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                            <button
                              onClick={() => {
                                setTrashedExams(prev => prev.filter(x => x.id !== exam.id));
                              }}
                              className="p-1.5 hover:text-red-400 text-[var(--text-muted)] cursor-pointer"
                              title="Delete Permanently"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                </>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setIsTrashOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface-hover)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-main)] transition cursor-pointer shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

            {/* MODAL: Link Course Folder to Exam */}
      {linkingExam && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-[#1E1E22] border border-[#333] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl flex flex-col">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <Folder className="w-4 h-4 text-indigo-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Connect Course Folder</h3>
              </div>
              <button onClick={() => setLinkingExam(null)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <p className="text-xs text-[#888]">
              Select the folder containing lecture notes for <span className="text-[var(--text-main)] font-semibold">{linkingExam.courseCode} - {linkingExam.title}</span>.
            </p>

            {/* Quick Action: Create New Folder for this Subject */}
            <button
              onClick={() => {
                const newFolderId = "folder-" + Date.now();
                const folderName = `${linkingExam.courseCode} - ${linkingExam.title}`.slice(0, 30);
                const newFolder: NoteFolder = {
                  id: newFolderId,
                  name: folderName,
                  color: "indigo"
                };
                setFolders(prev => [...prev, newFolder]);
                setExamReadiness(prev => prev.map(e => e.id === linkingExam.id ? { ...e, linkedFolderId: newFolderId } : e));
                setLinkingExam(null);
                setActiveTab("notes");
                triggerInAppNotification("Folder Created", `Created folder "${folderName}" and linked to exam.`, "info");
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>+ Create Folder for {linkingExam.courseCode}</span>
            </button>

            <div className="space-y-1.5 max-h-64 overflow-y-auto overflow-x-hidden pr-0.5">
              <span className="text-[10px] font-mono text-[#777] uppercase px-1">Available Note Folders ({folders.length})</span>
              {folders.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#666]">No folders created yet. Click above to create one!</div>
              ) : (
                folders.map((f) => {
                  const isSelected = linkingExam.linkedFolderId === f.id;
                  const noteCount = pages.filter(p => p.folderId === f.id).length;
                  const swatch = getSwatch(f.color);

                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        setExamReadiness(prev => prev.map(e => e.id === linkingExam.id ? { ...e, linkedFolderId: f.id } : e));
                        setLinkingExam(null);
                        triggerInAppNotification("Folder Linked", `Linked folder "${f.name}" to ${linkingExam.courseCode}.`, "info");
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-lg border text-xs transition cursor-pointer text-left ${
                        isSelected
                          ? "bg-[#1F2937] border-indigo-500/50 text-[var(--text-main)]"
                          : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--border-color)]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className={`w-2.5 h-2.5 rounded-full ${swatch.bg} shrink-0`} />
                        <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        <span className="truncate font-medium">{f.name}</span>
                        <span className="text-[10px] text-[#666] font-mono">({noteCount} notes)</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-[var(--border-color)]">
              {linkingExam.linkedFolderId ? (
                <button
                  onClick={() => {
                    setExamReadiness(prev => prev.map(e => e.id === linkingExam.id ? { ...e, linkedFolderId: undefined } : e));
                    setLinkingExam(null);
                  }}
                  className="text-rose-400 hover:underline text-xs cursor-pointer"
                >
                  Unlink folder
                </button>
              ) : <span />}
              <button
                onClick={() => setLinkingExam(null)}
                className="px-4 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Link Notes to Task Selector */}
      {linkingTask && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl flex flex-col text-[var(--text-main)]">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-indigo-500" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Link Notes to Task</h3>
              </div>
              <button onClick={() => setLinkingTask(null)} className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              Select which lecture notes contain material for: <span className="text-[var(--text-main)] font-semibold">{linkingTask.title}</span>. Diagnostic mock tests will draw questions from these notes.
            </p>

            <div className="space-y-1.5 max-h-60 overflow-y-auto overflow-x-hidden pr-0.5">
              {pages.map((p) => {
                const isLinked = (linkingTask.linkedNoteIds || []).includes(p.id);

                return (
                  <div
                    key={p.id}
                    onClick={() => handleToggleNoteLinkToTask(linkingTask.id, p.id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                      isLinked
                        ? "bg-indigo-500/10 border-indigo-500/80 text-[var(--text-main)] font-medium"
                        : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] hover:border-indigo-400/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className={`w-2 h-2 rounded-full ${getSwatch(p.color).bg} shrink-0`} />
                      <span className="truncate">{p.title || "Untitled"}</span>
                    </div>
                    <div className={`w-4 h-4 rounded flex items-center justify-center border ${isLinked ? "bg-indigo-600 border-indigo-500 text-white" : "border-[var(--border-color)]"}`}>
                      {isLinked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setLinkingTask(null)}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Flashcard Spaced Repetition Modal */}
      {activeReviewDeck && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-[#1E1E22] border border-[#333] rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl flex flex-col">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">{activeReviewDeck.title}</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-card)] text-[var(--text-muted)]">
                  {reviewCardIndex + 1} / {activeReviewDeck.cards.length}
                </span>
              </div>
              <button onClick={() => setActiveReviewDeck(null)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="min-h-[220px] p-6 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-indigo-500/40 flex flex-col justify-between cursor-pointer transition select-none text-center"
            >
              <div className="text-[10px] font-mono text-[#666] uppercase">
                {isFlipped ? "Answer" : "Question (Click to flip)"}
              </div>
              <div className="my-auto text-sm md:text-base font-medium text-[var(--text-main)] leading-relaxed">
                {isFlipped
                  ? activeReviewDeck.cards[reviewCardIndex]?.answer
                  : activeReviewDeck.cards[reviewCardIndex]?.question}
              </div>
              <div className="text-[10px] text-[#555] font-mono">
                {isFlipped ? "Rate your recall below" : "Click anywhere to reveal answer"}
              </div>
            </div>

            {isFlipped ? (
              <div className="grid grid-cols-4 gap-2 pt-2">
                <button
                  onClick={() => handleGradeCard("again")}
                  className="py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  Again (1d)
                </button>
                <button
                  onClick={() => handleGradeCard("hard")}
                  className="py-2 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-800 text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  Hard
                </button>
                <button
                  onClick={() => handleGradeCard("good")}
                  className="py-2 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  Good
                </button>
                <button
                  onClick={() => handleGradeCard("easy")}
                  className="py-2 rounded-lg bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-800 text-indigo-300 text-xs font-semibold cursor-pointer"
                >
                  Easy
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsFlipped(true)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Reveal Answer
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grounded Diagnostic Exam Mock Quiz Modal */}
      {diagnosticExam && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-[#1E1E22] border border-[#333] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Readiness Diagnostic: {diagnosticExam.title}</h3>
              </div>
              <button onClick={() => setDiagnosticExam(null)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {generatingQuiz ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
                <p className="text-xs text-[var(--text-main)] font-medium">Gemini is synthesizing a 5-question test strictly grounded on your linked lecture notes...</p>
              </div>
            ) : quizSubmitted ? (
              <div className="space-y-4 overflow-y-auto overflow-x-hidden pr-0.5">
                <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-[#777] uppercase block">Calculated Readiness</span>
                    <span className="text-2xl font-bold text-[var(--text-main)] font-mono">{calculatedReadinessScore}% Prepared</span>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    calculatedReadinessScore >= 80
                      ? "bg-emerald-950/80 border-emerald-700 text-emerald-300"
                      : calculatedReadinessScore >= 60
                      ? "bg-amber-950/80 border-amber-700 text-amber-300"
                      : "bg-rose-950/80 border-rose-700 text-rose-300"
                  }`}>
                    {calculatedReadinessScore >= 80 ? "Exam Ready" : calculatedReadinessScore >= 60 ? "Review Weak Spots" : "Intense Study Needed"}
                  </div>
                </div>

                <div className="space-y-3">
                  {diagnosticQuestions.map((q, idx) => {
                    const isCorrect = selectedAnswers[idx] === q.correctAnswer;
                    return (
                      <div key={idx} className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${isCorrect ? "bg-emerald-950/15 border-emerald-900/60" : "bg-rose-950/15 border-rose-900/60"}`}>
                        <div className="font-semibold text-[var(--text-main)]">Q{idx + 1}: {q.question}</div>
                        <div className="text-[11px] text-[var(--text-main)]">
                          Your Answer: <span className={isCorrect ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{q.options[selectedAnswers[idx]] || "Skipped"}</span>
                        </div>
                        {!isCorrect && (
                          <div className="text-[11px] text-emerald-300">Correct: {q.options[q.correctAnswer]}</div>
                        )}
                        <p className="text-[10px] text-[#888] pt-1 border-t border-[var(--border-color)]">{q.explanation}</p>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={() => setDiagnosticExam(null)}
                  className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center text-xs text-[#888]">
                  <span>Question {currentQuestionIndex + 1} of {diagnosticQuestions.length}</span>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-sm text-[var(--text-main)] font-medium">
                  {diagnosticQuestions[currentQuestionIndex]?.question}
                </div>

                <div className="space-y-2">
                  {diagnosticQuestions[currentQuestionIndex]?.options.map((option, optIdx) => (
                    <button
                      key={optIdx}
                      onClick={() => setSelectedAnswers({ ...selectedAnswers, [currentQuestionIndex]: optIdx })}
                      className={`w-full p-3 rounded-xl border text-xs text-left transition cursor-pointer ${
                        selectedAnswers[currentQuestionIndex] === optIdx
                          ? "bg-indigo-600/30 border-indigo-500 text-white"
                          : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] hover:border-[#444]"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    disabled={currentQuestionIndex === 0}
                    onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] disabled:opacity-40 text-xs text-[var(--text-main)] cursor-pointer"
                  >
                    Previous
                  </button>

                  {currentQuestionIndex + 1 < diagnosticQuestions.length ? (
                    <button
                      onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Next
                    </button>
                  ) : (
                    <button
                      onClick={() => setQuizSubmitted(true)}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Calculate Score
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Command Palette (Cmd+K) */}
      {isSearchOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-24 z-50 p-4">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-xl w-full p-4 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-3">
              <Terminal className="w-4 h-4 text-indigo-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type a command or search notes & tasks..."
                className="w-full bg-transparent text-sm text-[var(--text-main)] outline-none placeholder-[#666]"
              />
              <button onClick={() => { setIsSearchOpen(false); setSearchQuery(""); }} className="text-[#666] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="space-y-4 max-h-80 overflow-y-auto overflow-x-hidden pr-0.5">
              {filteredCommands.length > 0 && (
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#777] px-2 flex items-center gap-1.5"><Sparkles className="w-3 h-3 text-indigo-400" /><span>Quick Commands</span></span>
                  <div className="space-y-1 mt-1.5">
                    {filteredCommands.slice(0, 5).map((cmd) => {
                      const Icon = cmd.icon;
                      return (
                        <div key={cmd.id} onClick={() => { cmd.action(); setIsSearchOpen(false); setSearchQuery(""); }} className="p-2 rounded-lg bg-[var(--bg-card)] hover:bg-indigo-950/40 border border-transparent hover:border-indigo-600/40 cursor-pointer flex items-center justify-between text-xs transition group">
                          <div className="flex items-center gap-2.5"><Icon className="w-3.5 h-3.5 text-indigo-400 shrink-0"/><span className="text-[var(--text-main)] group-hover:text-indigo-200">{cmd.title}</span></div>
                          <span className="text-[10px] text-[#666] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-card)]">{cmd.category}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <span className="text-[10px] font-mono uppercase text-[#777] px-2">Notebook Pages</span>
                <div className="space-y-1 mt-1.5">
                  {filteredSearchPages.slice(0, 3).map((p) => (
                    <div key={p.id} onClick={() => { handleJumpToPage(p.id); setSearchQuery(""); }} className="p-2 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-between text-xs transition">
                      <span className="text-[var(--text-main)] truncate">{p.title || "Untitled"}</span>
                      <span className="text-[10px] text-[#777] font-mono">Jump →</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#777] px-2">Assignments & Deadlines</span>
                <div className="space-y-1 mt-1.5">
                  {filteredSearchTasks.slice(0, 3).map((t) => (
                    <div key={t.id} onClick={() => { handleJumpToTask(t); setSearchQuery(""); }} className="p-2 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-between text-xs transition">
                      <span className="text-[var(--text-main)] truncate">{t.title}</span>
                      <span className="text-[10px] text-[#777] font-mono">Jump →</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PDF Modal */}
      {isPdfModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><UploadCloud className="w-4 h-4 text-purple-400"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Import PDF Slide Deck</h3></div>
              <button onClick={() => { setIsPdfModalOpen(false); setPdfFile(null); }} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsPdfDragging(true); }}
              onDragLeave={() => setIsPdfDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsPdfDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type === "application/pdf") setPdfFile(file);
              }}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition cursor-pointer ${isPdfDragging ? "border-purple-500 bg-purple-950/20" : "border-[#333] bg-[var(--bg-card)]"}`}
              onClick={() => document.getElementById("pdf-file-picker")?.click()}
            >
              <input id="pdf-file-picker" type="file" accept="application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPdfFile(f); }} />
              {pdfFile ? <span className="text-xs font-semibold text-[var(--text-main)]">{pdfFile.name}</span> : <span className="text-xs text-[var(--text-main)]">Click or drop a PDF slide deck</span>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { setIsPdfModalOpen(false); setPdfFile(null); }} className="px-3.5 py-1.5 rounded-lg bg-[#2B2B2B] text-[var(--text-main)] text-xs cursor-pointer">Cancel</button>
              <button onClick={handleProcessPdfSlides} disabled={!pdfFile || pdfExtracting || pdfProcessingAi} className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
                {pdfProcessingAi ? "Structuring Note..." : "Generate Lecture Note"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Exams Drawer */}
      {isCountdownDrawerOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Upcoming Exams & Readiness Diagnostics</h3>
              </div>
              <button 
                onClick={() => {
                  setIsCountdownDrawerOpen(false);
                  setActiveExamPlan(null);
                }} 
                className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeExamPlan ? (
              <div className="space-y-4 overflow-y-auto flex-1 pr-1">
                <div className="flex items-center justify-between bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-color)]">
                  <div>
                    <span className="text-[10px] font-mono uppercase bg-[#2A2333] text-purple-300 px-1.5 py-0.5 rounded font-bold mr-2">
                      {activeExamPlan.course}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-main)]">{activeExamPlan.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSavePlanToNotes}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <FilePlus className="w-3.5 h-3.5" />
                      <span>Save to Notebook</span>
                    </button>
                    <button
                      onClick={() => setActiveExamPlan(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#2A2A2A] hover:bg-[#333] text-[var(--text-main)] text-xs transition cursor-pointer"
                    >
                      Back to Exams
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-main)] leading-relaxed whitespace-pre-wrap font-sans">
                  {activeExamPlan.content}
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-[#888] shrink-0">
                  Assess test readiness or generate revision plans:
                </p>

                <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
                  {upcomingHighPriorityDeadlines.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[#555]">No upcoming exams scheduled!</div>
                  ) : (
                    upcomingHighPriorityDeadlines.map((item) => {
                      const isGeneratingThis = generatingPlanForId === item.id;
                      const linkedCount = (item.linkedNoteIds || []).length;

                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#2A2333] text-purple-300 font-bold">
                                {item.course}
                              </span>
                              <span className="font-semibold text-[var(--text-main)]">{item.title}</span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#777]">
                              <Clock className="w-3 h-3" />
                              <span>Date: {item.date}</span>
                              {linkedCount > 0 ? (
                                <span className="text-indigo-400 font-mono">• {linkedCount} note{linkedCount > 1 ? "s" : ""} linked</span>
                              ) : (
                                <span className="text-[#666] font-mono">• (Course scope fallback)</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`font-mono font-bold text-xs px-2.5 py-1 rounded-lg border ${
                              item.daysRemaining <= 1
                                ? "bg-rose-950/80 text-rose-300 border-rose-800"
                                : item.daysRemaining <= 5
                                ? "bg-amber-950/80 text-amber-300 border-amber-800"
                                : "bg-[var(--bg-card)] text-[var(--text-main)] border-[var(--border-color)]"
                            }`}>
                              {item.daysRemaining === 0 ? "TODAY" : item.daysRemaining === 1 ? "TOMORROW" : `D-${item.daysRemaining}`}
                            </span>

                            <button
                              onClick={() => {
                                setIsCountdownDrawerOpen(false);
                                handleStartExamDiagnostic(item);
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-xs font-semibold transition cursor-pointer"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>Diagnostic Quiz</span>
                            </button>

                            <button
                              onClick={() => handleGenerateExamPrepPlan(item)}
                              disabled={isGeneratingThis || generatingPlanForId !== null}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
                            >
                              {isGeneratingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                              <span>Prep Plan</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}

            <div className="flex justify-end pt-2 border-t border-[var(--border-color)] shrink-0">
              <button
                onClick={() => {
                  setIsCountdownDrawerOpen(false);
                  setActiveExamPlan(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Syllabus Modal */}
      {isSyllabusOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-400"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Import Syllabus</h3></div>
              <button onClick={() => setIsSyllabusOpen(false)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={6} value={syllabusText} onChange={(e) => setSyllabusText(e.target.value)} placeholder="Paste syllabus text here..." className="w-full bg-[var(--bg-card)] border border-[#333] rounded-lg p-3 text-xs text-[var(--text-main)] outline-none font-mono" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setIsSyllabusOpen(false)} className="px-3 py-1.5 rounded text-xs text-[#888] cursor-pointer">Cancel</button>
              <button onClick={handleExtractSyllabus} disabled={parsingSyllabus || !syllabusText.trim()} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold cursor-pointer">
                {parsingSyllabus ? "Extracting..." : "Map to Calendar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortcuts Directory (Cmd+/) */}
      {isShortcutsOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-card)] border border-[#333] rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><Keyboard className="w-4 h-4 text-indigo-400"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Keyboard Shortcuts</h3></div>
              <button onClick={() => setIsShortcutsOpen(false)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-[var(--bg-card)] rounded-xl border border-[var(--border-color)] space-y-2">
                <span className="font-semibold text-[var(--text-main)] block mb-1">Navigation</span>
                <div className="flex justify-between"><span>Planner</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ 1</span></div>
                <div className="flex justify-between"><span>Notes</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ 2</span></div>
                <div className="flex justify-between"><span>Exam Readiness</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ 3</span></div>
                <div className="flex justify-between"><span>Analytics</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ 4</span></div>
                <div className="flex justify-between"><span>Tasks</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ 5</span></div>
              </div>
              <div className="p-3 bg-[var(--bg-card)] rounded-xl border border-[var(--border-color)] space-y-2">
                <span className="font-semibold text-[var(--text-main)] block mb-1">Tools & Palette</span>
                <div className="flex justify-between"><span>Command Palette</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ K</span></div>
                <div className="flex justify-between"><span>New Note</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ N</span></div>
                <div className="flex justify-between"><span>Toggle Sidebar</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ \</span></div>
                <div className="flex justify-between"><span>Toggle Gemini AI</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ J</span></div>
                <div className="flex justify-between"><span>Shortcuts Hub</span><span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">⌘ /</span></div>
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button onClick={() => setIsShortcutsOpen(false)} className="px-4 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
