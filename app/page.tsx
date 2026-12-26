"use client";

import {
 getSavedCourseColors, getThemeForCourse, saveCourseColor } from "@/lib/courseColors";

import DailyExecutionRing from "@/components/DailyExecutionRing";
import { useIsWindows, formatShortcut } from "../lib/platform";
import ProfileCalibrationPanel from "@/components/ProfileCalibrationPanel";
import UpdateBadge from "@/components/UpdateBadge";
import {
  DEFAULT_CALIBRATION,
  StudyProfile,
  computeContinuityStreak,
  computeDailyExecution,
  loadStudyProfile,
  toLocalDateKey,
} from "@/lib/studyTelemetry";
import OnboardingProfileModal from "@/components/OnboardingProfileModal";
import AppTutorialModal, { TUTORIAL_STORAGE_KEY } from "@/components/AppTutorialModal";
import { WelcomeOverlay } from "@/components/WelcomeOverlay";
import { WorkspaceProvider, useWorkspace } from "@/contexts/WorkspaceContext";
import { ensureCleanSlateMigration } from "@/lib/workspaceStorage";
import AISettingsModal from "@/components/AISettingsModal";
import { StorageInsights } from "@/components/StorageInsights";
import BackupRestoreManager from "@/components/BackupRestoreManager";
import PomodoroEngine from "@/components/PomodoroEngine";
import FlashcardsWorkspace from "@/components/FlashcardsWorkspace";
import { getAllBooksFromDB,
  saveBookToDB,
  restoreBookFromDB,
  deleteBookFromDB,
  StoredBook } from "@/lib/pdfStorage";
import MoodleSyncModal from "@/components/MoodleSyncModal";
import { ParsedClassSession,
  ParsedUniversitySchedule } from "@/lib/icsParser";


import { useState,
  useEffect,
  useMemo,
  useRef } from "react";
import dynamic from "next/dynamic";
import { GoogleGenAI,
  Type } from "@google/genai";
import JSZip from "jszip";
import { Compass,
  Calendar,
  CheckSquare,
  Sparkles,
  BookOpen,
  Send,
  LayoutGrid,
  Clock,
  Plus,
  Trash2,
  MoreVertical,
  FileText,
  X,
  FilePlus,
  Trash,
  RotateCcw,
  Columns3,
  ListFilter,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Download,
  Filter,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Search,
  Play,
  Pause,
  RotateCw,
  GraduationCap,
  FileUp,
  GripVertical,
  Bot,
  User,
  PanelLeftClose,
  PanelLeft,
  PanelRightClose,
  PanelRight,
  Keyboard,
  Undo2,
  CheckCircle2,
  FileSpreadsheet,
  FlaskConical,
  Bookmark,
  AlertCircle,
  Flame,
  Bell,
  Hourglass,
  Loader2,
  HardDrive,
  UploadCloud,
  File,
  Settings,
  ChevronUp,
  CheckCheck,
  Terminal,
  ArrowRight,
  Command,
  BarChart2,
  Wifi,
  WifiOff,
  Archive,
  Paperclip,
  Layers,
  Check,
  Award,
  Link2,
  ExternalLink,
  Folder,
  FolderPlus,
  FolderOpen,
  Palette,
  ChevronDown,
  Edit2,
  ListTodo,
  Star,
  BookMarked,
  Sliders,
  Library,
} from "lucide-react";
import type { EditorHandle } from "@/components/Editor";
import { 
  initFilesystem, 
  saveLocalTasks, 
  loadLocalTasks, 
  saveLocalGrades, 
  loadLocalGrades, 
  saveNoteFile,
  loadNoteFiles,
  saveWorkspaceFolders,
  loadWorkspaceFolders,
  loadWorkspaceQuickTodos,
  saveWorkspaceQuickTodos,
  loadWorkspaceExamReadiness,
  saveWorkspaceExamReadiness,
  deleteNoteFile,
  loadAppMetadata,
  saveAppMetadata,
  saveVaultSnapshot,
  saveStudySessions,
  loadStudySessions,
  saveDecks,
  loadDecks,
  saveAttachmentFile,
  StudySessionLog,
  FlashcardDeck,
  Flashcard,
  NoteFolder,
  AIChatSession,
  loadChatSessions,
  saveChatSessions,
  isTauri,
} from "@/lib/storage";
import { callUniversalAI, loadAISettings, saveAISettings, AIProvider, DEFAULT_MODELS } from "@/lib/aiService";
import { extractTextFromPdf } from "@/lib/pdf";


// Defensive localStorage setter to prevent unhandled QuotaExceededError
export function safeSetLocalStorage(key: string, value: string): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch (e) {
    console.warn("Storage quota exceeded or restricted while writing storage", e);
  }
}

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


  const COLOR_SWATCHES = [
  { name: "indigo", label: "Indigo", bg: "bg-indigo-500", text: "text-zinc-300", border: "border-white/20" },
  { name: "violet", label: "Violet", bg: "bg-violet-500", text: "text-violet-400", border: "border-violet-500/50" },
  { name: "rose", label: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/50" },
  { name: "amber", label: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/50" },
  { name: "emerald", label: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/50" },
  { name: "cyan", label: "Cyan", bg: "bg-cyan-500", text: "text-cyan-400", border: "border-cyan-500/50" },
  { name: "slate", label: "Slate", bg: "bg-zinc-500", text: "text-[var(--text-muted)]", border: "border-zinc-500/50" }
];


// Lightweight serializer to prevent QuotaExceededError in localStorage
const serializePagesMetadata = (pageList: PageDoc[]) => {
  return JSON.stringify(
    pageList.map(({ id, title, folderId, color, linkedTaskId }) => ({
      id,
      title,
      folderId,
      color,
      linkedTaskId,
      jsonContent: "[]",
      markdown: "",
    }))
  );
};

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
  completedAt?: string;
  linkedNoteIds?: string[];
  attachments?: TaskAttachment[];
}

interface QuickTodoItem {
  id: string;
  text: string;
  done: boolean;
  completedAt?: string;
  linkedNoteIds?: string[];
}

interface PageDoc {
  id: string;
  title: string;
  jsonContent: string;
  markdown: string;
  folderId?: string;
  color?: string;
  linkedTaskId?: string;
  linkedBookIds?: string[];
  workspaceId?: string;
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
  completedAt?: string;
}

export interface ExamReadinessCourse {
  id: string;
  courseCode: string;
  title: string;
  examDate: string; // YYYY-MM-DD
  confidence: number; // 1 to 5
  linkedFolderId?: string;
  topics: ExamTopicItem[];
  ects?: number;
  grade?: number; // Austrian: 1-5, US: 0.0-4.0, Percent: 0-100
  percentage?: number; // Raw 0-100% exam score (shown alongside grade)
  passStatus?: "passed" | "failed"; // Explicit Pass/Fail status (excluded from weighted average)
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

const CourseHubView = dynamic(() => import("@/components/views/CourseHubView"), { ssr: false });
const AnalyticsView = dynamic(() => import("@/components/views/AnalyticsView"), { ssr: false });
const TodosView = dynamic(() => import("@/components/views/TodosView"), { ssr: false });
const GradesView = dynamic(() => import("@/components/views/GradesView"), { ssr: false });
const NotesView = dynamic(() => import("@/components/views/NotesView"), { ssr: false });
const PlannerView = dynamic(() => import("@/components/views/PlannerView"), { ssr: false });
const TimetableView = dynamic(() => import("@/components/TimetableView"), { ssr: false });
const CourseBooksView = dynamic(() => import("@/components/CourseBooksView").then(m => m.CourseBooksView), { ssr: false });
import LiquidGlassSidebar from "@/components/LiquidGlassSidebar";
import SpotlightCommandPalette from "@/components/SpotlightCommandPalette";

function InnerUniPlanner() {
  const isWindows = useIsWindows();
  const { activeWorkspace, activeSubjectFocus, setSubjectFocus, trashedWorkspaces, restoreWorkspace, permanentlyDeleteWorkspace, emptyTrashedWorkspaces } = useWorkspace();

  const getClassesStorageKey = (wsId?: string) => {
    return !wsId || wsId === "ws_default" ? "uni_planner_classes" : "uni_planner_classes_" + wsId;
  };
const handleRestoreSession = (sessionToRestore: ParsedClassSession) => {
    setTrashedSessions((prev) => {
      const nextTrash = prev.filter((s) => s !== sessionToRestore && s.id !== sessionToRestore.id);
      safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
      return nextTrash;
    });
    setScheduleClasses((prev) => {
      const nextClasses = [...prev, sessionToRestore];
      safeSetLocalStorage(getClassesStorageKey(activeWorkspace.id), JSON.stringify(nextClasses));
      if (typeof syncExamsFromCalendar === "function") syncExamsFromCalendar(nextClasses);
      return nextClasses;
    });
  };

  const handlePermanentDeleteSession = (sessionToDelete: ParsedClassSession) => {
    setTrashedSessions((prev) => {
      const nextTrash = prev.filter((s) => s !== sessionToDelete && s.id !== sessionToDelete.id);
      safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
      return nextTrash;
    });
  };
  const [tasks, setTasks] = useState<Task[]>([]);
  const [studyProfile, setStudyProfile] = useState<StudyProfile | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState<"onboarding" | "recalibrate">("onboarding");
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);

  useEffect(() => {
    if (ensureCleanSlateMigration()) { window.location.reload(); return; }
    const loadedProfile = loadStudyProfile();
    if (loadedProfile) {
      setStudyProfile(loadedProfile);
    } else {
      setOnboardingMode("onboarding");
      setIsOnboardingOpen(true);
    }
  }, []);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [expandedLicenseId, setExpandedLicenseId] = useState<string | null>(null);
  const [impressumInfo, setImpressumInfo] = useState<{
    publisher: string;
    location: string;
    contact: string;
    repoUrl: string;
  }>({
    publisher: "Nino (ninonedev)",
    location: "Linz, Austria",
    contact: "Via GitHub Issues / Repository Maintainer",
    repoUrl: "https://github.com/ninonedev/uni-planner",
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem("uni_planner_legal_impressum");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setImpressumInfo((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {}
  }, []);

  const updateImpressumField = (
    field: "publisher" | "location" | "contact" | "repoUrl",
    value: string
  ) => {
    setImpressumInfo((prev) => {
      const next = { ...prev, [field]: value };
      try {
        localStorage.setItem("uni_planner_legal_impressum", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [autoResumeFolderDoc, setAutoResumeFolderDoc] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_planner_auto_resume_folder_doc");
      return saved === null ? true : saved === "true";
    }
    return true;
  });
  const [aiProvider, setAiProvider] = useState<AIProvider>("gemini");
  const [aiApiKey, setAiApiKey] = useState("");
  const [savedApiKeys, setSavedApiKeys] = useState<Record<string, string>>({});
  const [savedTemperatures, setSavedTemperatures] = useState<Record<string, number>>({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiModelName, setAiModelName] = useState("gemini-3.5-flash-lite");
  const [aiPersona, setAiPersona] = useState<"socratic" | "professor" | "summarizer" | "custom">("socratic");
  const [customPersonaPrompt, setCustomPersonaPrompt] = useState("");
  const [aiTemperature, setAiTemperature] = useState<number>(0.7);
  const [fontMode, setFontMode] = useState<"sans" | "serif">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_font_mode");
      return saved === "serif" ? "serif" : "sans";
    }
    return "sans";
  });

  

  const [settingsTab, setSettingsTab] = useState<"profile" | "overview" | "editor" | "schedule" | "notifications" | "ai" | "data" | "shortcuts" | "trash" | "about">("overview");
  const [settingsSearch, setSettingsSearch] = useState("");
  const [showHeaderTimer, setShowHeaderTimer] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("uni_pref_header_timer");
    return saved === null ? true : saved === "true";
  });
  const [editorAutoPair, setEditorAutoPair] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_auto_pair");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [editorWordCountHUD, setEditorWordCountHUD] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_word_count_hud");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [editorAutoSaveCadence, setEditorAutoSaveCadence] = useState<"instant" | "5s" | "30s">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_autosave_cadence");
      return (saved as any) || "5s";
    }
    return "5s";
  });

  const [dateFormat, setDateFormat] = useState<"eu" | "us">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_planner_date_format");
      return saved === "us" ? "us" : "eu";
    }
    return "eu";
  });

  const [timetableWorkWeekOnly, setTimetableWorkWeekOnly] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_workweek_only");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [timetableTimeFormat, setTimetableTimeFormat] = useState<"24h" | "12h">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_time_format");
      return (saved as any) || "24h";
    }
    return "24h";
  });
  const [autoBriefingOnOpen, setAutoBriefingOnOpen] = useState(true);
  useEffect(() => {
    try {
      setAutoBriefingOnOpen(localStorage.getItem("uni-planner-auto-briefing") !== "false");
    } catch {
      setAutoBriefingOnOpen(true);
    }
  }, []);
  const [timetableAutoScroll, setTimetableAutoScroll] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_autoscroll_time");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [timetableDimPastClasses, setTimetableDimPastClasses] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_dim_past");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });

  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_sound_fx");
      return saved !== null ? JSON.parse(saved) : false;
    }
    return false;
  });
  const [inAppToastAlerts, setInAppToastAlerts] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_toast_alerts");
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [classReminderMinutes, setClassReminderMinutes] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uni_pref_reminder_lead");
      return saved !== null ? Number(saved) : 10;
    }
    return 10;
  });
  const [activeTab, setActiveTab] = useState<"coursehub" | "planner" | "notes" | "grades" | "analytics" | "todos" | "timetable" | "coursebooks" | "pomodoro" | "flashcards">("planner");
  const hasBootedTabRef = useRef(false);
  const [wsTabReady, setWsTabReady] = useState(true);
  useEffect(() => {
    if (!hasBootedTabRef.current) {
      hasBootedTabRef.current = true;
      return;
    }
    setWsTabReady(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setWsTabReady(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [activeTab]);
  const [hubSelectedCourse, setHubSelectedCourse] = useState<string | null>(null);
  const handleGenerateStudyPlan = (examId: string) => {
    const exam = examReadiness.find((e) => e.id === examId);
    if (!exam) return;
    const remaining = (exam.topics || []).filter((t) => !t.completed);
    if (remaining.length === 0) {
      triggerInAppNotification(
        "All Topics Mastered",
        `Every syllabus topic for "${exam.title}" is already completed!`,
        "exam"
      );
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const examDay = exam.examDate ? new Date(exam.examDate + "T00:00:00") : new Date(today.getTime() + 7 * 86400000);
    const diffDays = Math.max(1, Math.floor((examDay.getTime() - today.getTime()) / 86400000));
    const usableDays = Math.max(1, diffDays - 1);

    const existingTitles = new Set(tasks.map((t) => t.title.toLowerCase()));
    const newPlanTasks: any[] = [];

    remaining.forEach((topic, idx) => {
      const topicLabel = (topic as any).name || (topic as any).title || 'Topic';
      const title = `Review: ${topicLabel}`;
      if (existingTitles.has(title.toLowerCase())) return;
      const offsetDays = Math.min(
        usableDays,
        1 + Math.floor((idx * usableDays) / Math.max(1, remaining.length))
      );
      const targetDate = new Date(today.getTime() + offsetDays * 86400000);
      newPlanTasks.push({
        id: `plan-${Date.now()}-${idx}`,
        course: exam.title || exam.courseCode,
        title,
        date: toLocalDateString(targetDate),
        priority: diffDays <= 5 ? "high" : "medium",
        done: false,
      });
    });

    if (newPlanTasks.length === 0) {
      triggerInAppNotification(
        "Plan Already Scheduled",
        "All remaining topics already have review tasks in Academic Planner.",
        "info"
      );
      return;
    }

    setTasks((prev) => [...prev, ...newPlanTasks]);
    triggerInAppNotification(
      "Study Plan Generated",
      `Scheduled ${newPlanTasks.length} spaced review task(s) for ${exam.title} up to ${exam.examDate}.`,
      "task"
    );
  };

  const handleLogReflectionToNote = (course: string, summary: string, durationMinutes: number) => {
    const cleanCourse = (course || "").trim();
    const matchedFolder = folders.find(
      (f) =>
        f.name.toLowerCase() === cleanCourse.toLowerCase() ||
        f.name.toLowerCase().includes(cleanCourse.toLowerCase()) ||
        cleanCourse.toLowerCase().includes(f.name.toLowerCase())
    );
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const todayStr = toLocalDateString(new Date());
    const entry = `\n- **[${todayStr} ${stamp} · ${durationMinutes}m Focus]** ${summary}`;

    const existingPage = matchedFolder
      ? pages.find((p) => p.folderId === matchedFolder.id)
      : pages.find((p) => (p.title || "").toLowerCase().includes(cleanCourse.toLowerCase()));

    if (existingPage) {
      setPages((prev) =>
        prev.map((p) =>
          p.id === existingPage.id
            ? { ...p, markdown: (p.markdown || "") + entry, updatedAt: Date.now() }
            : p
        )
      );
      triggerInAppNotification(
        "Logged to Lecture Note",
        `Appended study reflection to "${existingPage.title}".`,
        "info"
      );
    } else {
      const newPage = {
        id: "page-" + Date.now(),
        title: `${cleanCourse || "Study"} — Focus Log`,
        markdown: `# ${cleanCourse || "Study"} Focus Log\n${entry}`,
        jsonContent: "",
        folderId: matchedFolder?.id,
        color: matchedFolder?.color || "Indigo",
        updatedAt: Date.now(),
      };
      setPages((prev) => [newPage, ...prev]);
      triggerInAppNotification(
        "Created Focus Log Note",
        `Saved reflection to "${newPage.title}".`,
        "info"
      );
    }
  };

  const getUncompletedTopicsForCourse = (course: string) => {
    const q = (course || "").trim().toLowerCase();
    if (!q || q === "general") return [];
    const results: Array<{ examId: string; topicId: string; title: string }> = [];
    examReadiness.forEach((exam) => {
      const match =
        (exam.title || "").toLowerCase().includes(q) ||
        q.includes((exam.title || "").toLowerCase()) ||
        (exam.courseCode || "").toLowerCase() === q;
      if (match) {
        (exam.topics || []).forEach((t) => {
          if (!t.completed) {
            results.push({ examId: exam.id, topicId: t.id, title: (t as any).name || (t as any).title || 'Topic' });
          }
        });
      }
    });
    return results;
  };

  const handleCompleteExamTopic = (examId: string, topicId: string) => {
    setExamReadiness((prev) =>
      prev.map((e) =>
        e.id === examId
          ? {
              ...e,
              topics: (e.topics || []).map((t) =>
                t.id === topicId ? { ...t, completed: true, completedAt: toLocalDateString(new Date()) } : t
              ),
            }
          : e
      )
    );
  };

  const handleOpenCourseHub = (courseName: string) => {
    setHubSelectedCourse(courseName);
    setActiveTab("coursehub");
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncHash = () => {
      const h = window.location.hash.replace(/^#/, "").toLowerCase();
      const validTabs = ["coursehub", "planner", "notes", "grades", "analytics", "todos", "timetable", "coursebooks", "pomodoro", "flashcards"];
      if (validTabs.includes(h)) {
        setActiveTab(h as any);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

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

  const triggerInAppNotification = (title: string, body: string, type: "timer" | "task" | "exam" | "info" = "info") => {
    if (soundEffectsEnabled) {
      playChime();
    }
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && (type === "timer" || type === "exam")) {
      import("@tauri-apps/plugin-notification")
        .then(async ({ isPermissionGranted, requestPermission, sendNotification }) => {
          let granted = await isPermissionGranted();
          if (!granted) {
            const perm = await requestPermission();
            granted = perm === "granted";
          }
          if (granted) {
            sendNotification({ title, body });
          }
        })
        .catch(() => {});
    }
    if (!inAppToastAlerts) return;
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

  const handleImportSchedule = (data: ParsedUniversitySchedule) => {
    if (data.classes.length > 0) {
      setScheduleClasses(data.classes);
      if (typeof window !== "undefined") {
        try {
          safeSetLocalStorage(getClassesStorageKey(activeWorkspace?.id), JSON.stringify(data.classes));
          saveAppMetadata({ classes: data.classes });
        } catch (err) {
          console.warn("Could not mirror classes to storage:", err);
        }
      }
    }

    if (data.deadlines && data.deadlines.length > 0) {
      setTasks((prev) => {
        const existingKeys = new Set(
          prev.map((t) => `${t.title.trim().toLowerCase()}|${t.date}`)
        );
        const newTasks: Task[] = [];
        data.deadlines.forEach((dl, i) => {
          const key = `${dl.title.trim().toLowerCase()}|${dl.date}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            newTasks.push({
              id: `ics-task-${Date.now()}-${i}`,
              course: dl.course || "",
              title: dl.title,
              date: dl.date,
              priority: dl.priority || "medium",
              done: false,
            });
          }
        });
        if (newTasks.length > 0) {
          triggerInAppNotification(
            "Deadlines Imported",
            `Added ${newTasks.length} assignment/deadline(s) to Academic Planner.`,
            "task"
          );
          return [...prev, ...newTasks];
        }
        return prev;
      });
    }

    const added = syncExamsFromCalendar(data.classes);
    if (added > 0) {
      triggerInAppNotification("Exams Detected", `${added} upcoming exam(s) synced from timetable.`, "exam");
    }
  };

  const handleOpenLectureNote = (session: ParsedClassSession, colorThemeName: string) => {
    const todayStr = toLocalDateString(new Date());
    const sessionDate = session.dateStr || todayStr;
    
    const rawSubject = (session.title || session.course || "General").trim();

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
    let targetFolderId = "";

    const chosenColor = (session as any).color || colorThemeName || "indigo";

    setFolders((prevFolders) => {
      let nextFolders: NoteFolder[];
      const existingFolder = prevFolders.find(
        (f) => f.name.trim().toLowerCase() === subjectName.toLowerCase()
      );
      if (existingFolder) {
        targetFolderId = existingFolder.id;
        nextFolders = prevFolders.map((f) =>
          f.id === existingFolder.id
            ? { ...f, collapsed: false, color: chosenColor }
            : f
        );
      } else {
        const newFolderId = "folder-" + Date.now();
        targetFolderId = newFolderId;
        const newFolder: NoteFolder = {
          id: newFolderId,
          name: subjectName,
          color: chosenColor,
          collapsed: false,
        };
        nextFolders = [...prevFolders, newFolder];
      }

      try {
        saveWorkspaceFolders(nextFolders, activeWorkspace?.id || "ws_default");
      } catch (err) {
        console.error("Failed to persist workspace folders in handleOpenLectureNote:", err);
      }

      return nextFolders;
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
        workspaceId: activeWorkspace?.id || "ws_default",
      };
      setActivePageId(newPage.id);
      setActiveTab("notes");
      try {
        saveNoteFile(newPage.id, newPage.title, templateMarkdown, "", {
          folderId: targetFolderId,
          color: chosenColor,
          workspaceId: activeWorkspace?.id || "ws_default",
        });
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
  const [currentAiProvider, setCurrentAiProvider] = useState<AIProvider>("gemini");

  useEffect(() => {
    const s = loadAISettings();
    if (s) {
      if (s.provider) {
        setCurrentAiProvider(s.provider);
        setAiProvider(s.provider as any);
      }
      if (s.savedKeys) setSavedApiKeys(s.savedKeys as Record<string, string>);
      if ((s as any).savedTemperatures) setSavedTemperatures((s as any).savedTemperatures as Record<string, number>);
      if (s.apiKey) setAiApiKey(s.apiKey);
      if (s.model) { const cleanModel = (s.model.includes("3.6") || s.model.includes("2.5")) ? "gemini-3.5-flash-lite" : s.model; setAiModelName(cleanModel); }
      if (s.persona) setAiPersona(s.persona);
      if (s.customSystemPrompt) setCustomPersonaPrompt(s.customSystemPrompt);
      if (typeof s.temperature === "number") setAiTemperature(s.temperature);
    }
  }, []);

  const handleQuickProviderChange = (newProvider: AIProvider) => {
    const current = loadAISettings();
    const updated = {
      ...current,
      provider: newProvider,
      model: DEFAULT_MODELS[newProvider] || "",
      apiKey: (current.savedKeys && current.savedKeys[newProvider]) || ""
    };
    saveAISettings(updated);
    setCurrentAiProvider(newProvider);
    // If external provider with no key, open modal so user can paste it
    if (!updated.apiKey && newProvider !== "custom") {
      setIsAiSettingsOpen(true);
    }
  };
  
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const getActiveGeminiKey = (): string => {
    const s = loadAISettings();
    const key = (s.provider === "gemini" && s.apiKey) ? s.apiKey : (s.savedKeys?.gemini || "");
    if (!key) {
      setIsAiSettingsOpen(true);
      return "";
    }
    return key;
  };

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
  const currentTheme = "dark";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", "dark");
  }, []);

    

    // ----------------------------------------------------
  

    // ----------------------------------------------------
    const handleApplyTheme = (_theme?: string) => {
    document.documentElement.setAttribute("data-theme", "dark");
  };
  const toolsMenuRef = useRef<HTMLDivElement>(null);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [courseFilter, setCourseFilter] = useState<string>("ALL");

  const [pages, setPages] = useState<PageDoc[]>([]);
  const [folders, setFolders] = useState<NoteFolder[]>([]);




  const isSubjectFiltered = Boolean(activeSubjectFocus && activeSubjectFocus.toLowerCase() !== "all");
  const scopedFolders = useMemo(() => {
    if (!isSubjectFiltered) return folders;
    return folders.filter((f) => f.name.toLowerCase().includes(activeSubjectFocus.toLowerCase()));
  }, [folders, isSubjectFiltered, activeSubjectFocus]);

  const scopedUnfiledPages = useMemo(() => {
    const unfiled = pages.filter((p) => !p.folderId);
    if (!isSubjectFiltered) return unfiled;
    return unfiled.filter((p) => p.title.toLowerCase().includes(activeSubjectFocus.toLowerCase()));
  }, [pages, isSubjectFiltered, activeSubjectFocus]);
  const [trashedPages, setTrashedPages] = useState<PageDoc[]>([]);
  const [trashedFolders, setTrashedFolders] = useState<NoteFolder[]>([]);
  const [trashedExams, setTrashedExams] = useState<ExamReadinessCourse[]>([]);
  const [trashedBooks, setTrashedBooks] = useState<StoredBook[]>([]);
  const [trashedDecks, setTrashedDecks] = useState<FlashcardDeck[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("uni_planner_trashed_decks");
        return saved ? JSON.parse(saved) : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  });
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
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyList, setHistoryList] = useState<Array<{ timestamp: string; title: string; markdown: string; jsonContent: string }>>([]);
  const [noteRestoreKey, setNoteRestoreKey] = useState<number>(0);
  const [activePageId, setActivePageId] = useState<string>("");
  const [isNoteOutlineOpen, setIsNoteOutlineOpen] = useState<boolean>(false);

  useEffect(() => {
    setIsNoteOutlineOpen(false);
    // Automatically save previous chat session and start a fresh one on note switch
    if (chatMessages && chatMessages.length > 0) {
      saveOrUpdateSession(chatMessages);
    }
    setChatMessages([]);
  }, [activePageId]);
  const [loaded, setLoaded] = useState(false);
  const isSwitchingWsRef = useRef<boolean>(false);
  const hydratedWsIdRef = useRef<string | null>(null);

  // Re-load timetable schedule, tasks, grades, notes, and folders whenever activeWorkspace switches
  useEffect(() => {
    if (!activeWorkspace?.id || !loaded) return;

    const targetWsId = activeWorkspace.id;
    isSwitchingWsRef.current = true;

    // Issue 3: Reset stale course filters and subject focus across semester boundaries
    setCourseFilter("ALL");
    if (typeof setSubjectFocus === "function") {
      setSubjectFocus("all");
    }

    // 1. Load schedule synchronously
    try {
      const key = getClassesStorageKey(targetWsId);
      const saved = localStorage.getItem(key);
      if (saved) {
        setScheduleClasses(JSON.parse(saved));
      } else {
        setScheduleClasses([]);
      }
    } catch (err) {
      console.warn("Could not load workspace schedule:", err);
      setScheduleClasses([]);
    }

    // Load all async workspace data in parallel and finalize atomically
    Promise.all([
      loadLocalTasks(targetWsId).catch((err) => {
        console.warn("Could not load workspace tasks:", err);
        return [];
      }),
      loadLocalGrades(targetWsId).catch((err) => {
        console.warn("Could not load workspace grades:", err);
        return [];
      }),
      loadNoteFiles<PageDoc[]>(targetWsId).catch((err) => {
        console.warn("Could not load workspace notes:", err);
        return [];
      }),
      loadWorkspaceQuickTodos<QuickTodoItem[]>(targetWsId).catch(() => []),
      loadDecks(targetWsId).catch((err) => {
        console.warn("Could not load workspace flashcard decks:", err);
        return [];
      })
    ]).then(([wsTasks, wsGrades, wsPages, wsTodos, wsDecks]) => {
      // Abort applying state if the user switched workspaces again while loading
      if (activeWorkspace.id !== targetWsId) return;

      setTasks(wsTasks || []);
      setCourseGrades(wsGrades || []);
      setDecks(wsDecks || []);

      const loadedPages = wsPages || [];
      setPages(loadedPages);
      if (loadedPages.length > 0) {
        setActivePageId(loadedPages[0].id);
        // Issue 3: Force editor instance to rehydrate markdown for first page if ref is mounted
        try {
          if (editorRef.current && typeof (editorRef.current as any).loadMarkdown === "function") {
            (editorRef.current as any).loadMarkdown(loadedPages[0].markdown || "");
          }
        } catch (e) {
          console.warn("Could not force-hydrate editor markdown:", e);
        }
      } else {
        setActivePageId("");
        try {
          if (editorRef.current && typeof (editorRef.current as any).loadMarkdown === "function") {
            (editorRef.current as any).loadMarkdown("");
          }
        } catch (_) {}
      }

      // Load synchronous workspace metadata
      const wsFolders = loadWorkspaceFolders<NoteFolder[]>(targetWsId);
      setFolders(wsFolders || []);

      setQuickTodos(wsTodos || []);

      const wsExams = loadWorkspaceExamReadiness<ExamReadinessCourse[]>(targetWsId);
      setExamReadiness(wsExams || []);

      // Unlock auto-save
      hydratedWsIdRef.current = targetWsId;
      isSwitchingWsRef.current = false;
    });
  }, [activeWorkspace?.id, loaded]);

  useEffect(() => {
    // Purge obsolete bulk data from localStorage only when native Tauri disk storage is active
    if (!isTauri()) return;
    try {
      localStorage.removeItem("uni_planner_pages");
      localStorage.removeItem("uni_planner_trash");
      localStorage.removeItem("uni_planner_backups");
    } catch {}
  }, []);

  useEffect(() => {
    // One-time prune of heavy stale trash from localStorage to ensure immediate quota clearance
    try {
      const stale = localStorage.getItem("uni_planner_trash");
      if (stale && stale.length > 50000) {
        localStorage.removeItem("uni_planner_trash");
      }
    } catch {}
  }, []);
  const [isNotesDropdownOpen, setIsNotesDropdownOpen] = useState(false);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderModalMode, setFolderModalMode] = useState<"create" | "rename">("create");
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState(false);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("indigo");

  const [colorPickerTarget, setColorPickerTarget] = useState<{ id: string; type: "folder" | "page" } | null>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);

  const [courseGrades, setCourseGrades] = useState<CourseGrade[]>([]);
  const [examReadiness, setExamReadiness] = useState<ExamReadinessCourse[]>([]);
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
              { id: "top-cal-1-" + Math.random().toString(36).substring(2, 9), name: "Review Core Lecture Material", completed: false },
              { id: "top-cal-2-" + Math.random().toString(36).substring(2, 9), name: "Practice Past Exams & Problem Sets", completed: false }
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

  const [linkingTask, setLinkingTask] = useState<Task | null>(null);

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activeReviewDeck, setActiveReviewDeck] = useState<FlashcardDeck | null>(null);
  const [reviewCardIndex, setReviewCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [todayRecallCount, setTodayRecallCount] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      const todayKey = toLocalDateKey(new Date());
      const raw = localStorage.getItem("uni_planner_daily_recall");
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Number(parsed?.[todayKey] || 0);
    } catch {
      return 0;
    }
  });
  const [generatingDeck, setGeneratingDeck] = useState(false);
  const handleGradeCardRef = useRef<(rating: "again" | "hard" | "good" | "easy") => void>(() => {});

  useEffect(() => {
    if (!activeReviewDeck) return;
    const onReviewKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || (e.target as HTMLElement)?.isContentEditable) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setActiveReviewDeck(null);
      } else if (e.key === " " || e.key === "Enter") {
        if (!isFlipped) {
          e.preventDefault();
          setIsFlipped(true);
        }
      } else if (isFlipped) {
        if (e.key === "1") { e.preventDefault(); handleGradeCardRef.current("again"); }
        else if (e.key === "2") { e.preventDefault(); handleGradeCardRef.current("hard"); }
        else if (e.key === "3") { e.preventDefault(); handleGradeCardRef.current("good"); }
        else if (e.key === "4") { e.preventDefault(); handleGradeCardRef.current("easy"); }
      }
    };
    window.addEventListener("keydown", onReviewKeyDown, true);
    return () => window.removeEventListener("keydown", onReviewKeyDown, true);
  }, [activeReviewDeck, isFlipped]);
  const [isFlashcardConfigOpen, setIsFlashcardConfigOpen] = useState(false);
  useEffect(() => {
    if (isFlashcardConfigOpen) {
      getAllBooksFromDB(activeWorkspace?.id).then((b) => {
        const valid = b.filter((item) => !item.trashed && item.blob);
        setAvailableFlashcardBooks(valid);
        if (!selectedFlashcardSourceId) {
          if (flashcardSourceType === "book" && valid.length > 0) {
            setSelectedFlashcardSourceId(valid[0].id);
          } else if (activePageId) {
            setSelectedFlashcardSourceId(activePageId);
          }
        }
      });
    }
  }, [isFlashcardConfigOpen, activeWorkspace?.id]);


  const [flashcardCount, setFlashcardCount] = useState<number>(10);
  const [randomizeDeck, setRandomizeDeck] = useState<boolean>(true);
  const [flashcardSourceType, setFlashcardSourceType] = useState<"note" | "book">("note");
  const [selectedFlashcardSourceId, setSelectedFlashcardSourceId] = useState<string>("");
  const [availableFlashcardBooks, setAvailableFlashcardBooks] = useState<StoredBook[]>([]);
  const [flashcardAutoScale, setFlashcardAutoScale] = useState<boolean>(false);
  const [isFlashcardSourceMenuOpen, setIsFlashcardSourceMenuOpen] = useState<boolean>(false);
  const flashcardSourceMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isFlashcardConfigOpen) {
      setIsFlashcardSourceMenuOpen(false);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (
        flashcardSourceMenuRef.current &&
        !flashcardSourceMenuRef.current.contains(e.target as Node)
      ) {
        setIsFlashcardSourceMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFlashcardSourceMenuOpen) {
          e.stopPropagation();
          setIsFlashcardSourceMenuOpen(false);
        } else {
          setIsFlashcardConfigOpen(false);
        }
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isFlashcardConfigOpen, isFlashcardSourceMenuOpen]);

  const [diagnosticExam, setDiagnosticExam] = useState<(Task & { daysRemaining: number }) | null>(null);
  const [diagnosticQuestions, setDiagnosticQuestions] = useState<DiagnosticQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [dismissEveningNudge, setDismissEveningNudge] = useState(false);
  const [welcomeFinished, setWelcomeFinished] = useState(false);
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

  const [newTitle, setNewTitle] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [newTaskDate, setNewTaskDate] = useState<string>(toLocalDateString(new Date()));

  const [chatSessions, setChatSessions] = useState<AIChatSession[]>([]);
  const [activeChatSessionId, setActiveChatSessionId] = useState<string | null>(null);
  const [isHistoryViewOpen, setIsHistoryViewOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [copiedAiMsgIdx, setCopiedAiMsgIdx] = useState<number | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  // Use a ref to guarantee we always read the most up-to-date active session ID without stale closure issues
  const activeChatSessionIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeChatSessionIdRef.current = activeChatSessionId;
  }, [activeChatSessionId]);

  // Load chat sessions on mount
  useEffect(() => {
    const saved = loadChatSessions();
    if (saved && saved.length > 0) {
      setChatSessions(saved);
      setActiveChatSessionId(saved[0].id);
      activeChatSessionIdRef.current = saved[0].id;
      setChatMessages(saved[0].messages.map((m) => ({ role: m.role as "user" | "model", text: m.text })));
    }
  }, []);

  const handleStartNewChat = () => {
    setActiveChatSessionId(null);
    activeChatSessionIdRef.current = null;
    setChatMessages([]);
    setIsHistoryViewOpen(false);
  };

  const handleSelectChatSession = (session: AIChatSession) => {
    setActiveChatSessionId(session.id);
    activeChatSessionIdRef.current = session.id;
    setChatMessages(session.messages.map((m) => ({ role: m.role as "user" | "model", text: m.text })));
    setIsHistoryViewOpen(false);
  };

  const handleDeleteChatSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const filtered = chatSessions.filter((s) => s.id !== id);
    setChatSessions(filtered);
    saveChatSessions(filtered);
    if (activeChatSessionIdRef.current === id) {
      if (filtered.length > 0) {
        handleSelectChatSession(filtered[0]);
      } else {
        handleStartNewChat();
      }
    }
  };
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const editorRef = useRef<EditorHandle>(null);

    useEffect(() => {
    const handleGenericNotification = (e: any) => {
      const { title, body, type } = e.detail || {};
      if (title && body) {
        triggerInAppNotification(title, body, type || "info");
      }
    };
    window.addEventListener("app-notification", handleGenericNotification);
    return () => window.removeEventListener("app-notification", handleGenericNotification);
  }, []);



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
      const path = event.composedPath ? event.composedPath() : [];
      const target = event.target as Node;

      if (toolsMenuRef.current && !toolsMenuRef.current.contains(target) && !path.includes(toolsMenuRef.current)) {
        setIsToolsMenuOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(target) && !path.includes(notifDropdownRef.current)) {
        setIsNotificationCenterOpen(false);
      }
      const isColorTrigger = (target as HTMLElement)?.closest?.("[data-color-picker-trigger]");
      if (!isColorTrigger && colorPickerRef.current && !colorPickerRef.current.contains(target) && !path.includes(colorPickerRef.current)) {
        setColorPickerTarget(null);
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    async function loadData() {
      await initFilesystem();

      const isInitialized = typeof window !== "undefined" && localStorage.getItem("uni_planner_initialized") === "true";
      const diskTasks = await loadLocalTasks();
      let loadedTasks: Task[] = [];

      if (diskTasks !== null) {
        loadedTasks = diskTasks;
        setTasks(diskTasks);
      } else {
        loadedTasks = [];
        setTasks([]);
        if (typeof window !== "undefined" && !isInitialized) {
          localStorage.setItem("uni_planner_initialized", "true");
        }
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
        setCourseGrades([]);
      }

      const savedSessions = await loadStudySessions();
      if (savedSessions) setStudySessions(savedSessions);

      const savedDecks = await loadDecks(activeWorkspace?.id);
      if (savedDecks) setDecks(savedDecks);

      const meta = await loadAppMetadata();

      const initialTodos = await loadWorkspaceQuickTodos<QuickTodoItem[]>(activeWorkspace?.id);
      if (initialTodos && initialTodos.length > 0) {
        setQuickTodos(initialTodos);
      } else {
        setQuickTodos([]);
      }

      const rawDiskPages = await loadNoteFiles<PageDoc[]>(activeWorkspace?.id || "ws_default");
      const trashedIdSet = new Set<string>((meta.trashedPages || []).map((p: PageDoc) => p?.id).filter(Boolean));
      const diskPages = rawDiskPages ? rawDiskPages.filter((p) => p?.id && !trashedIdSet.has(p.id)) : null;
      if (meta.trashedExams) setTrashedExams(meta.trashedExams);
      if (meta.trashedFolders) setTrashedFolders(meta.trashedFolders);
      if (meta.trashedPages) {
        const seen = new Set<string>();
        setTrashedPages(meta.trashedPages.filter((p: PageDoc) => p?.id && !seen.has(p.id) && seen.add(p.id)));
      }
      if (meta.trashedSessions) setTrashedSessions(meta.trashedSessions);
      if (meta.folders && meta.folders.length > 0) setFolders(meta.folders);
      if (meta.layout === "list" || meta.layout === "board" || meta.layout === "month") {
        setPlannerLayout(meta.layout);
      }



      if (diskPages && diskPages.length > 0) {
        try {
          // Cross-reference fallback localStorage to recover missing folderId links if wiped
          let localPages: any[] = [];
          try {
            localPages = JSON.parse(localStorage.getItem("uni_planner_pages") || "[]");
          } catch {}

          const parsed: PageDoc[] = diskPages.map((dp: any) => {
            if (!dp.folderId) {
              const matched = localPages.find((lp: any) => lp.id === dp.id);
              if (matched && matched.folderId) {
                dp.folderId = matched.folderId;
                // Re-save recovered folder association back to disk
                saveNoteFile(dp.id, dp.title, dp.markdown, dp.jsonContent, {
                  folderId: dp.folderId,
                  color: dp.color || matched.color,
                  linkedTaskId: dp.linkedTaskId || matched.linkedTaskId,
                  workspaceId: dp.workspaceId || activeWorkspace?.id || "ws_default",
                });
              }
            }
            return dp;
          });

          if (parsed.length > 0) {
            setPages(parsed);
            setActivePageId(parsed[0].id);
          }
        } catch (e) { console.error(e); }
      } else {
        const welcomeGuide: PageDoc = {
          id: "page-welcome-guide",
          title: "Getting Started with UniPlanner Notes",
          jsonContent: "",
          markdown: [
            "# Getting Started with UniPlanner Notes",
            "",
            "Welcome to your local-first academic notebook. Everything you write is saved automatically to **~/Documents/UniPlanner/Notes** as portable Markdown with version snapshots.",
            "",
            "## 1. Fast Formatting & Slash Commands",
            "- Type **/** anywhere on a new line to insert headings, bullet lists, numbered steps, checklists, quotes, or code blocks.",
            "- Use standard Markdown shortcuts (**#** for H1, **##** for H2, **-** for bullets, **[]** for tasks, **>** for callouts).",
            "- Headings (**#**, **##**, **###**) automatically populate the **Outline** panel on the right for instant navigation.",
            "",
            "## 2. Workspace Modes (Top-Right Switcher)",
            "- **Notes**: Distraction-free block editor for structured lecture notes and summaries.",
            "- **Split**: View your notes side-by-side while referencing materials.",
            "- **Slides**: Open any uploaded course PDF deck alongside your note and insert clickable **Slide X** jump badges.",
            "",
            "## 3. Lecture Mode vs. Study Mode",
            "- **Lecture Mode**: Optimized for fast capture during live classes.",
            "- **Study Mode**: Designed for active review, condensing key concepts, and exam prep.",
            "",
            "## 4. Connect Everything to Your Courses",
            "- **Folders & Colors**: Organize pages into color-coded subject folders in the left sidebar.",
            "- **Course & Task Linking**: Tag a note to a course or assignment from the toolbar above so it appears in **Course Hub** and **Academic Planner**.",
            "- **1-Click Flashcards**: Click **Flashcards** in the top bar to generate active-recall cards directly from your note.",
            "- **Version History & Export**: Restore earlier revisions anytime via **History**, or export clean **.md** files via **Export**."
          ].join("\n"),
          color: "indigo",
          workspaceId: activeWorkspace?.id || "ws_default"
        };
        setPages([welcomeGuide]);
        setActivePageId(welcomeGuide.id);
        saveNoteFile(welcomeGuide.id, welcomeGuide.title, welcomeGuide.markdown, "", {
          color: "indigo",
          workspaceId: activeWorkspace?.id || "ws_default"
        });
      }

      hydratedWsIdRef.current = activeWorkspace?.id || "ws_default";
      setLoaded(true);
    }

    loadData();
  }, []);

  useEffect(() => {
    if (!loaded || isSwitchingWsRef.current) return;
    if (activeWorkspace?.id && hydratedWsIdRef.current !== activeWorkspace.id) return;
    setSaveStatus("saving");

    const timer = setTimeout(() => {
      saveLocalTasks(tasks, activeWorkspace?.id);
      saveLocalGrades(courseGrades, activeWorkspace?.id);
      saveStudySessions(studySessions);
      saveDecks(decks, activeWorkspace?.id);

      saveWorkspaceFolders(folders, activeWorkspace?.id);
      saveWorkspaceQuickTodos(quickTodos, activeWorkspace?.id);
      saveWorkspaceExamReadiness(examReadiness, activeWorkspace?.id);
      saveAppMetadata({
        folders,
        trashedPages,
        trashedFolders,
        trashedExams,
        layout: plannerLayout,
      });

      // Periodic Disk Snapshot for Active Pages
      pages.forEach((p) => {
        if ((p.markdown && p.markdown.trim().length > 0) || (p.jsonContent && p.jsonContent.length > 5 && p.jsonContent !== "[]")) {
          saveVaultSnapshot(p.id, {
            timestamp: new Date().toISOString(),
            title: p.title,
            markdown: p.markdown,
            jsonContent: p.jsonContent
          });
        }
      });

      setSaveStatus("saved");
    }, 400);

    return () => clearTimeout(timer);
  }, [tasks, plannerLayout, pages, folders, quickTodos, trashedPages, trashedFolders, trashedExams, examReadiness, courseGrades, studySessions, decks, loaded, activeWorkspace?.id]);

  // Isolated into PomodoroTimer component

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
    const todayStr = toLocalDateString(new Date());
    setQuickTodos((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextDone = !t.done;
        return { ...t, done: nextDone, completedAt: nextDone ? todayStr : undefined };
      })
    );
  };

  const handleDeleteQuickTodo = (id: string) => {
    setQuickTodos((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveWorkspaceQuickTodos(next, activeWorkspace?.id);
      return next;
    });
  };

    const handleToggleQuickTodoPinNote = (todoId: string, noteId: string) => {
    setQuickTodos((prev) => {
      const next = prev.map((t) => {
        if (t.id !== todoId) return t;
        const currentPins = t.linkedNoteIds || [];
        const nextPins = currentPins.includes(noteId)
          ? currentPins.filter((id: string) => id !== noteId)
          : [...currentPins, noteId];
        return { ...t, linkedNoteIds: nextPins };
      });
      saveWorkspaceQuickTodos(next, activeWorkspace?.id);
      return next;
    });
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
    setQuickTodos((prev) => {
      const next = prev.filter((t) => !t.done);
      saveAppMetadata({
        folders,
        quickTodos: next,
        trashedPages,
        trashedFolders,
        trashedExams,
        examReadiness,
        layout: plannerLayout,
      });
      return next;
    });
  };

  // FOLDER MANAGEMENT MODAL
  const handleOpenCreateFolderModal = () => {
    setConfirmDeleteFolder(false);
    setFolderModalMode("create");
    setFolderNameInput("");
    setFolderColorInput("indigo");
    setIsFolderModalOpen(true);
  };

  const handleOpenRenameFolderModal = (folder: NoteFolder, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteFolder(false);
    setFolderModalMode("rename");
    setTargetFolderId(folder.id);
    setFolderNameInput(folder.name);
    setFolderColorInput(folder.color || "");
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
      if (folderColorInput) {
        saveCourseColor(newFolder.name, folderColorInput);
      }
      triggerInAppNotification("Folder Created", `Created "${newFolder.name}"`, "info");
    } else if (folderModalMode === "rename" && targetFolderId) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === targetFolderId
            ? { ...f, name: folderNameInput.trim(), color: folderColorInput }
            : f
        )
      );
      if (folderColorInput) {
        saveCourseColor(folderNameInput.trim(), folderColorInput);
      }
      triggerInAppNotification("Folder Updated", `Updated folder settings.`, "info");
    }

    setIsFolderModalOpen(false);
    setFolderNameInput("");
    setTargetFolderId(null);
  };

  // Keep Notes folder colors synced when a course color changes anywhere (e.g. Timetable)
  useEffect(() => {
    const syncFolderColors = (e?: Event) => {
      const customEvent = e as CustomEvent<{ colors?: Record<string, string> }> | undefined;
      const colors = customEvent?.detail?.colors || getSavedCourseColors();
      setFolders((prev) => {
        let changed = false;
        const next = prev.map((f) => {
          const themeKey = getThemeForCourse(f.name, colors).name.toLowerCase();
          if ((f.color || "").toLowerCase() !== themeKey) {
            changed = true;
            return { ...f, color: themeKey };
          }
          return f;
        });
        return changed ? next : prev;
      });
    };
    window.addEventListener("uni_planner_color_change", syncFolderColors);
    return () => window.removeEventListener("uni_planner_color_change", syncFolderColors);
  }, []);

  const handleToggleFolderCollapse = (folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, collapsed: !f.collapsed } : f))
    );
  };

  const handleDeleteFolder = (folderId: string, e?: React.SyntheticEvent, forceKind?: "folder" | "course") => {
    if (e && typeof e.stopPropagation === "function") {
      e.stopPropagation();
    }
    const folderToDelete = folders.find((f) => f.id === folderId);
    if (!folderToDelete) return;

    const childPages = pages.filter((p) => p.folderId === folderId);
    setTrashedFolders((prev) => {
      const itemToTrash: NoteFolder = forceKind ? { ...folderToDelete, kind: forceKind } : folderToDelete;
      const next = [itemToTrash, ...prev];
      saveAppMetadata({ folders: folders.filter((f) => f.id !== folderId), trashedFolders: next, trashedPages, trashedExams, layout: plannerLayout });
      return next;
    });
    setTrashedPages((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      return [...childPages.filter((p) => !existingIds.has(p.id)), ...prev];
    });

    const updatedFolders = folders.filter((f) => f.id !== folderId);
    const updatedPages = pages.filter((p) => p.folderId !== folderId);
    setFolders(updatedFolders);
    setPages(updatedPages);
    try {
      localStorage.setItem("uni_planner_folders", JSON.stringify(updatedFolders));
      localStorage.setItem("uni_planner_pages", JSON.stringify(updatedPages));
    } catch {}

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

  const handleTrashDeck = (deckId: string) => {
    const deckToTrash = decks.find((d) => d.id === deckId);
    if (!deckToTrash) return;
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    setTrashedDecks((prev) => [deckToTrash, ...prev]);
    triggerInAppNotification("Deck Moved to Trash", `"${deckToTrash.title}" moved to trash.`, "info");
  };

  const handleCreateDeck = (title: string, course: string) => {
    const newDeck: FlashcardDeck = {
      id: "deck_" + Date.now(),
      title,
      course,
      cards: [],
    };
    setDecks((prev) => [newDeck, ...prev]);
    triggerInAppNotification("Deck Created", `Deck "${title}" is ready.`, "info");
  };

  const handleStartReview = (deck: FlashcardDeck) => {
    if (!deck.cards || deck.cards.length === 0) {
      triggerInAppNotification("Deck Empty", "Add some flashcards to this deck before reviewing.", "info");
      return;
    }
    setActiveReviewDeck(deck);
    setReviewCardIndex(0);
    setIsFlipped(false);
  };

  const handleAddCardToDeck = (deckId: string, question: string, answer: string) => {
    const newCard: Flashcard = {
      id: "card_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
      question,
      answer,
      easeFactor: 2.5,
      intervalDays: 1,
      nextReviewDate: toLocalDateString(new Date()),
    };
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: [...d.cards, newCard] }
          : d
      )
    );
    triggerInAppNotification("Card Added", "New flashcard added to deck.", "info");
  };

  const handleDeleteCardFromDeck = (deckId: string, cardId: string) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) }
          : d
      )
    );
    triggerInAppNotification("Card Deleted", "Card removed from deck.", "info");
  };

  const handleRestoreDeck = (deck: FlashcardDeck) => {
    setTrashedDecks((prev) => prev.filter((d) => d.id !== deck.id));
    setDecks((prev) => [deck, ...prev]);
    triggerInAppNotification("Deck Restored", `"${deck.title}" restored to Flashcards.`, "info");
  };

  const handlePermanentDeleteDeck = (deckId: string) => {
    setTrashedDecks((prev) => prev.filter((d) => d.id !== deckId));
    triggerInAppNotification("Permanently Deleted", "Deck permanently removed.", "info");
  };

  const handleEmptyAllTrash = async () => {
    // 1. Immediately wipe trashed sessions
    setTrashedSessions([]);
      setTrashedDecks([]);
      localStorage.removeItem("uni_planner_trashed_decks");
    try {
      localStorage.removeItem("uni_planner_trashed_sessions");
      safeSetLocalStorage("uni_planner_trashed_sessions", "[]");
    } catch (e) {
      console.error(e);
    }


    try {
      // Purge physical note files from disk
      if (Array.isArray(trashedPages)) {
        for (const p of trashedPages) {
          if (p?.id) await deleteNoteFile(p.id);
        }
      }

      // Purge trashed workspaces
      await emptyTrashedWorkspaces();

      // Wipe React state
      setTrashedPages([]);
      setTrashedFolders([]);
      setTrashedExams([]);

      // Persist wiped trash to metadata
      saveAppMetadata({
        trashedPages: [],
        trashedFolders: [],
        trashedExams: [],
        trashedSessions: []
      });

      // 3. Purge custom book folders for active workspace
      try {
        const wsId = activeWorkspace?.id || "ws_default";
        const customFoldersKey = wsId === "ws_default"
          ? "uni_planner_book_custom_folders"
          : `uni_planner_book_custom_folders_${wsId}`;
        const rawFolders = localStorage.getItem(customFoldersKey);
        if (rawFolders) {
          const parsed = JSON.parse(rawFolders);
          const activeOnly = parsed.filter((f: any) => !f.trashed);
          safeSetLocalStorage(customFoldersKey, JSON.stringify(activeOnly));
        }
      } catch (e) {
        console.error("Failed to clean custom folders:", e);
      }

      // 4. Purge IndexedDB books if present
      if (Array.isArray(trashedBooks) && trashedBooks.length > 0) {
        for (const b of trashedBooks) {
          try {
            await deleteBookFromDB(b.id, activeWorkspace?.id);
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
      safeSetLocalStorage("uni_planner_trash", "[]");
      safeSetLocalStorage("uni_planner_trashed_folders", "[]");
      safeSetLocalStorage("uni_planner_trashed_exams", "[]");
      setTrashedPages([]);
      setTrashedFolders([]);
      setTrashedExams([]);
    }
  
  };

  const handleChangeColor = (targetId: string, type: "folder" | "page", colorName: string) => {
    if (type === "folder") {
      setFolders((prev) => {
        const updated = prev.map((f) => (f.id === targetId ? { ...f, color: colorName } : f));
        safeSetLocalStorage("uni_planner_folders", JSON.stringify(updated));
        return updated;
      });
    } else {
      setPages((prev) => {
        const updated = prev.map((p) => (p.id === targetId ? { ...p, color: colorName } : p));
        const target = updated.find((p) => p.id === targetId);
        if (target) {
          saveNoteFile(target.id, target.title, target.markdown, target.jsonContent, {
            folderId: target.folderId,
            color: colorName,
            linkedTaskId: target.linkedTaskId,
            workspaceId: target.workspaceId || activeWorkspace?.id || "ws_default",
          });
        }
        safeSetLocalStorage("uni_planner_pages", serializePagesMetadata(updated));
        return updated;
      });
    }
    setColorPickerTarget(null);
  };

  const handleMovePageToFolder = (pageId: string, targetFolderId?: string) => {
    setPages((prev) => {
      const updated = prev.map((p) => (p.id === pageId ? { ...p, folderId: targetFolderId } : p));
      const target = updated.find((p) => p.id === pageId);
      if (target) {
        saveNoteFile(target.id, target.title, target.markdown, target.jsonContent, {
          folderId: targetFolderId,
          color: target.color,
          linkedTaskId: target.linkedTaskId,
          workspaceId: target.workspaceId || activeWorkspace?.id || "ws_default",
        });
      }
      return updated;
    });
  };

  
  const handleNoteImported = (importedPage: PageDoc) => {
    setPages((prev) => [...prev, importedPage]);
    setActivePageId(importedPage.id);
    setActiveTab("notes");
  };

  const handleCreatePageInFolder = (folderId?: string, courseName?: string) => {
    let resolvedFolderId = folderId;
    let parentFolder = folders.find((f) => f.id === resolvedFolderId);
    const trimmedCourse = courseName?.trim() || "";
    const savedColors = getSavedCourseColors();
    const resolvedThemeKey = trimmedCourse
      ? getThemeForCourse(trimmedCourse, savedColors).name.toLowerCase()
      : parentFolder?.name
        ? getThemeForCourse(parentFolder.name, savedColors).name.toLowerCase()
        : parentFolder?.color || "indigo";

    if (!parentFolder && trimmedCourse) {
      const normalized = trimmedCourse.toLowerCase().replace(/\s+/g, " ");
      parentFolder = folders.find(
        (f) => f.name.trim().toLowerCase().replace(/\s+/g, " ") === normalized
      );
      if (parentFolder) {
        resolvedFolderId = parentFolder.id;
      } else {
        const newFolder = {
          id: "folder-" + Date.now(),
          name: trimmedCourse,
          color: resolvedThemeKey,
          collapsed: false,
          workspaceId: activeWorkspace?.id || "ws_default",
        };
        setFolders((prev) => [...prev, newFolder]);
        parentFolder = newFolder;
        resolvedFolderId = newFolder.id;
      }
    }

    const todayStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const newTitle = trimmedCourse ? `${trimmedCourse} — Notes (${todayStr})` : "Untitled Page";
    const initialMarkdown = trimmedCourse
      ? `# ${trimmedCourse}\n\n> Date: ${todayStr}\n\n## Key Concepts\n- \n\n## Notes\n\n\n## Questions & Follow-ups\n- \n`
      : "";

    const newPage: PageDoc = {
      id: "page-" + Date.now(),
      title: newTitle,
      jsonContent: "",
      markdown: initialMarkdown,
      folderId: resolvedFolderId,
      color: resolvedThemeKey,
      workspaceId: activeWorkspace?.id || "ws_default"
    };

    setPages((prev) => [...prev, newPage]);
    setActivePageId(newPage.id);
    setActiveTab("notes");
    saveNoteFile(newPage.id, newPage.title, initialMarkdown, "", {
      folderId: newPage.folderId,
      color: newPage.color,
      linkedTaskId: newPage.linkedTaskId,
      workspaceId: activeWorkspace?.id || "ws_default",
    });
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
    saveNoteFile(newPage.id, newPage.title, newPage.markdown, "", {
      workspaceId: activeWorkspace?.id || "ws_default",
    });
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

  const handleGenerateFlashcardsFromNote = async (
    count: number = flashcardCount,
    shouldRandomize: boolean = randomizeDeck,
    autoScale: boolean = flashcardAutoScale
  ) => {
    setIsFlashcardConfigOpen(false);
    setIsFlashcardSourceMenuOpen(false);
    let noteText = "";
    let deckTitle = "Study Deck";
    let deckCourse = "GENERAL";

    if (flashcardSourceType === "book") {
      const targetBook =
        availableFlashcardBooks.find((b) => b.id === selectedFlashcardSourceId) ||
        availableFlashcardBooks[0];
      if (!targetBook || !targetBook.blob) {
        triggerInAppNotification(
          "No Book Selected",
          "Please select a valid book or slide deck to extract text.",
          "info"
        );
        return;
      }
      triggerInAppNotification(
        "Extracting Content",
        "Reading document chapters and slides via PDF engine...",
        "info"
      );
      try {
        noteText = await extractTextFromPdf(targetBook.blob);
        deckTitle = targetBook.name.replace(/\.pdf$/i, "") + " Flashcards";
        deckCourse = targetBook.folderId || "COURSE MATERIAL";
      } catch (err: any) {
        triggerInAppNotification(
          "Extraction Error",
          "Failed to extract text from PDF: " + (err?.message || "Unknown error"),
          "info"
        );
        return;
      }
    } else {
      const targetNote =
        pages.find((p) => p.id === (selectedFlashcardSourceId || activePageId)) || activePage;
      if (targetNote?.id === activePage?.id && editorRef.current?.getMarkdown) {
        try {
          noteText = await editorRef.current.getMarkdown();
        } catch {}
      }
      if (!noteText.trim()) {
        noteText = targetNote?.markdown?.trim() || "";
      }
      if (!noteText.trim() && targetNote?.jsonContent) {
        try {
          const blocks = JSON.parse(targetNote.jsonContent);
          if (Array.isArray(blocks)) {
            noteText = blocks
              .map((b: any) =>
                Array.isArray(b.content) ? b.content.map((c: any) => c.text || "").join(" ") : ""
              )
              .join("\n");
          }
        } catch {}
      }
      deckTitle = (targetNote?.title || "Lecture Note") + " Deck";
      deckCourse = targetNote?.title ? "REVIEW" : "GENERAL";
    }

    const cleanedText = noteText.trim();
    if (!cleanedText) {
      triggerInAppNotification(
        "Content Empty",
        "The selected source contains no readable text to generate cards from.",
        "info"
      );
      return;
    }

    setGeneratingDeck(true);

    try {
      const geminiKey = getActiveGeminiKey();
      if (!geminiKey) {
        setIsAiSettingsOpen(true);
        return;
      }
      const ai = new GoogleGenAI({ apiKey: geminiKey });

      // Auto-scale computes ~1 card per 2,200 chars (~2-3 book pages), clamped to [10, 100]
      const computedAutoCount = Math.min(
        100,
        Math.max(10, Math.round(cleanedText.length / 2200))
      );
      const targetTotal = autoScale
        ? computedAutoCount
        : Math.min(Math.max(count || 15, 5), 100);

      // Partition long documents into stratified sections (max ~15 cards & ~28k chars per section)
      const byCardQuota = Math.ceil(targetTotal / 15);
      const byLengthQuota = Math.ceil(cleanedText.length / 28000);
      const sectionCount = Math.min(10, Math.max(1, byCardQuota, byLengthQuota));
      const chunkSize = Math.ceil(cleanedText.length / sectionCount);

      const allGeneratedCards: { question: string; answer: string }[] = [];
      const seenQuestions = new Set<string>();

      for (let sIdx = 0; sIdx < sectionCount; sIdx++) {
        const remainingNeeded = targetTotal - allGeneratedCards.length;
        if (remainingNeeded <= 0) break;

        const sectionsLeft = sectionCount - sIdx;
        const sectionQuota = Math.max(2, Math.ceil(remainingNeeded / sectionsLeft));
        const sliceStart = sIdx * chunkSize;
        const sliceEnd = Math.min(cleanedText.length, (sIdx + 1) * chunkSize);
        const sectionText = cleanedText.slice(sliceStart, sliceEnd);
        if (!sectionText.trim()) continue;

        if (sectionCount > 1) {
          triggerInAppNotification(
            `Synthesizing Section ${sIdx + 1}/${sectionCount}`,
            `Building ~${sectionQuota} active recall cards from part ${sIdx + 1} of ${sectionCount}...`,
            "info"
          );
        }

        const prompt = `Generate exactly ${sectionQuota} high-yield active recall flashcards from Section ${sIdx + 1} of ${sectionCount} of this study material.
${shouldRandomize ? "Distribute questions evenly across formulas, definitions, mechanisms, and edge cases throughout this section." : "Follow the sequential conceptual progression of this section."}
Rules:
- Each card must test one distinct, exam-relevant concept (no duplicate or trivial questions).
- Keep questions crisp and answers clear, accurate, and self-contained (1-3 sentences).
- Return a strict JSON array of objects with 'question' and 'answer' strings.

Study material (Part ${sIdx + 1}/${sectionCount}):
${sectionText}`;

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
          let cleanText = response.text.trim();
          if (cleanText.startsWith("```")) {
            cleanText = cleanText
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/, "")
              .trim();
          }
          try {
            const parsedCards = JSON.parse(cleanText);
            if (Array.isArray(parsedCards)) {
              for (const item of parsedCards) {
                const q = String(item?.question || "").trim();
                const a = String(item?.answer || "").trim();
                if (!q || !a) continue;
                const normKey = q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
                if (!seenQuestions.has(normKey)) {
                  seenQuestions.add(normKey);
                  allGeneratedCards.push({ question: q, answer: a });
                }
              }
            }
          } catch (err) {
            console.warn(`Failed to parse flashcard JSON for section ${sIdx + 1}:`, err);
          }
        }
      }

      if (allGeneratedCards.length === 0) {
        triggerInAppNotification(
          "Generation Failed",
          "Could not extract valid flashcards from this material.",
          "info"
        );
        return;
      }

      const todayStr = toLocalDateString(new Date());
      const processedCards = allGeneratedCards.slice(0, targetTotal);

      // True Fisher-Yates shuffle when randomization is enabled
      if (shouldRandomize) {
        for (let i = processedCards.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [processedCards[i], processedCards[j]] = [processedCards[j], processedCards[i]];
        }
      }

      const currentTimestamp = typeof window !== "undefined" ? window.performance.now() : 0;
      const newDeck: FlashcardDeck = {
        id: `deck-${Date.now()}-${Math.floor(currentTimestamp)}`,
        course: deckCourse,
        title: deckTitle,
        cards: processedCards.map((c, i) => ({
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
      triggerInAppNotification(
        "Flashcards Generated",
        `Created deck with ${newDeck.cards.length} cards across ${sectionCount} section${sectionCount > 1 ? "s" : ""}!`,
        "info"
      );
    } catch (err: any) {
      triggerInAppNotification(
        "Generation Failed",
        err?.message || "Could not generate flashcards.",
        "info"
      );
    } finally {
      setGeneratingDeck(false);
    }
  };

  const computeNextInterval = (card: Flashcard, rating: "again" | "hard" | "good" | "easy") => {
    const baseInterval = Math.max(1, card.intervalDays || 1);
    let newEase = card.easeFactor || 2.5;
    let newInterval = baseInterval;

    if (rating === "again") {
      newInterval = 1;
      newEase = Math.max(1.3, Number((newEase - 0.2).toFixed(2)));
    } else if (rating === "hard") {
      newInterval = baseInterval === 1 ? 2 : Math.max(baseInterval + 1, Math.round(baseInterval * 1.2));
      newEase = Math.max(1.3, Number((newEase - 0.15).toFixed(2)));
    } else if (rating === "good") {
      newInterval = baseInterval === 1 ? 3 : Math.max(baseInterval + 1, Math.round(baseInterval * newEase));
    } else if (rating === "easy") {
      newEase = Number((newEase + 0.15).toFixed(2));
      newInterval = baseInterval === 1 ? 4 : Math.max(baseInterval + 2, Math.round(baseInterval * newEase * 1.3));
    }
    return { newInterval, newEase };
  };

  const handleGradeCard = (rating: "again" | "hard" | "good" | "easy") => {
    if (!activeReviewDeck) return;
    const currentCard = activeReviewDeck.cards[reviewCardIndex];
    if (!currentCard) return;
    const { newInterval, newEase } = computeNextInterval(currentCard, rating);

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + newInterval);
    const updatedCard: Flashcard = {
      ...currentCard,
      easeFactor: newEase,
      intervalDays: newInterval,
      nextReviewDate: toLocalDateString(nextDate),
    };

    const updatedCards = activeReviewDeck.cards.map((c: Flashcard, idx: number) => (idx === reviewCardIndex ? updatedCard : c));
    const updatedDeck = { ...activeReviewDeck, cards: updatedCards };

    setActiveReviewDeck(updatedDeck);
    setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));

    setTodayRecallCount((prev) => {
      const next = prev + 1;
      try {
        const todayKey = toLocalDateKey(new Date());
        const raw = localStorage.getItem("uni_planner_daily_recall");
        const map = raw ? JSON.parse(raw) : {};
        map[todayKey] = next;
        localStorage.setItem("uni_planner_daily_recall", JSON.stringify(map));
      } catch {}
      return next;
    });

    if (reviewCardIndex + 1 < activeReviewDeck.cards.length) {
      setReviewCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    } else {
      triggerInAppNotification("Review Complete!", "All cards in this session reviewed.", "info");
      setActiveReviewDeck(null);
    }
  };
  handleGradeCardRef.current = handleGradeCard;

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
      const geminiKey = getActiveGeminiKey();
      if (!geminiKey) return;
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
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
      zip.file("schedule_classes.json", JSON.stringify(scheduleClasses, null, 2));
      zip.file("exam_readiness.json", JSON.stringify(examReadiness, null, 2));
      if (studyProfile) {
        zip.file("profile_calibration.json", JSON.stringify(studyProfile, null, 2));
      }
      try {
        const bookmarksRaw = localStorage.getItem("uni_planner_book_bookmarks");
        if (bookmarksRaw) zip.file("book_bookmarks.json", bookmarksRaw);
        const pomoRaw = localStorage.getItem("uni_planner_pomodoro_settings");
        if (pomoRaw) zip.file("pomodoro_settings.json", pomoRaw);
        const wsRaw = localStorage.getItem("uni_planner_workspaces");
        if (wsRaw) zip.file("workspaces.json", wsRaw);

        const extraPrefs: Record<string, string> = {};
        [
          "uni_planner_daily_recall",
          "uni_planner_course_colors",
          "uni_planner_grading_scale",
          "uni_planner_layout",
        ].forEach((k) => {
          const v = localStorage.getItem(k);
          if (v !== null) extraPrefs[k] = v;
        });
        if (Object.keys(extraPrefs).length > 0) {
          zip.file("preferences_and_telemetry.json", JSON.stringify(extraPrefs, null, 2));
        }
      } catch {}

      const targetWs = activeWorkspace?.id || "ws_default";
      const bookFoldersKey = targetWs === "ws_default"
        ? "uni_planner_book_custom_folders"
        : `uni_planner_book_custom_folders_${targetWs}`;
      const bookFoldersRaw = localStorage.getItem(bookFoldersKey);
      if (bookFoldersRaw) {
        zip.file("book_custom_folders.json", bookFoldersRaw);
      }

      const notesFolder = zip.folder("Notes");
      pages.forEach((page) => {
        const safeTitle = (page.title || "Untitled").replace(/[/\\?%*:|"<>]/g, "_");
        notesFolder?.file(`${safeTitle}.md`, page.markdown || "");
        notesFolder?.file(`${page.id}.json`, JSON.stringify({ ...page, workspaceId: targetWs }, null, 2));
      });

      try {
        const wsBooks = await getAllBooksFromDB(targetWs);
        if (wsBooks && wsBooks.length > 0) {
          const booksFolder = zip.folder("CourseBooks");
          const manifest = [];
          for (const b of wsBooks) {
            const { blob, ...meta } = b;
            let binaryFile: string | undefined;
            if (blob) {
              binaryFile = `${b.id}.bin`;
              const buf = await blob.arrayBuffer();
              booksFolder?.file(binaryFile, buf);
            }
            manifest.push({ ...meta, binaryFile });
          }
          booksFolder?.file("manifest.json", JSON.stringify(manifest, null, 2));
        }
      } catch (bookExportErr) {
        console.warn("Could not package IndexedDB books into backup:", bookExportErr);
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateStr = toLocalDateString(new Date());
      link.href = url;
      link.download = `UniPlanner_Backup_${dateStr}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      try {
        localStorage.setItem("uni_planner_last_backup_at", String(Date.now()));
        window.dispatchEvent(new Event("uni_planner_backup_updated"));
      } catch {}
      triggerInAppNotification("Backup Complete", "Downloaded UniPlanner .zip archive.", "info");
    } catch (err) {
      triggerInAppNotification("Backup Error", "Failed to package backup.", "info");
    }
  };

  const handleImportWorkspaceBackup = async (file: File) => {
    try {
      const zip = await JSZip.loadAsync(file);
      let restoredCount = 0;

      const profileFile = zip.file("profile_calibration.json");
      if (profileFile) {
        const rawProfile = await profileFile.async("text");
        const parsedProfile = JSON.parse(rawProfile);
        if (parsedProfile && typeof parsedProfile === "object") {
          localStorage.setItem("uni_planner_profile_v1", JSON.stringify(parsedProfile));
          setStudyProfile(parsedProfile);
          setIsOnboardingOpen(false);
          restoredCount++;
        }
      }

      const wsFile = zip.file("workspaces.json");
      if (wsFile) {
        try {
          const wsText = await wsFile.async("text");
          const parsedWs = JSON.parse(wsText);
          if (Array.isArray(parsedWs) && parsedWs.length > 0) {
            localStorage.setItem("uni_planner_workspaces", JSON.stringify(parsedWs));
            restoredCount++;
          }
        } catch {}
      }

      const tasksFile = zip.file("tasks.json") || zip.file("data/tasks.json");
      if (tasksFile) {
        const parsed = JSON.parse(await tasksFile.async("text"));
        if (Array.isArray(parsed)) { setTasks(parsed); restoredCount++; }
      }

      const gradesFile = zip.file("grades.json") || zip.file("data/grades.json");
      if (gradesFile) {
        const parsed = JSON.parse(await gradesFile.async("text"));
        if (Array.isArray(parsed)) { setCourseGrades(parsed); restoredCount++; }
      }

      const analyticsFile = zip.file("study_analytics.json");
      if (analyticsFile) {
        const parsed = JSON.parse(await analyticsFile.async("text"));
        if (Array.isArray(parsed)) { setStudySessions(parsed); restoredCount++; }
      }

      const decksFile = zip.file("flashcards.json");
      if (decksFile) {
        const parsed = JSON.parse(await decksFile.async("text"));
        if (Array.isArray(parsed)) { setDecks(parsed); restoredCount++; }
      }

      const foldersFile = zip.file("folders.json");
      if (foldersFile) {
        const parsed = JSON.parse(await foldersFile.async("text"));
        if (Array.isArray(parsed)) { setFolders(parsed); restoredCount++; }
      }

      const todosFile = zip.file("quick_todos.json");
      if (todosFile) {
        const parsed = JSON.parse(await todosFile.async("text"));
        if (Array.isArray(parsed)) { setQuickTodos(parsed); restoredCount++; }
      }

      const prefsFile = zip.file("preferences_and_telemetry.json");
      if (prefsFile) {
        const parsedPrefs = JSON.parse(await prefsFile.async("text"));
        if (parsedPrefs && typeof parsedPrefs === "object") {
          Object.entries(parsedPrefs).forEach(([k, v]) => {
            if (typeof v === "string") {
              localStorage.setItem(k, v);
              if (k === "uni_planner_daily_recall") {
                try {
                  const todayKey = toLocalDateKey(new Date());
                  const map = JSON.parse(v);
                  setTodayRecallCount(Number(map?.[todayKey] || 0));
                } catch {}
              }
            }
          });
          restoredCount++;
        }
      }

      const targetWs = activeWorkspace?.id || "ws_default";

      const bookFoldersFile = zip.file("book_custom_folders.json");
      if (bookFoldersFile) {
        const rawBf = await bookFoldersFile.async("text");
        try {
          const parsedBf = JSON.parse(rawBf);
          if (Array.isArray(parsedBf)) {
            const bfKey = targetWs === "ws_default"
              ? "uni_planner_book_custom_folders"
              : `uni_planner_book_custom_folders_${targetWs}`;
            localStorage.setItem(bfKey, JSON.stringify(parsedBf.map((f: any) => ({ ...f, workspaceId: targetWs }))));
            restoredCount++;
          }
        } catch {}
      }

      const classesFile = zip.file("schedule_classes.json");
      if (classesFile) {
        const parsed = JSON.parse(await classesFile.async("text"));
        if (Array.isArray(parsed)) {
          setScheduleClasses(parsed);
          try {
            const clsKey = targetWs === "ws_default" ? "uni_planner_classes" : `uni_planner_classes_${targetWs}`;
            localStorage.setItem(clsKey, JSON.stringify(parsed));
          } catch {}
          restoredCount++;
        }
      }

      const examsFile = zip.file("exam_readiness.json");
      if (examsFile) {
        const parsed = JSON.parse(await examsFile.async("text"));
        if (Array.isArray(parsed)) { setExamReadiness(parsed); restoredCount++; }
      }

      const bookmarksFile = zip.file("book_bookmarks.json");
      if (bookmarksFile) {
        const rawBm = await bookmarksFile.async("text");
        try {
          JSON.parse(rawBm);
          localStorage.setItem("uni_planner_book_bookmarks", rawBm);
          restoredCount++;
        } catch {}
      }

      const pomoFile = zip.file("pomodoro_settings.json");
      if (pomoFile) {
        const rawPomo = await pomoFile.async("text");
        try {
          JSON.parse(rawPomo);
          localStorage.setItem("uni_planner_pomodoro_settings", rawPomo);
          restoredCount++;
        } catch {}
      }

      const noteJsonKeys = Object.keys(zip.files).filter(
        (k) => (k.startsWith("Notes/") || k.startsWith("notes/")) && k.endsWith(".json")
      );
      if (noteJsonKeys.length > 0) {
        const restoredPages = [];
        for (const k of noteJsonKeys) {
          try {
            const pObj = JSON.parse(await zip.files[k].async("text"));
            if (pObj && pObj.id) {
              const scopedNote = { ...pObj, workspaceId: targetWs };
              restoredPages.push(scopedNote);
              await saveNoteFile(
                scopedNote.id,
                scopedNote.title || "Untitled",
                scopedNote.markdown || "",
                scopedNote.jsonContent || "[]",
                {
                  folderId: scopedNote.folderId,
                  color: scopedNote.color,
                  linkedTaskId: scopedNote.linkedTaskId,
                  workspaceId: targetWs,
                }
              );
            }
          } catch {}
        }
        if (restoredPages.length > 0) {
          setPages(restoredPages);
          setActivePageId(restoredPages[0].id);
          restoredCount++;
        }
      }

      const booksManifestFile = zip.file("CourseBooks/manifest.json");
      if (booksManifestFile) {
        try {
          const manifest = JSON.parse(await booksManifestFile.async("text"));
          if (Array.isArray(manifest)) {
            let restoredBooksCount = 0;
            for (const entry of manifest) {
              if (!entry?.id) continue;
              let restoredBlob: Blob | undefined;
              if (entry.binaryFile) {
                const binEntry = zip.file(`CourseBooks/${entry.binaryFile}`);
                if (binEntry) {
                  const arrBuf = await binEntry.async("arraybuffer");
                  restoredBlob = new Blob([arrBuf], { type: "application/pdf" });
                }
              }
              const { binaryFile: _ignored, ...bookMeta } = entry;
              await saveBookToDB({
                ...bookMeta,
                workspaceId: targetWs,
                blob: restoredBlob,
              });
              restoredBooksCount++;
            }
            if (restoredBooksCount > 0) {
              const refreshedBooks = await getAllBooksFromDB(targetWs);
              setTrashedBooks(refreshedBooks.filter((b) => b.trashed));
              window.dispatchEvent(new Event("uni_planner_books_updated"));
              restoredCount++;
            }
          }
        } catch (bookImportErr) {
          console.warn("Could not restore IndexedDB course books from backup:", bookImportErr);
        }
      }

      triggerInAppNotification(
        "Backup Restored",
        `Restored ${restoredCount} workspace datasets & local profile from ${file.name}.`,
        "info"
      );
    } catch (err) {
      console.error("Backup import failed:", err);
      triggerInAppNotification("Restore Error", "Could not read backup .zip archive.", "info");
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
        window.dispatchEvent(new Event("toggle-left-sidebar"));
      } else if (isCmd && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setIsRightSidebarOpen((prev) => !prev);
      } else if (isCmd && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreatePageInFolder();
      } else if (isCmd && e.key === "1") {
        e.preventDefault();
        setActiveTab("coursehub");
      } else if (isCmd && e.key === "2") {
        e.preventDefault();
        setActiveTab("planner");
      } else if (isCmd && e.key === "3") {
        e.preventDefault();
        setActiveTab("notes");
      } else if (isCmd && e.key === "4") {
        e.preventDefault();
        setActiveTab("grades");
      } else if (isCmd && e.key === "5") {
        e.preventDefault();
        setActiveTab("timetable");
      } else if (isCmd && e.key === "6") {
        e.preventDefault();
        setActiveTab("todos");
      } else if (isCmd && e.key === "7") {
        e.preventDefault();
        setActiveTab("coursebooks");
      } else if (isCmd && e.key === "8") {
        e.preventDefault();
        setActiveTab("pomodoro");
      } else if (isCmd && e.key === "9") {
        e.preventDefault();
        setActiveTab("flashcards");
      } else if (isCmd && e.key === "0") {
        e.preventDefault();
        setActiveTab("analytics");
      } else if (isCmd && e.key === "/") {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    const handleSettingsShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        setIsSettingsModalOpen((prev) => !prev);
      }
    };
    const handleOpenBackupsTab = () => {
      setSettingsTab("data");
      setIsSettingsModalOpen(true);
    };
    const handleAutoBackupDone = () => {
      triggerInAppNotification(
        "Weekly Auto-Backup Saved",
        "Workspace archive saved to Documents/UniPlanner/backups.",
        "info"
      );
    };
    window.addEventListener("uni_planner_open_backups", handleOpenBackupsTab);
    window.addEventListener("uni_planner_auto_backup_done", handleAutoBackupDone);
    window.addEventListener("keydown", handleSettingsShortcut);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("uni_planner_open_backups", handleOpenBackupsTab);
      window.removeEventListener("uni_planner_auto_backup_done", handleAutoBackupDone);
      window.removeEventListener("keydown", handleSettingsShortcut);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Check once per session if backup is >7 days overdue (e.g. web mode or missed auto-backup)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const manualTs = Number(localStorage.getItem("uni_planner_last_backup_at") || "0");
        const autoTs = Number(localStorage.getItem("uni_planner_last_auto_backup_ts") || "0");
        const latestTs = Math.max(manualTs, autoTs);
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        if (latestTs > 0 && Date.now() - latestTs > sevenDaysMs) {
          triggerInAppNotification(
            "Backup Overdue",
            "Over 7 days since your last workspace backup. Click the green drive icon to export.",
            "info"
          );
        }
      } catch {}
    }, 4500);
    return () => window.clearTimeout(timer);
  }, []);

  // Global Escape handler: close top-level modals & prevent macOS fullscreen exit
  useEffect(() => {
    const handleGlobalEscapeCapture = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isShortcutsOpen) { e.preventDefault(); e.stopPropagation(); setIsShortcutsOpen(false); return; }
      if (isPdfModalOpen) { e.preventDefault(); e.stopPropagation(); setIsPdfModalOpen(false); return; }
      if (isSyncModalOpen) { e.preventDefault(); e.stopPropagation(); setIsSyncModalOpen(false); return; }
      if (isFolderModalOpen) { e.preventDefault(); e.stopPropagation(); setIsFolderModalOpen(false); return; }
      if (isTrashOpen) { e.preventDefault(); e.stopPropagation(); setIsTrashOpen(false); return; }
      if (isSettingsModalOpen) { e.preventDefault(); e.stopPropagation(); setIsSettingsModalOpen(false); return; }
    };
    const preventBrowserFullscreenExit = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", handleGlobalEscapeCapture, true);
    window.addEventListener("keydown", preventBrowserFullscreenExit);
    return () => {
      window.removeEventListener("keydown", handleGlobalEscapeCapture, true);
      window.removeEventListener("keydown", preventBrowserFullscreenExit);
    };
  }, [isShortcutsOpen, isPdfModalOpen, isSyncModalOpen, isFolderModalOpen, isTrashOpen, isSettingsModalOpen]);

  const distinctCoursesOnly = useMemo(() => {
    // Collect proper course titles from timetable
    const fromClasses = (scheduleClasses || [])
      .map((c) => (c.title || c.course || "").trim())
      .filter((name) => name.length > 0);

    // Collect from tasks only if it is not an all-caps short fragment
    const fromTasks = tasks
      .map((t) => (t.course || "").trim())
      .filter((name) => name.length > 0 && !fromClasses.some((c) => c.toUpperCase() === name.toUpperCase()));

    const combined = Array.from(new Set([...fromClasses, ...fromTasks]));
    return combined.length > 0 ? combined.sort((a, b) => a.localeCompare(b)) : ["General Study"];
  }, [tasks, scheduleClasses]);

  const distinctCourses = useMemo(() => {
    return ["ALL", ...distinctCoursesOnly];
  }, [distinctCoursesOnly]);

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
      courseBreakdown: Object.entries(totals).map(([course, mins]) => ({
        course,
        hours: (mins / 60).toFixed(1),
        minutes: mins
      })),
      totalHours: (totalMinutes / 60).toFixed(1),
      totalBlocks: Math.round(totalMinutes / 25),
      streakDays: computedStreak
    };
  }, [studySessions]);

  const dailyExecutionSnapshot = useMemo(() => {
  const cal = studyProfile?.calibration || DEFAULT_CALIBRATION;
  const todayKey = toLocalDateKey(new Date());
  const todayFocusMins = studySessions
    .filter((s) => s.date === todayKey)
    .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
  const todayCompletedTasks = tasks.filter((t) => t.done && t.completedAt === todayKey).length;
  const todayCompletedTodos = quickTodos.filter((t) => t.done && t.completedAt === todayKey).length;
  const todayCompletedTopics = examReadiness.reduce(
    (acc, ex) => acc + (ex.topics || []).filter((tp) => tp.completed && tp.completedAt === todayKey).length,
    0
  );
  return computeDailyExecution(
    todayFocusMins,
    todayRecallCount,
    todayCompletedTasks + todayCompletedTodos + todayCompletedTopics,
    cal
  );
}, [studySessions, todayRecallCount, tasks, quickTodos, examReadiness, studyProfile]);

const nextExamTopic = useMemo(() => {
  const todayKey = toLocalDateKey(new Date());
  const upcoming = [...examReadiness]
    .filter((e) => e.examDate >= todayKey)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  for (const ex of upcoming) {
    const next = (ex.topics || []).find((t) => !t.completed);
    if (next) {
      return {
        course: ex.courseCode || ex.title,
        examTitle: ex.title,
        topicTitle: next.name,
      };
    }
  }
  return null;
}, [examReadiness]);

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

  const activePage = activePageId ? pages.find((p) => p.id === activePageId) : undefined;
  const unreadAlertsCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const incompleteTodosCount = useMemo(() => quickTodos.filter((t) => !t.done).length, [quickTodos]);

  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingNoteSaveRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const flushPendingNoteSave = () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      if (pendingNoteSaveRef.current) {
        const fn = pendingNoteSaveRef.current;
        pendingNoteSaveRef.current = null;
        fn();
      }
    };
    const cancelPendingForRestore = () => {
      isSwitchingWsRef.current = true;
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      pendingNoteSaveRef.current = null;
    };
    window.addEventListener("beforeunload", flushPendingNoteSave);
    window.addEventListener("uni_planner_before_restore", cancelPendingForRestore);
    return () => {
      flushPendingNoteSave();
      window.removeEventListener("beforeunload", flushPendingNoteSave);
      window.removeEventListener("uni_planner_before_restore", cancelPendingForRestore);
    };
  }, [activePageId, activeWorkspace?.id]);

  const handleOpenHistory = () => {
    if (!activePage) return;
    try {
      const vault = JSON.parse(localStorage.getItem("uni_planner_backup_vault") || "{}");
      const snapshots = vault[activePage.id] || [];
      setHistoryList(snapshots);
      setShowHistoryModal(true);
    } catch (e) {
      console.warn("Could not load history vault", e);
    }
  };

  const handleRestoreSnapshot = async (snapshot: { markdown: string; jsonContent: string }) => {
    if (!activePage) return;

    // 1. Update React state
    setPages((prev) =>
      prev.map((p) =>
        p.id === activePage.id
          ? { ...p, markdown: snapshot.markdown, jsonContent: snapshot.jsonContent }
          : p
      )
    );

    // 2. Directly reload the active editor canvas via ref if available
    if (editorRef.current?.loadMarkdown && snapshot.markdown) {
      try {
        await editorRef.current.loadMarkdown(snapshot.markdown);
      } catch (err) {
        console.warn("Could not reload markdown directly via editorRef", err);
      }
    }

    // 3. Persist immediately to storage/disk
    saveNoteFile(
      activePage.id,
      activePage.title,
      snapshot.markdown,
      snapshot.jsonContent,
      {
        folderId: activePage.folderId,
        color: activePage.color,
        linkedTaskId: activePage.linkedTaskId,
        workspaceId: activePage.workspaceId || activeWorkspace?.id || "ws_default",
      }
    );

    // 4. Increment restore key as fallback remount trigger
    setNoteRestoreKey((prev) => prev + 1);

    setShowHistoryModal(false);
    triggerInAppNotification("Version Restored", "Note reverted to selected snapshot.", "info");
  };

  const handleDocChange = (json: string, markdown: string) => {
    // PROTECT EXISTING CONTENT: Never allow a blank initial load to wipe saved notes
    if (activePage) {
      const isIncomingEmpty = (!markdown || markdown.trim() === "") && (!json || json === "[]" || json.trim() === "");
      const hadContent = Boolean(activePage.markdown && activePage.markdown.trim().length > 0) ||
                         Boolean(activePage.jsonContent && activePage.jsonContent.length > 4 && activePage.jsonContent !== "[]");
      if (isIncomingEmpty && hadContent) {
        console.warn("Blocked attempt to overwrite note with blank content:", activePage.title);
        return;
      }
    }
    if (!activePage) return;

    // Safety guard: Never overwrite non-empty existing content with a blank mount-time event
    const isIncomingBlank = (!markdown || markdown.trim() === "") && (!json || json === "[]" || json.trim() === "");
    const hadExistingContent = Boolean(activePage.markdown && activePage.markdown.trim().length > 0) ||
                               Boolean(activePage.jsonContent && activePage.jsonContent.length > 4 && activePage.jsonContent !== "[]");

    if (isIncomingBlank && hadExistingContent) {
      console.warn("Blocked blank change event from wiping existing page content:", activePage.title);
      return;
    }
    
    // 1. Update page content in state immutably
    setPages((prev) =>
      prev.map((p) =>
        p.id === activePage.id
          ? { ...p, jsonContent: json, markdown }
          : p
      )
    );

    // 2. Debounce writing to disk/storage with flush-on-switch guarantee
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    const targetId = activePage.id;
    const targetTitle = activePage.title;
    const targetFolderId = activePage.folderId;
    const targetColor = activePage.color;
    const targetLinkedTaskId = activePage.linkedTaskId;
    const targetWorkspaceId = activeWorkspace?.id;
    const performSave = () => {
      saveNoteFile(targetId, targetTitle, markdown, json, {
        folderId: targetFolderId,
        color: targetColor,
        linkedTaskId: targetLinkedTaskId,
        workspaceId: targetWorkspaceId,
      });
    };
    pendingNoteSaveRef.current = performSave;
    const autoSaveCadenceMs = editorAutoSaveCadence === "instant" ? 150 : editorAutoSaveCadence === "30s" ? 30000 : 5000;
    autoSaveTimerRef.current = setTimeout(() => {
      pendingNoteSaveRef.current = null;
      performSave();
    }, autoSaveCadenceMs);
  };

  const handleMoveToTrash = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (pages.length <= 1) {
      triggerInAppNotification("Notebook Warning", "Cannot delete the only remaining notebook.", "info");
      return;
    }
    const pageToDelete = pages.find((p) => p.id === id);
    if (!pageToDelete) return;

    setTrashedPages((prev) => [pageToDelete, ...prev.filter((p) => p.id !== pageToDelete.id)]);
    const filtered = pages.filter((p) => p.id !== id);
    setPages(filtered);
    deleteNoteFile(id).catch((err) => console.error("Failed to delete note file:", err));

    if (activePageId === id) {
      const sameFolderPages = pageToDelete.folderId
        ? filtered.filter((p) => p.folderId === pageToDelete.folderId)
        : filtered.filter((p) => !p.folderId);

      if (sameFolderPages.length > 0) {
        const oldFolderPages = pageToDelete.folderId
          ? pages.filter((p) => p.folderId === pageToDelete.folderId)
          : pages.filter((p) => !p.folderId);
        const oldIdx = oldFolderPages.findIndex((p) => p.id === id);
        const nextIdx = Math.min(Math.max(0, oldIdx), sameFolderPages.length - 1);
        setActivePageId(sameFolderPages[nextIdx].id);
      } else {
        setTargetFolderId(pageToDelete.folderId || null);
        setActivePageId("");
      }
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
    saveNoteFile(page.id, page.title, page.markdown || "", page.jsonContent || "", {
      folderId: page.folderId,
      color: page.color,
      linkedTaskId: page.linkedTaskId,
      workspaceId: page.workspaceId || activeWorkspace?.id || "ws_default",
    }).catch((err) => console.error("Failed to restore note file:", err));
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
      saveNoteFile(activePage.id, title, activePage.markdown, activePage.jsonContent, {
        folderId: activePage.folderId,
        color: activePage.color,
        linkedTaskId: activePage.linkedTaskId,
        workspaceId: activePage.workspaceId || activeWorkspace?.id || "ws_default",
      });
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
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveLocalTasks(next);
      return next;
    });
    if (typeof window !== "undefined") localStorage.setItem("uni_planner_initialized", "true");
  };

  const toggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextDone = !target.done;

    const todayStr = toLocalDateString(new Date());
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, done: nextDone, completedAt: nextDone ? todayStr : undefined } : t
      )
    );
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

  // Prevent browser/WebView from opening dropped PDFs/files over the entire app window
  useEffect(() => {
    const preventWindowFileDrop = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
        e.preventDefault();
      }
    };
    window.addEventListener("dragover", preventWindowFileDrop);
    window.addEventListener("drop", preventWindowFileDrop);
    return () => {
      window.removeEventListener("dragover", preventWindowFileDrop);
      window.removeEventListener("drop", preventWindowFileDrop);
    };
  }, []);

  const handleUpdatePageLinkedBooks = (pageId: string, bookIds: string[]) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, linkedBookIds: bookIds } : p))
    );
  };

  const onDragStart = (taskId: string) => setDraggedTaskId(taskId);
  const onDropDay = (targetDateStr: string, explicitTaskId?: string) => {
    const resolvedId = explicitTaskId || draggedTaskId;
    if (!resolvedId) return;
    handleMoveTaskDate(resolvedId, targetDateStr);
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

    const handleOpenBook = (bookId: string) => {
    localStorage.setItem("uni_planner_active_book_id", bookId);
    setActiveTab("coursebooks");
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("uni_planner_open_book", { detail: { bookId } }));
    }, 50);
  };

  const handleJumpToPage = (pageId: string) => {
    setActivePageId(pageId);
    setActiveTab("notes");
    setIsSearchOpen(false);
  };

  const handleProcessPdfSlides = async () => {
    if (!pdfFile) return;

    const geminiKey = getActiveGeminiKey();
    if (!geminiKey) {
      triggerInAppNotification("API Key Required", "Add your Gemini API key to structure lecture slides.", "info");
      return;
    }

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
        apiKey: geminiKey,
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

        saveNoteFile(newPage.id, cleanName, response.text, "", {
          workspaceId: activeWorkspace?.id || "ws_default",
        });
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
      const geminiKey = getActiveGeminiKey();
      if (!geminiKey) return;
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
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

  const handleSaveChatAsNote = async () => {
    if (chatMessages.length === 0) return;

    const targetFolder = folders.find(
      (f) => f.name.toLowerCase() === "ai tutor sessions" || f.name.toLowerCase() === "ai dialogues"
    );
    let targetFolderId = targetFolder ? targetFolder.id : undefined;

    if (!targetFolder) {
      targetFolderId = "folder-ai-" + Date.now();
      const newFolder: NoteFolder = {
        id: targetFolderId,
        name: "AI Tutor Sessions",
        color: "indigo"
      };
      setFolders((prev) => {
        const next = [...prev, newFolder];
        saveAppMetadata({ folders: next });
        return next;
      });
    }

    const activeSession = chatSessions.find((s) => s.id === activeChatSessionIdRef.current);
    const firstUserMsg = chatMessages.find((m) => m.role === "user")?.text || "Study Session";
    const cleanTopic = activeSession?.title || firstUserMsg.slice(0, 32);
    const safeTopic = cleanTopic.replace(/[\n\r]+/g, " ").trim();
    const noteTitle = "AI: " + safeTopic;

    const dateFormatted = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });

    let markdownBody = "# " + noteTitle + "\n\n";
    markdownBody += "> **Source Context**: " + (activePage?.title ? ("Linked to *" + activePage.title + "*") : "General Study Dialogue") + "\n";
    markdownBody += "> **Saved on**: " + dateFormatted + " • **Exchanges**: " + Math.ceil(chatMessages.length / 2) + "\n\n";
    markdownBody += "---\n\n";

    chatMessages.forEach((msg) => {
      if (msg.role === "user") {
        const quoteText = msg.text.trim().split("\n").join("\n> ");
        markdownBody += "### Question\n> " + quoteText + "\n\n";
      } else {
        markdownBody += "### Tutor Explanation\n" + msg.text.trim() + "\n\n---\n\n";
      }
    });

    const newPage: PageDoc = {
      id: "page-" + Date.now(),
      title: noteTitle,
      jsonContent: "",
      markdown: markdownBody,
      folderId: targetFolderId,
      color: "indigo"
    };

    setPages((prev) => [...prev, newPage]);
    setActivePageId(newPage.id);
    setActiveTab("notes");

    if (editorRef.current) {
      await editorRef.current.loadMarkdown(markdownBody);
    }

    saveNoteFile(newPage.id, noteTitle, markdownBody, "", {
      folderId: targetFolderId,
      workspaceId: activeWorkspace?.id || "ws_default",
    });
    triggerInAppNotification("Saved to Notebook", "Created \"" + noteTitle + "\" in AI Tutor Sessions", "info");
  };

  const saveOrUpdateSession = (messagesToSave: ChatMessage[], firstPrompt?: string): string => {
    if (messagesToSave.length === 0) return activeChatSessionIdRef.current || "";

    let currentId = activeChatSessionIdRef.current;
    const allSaved = loadChatSessions();

    if (!currentId || !allSaved.some((s) => s.id === currentId)) {
      currentId = currentId || Date.now().toString();
      activeChatSessionIdRef.current = currentId;
      setActiveChatSessionId(currentId);

      const firstUserMsg = messagesToSave.find((m) => m.role === "user")?.text;
      const promptSeed = firstPrompt || firstUserMsg || messagesToSave[0]?.text || "Chat Conversation";
      const title = promptSeed.slice(0, 36) + (promptSeed.length > 36 ? "..." : "");

      const newSession: AIChatSession = {
        id: currentId,
        title,
        messages: messagesToSave,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      const nextSessions = [newSession, ...allSaved.filter((s) => s.id !== currentId)];
      saveChatSessions(nextSessions);
      setChatSessions(nextSessions);
    } else {
      const nextSessions = allSaved.map((s) =>
        s.id === currentId
          ? { ...s, messages: messagesToSave, updatedAt: Date.now() }
          : s
      );
      saveChatSessions(nextSessions);
      setChatSessions(nextSessions);
    }
    return currentId;
  };

  const handleSendChatMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || aiPrompt;
    if (!textToSend.trim()) return;
    setIsRightSidebarOpen(true);

    const updatedHistory: ChatMessage[] = [
      ...chatMessages,
      { role: "user", text: textToSend }
    ];
    setChatMessages(updatedHistory);
    setAiPrompt("");
    setLoadingAi(true);

    saveOrUpdateSession(updatedHistory, textToSend);

    try {
      const systemInstruction = `You are an elite academic tutor.
Active Note: "${activePage?.title || "Untitled"}"
Active Content: ${activePage?.markdown || "None"}`;

      const replyText = await callUniversalAI({
        prompt: textToSend,
        systemInstruction,
        history: chatMessages.map((m) => ({ role: m.role, content: m.text }))
      });

      const finalMessages: ChatMessage[] = [...updatedHistory, { role: "model", text: replyText }];
      setChatMessages(finalMessages);
      saveOrUpdateSession(finalMessages, textToSend);
    } catch (err: any) {
      const errorMsg = err?.message || "Could not connect to AI service.";
      const errorHistory: ChatMessage[] = [...updatedHistory, { role: "model", text: errorMsg }];
      setChatMessages(errorHistory);
      saveOrUpdateSession(errorHistory, textToSend);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExportICS = async () => {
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
    let savedFileName = "University_Schedule.ics";
    let savedLocation = "Downloads";

    if (typeof window !== "undefined" && "showSaveFilePicker" in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: savedFileName,
          types: [{
            description: "iCalendar File (.ics)",
            accept: { "text/calendar": [".ics"] }
          }]
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        savedFileName = handle.name || savedFileName;
        savedLocation = "Selected Directory";
        triggerInAppNotification("Export Complete", `Saved "${savedFileName}" to ${savedLocation}`, "info");
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }

    const userInput = window.prompt("Enter a filename for your timetable export:", savedFileName);
    if (userInput === null) return;
    if (userInput.trim()) {
      savedFileName = userInput.trim().endsWith(".ics") ? userInput.trim() : `${userInput.trim()}.ics`;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = savedFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerInAppNotification("Export Complete", `Saved "${savedFileName}" to ${savedLocation} / ${savedFileName}`, "info");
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
      const geminiKey = getActiveGeminiKey();
      if (!geminiKey) return;
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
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
        let cleanText = response.text.trim();
        if (cleanText.startsWith("```")) {
          cleanText = cleanText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
        }
        let parsed: Omit<Task, "id" | "done">[] = [];
        try {
          parsed = JSON.parse(cleanText);
        } catch (err) {
          console.error("Failed to parse task JSON from AI:", err);
          triggerInAppNotification("AI Error", "Failed to parse tasks generated by AI.", "info");
          return;
        }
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
      title: `Toggle Focus Timer (${studyProfile?.calibration?.focusBlockMinutes || 25}m Block)`,
      keywords: "focus timer pomodoro start pause 25m 45m 50m 60m",
      category: "Timer",
      icon: Play,
      action: () => {
        setActiveTab("pomodoro");
        window.dispatchEvent(new CustomEvent("toggle-pomodoro"));
        setIsSearchOpen(false);
      }
    },
    {
      id: "cmd-recalibrate",
      title: "Recalibrate Study Profile & Daily Targets",
      keywords: "recalibrate calibrate profile wizard onboarding targets off",
      category: "Profile",
      icon: Sliders,
      action: () => {
        setOnboardingMode("recalibrate");
        setIsOnboardingOpen(true);
        setIsSearchOpen(false);
      }
    },
    {
      id: "cmd-view-todos",
      title: "View Tasks & Deadlines",
      keywords: "tasks todos deadlines checklist",
      category: "Tasks",
      icon: ListTodo,
      action: () => { setActiveTab("todos"); setIsSearchOpen(false); }
    },
    {
      id: "cmd-new-note",
      title: "Create New Lecture Note",
      keywords: "note markdown write lecture",
      category: "Notes",
      icon: FilePlus,
      action: () => { handleCreatePageInFolder(); setIsSearchOpen(false); }
    },
    {
      id: "cmd-new-folder",
      title: "Create New Notes Folder",
      keywords: "folder organize notes",
      category: "Notes",
      icon: FolderPlus,
      action: () => { handleOpenCreateFolderModal(); setIsSearchOpen(false); }
    },
    {
      id: "cmd-flashcards",
      title: "New Flashcard Deck / Active Recall",
      keywords: "flashcards deck active recall cards study",
      category: "Study",
      icon: Layers,
      action: () => { setIsFlashcardConfigOpen(true); setIsSearchOpen(false); }
    },
    {
      id: "cmd-coursebooks",
      title: "Open Course Library & PDF Slides",
      keywords: "pdf books slides library coursebooks",
      category: "Library",
      icon: BookOpen,
      action: () => { setActiveTab("coursebooks"); setIsSearchOpen(false); }
    },
    {
      id: "cmd-timetable",
      title: "Open Class Timetable & Study Slots",
      keywords: "timetable calendar schedule classes ics",
      category: "Schedule",
      icon: Calendar,
      action: () => { setActiveTab("timetable"); setIsSearchOpen(false); }
    },
    {
      id: "cmd-exams",
      title: "Open Grades & Exam Readiness",
      keywords: "exams grades readiness topics",
      category: "Exams",
      icon: GraduationCap,
      action: () => { setActiveTab("grades"); setIsSearchOpen(false); }
    },
    {
      id: "cmd-import-pdf",
      title: "Import PDF Slide Deck",
      keywords: "import upload pdf slides",
      category: "Tools",
      icon: FileUp,
      action: () => { setIsPdfModalOpen(true); setIsSearchOpen(false); }
    },
    {
      id: "cmd-analytics",
      title: "View Study Analytics & Consistency Matrix",
      keywords: "analytics stats streak matrix hours",
      category: "Analytics",
      icon: BarChart2,
      action: () => { setActiveTab("analytics"); setIsSearchOpen(false); }
    },
    {
      id: "cmd-backup",
      title: "Export Full Workspace Backup (.zip)",
      keywords: "export backup zip download save pc",
      category: "Export",
      icon: Archive,
      action: () => { handleExportWorkspaceBackup(); setIsSearchOpen(false); }
    }
  ];

  const filteredCommands = useMemo(() => {
    if (!searchQuery.trim()) return commandActions;
    const query = searchQuery.toLowerCase();
    return commandActions.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(query) ||
        cmd.category.toLowerCase().includes(query) ||
        (cmd.keywords && cmd.keywords.toLowerCase().includes(query))
    );
  }, [searchQuery, studyProfile]);

  
  const handleCourseColorSync = (courseTitle: string, colorKey: string) => {
    if (!courseTitle) return;
    const cleanCourse = courseTitle.trim().toLowerCase();

    // 1. Update scheduleClasses in active workspace and persist
    setScheduleClasses((prevClasses) => {
      let changed = false;
      const updated = prevClasses.map((cls) => {
        const title = (cls.title || "").toLowerCase();
        const course = (cls.course || "").toLowerCase();
        const codeId = (cls.courseCodeId || "").toLowerCase();
        if (
          title === cleanCourse ||
          course === cleanCourse ||
          codeId === cleanCourse ||
          title.includes(cleanCourse) ||
          cleanCourse.includes(title) ||
          course.includes(cleanCourse) ||
          cleanCourse.includes(course)
        ) {
          changed = true;
          return { ...cls, color: colorKey };
        }
        return cls;
      });

      if (changed) {
        try {
          safeSetLocalStorage(getClassesStorageKey(activeWorkspace?.id), JSON.stringify(updated));
        } catch (e) {
          console.error("Failed to persist classes color update:", e);
        }
        return updated;
      }
      return prevClasses;
    });

    // 2. Synchronously pre-calculate matched folder IDs
    const matchedFolderIds = new Set<string>();
    folders.forEach((f) => {
      const folderName = f.name.trim().toLowerCase();
      if (folderName === cleanCourse || cleanCourse.includes(folderName) || folderName.includes(cleanCourse)) {
        matchedFolderIds.add(f.id);
      }
    });

    // 3. Persist & Update Folders
    setFolders((prevFolders) => {
      let changed = false;
      const nextFolders = prevFolders.map((f) => {
        if (matchedFolderIds.has(f.id)) {
          changed = true;
          return { ...f, color: colorKey };
        }
        return f;
      });

      if (changed) {
        try {
          saveWorkspaceFolders(nextFolders, activeWorkspace?.id || "ws_default");
        } catch (e) {
          console.error("Failed to persist folder color change", e);
        }
        return nextFolders;
      }
      return prevFolders;
    });

    // 4. Persist & Update Notes / Pages
    setPages((prevPages) => {
      let pagesChanged = false;
      const nextPages = prevPages.map((p) => {
        const isFolderMatch = Boolean(p.folderId && matchedFolderIds.has(p.folderId));
        const titleMatch = (p.title || "").toLowerCase().includes(cleanCourse);
        if (isFolderMatch || titleMatch) {
          pagesChanged = true;
          const updatedPage = { ...p, color: colorKey };
          try {
            saveNoteFile(
              updatedPage.id,
              updatedPage.title,
              updatedPage.markdown || "",
              updatedPage.jsonContent || "",
              {
                folderId: updatedPage.folderId,
                color: colorKey,
                linkedTaskId: updatedPage.linkedTaskId,
                workspaceId: activeWorkspace?.id || "ws_default",
              }
            );
          } catch (e) {
            console.error("Failed to persist note file color update", e);
          }
          return updatedPage;
        }
        return p;
      });
      return pagesChanged ? nextPages : prevPages;
    });
  };

  const activeTabMeta = useMemo(() => {
    switch (activeTab) {
      case "coursehub": return { label: "Course Hub", icon: Compass, color: "text-zinc-300" };
      case "planner": return { label: "Planner", icon: Calendar, color: "text-zinc-300" };
      case "notes": return { label: "Notes", icon: BookOpen, color: "text-zinc-300" };
      case "grades": return { label: "Exams & Grades", icon: GraduationCap, color: "text-zinc-300" };
      case "analytics": return { label: "Analytics", icon: BarChart2, color: "text-zinc-300" };
      case "todos": return { label: "Tasks", icon: CheckSquare, color: "text-zinc-300" };
      case "timetable": return { label: "Timetable", icon: Clock, color: "text-zinc-300" };
      case "coursebooks": return { label: "Library", icon: Library, color: "text-zinc-300" };
      case "pomodoro": return { label: "Focus Timer", icon: Clock, color: "text-zinc-300" };
      case "flashcards": return { label: "Flashcards", icon: Layers, color: "text-zinc-300" };
      default: return { label: "Planner", icon: Calendar, color: "text-zinc-300" };
    }
  }, [activeTab]);

  const TabIcon = activeTabMeta.icon;

  const getSwatch = (colorName?: string) => {
    return COLOR_SWATCHES.find((s) => s.name === colorName) || COLOR_SWATCHES[0];
  };

  
  const loadTrashedBooks = async () => {
    try {
      const all = await getAllBooksFromDB(activeWorkspace?.id);
      setTrashedBooks(all.filter((b) => b.trashed));
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem("uni_planner_trashed_decks", JSON.stringify(trashedDecks));
    } catch (e) {
      console.error("Failed to save trashed decks:", e);
    }
  }, [trashedDecks]);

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
  const [isTauriDesktop, setIsTauriDesktop] = useState(false);
  const [vaultGuardDismissed, setVaultGuardDismissed] = useState(true);

  useEffect(() => {
    const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    setIsTauriDesktop(inTauri);
    setVaultGuardDismissed(localStorage.getItem("uni_planner_vault_guard_dismissed") === "true");
  }, []);

  const showFirstLaunchVaultGuard =
    isTauriDesktop &&
    !vaultGuardDismissed &&
    pages.length <= 1 &&
    scheduleClasses.length === 0;

  const safeTrashedCount =
    (trashedPages?.length || 0) +
    (trashedFolders?.length || 0) +
    (trashedExams?.length || 0) +
    (trashedBooks?.length || 0) +
    (trashedDecks?.length || 0) +
    (trashedSessions?.length || 0) +
    (trashedWorkspaces?.length || 0);
  const totalTrashCount = safeTrashedCount;

  const continuityStreak = useMemo(
    () =>
      computeContinuityStreak(
        studySessions,
        studyProfile?.calibration || DEFAULT_CALIBRATION
      ),
    [studySessions, studyProfile]
  );

  const remainingFocusMinutesToday = Math.max(
    0,
    (studyProfile?.calibration?.dailyFocusMinutes || DEFAULT_CALIBRATION.dailyFocusMinutes) -
      dailyExecutionSnapshot.focusMinutes
  );

  return (
    <div className={`flex h-screen bg-[var(--bg-app)] text-[var(--text-main)] ${fontMode === "serif" ? "font-serif" : "font-sans"} antialiased overflow-hidden`}>
      {/* Floating Liquid Glass Sidebar */}
      <LiquidGlassSidebar
        onMovePageToFolder={handleMovePageToFolder}
        profileSlot={
          <DailyExecutionRing
            snapshot={dailyExecutionSnapshot}
            profile={studyProfile}
            onOpenAnalytics={() => setActiveTab("analytics")}
            onOpenProfile={() => {
              setSettingsTab("profile");
              setIsSettingsModalOpen(true);
            }}
          />
        }
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openSettings={() => setIsSettingsModalOpen(true)}
        openSearch={() => setIsSearchOpen(true)}
        openTrash={() => setIsTrashOpen(true)}
        trashCount={totalTrashCount}
        incompleteTodosCount={incompleteTodosCount}
        upcomingExamsCount={upcomingHighPriorityDeadlines.length}
        theme={currentTheme}
        toggleTheme={() => handleApplyTheme(currentTheme === "dark" ? "white" : "dark")}
        folders={folders}
        pages={pages}
        isNotesDropdownOpen={isNotesDropdownOpen}
        activePageId={activePageId}
        onSelectPage={(pageId) => {
          setActiveTab("notes");
          setActivePageId(pageId);
        }}
        onSelectFolder={(folderId) => {
          setActiveTab("notes");
          setTargetFolderId(folderId);
          const folderPages = pages.filter((p) => p.folderId === folderId);
          if (folderPages.length > 0) {
            setActivePageId(folderPages[0].id);
          } else {
            setActivePageId("");
          }
        }}
        setIsNotesDropdownOpen={setIsNotesDropdownOpen}
        onCreatePageInFolder={() => handleCreatePageInFolder(targetFolderId || (folders.length > 0 ? folders[0].id : undefined))}
        onCreateFolder={() => handleOpenCreateFolderModal()}
        onNoteImported={handleNoteImported}
        onOpenPdfModal={() => setIsPdfModalOpen(true)}
        onToggleFolderCollapse={handleToggleFolderCollapse}
        onRenameFolder={handleOpenRenameFolderModal}
        onDeletePage={handleMoveToTrash}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden relative p-2 pl-1 [contain:layout_style]">
        <section className="flex-1 flex flex-col liquid-glass-panel rounded-2xl overflow-hidden p-4 pb-2 relative transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150">
          
          {/* Top Bar Header - Always stable & fixed on top across all tabs */}
          <div
            data-tauri-drag-region
            className="w-full flex items-center justify-between gap-4 mb-4 pb-2 border-b border-[var(--border-color)]/80 relative z-50 shrink-0"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSettingsTab("data");
                  setIsSettingsModalOpen(true);
                }}
                title={
                  saveStatus === "saving"
                    ? "Saving changes... (Click for Data & Backups)"
                    : "All changes saved · Weekly auto-backups active (Open Data & Backups)"
                }
                className="flex items-center justify-center w-7 h-7 rounded-xl apple-liquid-pill hover:bg-white/10 active:scale-95 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer"
              >
                <HardDrive
                  className={`w-3.5 h-3.5 transition-colors duration-300 ${
                    saveStatus === "saving" ? "text-white animate-pulse" : "text-zinc-400"
                  }`}
                />
              </button>

              {!isOnline && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/60 border border-rose-800 text-[11px] tabular-nums text-rose-300">
                  <WifiOff className="w-3 h-3 text-rose-400" />
                  <span className="hidden sm:inline">Offline Mode</span>
                </div>
              )}

              {/* View Label */}
              <div className="h-4 w-px bg-[var(--border-color)] mx-1" />
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-main)] select-none">
                <TabIcon className={`w-3.5 h-3.5 ${activeTabMeta.color}`} />
                <span>{activeTabMeta.label}</span>
              </div>
              <div id="header-timer-slot" className="flex items-center ml-1" />
              <UpdateBadge />
            </div>

            {/* Right Header Buttons */}
            <div className="flex items-center gap-2">
              {nearestExam && (
                <button
                  onClick={() => setIsCountdownDrawerOpen(true)}
                  className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer hover:scale-[1.02] active:scale-[0.98] group ${
                    nearestExam.daysRemaining <= 1
                      ? "bg-rose-500/15 border-rose-400/35 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.2)]"
                      : nearestExam.daysRemaining <= 5
                      ? "bg-amber-500/15 border-amber-400/35 text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.16)]"
                      : "apple-liquid-pill text-zinc-200 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <Flame className={`w-3.5 h-3.5 ${nearestExam.daysRemaining <= 1 ? "text-rose-400" : "text-amber-400"}`} />
                  <span className="font-bold">D-{nearestExam.daysRemaining}</span>
                  <span className="truncate max-w-[120px] text-[var(--text-main)]">{nearestExam.title}</span>
                </button>
              )}

              {/* Notification Center */}
              <div className="relative z-50" ref={notifDropdownRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsNotificationCenterOpen((prev) => !prev);
                  }}
                  className={`p-2 rounded-xl border transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer relative active:scale-95 ${
                    isNotificationCenterOpen
                      ? "apple-liquid-glass-active text-sky-200 border-sky-400/40 shadow-[0_0_16px_rgba(56,189,248,0.2)]"
                      : "apple-liquid-pill text-zinc-300 hover:text-white hover:border-white/25 hover:bg-white/[0.08]"
                  }`}
                  title="Notification Center"
                >
                  <Bell className="w-4 h-4 pointer-events-none" />
                  {unreadAlertsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-sky-500 border border-sky-300/60 text-white text-[9px] tabular-nums font-bold flex items-center justify-center shadow-[0_2px_10px_rgba(56,189,248,0.55)] pointer-events-none">
                      {unreadAlertsCount}
                    </span>
                  )}
                </button>

                {isNotificationCenterOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ transformOrigin: "top right" }}
                    className="absolute right-0 top-12 w-[22rem] apple-liquid-panel rounded-3xl p-4 z-50 motion-pop-origin overflow-hidden border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
                  >
                    {/* Subtle Cerulean Ambient Bloom */}
                    <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-sky-500/[0.1] blur-3xl" />

                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 relative z-10">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.18)]">
                          <Bell className="w-3.5 h-3.5 text-sky-300" />
                        </div>
                        <span className="text-xs font-semibold text-white tracking-tight">Notifications</span>
                        {notifications.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] tabular-nums text-zinc-300">
                            {notifications.length}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {unreadAlertsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                            className="px-2 py-1 rounded-lg text-[10px] font-medium text-sky-300/90 hover:text-sky-200 hover:bg-sky-500/15 transition cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setNotifications([])}
                            className="px-2 py-1 rounded-lg text-[10px] font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Alert List */}
                    <div className="space-y-2 max-h-80 overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar relative z-10">
                      {notifications.length === 0 ? (
                        <div className="py-8 px-4 rounded-2xl apple-liquid-glass flex flex-col items-center justify-center text-center space-y-2 border border-white/[0.08]">
                          <div className="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-400/25 flex items-center justify-center">
                            <Bell className="w-4 h-4 text-sky-300/80" />
                          </div>
                          <div className="text-xs font-semibold text-zinc-200">All caught up</div>
                          <p className="text-[11px] text-zinc-400 max-w-[210px] leading-relaxed">
                            Timer completions, due tasks, and exam alerts will appear here.
                          </p>
                        </div>
                      ) : (
                        notifications.map((notif) => {
                          const badgeTone =
                            notif.type === "exam"
                              ? "bg-rose-500/15 border-rose-400/30 text-rose-300"
                              : notif.type === "task"
                              ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                              : "bg-sky-500/15 border-sky-400/30 text-sky-300";

                          return (
                            <div
                              key={notif.id}
                              onClick={() => {
                                setNotifications((prev) =>
                                  prev.map((n) => (n.id === notif.id ? { ...n, read: !n.read } : n))
                                );
                              }}
                              className={`group relative p-3 rounded-2xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer select-none active:scale-[0.99] ${
                                notif.read
                                  ? "bg-white/[0.02] border border-white/[0.05] opacity-55 hover:opacity-85"
                                  : "apple-liquid-glass border border-white/12 hover:border-sky-400/30 text-white"
                              }`}
                              title={notif.read ? "Click to mark unread" : "Click to mark read"}
                            >
                              <div className="flex items-start gap-2.5">
                                <div className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${badgeTone}`}>
                                  {notif.type === "timer" ? (
                                    <Clock className="w-3.5 h-3.5" />
                                  ) : notif.type === "exam" ? (
                                    <Flame className="w-3.5 h-3.5" />
                                  ) : notif.type === "task" ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  ) : (
                                    <Bell className="w-3.5 h-3.5" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      {!notif.read && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0 shadow-[0_0_6px_rgba(56,189,248,0.8)]" />
                                      )}
                                      <span className={`text-xs font-semibold truncate ${notif.read ? "text-zinc-400" : "text-white"}`}>
                                        {notif.title}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                      {notif.time}
                                    </span>
                                  </div>
                                  <p className={`text-[11px] leading-relaxed ${notif.read ? "text-zinc-500" : "text-zinc-300"}`}>
                                    {notif.body}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {!isRightSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsRightSidebarOpen(true)}
                  className="p-2 rounded-xl apple-liquid-pill hover:border-white/25 hover:bg-white/[0.08] hover:scale-105 active:scale-95 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer flex items-center justify-center group"
                  title={formatShortcut("Open AI Tutor (⌘J)", isWindows)}
                >
                  <GeminiIcon className="w-4 h-4 drop-shadow-[0_0_8px_rgba(142,113,255,0.45)] group-hover:scale-110 transition-transform" />
                </button>
              )}
            </div>
          </div>

          

          {/* Centered Main Workspace Body */}
          <div
            key={activeTab}
            className={`w-full flex-1 min-h-0 flex flex-col ${
              (activeTab === "notes" || activeTab === "timetable" || activeTab === "coursebooks")
                ? "overflow-hidden max-w-none px-4"
                : "overflow-y-auto w-full px-3 md:px-5 py-2"
            }`}
            style={{
              opacity: wsTabReady ? 1 : 0,
              transform: wsTabReady
                ? "translate3d(0, 0, 0) scale(1)"
                : "translate3d(0, 10px, 0) scale(0.994)",
              transition: wsTabReady
                ? "opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
                : "none",
              willChange: "transform, opacity",
            }}
          >

            {/* UNIFIED COURSE HUB */}
            {activeTab === "coursehub" && (
              <CourseHubView
                workspaceId={activeWorkspace?.id}
                initialCourse={hubSelectedCourse}
                onGenerateStudyPlan={handleGenerateStudyPlan}
                scheduleClasses={scheduleClasses}
                decks={decks}
                folders={folders}
                pages={pages}
                tasks={tasks}
                examReadiness={examReadiness}
                studySessions={studySessions}
                onToggleTask={toggleTask}
                onJumpToPage={handleJumpToPage}
                onOpenBook={handleOpenBook}
                onCreateNoteInFolder={handleCreatePageInFolder}
                onOpenLectureNote={handleOpenLectureNote}
                onNavigateTab={setActiveTab}
                onCreateSubject={(name: string, color: string) => {
                  const clean = name.trim();
                  if (!clean) return;
                  const newFolder: NoteFolder = {
                    id: "f-" + Date.now(),
                    name: clean,
                    color: color || "sky",
                    collapsed: false,
                    kind: "course",
                  };
                  setFolders((prev) => [...prev, newFolder]);
                  if (color) saveCourseColor(clean, color);
                  triggerInAppNotification("Subject Created", `Created "${clean}"`, "info");
                }}
                onDeleteSubject={(courseName: string) => {
                  const target = courseName.trim().toLowerCase();
                  if (!target) return;
                  const matchFolder = folders.find((f) => f.name.trim().toLowerCase() === target);
                  const matchingSessions = scheduleClasses.filter(
                    (c) => ((c.title || c.course || "").trim().toLowerCase() === target)
                  );
                  const matchingExams = examReadiness.filter(
                    (e) => ((e.title || e.courseCode || "").trim().toLowerCase() === target)
                  );

                  if (matchFolder) {
                    handleDeleteFolder(matchFolder.id, undefined, "course");
                  }

                  if (matchingSessions.length > 0) {
                    const matchedSet = new Set(matchingSessions);
                    const taggedSessions = matchingSessions.map((s) => ({
                      ...s,
                      trashedAsCourse: courseName,
                    }));
                    setTrashedSessions((prev) => {
                      const nextTrash = [...taggedSessions, ...prev];
                      safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
                      return nextTrash;
                    });
                    setScheduleClasses((prev) => {
                      const nextClasses = prev.filter((c) => !matchedSet.has(c));
                      safeSetLocalStorage(getClassesStorageKey(activeWorkspace.id), JSON.stringify(nextClasses));
                      return nextClasses;
                    });
                  }

                  if (matchingExams.length > 0) {
                    const matchedExamIds = new Set(matchingExams.map((e) => e.id));
                    const nextExams = examReadiness.filter((e) => !matchedExamIds.has(e.id));
                    setExamReadiness(nextExams);
                    saveWorkspaceExamReadiness(nextExams, activeWorkspace?.id);
                    setTrashedExams((prev) => {
                      const nextTrash = [...matchingExams, ...prev];
                      saveAppMetadata({
                        folders: matchFolder ? folders.filter((f) => f.id !== matchFolder.id) : folders,
                        trashedFolders,
                        trashedPages,
                        trashedExams: nextTrash,
                        layout: plannerLayout,
                      });
                      return nextTrash;
                    });
                  }

                  if (matchFolder || matchingSessions.length > 0 || matchingExams.length > 0) {
                    triggerInAppNotification("Moved to Trash", `Moved "${courseName}" to Trash`, "info");
                  }
                }}
              />
            )}

            {/* TAB 1: ACADEMIC PLANNER */}
            {activeTab === "planner" && (
              <PlannerView
                workspaceId={activeWorkspace?.id}
                handleOpenBook={handleOpenBook}
                scheduleClasses={scheduleClasses}
                onOpenCourseHub={handleOpenCourseHub}
                onOpenLectureNote={handleOpenLectureNote}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                navigateMonth={navigateMonth}
                MONTH_NAMES={MONTH_NAMES}
                availableYears={availableYears}
                courseFilter={courseFilter}
                setCourseFilter={setCourseFilter}
                distinctCourses={distinctCourses}
                plannerLayout={plannerLayout}
                setPlannerLayout={setPlannerLayout}
                setIsSyllabusOpen={setIsSyllabusOpen}
                handleAddTask={handleAddTask}
                newCourse={newCourse}
                setNewCourse={setNewCourse}
                newTitle={newTitle}
                setNewTitle={setNewTitle}
                newPriority={newPriority}
                setNewPriority={setNewPriority}
                newTaskDate={newTaskDate}
                setNewTaskDate={setNewTaskDate}
                folders={folders}
                tasks={tasks}
                setTasks={setTasks}
                visibleTasks={visibleTasks}
                currentWeekDays={currentWeekDays}
                monthGridDays={monthGridDays}
                toLocalDateString={toLocalDateString}
                onDropDay={onDropDay}
                toggleTask={toggleTask}
handleJumpToPage={handleJumpToPage}
                pages={pages}
                activeTaskMenuId={activeTaskMenuId}
                setActiveTaskMenuId={setActiveTaskMenuId}
                setLinkingTask={setLinkingTask}
                handleCreateNoteForTask={handleCreateNoteForTask}
                handleDeleteTask={handleDeleteTask}
                priorityColor={priorityColor}
              />
            )}

            {/* TAB 2: NOTEBOOK PAGES */}
            {activeTab === "notes" && (
              <NotesView
                key={`${activePage?.id || "note"}-${noteRestoreKey}`}
                workspaceId={activeWorkspace?.id || "ws_default"}
                onUpdatePageLinkedBooks={handleUpdatePageLinkedBooks}
                showWordCountHUD={editorWordCountHUD}
                autoPair={editorAutoPair}
                activePage={activePage}
                folders={folders}
                tasks={tasks}
                handleMovePageToFolder={handleMovePageToFolder}
                setColorPickerTarget={setColorPickerTarget}
                onUpdateColor={(colorName) => { if (activePage?.id) handleChangeColor(activePage.id, "page", colorName); }}
                handleAssignActiveNoteToTask={handleAssignActiveNoteToTask}
                handleGenerateFlashcardsFromNote={() => setIsFlashcardConfigOpen(true)}
                generatingDeck={generatingDeck}
                handleExportMarkdown={handleExportMarkdown}
                onDeleteActiveNote={(id) => handleMoveToTrash(id, { stopPropagation: () => {} } as any)}
                handleUpdatePageTitle={handleUpdatePageTitle}
                handleSendChatMessage={handleSendChatMessage}
                loaded={loaded}
                editorRef={editorRef}
                handleDocChange={handleDocChange}
                rightPanelOpen={isNoteOutlineOpen}
                setRightPanelOpen={setIsNoteOutlineOpen}
              />
            )}

            {activeTab === "timetable" && (
          <div className="flex-1 min-h-0 h-full overflow-hidden flex flex-col">
            <TimetableView
            workspaceId={activeWorkspace?.id}
            onOpenCourseHub={handleOpenCourseHub}
            onCourseColorChange={handleCourseColorSync}
            classes={scheduleClasses}
            folders={folders}
            workWeekOnly={timetableWorkWeekOnly}
            timeFormat={timetableTimeFormat}
            autoScroll={timetableAutoScroll}
            dimPastClasses={timetableDimPastClasses}
            onAddSession={(newSession) => {
              const updated = [...scheduleClasses, newSession];
              setScheduleClasses(updated);
              safeSetLocalStorage(getClassesStorageKey(activeWorkspace.id), JSON.stringify(updated));
              syncExamsFromCalendar(updated);
            }}
            onDeleteSession={(target: any) => {
              if (!target) return;

              // 1. Directly add to trashedSessions and persist
              const sessionToTrash = typeof target === "object" ? target : scheduleClasses.find(c => c.id === target);
              if (sessionToTrash) {
                setTrashedSessions((prevTrash) => {
                  const updatedTrash = [sessionToTrash, ...prevTrash];
                  safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(updatedTrash));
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
                safeSetLocalStorage(getClassesStorageKey(activeWorkspace.id), JSON.stringify(updated));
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
            <div className="flex-1 min-h-0 h-full overflow-hidden flex flex-col">
              <CourseBooksView
                courses={Array.from(
                  new Set(
                    scheduleClasses
                      .map((c) => {
                        const candidate = (c.title || c.course || "").trim();
                        return candidate;
                      })
                      .filter(Boolean)
                  )
                )}
                initialSubject={selectedBookSubject}
                workspaceId={activeWorkspace?.id}
                onCreateSlideFlashcard={async ({ course, bookTitle, pageNumber, slideText }) => {
                  const cleanedSlide = (slideText || "").trim();
                  if (!cleanedSlide) {
                    triggerInAppNotification(
                      "Empty Slide",
                      `No readable text found on Slide ${pageNumber} of "${bookTitle}".`,
                      "info"
                    );
                    return;
                  }

                  let question = `What is the core principle illustrated on Slide ${pageNumber} of ${bookTitle}?`;
                  let answer = cleanedSlide.slice(0, 320);

                  try {
                    const aiConfig = loadAISettings();
                    if (!aiConfig.apiKey && aiConfig.provider !== "custom") {
                      setIsAiSettingsOpen(true);
                      triggerInAppNotification(
                        "AI Key Required",
                        "Add your Gemini API key in AI Settings to generate conceptual cards. Created a quick slide card instead.",
                        "info"
                      );
                    } else {
                    const prompt = `You are a university professor writing ONE high-yield active-recall flashcard from a lecture slide.
Course: ${course}
Deck: ${bookTitle} (Slide ${pageNumber})
Slide text:
${cleanedSlide.slice(0, 2500)}

Rules:
- Write ONE conceptual or application question that tests understanding (do NOT ask "What does this slide say?" and do NOT copy-paste the whole slide).
- Write a clear, concise answer (1-3 sentences) directly answering the question.
- Return ONLY a valid JSON object with "question" and "answer" string fields, no markdown fences or extra text.`;

                    const rawResponse = await callUniversalAI({
                      prompt,
                      systemInstruction:
                        'You generate concise, rigorous university exam flashcards in strict JSON format: {"question": "...", "answer": "..."}.',
                      jsonMode: true,
                      temperatureOverride: 0.4,
                    });

                    let cleanJson = (rawResponse || "").trim();
                    if (cleanJson.startsWith("```")) {
                      cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
                    }
                    const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                      cleanJson = jsonMatch[0];
                    }
                    const parsed = JSON.parse(cleanJson);
                    if (parsed?.question && parsed?.answer) {
                      question = String(parsed.question).trim();
                      answer = String(parsed.answer).trim();
                    }
                    }
                  } catch (err) {
                    console.warn("Universal AI slide flashcard generation failed, using fallback:", err);
                  }

                  const newCard = {
                    id: "card-" + Date.now(),
                    question,
                    answer,
                    easeFactor: 2.5,
                    intervalDays: 1,
                    nextReviewDate: toLocalDateKey(new Date()),
                  };

                  setDecks((prev) => {
                    const normCourse = course.trim().toLowerCase();
                    const existingIdx = prev.findIndex((d) => {
                      const dCourse = (d.course || d.subject || "").trim().toLowerCase();
                      const dTitle = (d.title || "").trim().toLowerCase();
                      return (dCourse && dCourse === normCourse) || (normCourse.length >= 4 && dTitle === `${normCourse} — slide deck`);
                    });
                    if (existingIdx !== -1) {
                      return prev.map((d, idx) =>
                        idx === existingIdx ? { ...d, cards: [...d.cards, newCard] } : d
                      );
                    }
                    return [
                      ...prev,
                      {
                        id: "deck-" + Date.now(),
                        title: `${course} — Slide Deck`,
                        course,
                        subject: course,
                        cards: [newCard],
                      },
                    ];
                  });

                  triggerInAppNotification(
                    "AI Flashcard Created",
                    `Q: "${question.slice(0, 68)}${question.length > 68 ? "..." : ""}"`,
                    "info"
                  );
                }}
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
              <GradesView
                scheduleClasses={scheduleClasses}
                examReadiness={examReadiness}
                setExamReadiness={setExamReadiness}
                setTrashedExams={setTrashedExams}
                folders={folders}
                pages={pages}
                setActivePageId={setActivePageId}
                setActiveTab={setActiveTab}
                setLinkingExam={setLinkingExam}
                newTopicText={newTopicText}
                setNewTopicText={setNewTopicText}
                syncExamsFromCalendar={syncExamsFromCalendar}
                triggerInAppNotification={triggerInAppNotification}
                onOpenCourseHub={handleOpenCourseHub}
              />
            )}

            {/* Isolated Pomodoro Engine (prevents 500ms root re-renders) */}
        {isOnboardingOpen && (
          <OnboardingProfileModal
            mode={onboardingMode}
            initialProfile={studyProfile}
            onComplete={(profile) => {
              setStudyProfile(profile);
              setIsOnboardingOpen(false);
              if (
                onboardingMode === "onboarding" &&
                typeof window !== "undefined" &&
                localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "true"
              ) {
                setIsTutorialOpen(true);
              }
            }}
            onClose={onboardingMode === "recalibrate" ? () => setIsOnboardingOpen(false) : undefined}
            onRestoreBackup={handleImportWorkspaceBackup}
          />
        )}

        <AppTutorialModal
          isOpen={isTutorialOpen}
          onClose={(targetTab) => {
            setIsTutorialOpen(false);
            if (targetTab) {
              setActiveTab(targetTab as any);
            }
          }}
        />

{welcomeFinished &&
          !dismissEveningNudge &&
          !dailyExecutionSnapshot.isComplete &&
          continuityStreak.needsEveningNudge &&
          remainingFocusMinutesToday > 0 && (
            <div
              style={{ transformOrigin: "bottom right" }}
              className={`fixed bottom-5 z-[140] max-w-sm apple-liquid-panel rounded-2xl border border-sky-400/25 p-3.5 shadow-[0_20px_54px_rgba(0,0,0,0.88)] flex items-center gap-3 motion-pop-origin overflow-hidden transition-[right] duration-200 ${
                isRightSidebarOpen ? "right-[23rem]" : "right-6"
              }`}
            >
              <div className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-sky-400/65 to-transparent" />
              <div className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)] animate-pulse shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white">
                  Evening Continuity Cutoff ({studyProfile?.calibration?.cutoffHour}:00)
                </div>
                <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                  Log <span className="text-sky-300 font-semibold tabular-nums">{remainingFocusMinutesToday}m</span> of focus to close today&apos;s target{continuityStreak.currentStreak > 0 ? ` & protect your ${continuityStreak.currentStreak}d streak` : ""}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("pomodoro");
                  setDismissEveningNudge(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-semibold text-sky-100 transition cursor-pointer shrink-0 active:scale-95"
              >
                Focus
              </button>
              <button
                type="button"
                onClick={() => setDismissEveningNudge(true)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

<PomodoroEngine
          activeTab={activeTab}
          hideFloatingTimer={!welcomeFinished || !showHeaderTimer}
          setActiveTab={setActiveTab}
          courses={distinctCoursesOnly}
          studySessions={studySessions}
          toLocalDateString={toLocalDateString}
          onSessionComplete={(session) => setStudySessions((prev) => [session, ...prev])}
          calibration={studyProfile?.calibration || DEFAULT_CALIBRATION}
          nextExamTopic={nextExamTopic}
          triggerInAppNotification={triggerInAppNotification}
        />

            {/* TAB 4: STUDY ANALYTICS DASHBOARD */}
            {activeTab === "analytics" && <div className="motion-view-enter h-full"><AnalyticsView analyticsData={analyticsData} studySessions={studySessions} studyProfile={studyProfile} examReadiness={examReadiness} /></div>}

            {/* TAB 5: TASKS & DEADLINES PRIMARY DASHBOARD */}
            {activeTab === "todos" && (
              <TodosView
                quickTodos={quickTodos}
                filteredQuickTodos={filteredQuickTodos}
                incompleteTodosCount={incompleteTodosCount}
                todoFilter={todoFilter}
                setTodoFilter={setTodoFilter}
                newTodoInput={newTodoInput}
                setNewTodoInput={setNewTodoInput}
                handleAddQuickTodo={handleAddQuickTodo}
                handleToggleQuickTodo={handleToggleQuickTodo}
                handleDeleteQuickTodo={handleDeleteQuickTodo}
                handlePromoteTodoToPlanner={handlePromoteTodoToPlanner}
                handleClearCompletedTodos={handleClearCompletedTodos}
                pages={pages}
                onTogglePinNote={handleToggleQuickTodoPinNote}
                handleJumpToPage={handleJumpToPage}
              />
            )}

            {/* TAB: FLASHCARDS & ACTIVE RECALL */}
            {activeTab === "flashcards" && (
              <FlashcardsWorkspace
                decks={decks}
                courses={distinctCoursesOnly}
                onStartReview={handleStartReview}
                onCreateDeck={handleCreateDeck}
                onOpenDeckConfig={() => setIsFlashcardConfigOpen(true)}
                onAddCardToDeck={handleAddCardToDeck}
                onDeleteCardFromDeck={handleDeleteCardFromDeck}
                onDeleteDeck={handleTrashDeck}
              />
            )}
          </div>
        </section>

        {/* AI Tutor Right Sidebar */}
        {isRightSidebarOpen && (
          <aside style={{ transformOrigin: "top right" }} className="w-[21.5rem] ml-2 apple-liquid-panel rounded-2xl flex flex-col justify-between p-3.5 shrink-0 relative overflow-hidden motion-pop-origin">
            {/* Subtle Ambient Specular Glow */}

            {/* Top Glass Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-2 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-white/[0.06] border border-white/12 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)]">
                  <GeminiIcon className="w-3.5 h-3.5 drop-shadow-[0_0_8px_rgba(142,113,255,0.5)]" />
                </div>
                <div className="relative min-w-0">
                  <select
                    value={currentAiProvider}
                    onChange={(e) => handleQuickProviderChange(e.target.value as AIProvider)}
                    className="appearance-none apple-liquid-pill rounded-[11px] pl-2.5 pr-6 py-1 text-xs font-semibold text-white hover:border-white/25 focus:outline-none focus:border-white/20 transition cursor-pointer"
                    title="Switch AI Engine"
                  >
                    <option value="gemini" className="bg-[#131318] text-white">Gemini Flash</option>
                    <option value="openai" className="bg-[#131318] text-white">ChatGPT (4o-mini)</option>
                    <option value="anthropic" className="bg-[#131318] text-white">Claude Haiku</option>
                    <option value="grok" className="bg-[#131318] text-white">xAI Grok 2</option>
                    <option value="custom" className="bg-[#131318] text-white">Custom / Local</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-zinc-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleSaveChatAsNote}
                  disabled={chatMessages.length === 0}
                  className={`p-1.5 rounded-xl border border-transparent transition cursor-pointer active:scale-95 ${
                    chatMessages.length === 0
                      ? "opacity-30 cursor-not-allowed text-zinc-500"
                      : "text-zinc-400 hover:text-amber-300 hover:bg-white/[0.08] hover:border-white/10"
                  }`}
                  title="Save conversation as notebook note"
                >
                  <BookMarked className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  className="p-1.5 rounded-xl border border-transparent hover:border-white/10 hover:bg-white/[0.08] text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
                  title="New conversation"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isHistoryViewOpen) {
                      if (chatMessages.length > 0) {
                        saveOrUpdateSession(chatMessages);
                      }
                      setChatSessions(loadChatSessions());
                    }
                    setIsHistoryViewOpen((prev) => !prev);
                  }}
                  className={`p-1.5 rounded-xl border transition cursor-pointer active:scale-95 ${
                    isHistoryViewOpen
                      ? "apple-liquid-glass-active text-amber-300 border-white/20"
                      : "border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.08] hover:border-white/10"
                  }`}
                  title="Conversation history"
                >
                  <Clock className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsRightSidebarOpen(false)}
                  className="p-1.5 rounded-xl border border-transparent hover:border-white/10 hover:bg-white/[0.08] text-zinc-400 hover:text-white transition cursor-pointer active:scale-95"
                  title={formatShortcut("Collapse assistant (⌘J)", isWindows)}
                >
                  <PanelRightClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Conversation History Drawer or Active Stream */}
            {isHistoryViewOpen ? (
              <div className="flex-1 overflow-y-auto my-3 space-y-2 pr-1 custom-scrollbar text-xs relative z-10">
                <div className="flex items-center justify-between px-1.5 py-1">
                  <span className="text-[10px] tabular-nums font-semibold text-zinc-400 uppercase tracking-wider">
                    Saved Sessions ({chatSessions.length})
                  </span>
                </div>
                {chatSessions.length === 0 ? (
                  <div className="lg-tilt-card p-6 text-center apple-liquid-glass rounded-2xl text-zinc-400 text-xs">
                    No saved chats yet.
                  </div>
                ) : (
                  chatSessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => handleSelectChatSession(session)}
                      className={`group flex items-center justify-between p-2.5 rounded-2xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.99] ${
                        activeChatSessionId === session.id
                          ? "apple-liquid-glass-active text-white font-semibold"
                          : "apple-liquid-glass text-zinc-300 hover:text-white"
                      }`}
                    >
                      <span className="truncate max-w-[195px]">{session.title}</span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteChatSession(e, session.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                        title="Delete chat"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto my-3 space-y-3 pr-1 custom-scrollbar text-xs leading-relaxed relative z-10">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6 space-y-4">
                    <div className="w-12 h-12 rounded-2xl apple-liquid-glass flex items-center justify-center">
                      <GeminiIcon className="w-6 h-6 drop-shadow-[0_0_10px_rgba(142,113,255,0.5)]" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-white tracking-tight">
                        AI Study Tutor
                      </div>
                      <p className="max-w-[215px] mx-auto text-[11px] text-zinc-400 leading-relaxed">
                        Ask questions about your syllabus, exam plans, or lecture notes.
                      </p>
                    </div>

                    <div className="w-full space-y-1.5 pt-2">
                      {[
                        "Summarize my active lecture note",
                        "Quiz me on the key concepts",
                        "Break down the main formulas",
                      ].map((suggestion, idx) => (
                        <button
                          key={suggestion}
                          type="button"
                          style={{ "--stagger-i": idx } as React.CSSProperties}
                          onClick={() => handleSendChatMessage(suggestion)}
                          className="lg-tilt-card motion-stagger w-full text-left px-3 py-2 rounded-2xl apple-liquid-glass text-[11px] text-zinc-300 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-[0.99] flex items-center justify-between gap-2 cursor-pointer group"
                        >
                          <span className="truncate">{suggestion}</span>
                          <Sparkles className="w-3 h-3 text-zinc-300/70 group-hover:text-amber-300 shrink-0 transition" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`group/msg p-3 rounded-2xl leading-relaxed whitespace-pre-wrap motion-pop-origin ${
                        msg.role === "user"
                          ? "bg-white/[0.06] border border-white/12 text-white ml-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)]"
                          : "apple-liquid-glass text-zinc-100 mr-2"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1.5 text-[10px] tabular-nums text-zinc-400">
                        <div className="flex items-center gap-1.5">
                          {msg.role === "user" ? (
                            <User className="w-3 h-3 text-amber-300" />
                          ) : (
                            <GeminiIcon className="w-3 h-3" />
                          )}
                          <span className="font-semibold tracking-wide uppercase">
                            {msg.role === "user" ? "You" : "Tutor"}
                          </span>
                        </div>
                        {msg.role !== "user" && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(msg.text);
                              setCopiedAiMsgIdx(i);
                              window.setTimeout(() => setCopiedAiMsgIdx((prev) => (prev === i ? null : prev)), 1400);
                            }}
                            className="opacity-0 group-hover/msg:opacity-100 px-1.5 py-0.5 rounded-md hover:bg-white/10 text-[10px] text-zinc-400 hover:text-white transition cursor-pointer"
                            title="Copy response"
                          >
                            {copiedAiMsgIdx === i ? (
                              <span className="inline-flex items-center gap-1 text-emerald-300 motion-peak-check">
                                <Check className="w-3 h-3" />
                                Copied
                              </span>
                            ) : (
                              "Copy"
                            )}
                          </button>
                        )}
                      </div>
                      <div className="text-xs leading-relaxed">{msg.text}</div>
                    </div>
                  ))
                )}
                {loadingAi && (
                  <div className="lg-tilt-card inline-flex items-center gap-2 px-3 py-2 rounded-2xl apple-liquid-glass text-amber-300 text-xs">
                    <GeminiIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>
            )}

            {/* Floating Liquid Glass Input Dock */}
            <div className="relative z-10 pt-1">
              <div className="flex items-center gap-1.5 apple-liquid-pill rounded-2xl p-1.5 pl-3 focus-within:border-indigo-400/45 focus-within: transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                  placeholder="Ask AI a question..."
                  className="flex-1 bg-transparent text-xs text-white placeholder-zinc-400 outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => handleSendChatMessage()}
                  disabled={!aiPrompt.trim() || loadingAi}
                  className="p-1.5 rounded-xl bg-white/[0.08] hover:bg-indigo-500/35 disabled:opacity-35 text-zinc-100 border border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] transition cursor-pointer active:scale-95 shrink-0"
                  title="Send message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Floating Top-Right Notification Banner */}
        {activeBanner && (() => {
          const isExam = activeBanner.type === "exam";
          const isTask = activeBanner.type === "task";
          const isTimer = activeBanner.type === "timer";

          const iconTone = isExam
            ? "bg-rose-500/15 border-rose-400/35 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.22)]"
            : isTask
            ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.22)]"
            : "bg-sky-500/15 border-sky-400/35 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.22)]";

          const borderTone = isExam
            ? "border-rose-400/30"
            : isTask
            ? "border-emerald-400/30"
            : "border-sky-400/30";

          const accentLine = isExam
            ? "via-rose-400/70"
            : isTask
            ? "via-emerald-400/70"
            : "via-sky-400/70";

          return (
            <div style={{ transformOrigin: "top right" }} className="fixed top-20 right-6 z-50 motion-pop-origin">
              <div className={`flex items-start gap-3 p-3.5 rounded-2xl apple-liquid-panel border ${borderTone} min-w-[310px] max-w-sm relative overflow-hidden shadow-[0_20px_54px_rgba(0,0,0,0.88)]`}>
                <div className={`pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent ${accentLine} to-transparent`} />
                <div className={`p-2 rounded-xl border shrink-0 mt-0.5 ${iconTone}`}>
                  {isTimer ? (
                    <Clock className="w-4 h-4" />
                  ) : isExam ? (
                    <Flame className="w-4 h-4" />
                  ) : isTask ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 pr-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{activeBanner.title}</span>
                    <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">{activeBanner.time}</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">{activeBanner.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveBanner(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })()}
        <AISettingsModal isOpen={isAiSettingsOpen} onClose={() => setIsAiSettingsOpen(false)} />
    </main>

      {/* DEDICATED IN-APP FOLDER MODAL */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveFolderModal}
            className="apple-liquid-panel rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-zinc-300" />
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
                <label className="text-[11px] tabular-nums text-[#888] block mb-1">FOLDER NAME</label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Physics 101, Data Structures..."
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  className="w-full apple-liquid-pill rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-400 outline-none focus:border-white/40 transition"
                />
              </div>

              <div>
                <label className="text-[11px] tabular-nums text-[#888] block mb-2">FOLDER COLOR BADGE</label>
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

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]">
              {folderModalMode === "rename" && targetFolderId ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!confirmDeleteFolder) {
                      setConfirmDeleteFolder(true);
                      return;
                    }
                    // Second click: perform the delete
                    handleDeleteFolder(targetFolderId, e);
                    setIsFolderModalOpen(false);
                    setTargetFolderId(null);
                    setConfirmDeleteFolder(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition border ${
                    confirmDeleteFolder
                      ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-500 animate-pulse"
                      : "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30"
                  }`}
                >
                  {confirmDeleteFolder ? "Click Again to Confirm" : "Delete Folder"}
                </button>
              ) : <div />}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsFolderModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-1.5 rounded-lg btn-accent text-xs font-semibold cursor-pointer shadow-md`}
                >
                  {folderModalMode === "create" ? "Create Folder" : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* QUICK COLOR PICKER POPUP */}
      {colorPickerTarget && (
        <div onClick={() => setColorPickerTarget(null)} className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
          <div ref={colorPickerRef} onClick={(e) => e.stopPropagation()} className="apple-liquid-panel rounded-3xl p-5 shadow-2xl space-y-3 w-72 animate-in fade-in zoom-in-95 duration-100">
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
                  <span className="text-[10px] text-[var(--text-main)] tabular-nums capitalize">{swatch.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

{/* TRASH MANAGEMENT MODAL */}
      {isTrashOpen && (
        <div
          onClick={() => setIsTrashOpen(false)}
          className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="apple-liquid-panel border border-white/15 rounded-3xl max-w-[39rem] w-full p-6 space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.88)] motion-pop-origin relative overflow-hidden"
          >
            {/* Subtle Cerulean Ambient Bloom */}
            <div className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full bg-sky-500/[0.08] blur-3xl" />

            {/* Header */}
            <div className="flex justify-between items-center border-b border-white/10 pb-3.5 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.18)]">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-white tracking-tight">Trash</h3>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] tabular-nums text-zinc-300">
                      {totalTrashCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Restore deleted items or permanently remove them
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {totalTrashCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleEmptyAllTrash();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 rounded-xl transition cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Empty Trash</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsTrashOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  aria-label="Close Trash"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-4 max-h-[24rem] overflow-y-auto overflow-x-hidden pr-1.5 custom-scrollbar relative z-10">
              {totalTrashCount === 0 ? (
                <div className="py-12 px-6 rounded-2xl apple-liquid-glass border border-white/[0.08] flex flex-col items-center justify-center text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-sky-500/10 border border-sky-400/25 flex items-center justify-center">
                    <Trash2 className="w-5 h-5 text-sky-300/80" />
                  </div>
                  <div className="text-xs font-semibold text-zinc-200">Trash is empty</div>
                  <p className="text-[11px] text-zinc-400 max-w-[240px] leading-relaxed">
                    Deleted workspaces, notes, folders, decks, sessions, books, and exams will appear here.
                  </p>
                </div>
              ) : (
                <>
                  {trashedWorkspaces.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
                          <span>Semesters &amp; Workspaces</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedWorkspaces.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedWorkspaces.map((ws) => (
                          <div
                            key={ws.id}
                            className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <div className="p-1.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-sky-300 shrink-0">
                                <GraduationCap className="w-3.5 h-3.5" />
                              </div>
                              <span className="truncate text-white font-medium">{ws.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  restoreWorkspace(ws.id);
                                  triggerInAppNotification("Workspace Restored", `"${ws.name}" restored to switcher.`, "info");
                                }}
                                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                title="Restore Workspace"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await permanentlyDeleteWorkspace(ws.id);
                                  triggerInAppNotification("Workspace Deleted", `Permanently deleted "${ws.name}".`, "info");
                                }}
                                className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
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

                  {trashedDecks.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <Layers className="w-3.5 h-3.5 text-sky-400" />
                          <span>Flashcard Decks</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedDecks.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedDecks.map((deck) => (
                          <div
                            key={deck.id}
                            className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <div className="p-1.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-sky-300 shrink-0">
                                <Layers className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex items-center gap-2 truncate">
                                <span className="truncate text-white font-medium">{deck.title}</span>
                                <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                  ({deck.cards?.length || 0} {(deck.cards?.length || 0) === 1 ? "card" : "cards"})
                                </span>
                                {deck.course && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-sky-200 border border-sky-400/25 truncate max-w-[120px] shrink-0">
                                    {deck.course}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRestoreDeck(deck)}
                                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                title="Restore Deck"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePermanentDeleteDeck(deck.id)}
                                className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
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

                  {(() => {
                    const trashedCourseFolders = trashedFolders.filter((f) => f.kind === "course");
                    const trashedCourseSessionGroups = Array.from(
                      trashedSessions
                        .filter((s: any) => s?.trashedAsCourse)
                        .reduce((acc: Map<string, any[]>, s: any) => {
                          const key = String(s.trashedAsCourse).trim();
                          if (!acc.has(key)) acc.set(key, []);
                          acc.get(key)!.push(s);
                          return acc;
                        }, new Map<string, any[]>())
                        .entries()
                    );
                    const totalCourseItems = trashedCourseFolders.length + trashedCourseSessionGroups.length;
                    if (totalCourseItems === 0) return null;
                    return (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <GraduationCap className="w-3.5 h-3.5 text-violet-400" />
                          <span>Courses</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {totalCourseItems}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedCourseSessionGroups.map(([courseName, sessions]) => (
                          <div
                            key={"course-sessions-" + courseName}
                            className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <div className="p-1.5 rounded-xl bg-white/[0.06] border border-white/12 flex items-center justify-center shrink-0">
                                <GraduationCap className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                              </div>
                              <span className="truncate text-white font-medium">{courseName}</span>
                              <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                ({sessions.length} {sessions.length === 1 ? "session" : "sessions"})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const cleaned = sessions.map(({ trashedAsCourse, ...rest }: any) => rest);
                                  const sessionIds = new Set(sessions);
                                  setTrashedSessions((prev) => {
                                    const nextTrash = prev.filter((s) => !sessionIds.has(s));
                                    safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
                                    return nextTrash;
                                  });
                                  setScheduleClasses((prev) => {
                                    const nextClasses = [...prev, ...cleaned];
                                    safeSetLocalStorage(getClassesStorageKey(activeWorkspace.id), JSON.stringify(nextClasses));
                                    return nextClasses;
                                  });
                                }}
                                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                title="Restore Course"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const sessionIds = new Set(sessions);
                                  setTrashedSessions((prev) => {
                                    const nextTrash = prev.filter((s) => !sessionIds.has(s));
                                    safeSetLocalStorage("uni_planner_trashed_sessions", JSON.stringify(nextTrash));
                                    return nextTrash;
                                  });
                                }}
                                className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
                                title="Delete Permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {trashedCourseFolders.map((folder) => {
                          const noteCount = trashedPages.filter((p) => p.folderId === folder.id).length;
                          const swatch = getSwatch(folder.color);

                          return (
                            <div
                              key={folder.id}
                              className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                            >
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-xl bg-white/[0.06] border border-white/12 flex items-center justify-center gap-1 shrink-0">
                                  <span className={`w-2 h-2 rounded-full ${swatch.bg} shrink-0`} />
                                  <GraduationCap className="w-3.5 h-3.5 text-zinc-200 shrink-0" />
                                </div>
                                <span className="truncate text-white font-medium">{folder.name}</span>
                                <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                  ({noteCount} {noteCount === 1 ? "note" : "notes"})
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreFolder(folder)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                  title="Restore Course"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDeleteFolder(folder.id)}
                                  className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })()}

                  {trashedFolders.filter((f) => f.kind !== "course").length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <Folder className="w-3.5 h-3.5 text-sky-400" />
                          <span>Folders</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedFolders.filter((f) => f.kind !== "course").length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedFolders.filter((f) => f.kind !== "course").map((folder) => {
                          const noteCount = trashedPages.filter((p) => p.folderId === folder.id).length;
                          const swatch = getSwatch(folder.color);

                          return (
                            <div
                              key={folder.id}
                              className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                            >
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-xl bg-white/[0.06] border border-white/12 flex items-center justify-center gap-1 shrink-0">
                                  <span className={`w-2 h-2 rounded-full ${swatch.bg} shrink-0`} />
                                  <Folder className="w-3.5 h-3.5 text-zinc-200 shrink-0" />
                                </div>
                                <span className="truncate text-white font-medium">{folder.name}</span>
                                <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                  ({noteCount} {noteCount === 1 ? "note" : "notes"})
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreFolder(folder)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                  title="Restore Folder"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDeleteFolder(folder.id)}
                                  className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trashedSessions.filter((s: any) => !s?.trashedAsCourse).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <Calendar className="w-3.5 h-3.5 text-sky-400" />
                          <span>Timetable Sessions</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedSessions.filter((s: any) => !s?.trashedAsCourse).length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedSessions.filter((s: any) => !s?.trashedAsCourse).map((session, sIdx) => {
                          const sTitle = session.title || session.course || "Untitled Session";
                          return (
                            <div
                              key={session.id || sIdx}
                              className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                            >
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-sky-300 shrink-0">
                                  <Calendar className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex flex-col truncate">
                                  <span className="truncate text-white font-medium">{sTitle}</span>
                                  <span className="text-[10px] text-zinc-400 tabular-nums">
                                    {session.dateStr} • {session.startTime} - {session.endTime}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreSession(session)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                  title="Restore Session"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDeleteSession(session)}
                                  className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
                                  title="Delete Permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trashedPages.filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId)).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <FileText className="w-3.5 h-3.5 text-sky-400" />
                          <span>Notes</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedPages.filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId)).length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedPages
                          .filter((p) => !p.folderId || !trashedFolders.some((f) => f.id === p.folderId))
                          .map((page, idx) => (
                            <div
                              key={`${page.id}-${idx}`}
                              className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                            >
                              <div className="flex items-center gap-2.5 truncate pr-2">
                                <div className="p-1.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-sky-300 shrink-0">
                                  <FileText className="w-3.5 h-3.5" />
                                </div>
                                <span className="truncate text-white font-medium">{page.title || "Untitled Page"}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRestorePage(page)}
                                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                  title="Restore Note"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDelete(page.id)}
                                  className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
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

                  {trashedBooks.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                          <span>Books &amp; PDFs</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedBooks.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedBooks.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <div className="p-1.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-sky-300 shrink-0">
                                <BookOpen className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex items-center gap-2 truncate">
                                <span className="truncate text-white font-medium">{b.name}</span>
                                <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                                  ({(b.sizeBytes / (1024 * 1024)).toFixed(1)} MB)
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await restoreBookFromDB(b.id);
                                  await loadTrashedBooks();
                                  window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
                                  triggerInAppNotification("Book Restored", `Restored "${b.name}".`, "info");
                                }}
                                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                title="Restore Book"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (confirm(`Permanently remove "${b.name}"? This cannot be undone.`)) {
                                    await deleteBookFromDB(b.id);
                                    await loadTrashedBooks();
                                    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
                                    triggerInAppNotification("Deleted", `Permanently deleted "${b.name}".`, "info");
                                  }
                                }}
                                className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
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
                    <div className="space-y-2 pt-2 border-t border-white/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                          <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
                          <span>Exam Targets</span>
                        </div>
                        <span className="text-[10px] bg-white/[0.06] text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded-full tabular-nums">
                          {trashedExams.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {trashedExams.map((exam) => (
                          <div
                            key={exam.id}
                            className="flex items-center justify-between p-2.5 apple-liquid-glass border border-white/10 hover:border-white/20 rounded-2xl text-xs transition"
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <div className="p-1.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-300 shrink-0">
                                <GraduationCap className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="font-semibold text-sky-300 shrink-0">{exam.courseCode}:</span>
                                <span className="truncate text-white font-medium">{exam.title}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setTrashedExams((prev) => prev.filter((x) => x.id !== exam.id));
                                  setExamReadiness((prev) => [...prev, exam]);
                                  triggerInAppNotification("Exam Restored", `"${exam.title}" restored to cockpit.`, "exam");
                                }}
                                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs font-medium active:scale-95"
                                title="Restore Exam"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTrashedExams((prev) => prev.filter((x) => x.id !== exam.id));
                                }}
                                className="p-1.5 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl transition cursor-pointer"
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
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-3 border-t border-white/10 relative z-10">
              <button
                type="button"
                onClick={() => setIsTrashOpen(false)}
                className="px-4 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] hover:border-white/25 text-xs font-semibold text-white transition cursor-pointer active:scale-95"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Link Course Folder to Exam */}
      {linkingExam && (() => {
        const cleanCode =
          linkingExam.courseCode && linkingExam.courseCode !== "COURSE"
            ? linkingExam.courseCode.trim()
            : "";
        const targetLabel =
          [cleanCode, linkingExam.title].filter(Boolean).join(" – ") || "this exam";
        const createTargetLabel = cleanCode || linkingExam.title || "this Exam";

        return (
          <div
            onClick={() => setLinkingExam(null)}
            className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel border border-white/15 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col motion-pop-origin"
            >
              <div className="flex justify-between items-center border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-xl bg-white/[0.06] border border-white/12 text-zinc-200">
                    <Folder className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-sm text-white tracking-tight">
                    Connect Course Folder
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkingExam(null)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">
                Select the folder containing lecture notes for{" "}
                <span className="text-white font-semibold">{targetLabel}</span>.
              </p>

              {/* Quick Action: Create New Folder for this Subject */}
              <button
                type="button"
                onClick={() => {
                  const newFolderId = "folder-" + Date.now();
                  const folderName = (
                    [cleanCode, linkingExam.title].filter(Boolean).join(" - ") ||
                    "Exam Notes"
                  ).slice(0, 36);
                  const newFolder: NoteFolder = {
                    id: newFolderId,
                    name: folderName,
                    color: "indigo",
                  };
                  setFolders((prev) => [...prev, newFolder]);
                  setExamReadiness((prev) =>
                    prev.map((e) =>
                      e.id === linkingExam.id
                        ? { ...e, linkedFolderId: newFolderId }
                        : e
                    )
                  );
                  setLinkingExam(null);
                  setActiveTab("notes");
                  triggerInAppNotification(
                    "Folder Created",
                    `Created folder "${folderName}" and linked to exam.`,
                    "info"
                  );
                }}
                className="w-full h-9 flex items-center justify-center gap-2 px-3.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 hover:text-white text-xs font-semibold transition active:scale-[0.99] cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="truncate">Create Folder for {createTargetLabel}</span>
              </button>

              <div className="space-y-1.5 max-h-64 overflow-y-auto overflow-x-hidden custom-scrollbar pr-0.5">
                <div className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold px-1">
                  Available Note Folders ({folders.length})
                </div>
                {folders.length === 0 ? (
                  <div className="p-4 text-center text-xs text-zinc-500 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                    No folders created yet. Click above to create one!
                  </div>
                ) : (
                  folders.map((f) => {
                    const isSelected = linkingExam.linkedFolderId === f.id;
                    const noteCount = pages.filter((p) => p.folderId === f.id).length;
                    const swatch = getSwatch(f.color);

                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setExamReadiness((prev) =>
                            prev.map((e) =>
                              e.id === linkingExam.id
                                ? { ...e, linkedFolderId: f.id }
                                : e
                            )
                          );
                          setLinkingExam(null);
                          triggerInAppNotification(
                            "Folder Linked",
                            `Linked folder "${f.name}" to ${createTargetLabel}.`,
                            "info"
                          );
                        }}
                        className={`w-full flex items-center justify-between p-2.5 rounded-2xl border text-xs transition cursor-pointer text-left group ${
                          isSelected
                            ? "bg-white/[0.09] border-white/20 text-white"
                            : "bg-white/[0.025] border-white/[0.07] text-zinc-200 hover:bg-white/[0.07] hover:border-white/15"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${swatch.bg} ring-2 ring-white/10 shrink-0`}
                          />
                          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0">
                            <Folder className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {f.name}
                            </div>
                            <div className="text-[11px] text-zinc-400 tabular-nums">
                              {noteCount} {noteCount === 1 ? "note" : "notes"}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-white/10">
                {linkingExam.linkedFolderId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setExamReadiness((prev) =>
                        prev.map((e) =>
                          e.id === linkingExam.id
                            ? { ...e, linkedFolderId: undefined }
                            : e
                        )
                      );
                      setLinkingExam(null);
                    }}
                    className="text-xs font-medium text-rose-400 hover:text-rose-300 transition cursor-pointer"
                  >
                    Unlink folder
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setLinkingExam(null)}
                  className="px-4 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] hover:border-white/25 text-xs font-semibold text-white transition cursor-pointer active:scale-95"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      

      {/* MODAL: Link Notes to Task Selector */}
      {linkingTask && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl flex flex-col text-white">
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
                        ? "bg-white/[0.08] border-indigo-500/80 text-[var(--text-main)] font-medium"
                        : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)] hover:border-white/20"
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
                className={`px-4 py-1.5 rounded-lg btn-accent text-xs font-semibold cursor-pointer`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

            {/* FLASHCARD GENERATION OPTIONS MODAL */}
      {isFlashcardConfigOpen && (() => {
        const selectedNoteObj =
          pages.find((p) => p.id === (selectedFlashcardSourceId || activePageId)) || pages[0];
        const selectedBookObj =
          availableFlashcardBooks.find((b) => b.id === selectedFlashcardSourceId) ||
          availableFlashcardBooks[0];
        const activeSourceLabel =
          flashcardSourceType === "note"
            ? selectedNoteObj?.title || "Untitled Note"
            : selectedBookObj
            ? selectedBookObj.name
            : "Select Course Book / Slides";

        return (
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 select-none"
            onClick={() => setIsFlashcardConfigOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel rounded-3xl max-w-md w-full p-6 space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.88)] border border-white/15 motion-pop-origin"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.22)]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white tracking-tight">
                      Generate Flashcards with AI
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Synthesize active recall cards across full notes or textbooks
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFlashcardConfigOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Source Type Segmented Pill */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                    Source Type
                  </label>
                  <div className="apple-liquid-glass grid grid-cols-2 p-1 rounded-2xl border border-white/10 shadow-inner">
                    <button
                      type="button"
                      onClick={() => {
                        setFlashcardSourceType("note");
                        setSelectedFlashcardSourceId(activePageId || pages[0]?.id || "");
                        setIsFlashcardSourceMenuOpen(false);
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-2 ${
                        flashcardSourceType === "note"
                          ? "apple-liquid-glass-active border-sky-400/35 text-sky-200 shadow-md"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Lecture Notes ({pages.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFlashcardSourceType("book");
                        if (availableFlashcardBooks.length > 0) {
                          setSelectedFlashcardSourceId(availableFlashcardBooks[0].id);
                        }
                        setIsFlashcardSourceMenuOpen(false);
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-2 ${
                        flashcardSourceType === "book"
                          ? "apple-liquid-glass-active border-sky-400/35 text-sky-200 shadow-md"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Library Books / PDFs ({availableFlashcardBooks.length})</span>
                    </button>
                  </div>
                </div>

                {/* Custom Liquid Glass Source Picker (Replaces macOS native <select>) */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                    {flashcardSourceType === "note"
                      ? "Choose Target Note"
                      : "Choose Course Book / Slides"}
                  </label>

                  {flashcardSourceType === "book" && availableFlashcardBooks.length === 0 ? (
                    <div className="p-3 rounded-2xl apple-liquid-glass text-center text-xs text-zinc-400">
                      No PDF books or slides found in your library. Upload some in Course Library first!
                    </div>
                  ) : flashcardSourceType === "note" && pages.length === 0 ? (
                    <div className="p-3 rounded-2xl apple-liquid-glass text-center text-xs text-zinc-400">
                      No lecture notes found yet. Create a note first!
                    </div>
                  ) : (
                    <div ref={flashcardSourceMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setIsFlashcardSourceMenuOpen((prev) => !prev)}
                        aria-expanded={isFlashcardSourceMenuOpen}
                        aria-haspopup="listbox"
                        className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-medium border transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.99] ${
                          isFlashcardSourceMenuOpen
                            ? "apple-liquid-glass-active border-sky-400/45 text-white"
                            : "apple-liquid-glass hover:border-white/20 text-zinc-100"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {flashcardSourceType === "note" ? (
                            <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          )}
                          <span className="truncate">{activeSourceLabel}</span>
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                            isFlashcardSourceMenuOpen ? "rotate-180 text-sky-300" : ""
                          }`}
                        />
                      </button>

                      {isFlashcardSourceMenuOpen && (
                        <div
                          role="listbox"
                          style={{ transformOrigin: "top center" }}
                          className="apple-liquid-panel motion-pop-origin absolute left-0 right-0 top-full mt-2 p-1.5 rounded-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.92)] z-50 max-h-56 overflow-y-auto custom-scrollbar space-y-1"
                        >
                          {flashcardSourceType === "note"
                            ? pages.map((p) => {
                                const isSelected =
                                  (selectedFlashcardSourceId || activePageId) === p.id;
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => {
                                      setSelectedFlashcardSourceId(p.id);
                                      setIsFlashcardSourceMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer ${
                                      isSelected
                                        ? "apple-liquid-glass-active border-sky-400/35 text-sky-200 font-semibold"
                                        : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <FileText className="w-3.5 h-3.5 text-sky-400/80 shrink-0" />
                                      <span className="truncate">{p.title || "Untitled Note"}</span>
                                    </span>
                                    {isSelected && (
                                      <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                                    )}
                                  </button>
                                );
                              })
                            : availableFlashcardBooks.map((b) => {
                                const isSelected =
                                  (selectedFlashcardSourceId ||
                                    availableFlashcardBooks[0]?.id) === b.id;
                                const theme = getThemeForCourse(
                                  b.folderId || "General",
                                  getSavedCourseColors()
                                );
                                return (
                                  <button
                                    key={b.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => {
                                      setSelectedFlashcardSourceId(b.id);
                                      setIsFlashcardSourceMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer ${
                                      isSelected
                                        ? "apple-liquid-glass-active border-sky-400/35 text-sky-200 font-semibold"
                                        : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate font-medium">{b.name}</div>
                                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-400 truncate">
                                        <span
                                          className="w-1.5 h-1.5 rounded-full shrink-0"
                                          style={{ backgroundColor: theme.dotHex }}
                                        />
                                        <span className="truncate">{b.folderId || "General"}</span>
                                      </div>
                                    </div>
                                    {isSelected && (
                                      <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Count Selector + Auto-Scale for Full Books */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                      Number of Flashcards
                    </label>
                    <span className="text-[10px] tabular-nums text-sky-300/90 font-medium">
                      {flashcardAutoScale
                        ? "Auto-scales to book length (10–100)"
                        : flashcardCount >= 40
                        ? "Multi-section full-book sweep"
                        : "Focused deck"}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 20, 40, 60, 80, 100].map((num) => {
                      const active = !flashcardAutoScale && flashcardCount === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setFlashcardAutoScale(false);
                            setFlashcardCount(num);
                          }}
                          className={`py-2 rounded-xl text-xs tabular-nums font-semibold border transition cursor-pointer ${
                            active
                              ? "apple-liquid-glass-active border-sky-400/40 text-sky-200 font-bold shadow-md"
                              : "apple-liquid-pill text-zinc-400 hover:text-white"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setFlashcardAutoScale(true)}
                      className={`col-span-2 py-2 px-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        flashcardAutoScale
                          ? "apple-liquid-glass-active border-sky-400/45 text-sky-200 font-bold shadow-md"
                          : "apple-liquid-pill text-zinc-300 hover:text-white"
                      }`}
                      title="Automatically calculates ~1 card per 2-3 pages across the entire document (up to 100 cards)"
                    >
                      <Sparkles className="w-3 h-3 text-sky-400" />
                      <span>Auto (Full Book)</span>
                    </button>
                  </div>
                </div>

                {/* Randomize Option */}
                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setRandomizeDeck((prev) => !prev)}
                    className="w-full flex items-center justify-between cursor-pointer py-1 text-left group"
                  >
                    <span className="text-xs text-zinc-200 group-hover:text-white font-medium transition">
                      Randomize & Shuffle Focus
                    </span>
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center transition ${
                        randomizeDeck
                          ? "bg-sky-500/30 border-sky-400/60 text-sky-200"
                          : "bg-white/[0.04] border-white/15 text-transparent"
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  </button>
                  <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                    Partitions large PDFs into equal chapter sections and shuffles definitions, formulas, and concepts across the whole source.
                  </p>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsFlashcardConfigOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    generatingDeck ||
                    (flashcardSourceType === "book" && availableFlashcardBooks.length === 0)
                  }
                  onClick={() =>
                    handleGenerateFlashcardsFromNote(
                      flashcardCount,
                      randomizeDeck,
                      flashcardAutoScale
                    )
                  }
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 hover:text-white border border-sky-400/40 shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                  <span>{generatingDeck ? "Generating Cards..." : "Generate Deck"}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Flashcard Spaced Repetition Modal */}
      {activeReviewDeck && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-2xl w-full p-7 md:p-8 space-y-6 shadow-2xl flex flex-col">
            <div className="flex justify-between items-center gap-3 border-b border-[var(--border-color)] pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-4 h-4 text-zinc-300 shrink-0" />
                <h3 className="font-semibold text-base text-[var(--text-main)] truncate">{activeReviewDeck.title}</h3>
                <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-lg bg-[var(--bg-card)] text-[var(--text-muted)] shrink-0">
                  {reviewCardIndex + 1} / {activeReviewDeck.cards.length}
                </span>
              </div>
              <button onClick={() => setActiveReviewDeck(null)} className="p-1.5 rounded-xl text-[#888] hover:text-[var(--text-main)] hover:bg-white/10 transition cursor-pointer shrink-0"><X className="w-4 h-4" /></button>
            </div>

            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="lg-tilt-card min-h-[290px] md:min-h-[320px] p-8 md:p-10 rounded-2xl apple-liquid-glass hover:border-white/20 flex flex-col justify-between gap-6 cursor-pointer transition select-none text-center"
            >
              <div className="text-[11px] tabular-nums tracking-wider text-zinc-400 uppercase">
                {isFlipped ? "Answer" : "Question (Click to flip)"}
              </div>
              <div className="my-auto max-w-xl mx-auto text-base md:text-lg font-medium text-[var(--text-main)] leading-relaxed tracking-normal">
                {isFlipped
                  ? activeReviewDeck.cards[reviewCardIndex]?.answer
                  : activeReviewDeck.cards[reviewCardIndex]?.question}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {isFlipped ? "Rate your recall below" : "Click anywhere to reveal answer"}
              </div>
            </div>

            {isFlipped ? (
              <div className="grid grid-cols-4 gap-3 pt-1">
                <button
                  onClick={() => handleGradeCard("again")}
                  className="py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-semibold transition cursor-pointer"
                >
                  Again (1d)
                </button>
                <button
                  onClick={() => handleGradeCard("hard")}
                  className="py-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900 border border-amber-800 text-amber-300 text-xs font-semibold transition cursor-pointer"
                >
                  Hard
                </button>
                <button
                  onClick={() => handleGradeCard("good")}
                  className="py-2.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-xs font-semibold transition cursor-pointer"
                >
                  Good
                </button>
                <button
                  onClick={() => handleGradeCard("easy")}
                  className="py-2.5 rounded-xl bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-800 text-amber-300 text-xs font-semibold transition cursor-pointer"
                >
                  Easy
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsFlipped(true)}
                className={`w-full py-2.5 rounded-xl btn-accent text-xs font-semibold transition cursor-pointer`}
              >
                Reveal Answer
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grounded Diagnostic Exam Mock Quiz Modal */}
      {diagnosticExam && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">Readiness Diagnostic: {diagnosticExam.title}</h3>
              </div>
              <button onClick={() => setDiagnosticExam(null)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {generatingQuiz ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-zinc-300 animate-spin mx-auto" />
                <p className="text-xs text-[var(--text-main)] font-medium">AI is synthesizing a 5-question test strictly grounded on your linked lecture notes...</p>
              </div>
            ) : quizSubmitted ? (
              <div className="space-y-4 overflow-y-auto overflow-x-hidden pr-0.5">
                <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] tabular-nums text-[#777] uppercase block">Calculated Readiness</span>
                    <span className="text-2xl font-bold text-[var(--text-main)] tabular-nums">{calculatedReadinessScore}% Prepared</span>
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
                  className={`w-full py-2 rounded-xl btn-accent text-xs font-semibold cursor-pointer`}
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
      <SpotlightCommandPalette
        isOpen={isSearchOpen}
        onClose={() => {
          setIsSearchOpen(false);
          setSearchQuery("");
        }}
        workspaceId={activeWorkspace?.id}
        commands={commandActions}
        pages={pages}
        tasks={tasks}
        decks={decks}
        exams={examReadiness}
        scheduleClasses={scheduleClasses}
        onSelectPage={(id) => handleJumpToPage(id)}
        onSelectBook={(bookId) => handleOpenBook(bookId)}
        onSelectSession={(session) => handleOpenCourseHub(session.title || session.course)}
        onSelectTask={(task) => handleJumpToTask(task)}
        onSelectDeck={(deckId) => {
          setActiveTab("flashcards");
          try { localStorage.setItem("uni_planner_active_deck_id", deckId); } catch {}
        }}
        onSelectExam={(exam) => {
          setActiveTab("grades");
        }}
      />

      {/* Comprehensive Settings Modal */}
      {isSettingsModalOpen && (() => {
        const navGroups = [
          {
            label: "Workspace",
            items: [
              { id: "overview" as const, label: "Overview", icon: Compass, keywords: "overview metrics walkthrough backup status" },
              { id: "profile" as const, label: "Study Profile", icon: GraduationCap, keywords: "profile calibration wizard goal semester university" },
              { id: "editor" as const, label: "Editor & Notes", icon: FileText, keywords: "editor markdown autosave brackets word count hud pdf slide resume typography font sans serif" },
              { id: "schedule" as const, label: "Schedule & Grid", icon: Calendar, keywords: "schedule timetable grid 24h 12h week 5-day 7-day scroll past timer header pill briefing today auto" },
              { id: "notifications" as const, label: "Audio & Alerts", icon: Bell, keywords: "audio sound chime toast banner notification reminder class" },
            ],
          },
          {
            label: "Platform & Data",
            items: [
              { id: "ai" as const, label: "AI & Models", icon: Sparkles, keywords: "ai gemini chatgpt claude grok api key model persona temperature" },
              { id: "data" as const, label: "Data & Backups", icon: HardDrive, keywords: "data backup zip export import storage trash reset preferences" },
              { id: "shortcuts" as const, label: "Shortcuts Hub", icon: Keyboard, keywords: "shortcuts keyboard hotkeys command spotlight" },
              { id: "about" as const, label: "About & Legal", icon: HelpCircle, keywords: "about version license mit gdpr privacy impressum" },
            ],
          },
        ];

        const q = settingsSearch.trim().toLowerCase();
        const filteredGroups = navGroups
          .map((g) => ({
            ...g,
            items: q
              ? g.items.filter(
                  (it) =>
                    it.label.toLowerCase().includes(q) ||
                    it.keywords.toLowerCase().includes(q)
                )
              : g.items,
          }))
          .filter((g) => g.items.length > 0);

        const tabMeta: Record<string, { title: string; subtitle: string }> = {
          overview: { title: "Workspace Overview", subtitle: "Vault health snapshot and quick actions" },
          profile: { title: "Study Profile & Calibration", subtitle: "Personalize daily focus targets and academic pacing" },
          editor: { title: "Editor & Reader", subtitle: "Typography, Markdown ergonomics, and slide bookmarking" },
          schedule: { title: "Schedule & Timetable", subtitle: "Grid span, clock format, and header focus timer" },
          notifications: { title: "Audio & Alerts", subtitle: "Chimes, toast banners, and upcoming class reminders" },
          ai: { title: "AI Tutor & Models", subtitle: "Bring-your-own-key providers, persona, and temperature" },
          data: { title: "Data & Backups", subtitle: "Local storage insights, .zip snapshots, and recovery" },
          shortcuts: { title: "Shortcuts Hub", subtitle: "Fast keyboard navigation across every workspace view" },
          about: { title: "About & Legal", subtitle: "Version info, local-first privacy, and open-source notices" },
        };

        const activeMeta = tabMeta[settingsTab] || tabMeta.overview;

        const providerPresets: Record<string, string[]> = {
          gemini: [
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-4-hydrogen",
            "gemini-4-neon",
            "gemini-4-carbon",
          ],
          chatgpt: [
            "gpt-6-luna",
            "gpt-6.1-terra",
            "gpt-6.2-sol",
            "gpt-5.4-mini",
            "gpt-5.5",
          ],
          claude: [
            "claude-haiku-5-5",
            "claude-sonnet-5-5",
            "claude-opus-5-5",
            "claude-fable-5-2",
          ],
          grok: ["grok-4.3", "grok-4.5", "grok-4.7"],
          custom: ["deepseek-chat", "llama-3.3-70b"],
        };

        return (
          <div
            onClick={() => setIsSettingsModalOpen(false)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 z-50 select-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel border border-white/15 rounded-3xl w-full max-w-5xl h-[720px] max-h-[90vh] shadow-[0_28px_80px_rgba(0,0,0,0.9)] flex overflow-hidden motion-pop-origin relative"
            >
              {/* Subtle Cerulean Ambient Bloom */}
              <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-sky-500/[0.08] blur-3xl" />

              {/* Left Sidebar Navigation */}
              <aside className="w-60 sm:w-64 border-r border-white/10 bg-black/30 p-4 flex flex-col gap-3 shrink-0">
                <div className="flex items-center justify-between px-1.5 pt-0.5">
                  <span className="text-xs font-bold text-white tracking-tight">Settings</span>
                  <span className="text-[10px] tabular-nums text-zinc-500">
                    {"v" + (process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0")}
                  </span>
                </div>

                {/* Quick Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={settingsSearch}
                    onChange={(e) => setSettingsSearch(e.target.value)}
                    placeholder="Filter settings..."
                    className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 focus:border-sky-400/50 focus:outline-none text-xs text-white placeholder-zinc-500 transition"
                  />
                  {settingsSearch && (
                    <button
                      type="button"
                      onClick={() => setSettingsSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Navigation Groups */}
                <nav className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-0.5">
                  {filteredGroups.length === 0 ? (
                    <div className="px-3 py-6 text-center text-[11px] text-zinc-500">
                      No matching settings
                    </div>
                  ) : (
                    filteredGroups.map((group) => (
                      <div key={group.label} className="space-y-1">
                        <div className="px-2.5 pb-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                          {group.label}
                        </div>
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = settingsTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSettingsTab(item.id)}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition cursor-pointer text-left ${
                                isActive
                                  ? "apple-liquid-glass-active border-sky-400/35 text-sky-100 font-semibold shadow-sm"
                                  : "text-zinc-400 hover:text-white hover:bg-white/[0.06] font-medium"
                              }`}
                            >
                              <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-sky-300" : "text-zinc-500"}`} />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ))
                  )}
                </nav>

                {/* Sidebar Footer: Trash Shortcut */}
                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsModalOpen(false);
                      setIsTrashOpen(true);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Open Trash</span>
                    </span>
                    {totalTrashCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[10px] tabular-nums text-zinc-300">
                        {totalTrashCount}
                      </span>
                    )}
                  </button>
                </div>
              </aside>

              {/* Right Content Pane */}
              <div className="flex-1 flex flex-col overflow-hidden bg-transparent relative z-10">
                {/* Header */}
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
                  <div>
                    <h3 className="font-bold text-sm text-white tracking-tight">{activeMeta.title}</h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{activeMeta.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSettingsModalOpen(false)}
                    className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                    aria-label="Close Settings"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-5 text-xs text-white">
                  {settingsTab === "profile" && (
                    <ProfileCalibrationPanel
                      profile={studyProfile}
                      onSaveProfile={(updated) => setStudyProfile(updated)}
                      onOpenWizard={() => {
                        setOnboardingMode("recalibrate");
                        setIsOnboardingOpen(true);
                      }}
                    />
                  )}

                  {settingsTab === "overview" && (
                    <div className="space-y-5">
                      {/* Hero Banner */}
                      <div className="p-5 rounded-2xl apple-liquid-glass border border-white/12 relative overflow-hidden flex items-start justify-between gap-4">
                        <div className="space-y-2.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2.5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase bg-sky-500/15 text-sky-300 border border-sky-400/30">
                              Workspace Ready
                            </span>
                            <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 tabular-nums">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              Local Vault Active
                            </span>
                          </div>
                          <div>
                            <h2 className="text-base font-bold text-white tracking-tight">Academic Command Center</h2>
                            <p className="text-xs text-zinc-400 leading-relaxed mt-0.5">
                              Notes, timetables, PDFs, and flashcard decks stay 100% local on your device.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setIsSettingsModalOpen(false);
                                setIsTutorialOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 transition cursor-pointer active:scale-95"
                            >
                              <Compass className="w-3.5 h-3.5" />
                              <span>App Walkthrough</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportWorkspaceBackup()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] border border-white/12 text-xs font-medium text-zinc-200 transition cursor-pointer active:scale-95"
                            >
                              <Archive className="w-3.5 h-3.5 text-sky-300" />
                              <span>Quick Backup (.zip)</span>
                            </button>
                          </div>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
                          <Compass className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Workspace Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-2xl apple-liquid-glass border border-white/10 space-y-1">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">Notes</div>
                          <div className="text-xl font-bold text-white tabular-nums">{pages.length}</div>
                          <div className="text-[10px] text-zinc-500">In local vault</div>
                        </div>
                        <div className="p-3.5 rounded-2xl apple-liquid-glass border border-white/10 space-y-1">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">Classes</div>
                          <div className="text-xl font-bold text-sky-300 tabular-nums">{scheduleClasses.length}</div>
                          <div className="text-[10px] text-zinc-500">Synced sessions</div>
                        </div>
                        <div className="p-3.5 rounded-2xl apple-liquid-glass border border-white/10 space-y-1">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">Decks</div>
                          <div className="text-xl font-bold text-white tabular-nums">{decks.length}</div>
                          <div className="text-[10px] text-zinc-500">Active recall</div>
                        </div>
                        <div className="p-3.5 rounded-2xl apple-liquid-glass border border-white/10 space-y-1">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">Privacy</div>
                          <div className="text-xl font-bold text-emerald-400">Local</div>
                          <div className="text-[10px] text-zinc-500">Zero telemetry</div>
                        </div>
                      </div>

                      {/* Quick Navigation */}
                      <div className="grid grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => setSettingsTab("ai")}
                          className="p-3.5 rounded-2xl apple-liquid-glass hover:border-sky-400/35 border border-white/10 text-left transition cursor-pointer group space-y-1"
                        >
                          <div className="flex items-center justify-between text-zinc-200 group-hover:text-white">
                            <span className="text-xs font-semibold">AI Assistant</span>
                            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                          </div>
                          <p className="text-[11px] text-zinc-400">API keys, models &amp; persona.</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsTab("data")}
                          className="p-3.5 rounded-2xl apple-liquid-glass hover:border-sky-400/35 border border-white/10 text-left transition cursor-pointer group space-y-1"
                        >
                          <div className="flex items-center justify-between text-zinc-200 group-hover:text-white">
                            <span className="text-xs font-semibold">Data Backups</span>
                            <HardDrive className="w-3.5 h-3.5 text-sky-300" />
                          </div>
                          <p className="text-[11px] text-zinc-400">Export or restore .zip vaults.</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsTab("shortcuts")}
                          className="p-3.5 rounded-2xl apple-liquid-glass hover:border-sky-400/35 border border-white/10 text-left transition cursor-pointer group space-y-1"
                        >
                          <div className="flex items-center justify-between text-zinc-200 group-hover:text-white">
                            <span className="text-xs font-semibold">Shortcuts</span>
                            <Keyboard className="w-3.5 h-3.5 text-sky-300" />
                          </div>
                          <p className="text-[11px] text-zinc-400">All keyboard commands.</p>
                        </button>
                      </div>
                    </div>
                  )}

                  {settingsTab === "editor" && (
                    <div className="space-y-5">
                      {/* Typography Style Preference */}
                      <div className="p-4 rounded-2xl apple-liquid-glass border border-white/10 space-y-3">
                        <div>
                          <div className="font-semibold text-xs text-white">Reading &amp; Typography Mode</div>
                          <p className="text-[11px] text-zinc-400 mt-0.5">Choose the font pairing used for reading and editing lecture notes.</p>
                        </div>
                        <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-black/40 border border-white/10">
                          <div
                            aria-hidden="true"
                            style={{
                              width: "calc((100% - 8px) / 2)",
                              transform: `translateX(${fontMode === "serif" ? 100 : 0}%)`,
                            }}
                            className="absolute top-1 bottom-1 left-1 rounded-xl apple-liquid-glass-active border border-sky-400/40 shadow-[0_0_18px_rgba(56,189,248,0.14)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                          />
                          <button
                            type="button"
                            onClick={() => { setFontMode("sans"); localStorage.setItem("uni_pref_font_mode", "sans"); }}
                            className={`relative z-10 p-3 rounded-xl text-left transition-colors duration-150 cursor-pointer space-y-1 ${
                              fontMode === "sans" ? "text-white" : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            <div className="text-xs font-semibold font-sans flex items-center justify-between">
                              <span>Clean Sans-Serif</span>
                              <span className={`w-2 h-2 rounded-full transition-opacity duration-200 bg-sky-400 ${fontMode === "sans" ? "opacity-100" : "opacity-0"}`} />
                            </div>
                            <div className="text-[11px] text-zinc-400 font-normal">Modern, balanced UI typography for fast note taking.</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setFontMode("serif"); localStorage.setItem("uni_pref_font_mode", "serif"); }}
                            className={`relative z-10 p-3 rounded-xl text-left transition-colors duration-150 cursor-pointer space-y-1 ${
                              fontMode === "serif" ? "text-white" : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            <div className="text-xs font-semibold font-serif flex items-center justify-between">
                              <span>Editorial Serif</span>
                              <span className={`w-2 h-2 rounded-full transition-opacity duration-200 bg-sky-400 ${fontMode === "serif" ? "opacity-100" : "opacity-0"}`} />
                            </div>
                            <div className="text-[11px] text-zinc-400 font-normal">Book typography optimized for long study sessions.</div>
                          </button>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl apple-liquid-glass border border-white/10 divide-y divide-white/10">
                        {/* Auto-save Cadence */}
                        <div className="flex items-center justify-between gap-4 pb-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Auto-Save Frequency</div>
                            <div className="text-[11px] text-zinc-400">How quickly changes persist to your local IndexedDB vault.</div>
                          </div>
                          {(() => {
                            const modes = ["instant", "5s", "30s"] as const;
                            const activeIdx = Math.max(0, modes.indexOf(editorAutoSaveCadence));
                            return (
                              <div className="relative grid grid-cols-3 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0 min-w-[180px]">
                                <div
                                  aria-hidden="true"
                                  style={{
                                    width: "calc((100% - 8px) / 3)",
                                    transform: `translateX(${activeIdx * 100}%)`,
                                  }}
                                  className="absolute top-1 bottom-1 left-1 rounded-lg bg-sky-500/20 border border-sky-400/35 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                                />
                                {modes.map((mode) => (
                                  <button
                                    key={mode}
                                    type="button"
                                    onClick={() => {
                                      setEditorAutoSaveCadence(mode);
                                      localStorage.setItem("uni_pref_autosave_cadence", mode);
                                    }}
                                    className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer ${
                                      editorAutoSaveCadence === mode
                                        ? "text-sky-200 font-semibold"
                                        : "text-zinc-400 hover:text-white font-medium"
                                    }`}
                                  >
                                    {mode === "5s" ? "5s" : mode === "30s" ? "30s" : "Instant"}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Bracket Auto-Pair */}
                        <div className="flex items-center justify-between gap-4 py-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Auto-Close Brackets &amp; Quotes</div>
                            <div className="text-[11px] text-zinc-400">Automatically inserts matching pairs for (), [], {}, &quot;&quot;, and &apos;&apos;.</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={editorAutoPair}
                            onClick={() => {
                              const next = !editorAutoPair;
                              setEditorAutoPair(next);
                              localStorage.setItem("uni_pref_auto_pair", JSON.stringify(next));
                            }}
                            className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                              editorAutoPair ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                            }`}
                          >
                            <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${editorAutoPair ? "translate-x-4" : "translate-x-0"}`} />
                          </button>
                        </div>

                        {/* Word Count HUD */}
                        <div className="flex items-center justify-between gap-4 pt-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Floating Word Count &amp; Reading Time HUD</div>
                            <div className="text-[11px] text-zinc-400">Display live word count and reading estimate above the lecture editor.</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={editorWordCountHUD}
                            onClick={() => {
                              const next = !editorWordCountHUD;
                              setEditorWordCountHUD(next);
                              localStorage.setItem("uni_pref_word_count_hud", JSON.stringify(next));
                            }}
                            className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                              editorWordCountHUD ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                            }`}
                          >
                            <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${editorWordCountHUD ? "translate-x-4" : "translate-x-0"}`} />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl apple-liquid-glass border border-white/10">
                        <div className="flex items-center justify-between gap-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Remember Last Presentation Page</div>
                            <div className="text-[11px] text-zinc-400">Automatically save and resume your exact slide page whenever you reopen a PDF or presentation.</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={autoResumeFolderDoc}
                            onClick={() => {
                              const next = !autoResumeFolderDoc;
                              setAutoResumeFolderDoc(next);
                              if (typeof window !== "undefined") {
                                localStorage.setItem("uni_planner_auto_resume_folder_doc", String(next));
                              }
                            }}
                            className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                              autoResumeFolderDoc ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                            }`}
                          >
                            <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${autoResumeFolderDoc ? "translate-x-4" : "translate-x-0"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === "schedule" && (
                    <div className="space-y-5">
                      <div className="p-4 rounded-2xl apple-liquid-glass border border-white/10 divide-y divide-white/10">
                      {/* Week Span */}
                      <div className="flex items-center justify-between gap-4 pb-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Default Schedule Span</div>
                          <div className="text-[11px] text-zinc-400">Choose between academic weekdays only or the complete seven-day week.</div>
                        </div>
                        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0 min-w-[140px]">
                          <div
                            aria-hidden="true"
                            style={{
                              width: "calc((100% - 8px) / 2)",
                              transform: `translateX(${timetableWorkWeekOnly ? 0 : 100}%)`,
                            }}
                            className="absolute top-1 bottom-1 left-1 rounded-lg bg-sky-500/20 border border-sky-400/35 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setTimetableWorkWeekOnly(true);
                              localStorage.setItem("uni_pref_workweek_only", JSON.stringify(true));
                            }}
                            className={`relative z-10 px-3 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer ${
                              timetableWorkWeekOnly ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            5-Day
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTimetableWorkWeekOnly(false);
                              localStorage.setItem("uni_pref_workweek_only", JSON.stringify(false));
                            }}
                            className={`relative z-10 px-3 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer ${
                              !timetableWorkWeekOnly ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            7-Day
                          </button>
                        </div>
                      </div>

                      {/* Date Format */}
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Date Display Format</div>
                          <div className="text-[11px] text-zinc-400">European day/month/year or American month/day/year.</div>
                        </div>
                        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0 min-w-[184px]">
                          <div
                            aria-hidden="true"
                            style={{
                              width: "calc((100% - 8px) / 2)",
                              transform: `translateX(${dateFormat === "eu" ? 0 : 100}%)`,
                            }}
                            className="absolute top-1 bottom-1 left-1 rounded-lg bg-sky-500/20 border border-sky-400/35 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setDateFormat("eu");
                              try {
                                localStorage.setItem("uni_planner_date_format", "eu");
                                window.dispatchEvent(new CustomEvent("uni_planner_date_format_change", { detail: "eu" }));
                              } catch (e) {}
                            }}
                            className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] text-center tabular-nums transition-colors duration-150 cursor-pointer ${
                              dateFormat === "eu" ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            DD/MM/YY
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDateFormat("us");
                              try {
                                localStorage.setItem("uni_planner_date_format", "us");
                                window.dispatchEvent(new CustomEvent("uni_planner_date_format_change", { detail: "us" }));
                              } catch (e) {}
                            }}
                            className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] text-center tabular-nums transition-colors duration-150 cursor-pointer ${
                              dateFormat === "us" ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            MM/DD/YY
                          </button>
                        </div>
                      </div>

                      {/* Time Format */}
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Time Display Format</div>
                          <div className="text-[11px] text-zinc-400">24-hour European standard or 12-hour AM/PM format.</div>
                        </div>
                        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0 min-w-[148px]">
                          <div
                            aria-hidden="true"
                            style={{
                              width: "calc((100% - 8px) / 2)",
                              transform: `translateX(${timetableTimeFormat === "24h" ? 0 : 100}%)`,
                            }}
                            className="absolute top-1 bottom-1 left-1 rounded-lg bg-sky-500/20 border border-sky-400/35 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setTimetableTimeFormat("24h");
                              localStorage.setItem("uni_pref_time_format", "24h");
                            }}
                            className={`relative z-10 px-3 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer ${
                              timetableTimeFormat === "24h" ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            24-Hour
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTimetableTimeFormat("12h");
                              localStorage.setItem("uni_pref_time_format", "12h");
                            }}
                            className={`relative z-10 px-3 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer ${
                              timetableTimeFormat === "12h" ? "text-sky-200 font-semibold" : "text-zinc-400 hover:text-white font-medium"
                            }`}
                          >
                            12-Hour
                          </button>
                        </div>
                      </div>

                      {/* Auto-scroll */}
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Auto-Scroll to Current Time</div>
                          <div className="text-[11px] text-zinc-400">Automatically centers the timetable grid around the current hour when opened.</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={timetableAutoScroll}
                          onClick={() => {
                            const next = !timetableAutoScroll;
                            setTimetableAutoScroll(next);
                            localStorage.setItem("uni_pref_autoscroll_time", JSON.stringify(next));
                          }}
                          className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                            timetableAutoScroll ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${timetableAutoScroll ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>

                      {/* Auto Briefing on Open */}
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Auto Briefing on Open</div>
                          <div className="text-[11px] text-zinc-400">Automatically displays the Today Briefing strip each time the app opens.</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoBriefingOnOpen}
                          onClick={() => {
                            const next = !autoBriefingOnOpen;
                            setAutoBriefingOnOpen(next);
                            try {
                              localStorage.setItem("uni-planner-auto-briefing", String(next));
                            } catch {}
                          }}
                          className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                            autoBriefingOnOpen ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${autoBriefingOnOpen ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>

                      {/* Dim Past Classes */}
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Dim Past Classes</div>
                          <div className="text-[11px] text-zinc-400">Reduces opacity of completed lectures earlier in the day for immediate focus.</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={timetableDimPastClasses}
                          onClick={() => {
                            const next = !timetableDimPastClasses;
                            setTimetableDimPastClasses(next);
                            localStorage.setItem("uni_pref_dim_past", JSON.stringify(next));
                          }}
                          className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                            timetableDimPastClasses ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${timetableDimPastClasses ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                    
                      <div className="flex items-center justify-between gap-4 pt-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-white">Header Focus Timer Pill</div>
                          <div className="text-[11px] text-zinc-400">
                            Show the compact focus timer beside the workspace title in the top bar across every view.
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showHeaderTimer}
                          onClick={() => {
                            const next = !showHeaderTimer;
                            setShowHeaderTimer(next);
                            localStorage.setItem("uni_pref_header_timer", String(next));
                          }}
                          className={`w-10 h-6 shrink-0 flex items-center rounded-full p-1 transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer ${
                            showHeaderTimer ? "bg-sky-500 shadow-[0_0_12px_rgba(56,189,248,0.4)]"
 : "bg-white/10"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${showHeaderTimer ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                      </div>
                    </div>

                      )}

                  {settingsTab === "notifications" && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl apple-liquid-glass border border-white/10 divide-y divide-white/10">
                        {/* Audio Feedback Toggle */}
                        <div className="flex items-center justify-between gap-4 pb-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Interface Audio Chimes</div>
                            <div className="text-[11px] text-zinc-400">Play subtle audio cues when archiving notes, exporting backups, or ending timers.</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => playChime()}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-zinc-200 transition cursor-pointer"
                            >
                              Test
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={soundEffectsEnabled}
                              onClick={() => {
                                const next = !soundEffectsEnabled;
                                setSoundEffectsEnabled(next);
                                localStorage.setItem("uni_pref_sound_fx", JSON.stringify(next));
                              }}
                              className={`w-10 h-6 flex items-center rounded-full p-1 transition cursor-pointer ${
                                soundEffectsEnabled ? "bg-sky-500 justify-end shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10 justify-start"
                              }`}
                            >
                              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
                            </button>
                          </div>
                        </div>

                        {/* Toast Alerts Toggle */}
                        <div className="flex items-center justify-between gap-4 py-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">In-App Banner Toasts</div>
                            <div className="text-[11px] text-zinc-400">Show non-blocking confirmation banners in the top-right corner.</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                triggerInAppNotification(
                                  "Notification Preview",
                                  "In-app alerts are active and styled with Obsidian Liquid Glass.",
                                  "info"
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-zinc-200 transition cursor-pointer"
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={inAppToastAlerts}
                              onClick={() => {
                                const next = !inAppToastAlerts;
                                setInAppToastAlerts(next);
                                localStorage.setItem("uni_pref_toast_alerts", JSON.stringify(next));
                              }}
                              className={`w-10 h-6 flex items-center rounded-full p-1 transition cursor-pointer ${
                                inAppToastAlerts ? "bg-sky-500 justify-end shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "bg-white/10 justify-start"
                              }`}
                            >
                              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
                            </button>
                          </div>
                        </div>

                        {/* Class Reminder Lead Time */}
                        <div className="flex items-center justify-between gap-4 pt-4">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-white">Upcoming Class Alert Lead</div>
                            <div className="text-[11px] text-zinc-400">Minutes before a lecture or lab starts to trigger an on-screen heads-up.</div>
                          </div>
                          {(() => {
                            const leads = [5, 10, 15, 30];
                            const activeIdx = Math.max(0, leads.indexOf(classReminderMinutes));
                            return (
                              <div className="relative grid grid-cols-4 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0 min-w-[184px]">
                                <div
                                  aria-hidden="true"
                                  style={{
                                    width: "calc((100% - 8px) / 4)",
                                    transform: `translateX(${activeIdx * 100}%)`,
                                  }}
                                  className="absolute top-1 bottom-1 left-1 rounded-lg bg-sky-500/20 border border-sky-400/35 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                                />
                                {leads.map((mins) => (
                                  <button
                                    key={mins}
                                    type="button"
                                    onClick={() => {
                                      setClassReminderMinutes(mins);
                                      localStorage.setItem("uni_pref_reminder_lead", mins.toString());
                                    }}
                                    className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] text-center transition-colors duration-150 cursor-pointer tabular-nums ${
                                      classReminderMinutes === mins
                                        ? "text-sky-200 font-semibold"
                                        : "text-zinc-400 hover:text-white font-medium"
                                    }`}
                                  >
                                    {mins}m
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === "ai" && (
                    <div className="p-5 apple-liquid-glass rounded-2xl border border-white/10 space-y-5">
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-white">AI Model Provider</div>
                        {(() => {
                          const providers = ["gemini", "chatgpt", "claude", "grok", "custom"] as const;
                          const normalizedProvider = aiProvider === "openai" ? "chatgpt" : aiProvider === "anthropic" ? "claude" : aiProvider;
                          const activeIdx = Math.max(0, providers.indexOf(normalizedProvider));
                          return (
                            <div className="relative grid grid-cols-5 p-1 rounded-2xl bg-black/45 border border-white/10">
                              <div
                                aria-hidden="true"
                                style={{
                                  width: "calc((100% - 8px) / 5)",
                                  transform: `translateX(${activeIdx * 100}%)`,
                                }}
                                className="absolute top-1 bottom-1 left-1 rounded-xl bg-sky-500/15 border border-sky-400/45 shadow-[0_0_18px_rgba(56,189,248,0.18)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                              />
                              {providers.map((prov) => (
                                <button
                                  key={prov}
                                  type="button"
                                  onClick={() => {
                                    const updatedKeys = { ...savedApiKeys, [aiProvider]: aiApiKey };
                                    const updatedTemps = { ...savedTemperatures, [aiProvider]: aiTemperature };
                                    setSavedApiKeys(updatedKeys);
                                    setSavedTemperatures(updatedTemps);
                                    setAiProvider(prov);
                                    setAiApiKey(updatedKeys[prov] || "");
                                    setAiTemperature(typeof updatedTemps[prov] === "number" ? updatedTemps[prov] : 0.7);
                                    if (prov === "gemini") setAiModelName("gemini-3.5-flash-lite");
                                    if (prov === "chatgpt") setAiModelName("gpt-6-luna");
                                    if (prov === "claude") setAiModelName("claude-haiku-5-5");
                                    if (prov === "grok") setAiModelName("grok-4.3");
                                    if (prov === "custom") setAiModelName("deepseek-chat");
                                  }}
                                  className={`relative z-10 py-2 px-2.5 rounded-xl text-center capitalize transition-colors duration-150 cursor-pointer text-xs ${
                                    aiProvider === prov
                                      ? "text-sky-200 font-semibold"
                                      : "text-zinc-400 hover:text-white font-medium"
                                  }`}
                                >
                                  {prov === "chatgpt" ? "ChatGPT" : prov}
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                        <p className="text-[11px] text-zinc-400 leading-relaxed flex items-center gap-1.5 pt-0.5">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                          <span>
                            <span className="text-sky-200 font-medium">Works best with Gemini</span> — free API key via Google AI Studio (no card required). OpenAI, Claude, and Grok use separate API billing.
                          </span>
                        </p>
                      </div>

                      {/* API Key */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-semibold text-white">API Key</label>
                          <div className="flex items-center gap-3">
                            {aiApiKey.trim().length > 0 && (
                              <button
                                type="button"
                                onClick={() => setAiApiKey("")}
                                className="text-[11px] text-zinc-400 hover:text-rose-300 font-medium cursor-pointer transition"
                              >
                                Clear
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setShowApiKey(!showApiKey)}
                              className="text-[11px] text-sky-300 hover:text-sky-200 font-medium cursor-pointer transition"
                            >
                              {showApiKey ? "Hide Key" : "Show Key"}
                            </button>
                          </div>
                        </div>
                        <input
                          type={showApiKey ? "text" : "password"}
                          value={aiApiKey}
                          onChange={(e) => setAiApiKey(e.target.value)}
                          placeholder="Enter your provider API key..."
                          className="w-full px-3.5 py-2 rounded-xl border border-white/12 bg-black/40 text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 tabular-nums text-xs"
                        />
                      </div>

                      {/* Model Name + Quick Presets */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-white block">Model Name</label>
                        <input
                          type="text"
                          value={aiModelName}
                          onChange={(e) => setAiModelName(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl border border-white/12 bg-black/40 text-white focus:outline-none focus:border-sky-400/50 tabular-nums text-xs"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {(providerPresets[aiProvider] || []).map((presetModel) => (
                            <button
                              key={presetModel}
                              type="button"
                              onClick={() => setAiModelName(presetModel)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] tabular-nums border transition cursor-pointer ${
                                aiModelName === presetModel
                                  ? "bg-sky-500/20 border-sky-400/40 text-sky-200 font-semibold"
                                  : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white"
                              }`}
                            >
                              {presetModel}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* AI Persona */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-white block">AI Tutor Persona</label>
                        <select
                          value={aiPersona}
                          onChange={(e) => setAiPersona(e.target.value as any)}
                          className="w-full px-3.5 py-2 rounded-xl border border-white/12 bg-black/50 text-white focus:outline-none focus:border-sky-400/50 text-xs cursor-pointer"
                        >
                          <option value="socratic">Socratic Questioner (Guides with questions)</option>
                          <option value="professor">Rigorous Professor (Deep academic rigor)</option>
                          <option value="summarizer">Concise Summarizer (Bullet points &amp; definitions)</option>
                          <option value="custom">Custom Persona</option>
                        </select>
                      </div>

                      {aiPersona === "custom" && (
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-white block">Custom System Prompt</label>
                          <textarea
                            value={customPersonaPrompt}
                            onChange={(e) => setCustomPersonaPrompt(e.target.value)}
                            placeholder="Instruct the tutor how to behave..."
                            rows={3}
                            className="w-full px-3.5 py-2 rounded-xl border border-white/12 bg-black/40 text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 text-xs resize-none"
                          />
                        </div>
                      )}

                      {/* Temperature Slider */}
                      <div className="space-y-2.5">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-semibold text-white">Creativity (Temperature)</label>
                          <div className="flex items-center gap-1.5 tabular-nums text-xs px-2.5 py-0.5 rounded-lg border border-white/10 bg-black/40">
                            <span className="text-sky-300 font-semibold">{aiTemperature.toFixed(1)}</span>
                            <span className="text-[10px] text-zinc-400 border-l border-white/10 pl-1.5 uppercase">
                              {aiTemperature <= 0.3 ? "Precise" : aiTemperature <= 0.8 ? "Balanced" : "Creative"}
                            </span>
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-white/10 bg-black/35 space-y-2.5">
                          <input
                            type="range"
                            min="0.0"
                            max="1.2"
                            step="0.1"
                            value={aiTemperature}
                            onChange={(e) => setAiTemperature(parseFloat(e.target.value))}
                            style={{
                              background: `linear-gradient(to right, rgb(56, 189, 248) 0%, rgb(56, 189, 248) ${((aiTemperature / 1.2) * 100).toFixed(0)}%, rgba(255,255,255,0.12) ${((aiTemperature / 1.2) * 100).toFixed(0)}%, rgba(255,255,255,0.12) 100%)`,
                            }}
                            className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-sky-400 focus:outline-none"
                          />
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { val: 0.2, label: "0.2 Precise", desc: "Formulas & facts" },
                              { val: 0.7, label: "0.7 Balanced", desc: "General study" },
                              { val: 1.0, label: "1.0 Creative", desc: "Brainstorming" },
                            ].map((preset) => {
                              const active = Math.abs(aiTemperature - preset.val) < 0.05;
                              return (
                                <button
                                  key={preset.val}
                                  type="button"
                                  onClick={() => setAiTemperature(preset.val)}
                                  className={`py-2 px-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    active
                                      ? "border-sky-400/45 bg-sky-500/15 text-sky-200 font-semibold"
                                      : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
                                  }`}
                                >
                                  <div className="text-xs font-medium leading-tight">{preset.label}</div>
                                  <div className="text-[10px] text-zinc-400 mt-0.5 leading-tight">{preset.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 flex items-center justify-between border-t border-white/10">
                        <span className="text-zinc-400 text-xs">
                          Status:{" "}
                          {aiApiKey.trim().length > 0 ? (
                            <span className="text-emerald-400 font-medium">Active &amp; Connected</span>
                          ) : (
                            <span className="text-amber-300 font-medium">API Key Required</span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const updatedKeys = { ...savedApiKeys, [aiProvider]: aiApiKey };
                            const updatedTemps = { ...savedTemperatures, [aiProvider]: aiTemperature };
                            setSavedApiKeys(updatedKeys);
                            setSavedTemperatures(updatedTemps);
                            saveAISettings({
                              provider: aiProvider,
                              apiKey: aiApiKey,
                              model: aiModelName,
                              savedKeys: updatedKeys,
                              savedTemperatures: updatedTemps,
                              persona: aiPersona,
                              customSystemPrompt: customPersonaPrompt,
                              temperature: aiTemperature,
                            });
                            triggerInAppNotification("AI Settings Saved", `Model: ${aiModelName} | Persona: ${aiPersona} | Temp: ${aiTemperature}`, "task");
                          }}
                          className="px-4 py-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 font-semibold transition cursor-pointer active:scale-95 text-xs"
                        >
                          Save AI Settings
                        </button>
                      </div>
                    </div>
                  )}

                  {settingsTab === "data" && (
                    <div className="space-y-3">
                      <StorageInsights onTriggerBackup={handleExportWorkspaceBackup} />
                      <BackupRestoreManager />

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-white">Import PDF Slide Deck</div>
                          <p className="text-[11px] text-zinc-400">Upload course slides and automatically parse chapters or milestones.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setIsSettingsModalOpen(false); setIsPdfModalOpen(true); }}
                          className="px-3.5 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] border border-white/15 text-white font-medium transition cursor-pointer flex items-center gap-2 shrink-0"
                        >
                          <UploadCloud className="w-3.5 h-3.5 text-sky-300" />
                          <span>Import PDF</span>
                        </button>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-white">Full Workspace Backup (.zip)</div>
                          <p className="text-[11px] text-zinc-400">Download a complete snapshot of your profile, notes, tasks, grades, and analytics.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleExportWorkspaceBackup()}
                          className="px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-semibold transition cursor-pointer flex items-center gap-2 shrink-0"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>Download .zip</span>
                        </button>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-white">Restore Backup (.zip)</div>
                          <p className="text-[11px] text-zinc-400">Import a saved .zip archive to restore your local profile and workspace data.</p>
                        </div>
                        <label className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 font-semibold transition cursor-pointer flex items-center gap-2 shrink-0">
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>Import .zip</span>
                          <input
                            type="file"
                            accept=".zip"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleImportWorkspaceBackup(f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-white">Reset Interface Preferences</div>
                          <p className="text-[11px] text-zinc-400">Restore default typography, editor, timetable, and alert toggles without deleting any notes or data.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFontMode("sans");
                            setEditorAutoSaveCadence("instant");
                            setEditorAutoPair(true);
                            setEditorWordCountHUD(true);
                            setTimetableWorkWeekOnly(true);
                            setTimetableTimeFormat("24h");
                            setTimetableAutoScroll(true);
                            setTimetableDimPastClasses(true);
                            setSoundEffectsEnabled(false);
                            setInAppToastAlerts(true);
                            setClassReminderMinutes(10);
                            [
                              "uni_pref_font_mode",
                              "uni_pref_autosave_cadence",
                              "uni_pref_auto_pair",
                              "uni_pref_word_count_hud",
                              "uni_pref_workweek_only",
                              "uni_pref_time_format",
                              "uni_pref_autoscroll_time",
                              "uni_pref_dim_past",
                              "uni_pref_sound_fx",
                              "uni_pref_toast_alerts",
                              "uni_pref_reminder_lead",
                            ].forEach((k) => localStorage.removeItem(k));
                            triggerInAppNotification("Preferences Reset", "Interface settings restored to defaults.", "info");
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 border border-white/12 hover:border-rose-400/30 text-zinc-300 hover:text-rose-200 font-medium transition cursor-pointer shrink-0"
                        >
                          Reset Defaults
                        </button>
                      </div>
                    </div>
                  )}

                  {settingsTab === "shortcuts" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="font-semibold text-xs uppercase tracking-wider text-sky-300">Workspace Navigation</span>
                          <span className="text-[10px] text-zinc-500 tabular-nums">10 Views</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-zinc-300">
                          <div className="flex items-center justify-between"><span>Course Hub</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 1", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Academic Planner</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 2", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Lecture Notes</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 3", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Grades &amp; Exam Readiness</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 4", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Timetable</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 5", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Tasks / Deadlines</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 6", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Course Library</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 7", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Focus Timer</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 8", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Flashcards &amp; Active Recall</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 9", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Analytics</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ 0", isWindows)}</kbd></div>
                        </div>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="font-semibold text-xs uppercase tracking-wider text-emerald-300">Global &amp; AI Tools</span>
                          <span className="text-[10px] text-zinc-500 tabular-nums">App-Wide</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-zinc-300">
                          <div className="flex items-center justify-between"><span>Spotlight Command Hub</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ K", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Create New Lecture Note</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ N", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Toggle Left Sidebar</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ \\", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Toggle AI Study Tutor</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ J", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Open Settings Modal</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ ,", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Quick Shortcuts Cheat Sheet</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ /", isWindows)}</kbd></div>
                        </div>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="font-semibold text-xs uppercase tracking-wider text-sky-300">Course Library &amp; PDF Reader</span>
                          <span className="text-[10px] text-zinc-500 tabular-nums">Slide Viewer</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-zinc-300">
                          <div className="flex items-center justify-between"><span>Search Text Inside PDF</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">{formatShortcut("⌘ F", isWindows)}</kbd></div>
                          <div className="flex items-center justify-between"><span>Next / Previous Search Match</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">Enter / ⇧ Enter</kbd></div>
                          <div className="flex items-center justify-between"><span>Jump to Slide Number</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">G</kbd></div>
                          <div className="flex items-center justify-between"><span>Previous / Next Slide</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">← / → or ↑ / ↓</kbd></div>
                          <div className="flex items-center justify-between"><span>Close PDF / Exit Fullscreen</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">Esc</kbd></div>
                        </div>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="font-semibold text-xs uppercase tracking-wider text-zinc-300">Modals &amp; Window</span>
                          <span className="text-[10px] text-zinc-500 tabular-nums">Layered</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-zinc-300">
                          <div className="flex items-center justify-between"><span>Close Modal or Overlay</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">Esc</kbd></div>
                          <div className="flex items-center justify-between"><span>Navigate Spotlight Results</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">↑ / ↓ + Enter</kbd></div>
                        </div>
                      </div>

                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5 md:col-span-2">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="font-semibold text-xs uppercase tracking-wider text-emerald-300">Tasks / Deadlines</span>
                          <span className="text-[10px] text-zinc-500 tabular-nums">Quick Actions</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs text-zinc-300">
                          <div className="flex items-center justify-between"><span>Add Task</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">Enter</kbd></div>
                          <div className="flex items-center justify-between"><span>Complete / Reopen Task</span><kbd className="font-mono text-[11px] bg-black/50 border border-white/10 text-zinc-200 px-2 py-0.5 rounded-lg">Click row</kbd></div>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === "about" && (
                    <div className="space-y-4">
                      {/* Hero Identity Card */}
                      <div className="p-5 apple-liquid-glass rounded-2xl border border-white/12 relative overflow-hidden space-y-3">
                        <div className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-sky-500/[0.1] blur-3xl" />
                        <div className="flex flex-wrap items-start justify-between gap-3 relative z-10">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-bold text-white text-base tracking-tight">Uni Planner</h2>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums bg-sky-500/15 text-sky-300 border border-sky-400/30">
                                {"v" + (process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0")}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                                MIT · Local-First
                              </span>
                            </div>
                            <p className="text-xs text-zinc-300 leading-relaxed max-w-2xl">
                              Open-source academic workspace engineered for local-first university scheduling, slide annotation, spaced repetition, and exam readiness.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSettingsTab("data")}
                            className="px-3 py-1.5 rounded-xl apple-liquid-pill hover:bg-white/[0.08] border border-white/15 text-[11px] font-semibold text-sky-200 transition cursor-pointer shrink-0"
                          >
                            Data &amp; Backups →
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1 relative z-10">
                          {["Tauri v2", "Next.js", "React", "TypeScript", "Tailwind CSS", "BlockNote", "PDF.js", "ical.js"].map((tech) => (
                            <span
                              key={tech}
                              className="px-2 py-0.5 rounded-lg bg-white/[0.05] border border-white/10 text-[10px] font-medium text-zinc-300"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* 1. Disclosure / Impressum */}
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="font-semibold text-xs uppercase tracking-wider text-sky-300">
                            1. Disclosure / Impressum (§ 25 MedienG &amp; § 5 ECG)
                          </div>
                          <span className="text-[10px] text-zinc-500 tabular-nums shrink-0">EU / Austria</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          Mandatory information pursuant to the Austrian Media Act (§ 25 MedienG) and E-Commerce Act (§ 5 ECG) for free, non-commercial open-source software distribution:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Maintainer / Responsible</div>
                            <div className="w-full apple-liquid-pill rounded-xl px-3 py-2 text-xs text-zinc-200 select-text">
                              Nino (ninonedev)
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Location / Jurisdiction</div>
                            <div className="w-full apple-liquid-pill rounded-xl px-3 py-2 text-xs text-zinc-200 select-text">
                              Linz, Upper Austria, Austria
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Contact Channel</div>
                            <a
                              href="https://github.com/ninonedev/University-Planner/issues"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block w-full apple-liquid-pill rounded-xl px-3 py-2 text-xs text-sky-300 hover:text-sky-200 underline decoration-sky-400/40 underline-offset-2 truncate transition"
                            >
                              GitHub Issues (Repository Maintainer)
                            </a>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Source Repository</div>
                            <a
                              href="https://github.com/ninonedev/University-Planner"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block w-full apple-liquid-pill rounded-xl px-3 py-2 text-xs text-sky-300 hover:text-sky-200 underline decoration-sky-400/40 underline-offset-2 truncate transition"
                            >
                              github.com/ninonedev/University-Planner
                            </a>
                          </div>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          <strong className="text-zinc-200">Editorial Purpose (Blattlinie):</strong> Non-commercial personal academic organization, timetable visualization, local study note management, and open-source educational tooling. No advertising, sponsorships, or paid tracking.
                        </p>
                      </div>

                      {/* 2. Privacy Policy & GDPR */}
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="font-semibold text-xs uppercase tracking-wider text-emerald-300">
                            2. Privacy Policy &amp; GDPR Notice (DSGVO Art. 13 / 14)
                          </div>
                          <span className="text-[10px] text-zinc-500 shrink-0">On-Device Only</span>
                        </div>
                        <ul className="space-y-2 text-[11px] text-zinc-300 leading-relaxed list-disc pl-4">
                          <li>
                            <strong className="text-white">Strictly Local Processing:</strong> All lecture notes, attachments, PDF slide decks, <code className="text-sky-300">.ics</code> timetables, tasks, grades, flashcards, and study logs are stored locally inside your browser/WebView <code className="text-sky-300">localStorage</code> and <code className="text-sky-300">IndexedDB</code>.
                          </li>
                          <li>
                            <strong className="text-white">No Developer Servers or Telemetry:</strong> Uni Planner operates without developer-hosted databases, analytics scripts, tracking pixels, advertising IDs, or crash-reporting beacons. Your academic data is not transmitted to the maintainer.
                          </li>
                          <li>
                            <strong className="text-white">Optional BYOK AI Providers:</strong> If you voluntarily enter an API key (Google Gemini, OpenAI, Anthropic, xAI, or a custom endpoint), your prompts and selected study snippets are sent directly from your device to that provider. Processing is governed by that provider&apos;s own privacy policy and terms of service. API keys are stored locally on your device only.
                          </li>
                          <li>
                            <strong className="text-white">Data Portability &amp; Erasure (Art. 17 &amp; Art. 20 GDPR):</strong> Because no server copy exists, you can exercise your rights directly by exporting a complete <code className="text-sky-300">.zip</code> archive or deleting records in <strong>Trash</strong> and <strong>Data &amp; Backups</strong>.
                          </li>
                          <li>
                            <strong className="text-white">Supervisory Authority (Austria):</strong> For privacy-related inquiries concerning EU data protection law, the competent Austrian authority is the <em>Österreichische Datenschutzbehörde</em> (dsb.gv.at).
                          </li>
                        </ul>
                      </div>

                      {/* 3. Disclaimer of Warranty & Limitation of Liability */}
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="font-semibold text-xs uppercase tracking-wider text-amber-300">
                            3. Disclaimer of Warranty &amp; Limitation of Liability
                          </div>
                          <span className="text-[10px] text-zinc-500 shrink-0">Risk &amp; Accuracy</span>
                        </div>
                        <div className="space-y-2 text-[11px] text-zinc-300 leading-relaxed">
                          <p>
                            <strong className="text-white">&ldquo;AS-IS&rdquo; Software Provision:</strong> To the maximum extent permitted by applicable law, the software is provided &ldquo;as is&rdquo;, without warranty of any kind, express or implied, including merchantability, fitness for a particular purpose, uptime, compatibility, or non-infringement.
                          </p>
                          <p>
                            <strong className="text-white">Academic, Schedule &amp; Grade Notice:</strong> Parsed <code className="text-sky-300">.ics</code> timetables, room assignments, exam countdowns, GPA/grade calculations, and AI-generated summaries are organizational aids only and may contain parsing errors or hallucinations. Always verify official dates, rooms, deadlines, and grades directly on your university&apos;s official portal.
                          </p>
                          <p>
                            <strong className="text-white">Local Data Loss Responsibility:</strong> Clearing WebView/browser site data, OS updates, hardware failure, or uninstalling the app may permanently remove local storage. You are solely responsible for maintaining regular <code className="text-sky-300">.zip</code> workspace backups.
                          </p>
                          <p>
                            <strong className="text-white">External Links &amp; Third-Party Services:</strong> Links to external websites (such as GitHub, university portals, or AI API endpoints) are provided for convenience. The maintainer has no control over and assumes no liability for third-party content, availability, or legal compliance.
                          </p>
                          <p>
                            <strong className="text-white">Limitation of Liability:</strong> In no event shall the author or contributors be liable for any direct, indirect, incidental, special, exemplary, or consequential damages (including missed exams, lost notes, grade discrepancies, or corrupted backups) arising out of the use or inability to use this software, except where liability cannot be excluded under mandatory Austrian or EU law (such as intent or gross negligence).
                          </p>
                        </div>
                      </div>

                      {/* 4. MIT License & Acceptable Use */}
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="font-semibold text-xs uppercase tracking-wider text-sky-300">
                            4. Application License (MIT) &amp; Governing Law
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedLicenseId(expandedLicenseId === "app-mit" ? null : "app-mit")}
                            className="px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-medium text-sky-300 transition cursor-pointer"
                          >
                            {expandedLicenseId === "app-mit" ? "Hide Full Text" : "Read Full MIT Text"}
                          </button>
                        </div>
                        <p className="text-[11px] text-zinc-300 leading-relaxed">
                          Copyright &copy; {new Date().getFullYear()} Nino (ninonedev). Distributed under the MIT License. Disputes are subject to applicable Austrian law, excluding conflict-of-law rules, unless mandatory consumer protection laws in your country of residence apply.
                        </p>
                        {expandedLicenseId === "app-mit" && (
                          <div className="p-3 rounded-xl bg-black/45 border border-white/10 text-[10px] font-mono text-zinc-300 leading-relaxed select-text whitespace-pre-wrap">
{`MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`}
                          </div>
                        )}
                      </div>

                      {/* 5. Third-Party Open-Source Software Notices */}
                      <div className="p-4 apple-liquid-glass rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="font-semibold text-xs uppercase tracking-wider text-sky-300">
                            5. Third-Party Open-Source Licenses &amp; Attributions
                          </div>
                          <span className="text-[10px] text-zinc-400 shrink-0">Click to inspect</span>
                        </div>
                        <div className="space-y-2">
                          {[
                            {
                              id: "mit-core",
                              name: "Next.js, React, React DOM, Tailwind CSS, JSZip & KaTeX",
                              license: "MIT",
                              holder: "Vercel, Inc. · Meta Platforms, Inc. · Tailwind Labs · Stuart Knightley · Khan Academy",
                              text: 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, subject to the inclusion of the above copyright notice and permission notice. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.',
                            },
                            {
                              id: "tauri-apache",
                              name: "Tauri v2 (@tauri-apps/api, plugin-fs, plugin-notification) & Google Gen AI SDK",
                              license: "Apache-2.0 / MIT",
                              holder: "Tauri Programme within The Commons Conservancy · Google LLC",
                              text: 'Licensed under the Apache License, Version 2.0 (the "License"); you may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0. Software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND.',
                            },
                            {
                              id: "pdfjs-apache",
                              name: "Mozilla PDF.js (pdfjs-dist)",
                              license: "Apache-2.0",
                              holder: "Mozilla Foundation and contributors",
                              text: "Licensed under the Apache License, Version 2.0. PDF rendering and text extraction components are provided without warranties or conditions of any kind.",
                            },
                            {
                              id: "blocknote-mpl",
                              name: "BlockNote (@blocknote/core, @blocknote/react, @blocknote/mantine)",
                              license: "MPL-2.0",
                              holder: "TypeCellOS / BlockNote Contributors",
                              text: "This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0 (https://mozilla.org/MPL/2.0/).",
                            },
                            {
                              id: "ical-mpl",
                              name: "ical.js (iCalendar RFC 5545 Parser)",
                              license: "MPL-2.0",
                              holder: "Mozilla Foundation & ical.js Contributors",
                              text: "Subject to the Mozilla Public License, v. 2.0 (https://mozilla.org/MPL/2.0/). Used locally on-device to parse university .ics timetable feeds.",
                            },
                            {
                              id: "lucide-isc",
                              name: "Lucide Icons (lucide-react) & Mammoth.js",
                              license: "ISC / BSD-2-Clause",
                              holder: "Lucide Contributors · Michael Williamson",
                              text: 'Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES.',
                            },
                          ].map((pkg) => {
                            const isOpen = expandedLicenseId === pkg.id;
                            return (
                              <div key={pkg.id} className="rounded-xl bg-black/35 border border-white/10 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => setExpandedLicenseId(isOpen ? null : pkg.id)}
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-white truncate">{pkg.name}</div>
                                    <div className="text-[10px] text-zinc-400 truncate">{pkg.holder}</div>
                                  </div>
                                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] tabular-nums text-sky-300">
                                    {pkg.license}
                                  </span>
                                </button>
                                {isOpen && (
                                  <div className="px-3.5 py-2.5 border-t border-white/10 bg-black/45 text-[10px] text-zinc-300 leading-relaxed select-text">
                                    {pkg.text}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PDF Modal */}

      {/* PDF Modal */}
      {isPdfModalOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><UploadCloud className="w-4 h-4 text-zinc-200"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Import PDF Slide Deck</h3></div>
              <button onClick={() => { setIsPdfModalOpen(false); setPdfFile(null); }} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                if (!isPdfDragging) setIsPdfDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsPdfDragging(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsPdfDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
                  setPdfFile(file);
                }
              }}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition cursor-pointer ${isPdfDragging ? "border-white/15 bg-purple-950/20" : "border-[#333] bg-[var(--bg-card)]"}`}
              onClick={() => document.getElementById("pdf-file-picker")?.click()}
            >
              <input id="pdf-file-picker" type="file" accept="application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPdfFile(f); }} />
              {pdfFile ? <span className="text-xs font-semibold text-[var(--text-main)]">{pdfFile.name}</span> : <span className="text-xs text-[var(--text-main)]">Click or drop a PDF slide deck</span>}
            </div>
            {(() => {
              const s = loadAISettings();
              const hasKey = Boolean((s.provider === "gemini" && s.apiKey) || s.savedKeys?.gemini);
              if (hasKey) return null;
              return (
                <div className="lg-tilt-card apple-liquid-glass p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-amber-200">
                      Gemini API key required to generate structured notes
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAiSettingsOpen(true)}
                      className="text-[11px] font-semibold text-amber-300 hover:text-zinc-100 underline underline-offset-2 cursor-pointer shrink-0"
                    >
                      Full AI Settings
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      placeholder="Paste Gemini API key (AIza...)"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const val = (e.currentTarget.value || "").trim();
                          if (!val) return;
                          const cur = loadAISettings();
                          saveAISettings({
                            ...cur,
                            provider: "gemini",
                            apiKey: val,
                            savedKeys: { ...(cur.savedKeys || {}), gemini: val },
                          });
                          setAiApiKey(val);
                          setSavedApiKeys((prev) => ({ ...prev, gemini: val }));
                          triggerInAppNotification("API Key Saved", "Gemini API key saved. Generating lecture note...", "info");
                          if (pdfFile) handleProcessPdfSlides();
                        }
                      }}
                      id="inline-pdf-gemini-key"
                      className="flex-1 apple-liquid-pill px-3 py-1.5 rounded-[11px] text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const inputEl = document.getElementById("inline-pdf-gemini-key") as HTMLInputElement | null;
                        const val = (inputEl?.value || "").trim();
                        if (!val) {
                          setIsAiSettingsOpen(true);
                          return;
                        }
                        const cur = loadAISettings();
                        saveAISettings({
                          ...cur,
                          provider: "gemini",
                          apiKey: val,
                          savedKeys: { ...(cur.savedKeys || {}), gemini: val },
                        });
                        setAiApiKey(val);
                        setSavedApiKeys((prev) => ({ ...prev, gemini: val }));
                        triggerInAppNotification("API Key Saved", "Gemini API key saved.", "info");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 font-semibold text-xs font-semibold transition cursor-pointer shrink-0"
                    >
                      Save Key
                    </button>
                  </div>
                </div>
              );
            })()}
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { setIsPdfModalOpen(false); setPdfFile(null); }} className="px-3.5 py-1.5 rounded-lg bg-[#2B2B2B] text-[var(--text-main)] text-xs cursor-pointer">Cancel</button>
              <button onClick={handleProcessPdfSlides} disabled={!pdfFile || pdfExtracting || pdfProcessingAi} className="px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.08] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
                {pdfProcessingAi ? "Structuring Note..." : "Generate Lecture Note"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Exams Drawer */}
      {isCountdownDrawerOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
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
                    <span className="text-[10px] tabular-nums uppercase bg-[#2A2333] text-zinc-200 px-1.5 py-0.5 rounded font-bold mr-2">
                      {activeExamPlan.course}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-main)]">{activeExamPlan.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSavePlanToNotes}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-accent text-xs font-semibold transition cursor-pointer`}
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
                              <span className="tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-[#2A2333] text-zinc-200 font-bold">
                                {item.course}
                              </span>
                              <span className="font-semibold text-[var(--text-main)]">{item.title}</span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#777]">
                              <Clock className="w-3 h-3" />
                              <span>Date: {item.date}</span>
                              {linkedCount > 0 ? (
                                <span className="text-zinc-300 tabular-nums">• {linkedCount} note{linkedCount > 1 ? "s" : ""} linked</span>
                              ) : (
                                <span className="text-[#666] tabular-nums">• (Course scope fallback)</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`tabular-nums font-bold text-xs px-2.5 py-1 rounded-lg border ${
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
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-zinc-300"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Import Syllabus</h3></div>
              <button onClick={() => setIsSyllabusOpen(false)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={6} value={syllabusText} onChange={(e) => setSyllabusText(e.target.value)} placeholder="Paste syllabus text here..." className="w-full bg-[var(--bg-card)] border border-[#333] rounded-lg p-3 text-xs text-[var(--text-main)] outline-none tabular-nums" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setIsSyllabusOpen(false)} className="px-3 py-1.5 rounded text-xs text-[#888] cursor-pointer">Cancel</button>
              <button onClick={handleExtractSyllabus} disabled={parsingSyllabus || !syllabusText.trim()} className={`px-3 py-1.5 btn-accent rounded text-xs font-semibold cursor-pointer`}>
                {parsingSyllabus ? "Extracting..." : "Map to Calendar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortcuts Directory (Cmd+/) */}
      {isShortcutsOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="apple-liquid-panel rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-2"><Keyboard className="w-4 h-4 text-zinc-300"/><h3 className="font-semibold text-sm text-[var(--text-main)]">Keyboard Shortcuts</h3></div>
              <button onClick={() => setIsShortcutsOpen(false)} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-[var(--bg-card)] rounded-xl border border-[var(--border-color)] space-y-2">
                <span className="font-semibold text-[var(--text-main)] block mb-1">Navigation</span>
                <div className="flex justify-between"><span>Planner</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ 1", isWindows)}</span></div>
                <div className="flex justify-between"><span>Notes</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ 2", isWindows)}</span></div>
                <div className="flex justify-between"><span>Exam Readiness</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ 3", isWindows)}</span></div>
                <div className="flex justify-between"><span>Analytics</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ 4", isWindows)}</span></div>
                <div className="flex justify-between"><span>Tasks</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ 5", isWindows)}</span></div>
              </div>
              <div className="p-3 bg-[var(--bg-card)] rounded-xl border border-[var(--border-color)] space-y-2">
                <span className="font-semibold text-[var(--text-main)] block mb-1">Tools & Palette</span>
                <div className="flex justify-between"><span>Command Palette</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ K", isWindows)}</span></div>
                <div className="flex justify-between"><span>New Note</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ N", isWindows)}</span></div>
                <div className="flex justify-between"><span>Toggle Sidebar</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ \\", isWindows)}</span></div>
                <div className="flex justify-between"><span>Toggle AI Tutor</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ J", isWindows)}</span></div>
                <div className="flex justify-between"><span>Shortcuts Hub</span><span className="tabular-nums bg-[var(--bg-card)] px-1.5 py-0.5 rounded text-[var(--text-main)]">{formatShortcut("⌘ /", isWindows)}</span></div>
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button onClick={() => setIsShortcutsOpen(false)} className="px-4 py-1.5 rounded-lg bg-[#2B2B2B] hover:bg-[#383838] text-[var(--text-main)] text-xs cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    
      {/* Version History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="apple-liquid-panel rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-white">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-white text-sm">Version History</h3>
                <p className="text-xs text-zinc-400">Restore any auto-saved snapshot of this note</p>
              </div>
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-sm font-semibold p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="p-4 max-h-80 overflow-y-auto space-y-2">
              {historyList.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400">
                  No previous snapshots found yet for this note. Snapshots are created automatically as you write.
                </div>
              ) : (
                historyList.map((snap, i) => {
                  const date = new Date(snap.timestamp);
                  const timeFormatted = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  const dateFormatted = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
                  const charCount = (snap.markdown || "").length;

                  return (
                    <div 
                      key={i} 
                      className="flex items-center justify-between p-3 rounded-xl border apple-liquid-glass transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {dateFormatted} at {timeFormatted} {i === 0 && <span className="ml-1 text-[10px] text-emerald-500 font-normal">(Latest)</span>}
                        </div>
                        <div className="text-[11px] text-stone-400">
                          ~{charCount} characters • {(snap.markdown || "").slice(0, 35)}...
                        </div>
                      </div>
                      <button
                        onClick={() => handleRestoreSnapshot(snap)}
                        className="px-3 py-1 bg-white/[0.08] hover:bg-white/[0.08] text-zinc-100 border border-white/20 rounded-xl text-xs font-semibold transition cursor-pointer active:scale-95"
                      >
                        Restore
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-black/25 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <WelcomeOverlay loaded={loaded} classes={scheduleClasses} tasksCount={tasks.filter((t: any) => !t.completed).length} onFinished={() => setWelcomeFinished(true)} />
    </div>
  );
}


export default function UniPlanner(props: any) {
  const isWindows = useIsWindows();
  return (
    <WorkspaceProvider>
      <InnerUniPlanner {...props} />
    </WorkspaceProvider>
  );
}
