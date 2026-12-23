"use client";

import { saveBookToDB, getAllBooksFromDB, getCustomFolders, saveCustomFolders, type StoredBook, type CustomBookFolder } from "@/lib/pdfStorage";
import { getVaultSnapshots } from "@/lib/storage";
import React, { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Folder,
  Palette,
  Link2,
  Loader2,
  Layers,
  Download,
  History,
  ListChecks,
  HelpCircle,
  Lightbulb,
  BookOpen,
  FlaskConical,
  GraduationCap,
  Sparkles,
  ImagePlus,
  ChevronLeft,
  ChevronDown,
  Paperclip,
  Bookmark,
  Check,
  CheckCircle2,
  Trash2,
  FileText,
  X,
  Search,
  Plus,
} from "lucide-react";
import LectureWorkspace from "@/components/LectureWorkspace";
import { useGlidingIndicator } from "@/lib/motion";
import type { EditorHandle } from "@/components/Editor";

const BlockNoteEditor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64 text-xs text-zinc-400">
      Loading Document Editor...
    </div>
  ),
});

export const COLOR_SWATCHES = [
  { name: "indigo", label: "Indigo", bg: "bg-indigo-500", text: "text-zinc-300", border: "border-white/[0.10]" },
  { name: "violet", label: "Violet", bg: "bg-violet-500", text: "text-violet-400", border: "border-violet-500/50" },
  { name: "rose", label: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/50" },
  { name: "amber", label: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/50" },
  { name: "emerald", label: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/50" },
  { name: "cyan", label: "Cyan", bg: "bg-cyan-500", text: "text-cyan-400", border: "border-cyan-500/50" },
  { name: "slate", label: "Slate", bg: "bg-zinc-500", text: "text-zinc-400", border: "border-zinc-500/50" },
];

export const getSwatch = (colorName?: string) => {
  const normalized = (colorName || "").toLowerCase().trim();
  return COLOR_SWATCHES.find((s) => s.name === normalized) || COLOR_SWATCHES[0];
};

export interface PageDoc {
  id: string;
  title: string;
  jsonContent: string;
  markdown: string;
  folderId?: string;
  color?: string;
  linkedTaskId?: string;
  linkedBookIds?: string[];
}

export interface NoteFolder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface TaskItem {
  id: string;
  course: string;
  title: string;
  [key: string]: any;
}

interface NotesViewProps {
  workspaceId?: string;
  onUpdatePageLinkedBooks?: (pageId: string, bookIds: string[]) => void;
  activePage: PageDoc | undefined;
  showWordCountHUD?: boolean;
  autoPair?: boolean;
  folders: NoteFolder[];
  tasks: TaskItem[];
  handleMovePageToFolder: (pageId: string, folderId?: string) => void;
  setColorPickerTarget: (target: { id: string; type: "page" | "folder" }) => void;
  onUpdateColor?: (color: string) => void;
  handleAssignActiveNoteToTask: (taskId: string) => void;
  handleGenerateFlashcardsFromNote: () => void;
  generatingDeck: boolean;
  handleExportMarkdown: () => void;
  onDeleteActiveNote?: (pageId: string) => void;
  handleUpdatePageTitle: (title: string) => void;
  handleSendChatMessage: (msg: string) => void;
  loaded: boolean;
  editorRef: React.RefObject<EditorHandle | null>;
  handleDocChange: (docJson: string, markdown: string) => void;
  rightPanelOpen?: boolean;
  setRightPanelOpen?: React.Dispatch<React.SetStateAction<boolean>>;
}

const TEMPLATES = [
  {
    id: "cornell",
    title: "Cornell Lecture Notes",
    desc: "Cues, detailed notes, and a review summary.",
    icon: GraduationCap,
    markdown: `# Lecture Topic\n\n### Essential Questions & Cues\n- What is the main thesis or problem statement?\n- Key theorem / core concept definition?\n\n### Detailed Lecture Notes\n- Point 1: ...\n- Point 2: ...\n  - Sub-detail or observation\n- Critical formula or reference: \`f(x) = ...\`\n\n### Summary\nWrite a 2-3 sentence distillation of this lecture's core takeaway.`,
  },
  {
    id: "lab",
    title: "Lab / Experiment Report",
    desc: "Objective, hypothesis, setup, and results.",
    icon: FlaskConical,
    markdown: `# Experiment Title\n\n### 1. Objective & Hypothesis\n- **Goal**: ...\n- **Hypothesis**: If [variable], then [outcome] because [reasoning].\n\n### 2. Materials & Setup\n- Item 1\n- Item 2\n\n### 3. Procedure & Observations\n1. Step 1: Initial measurement...\n2. Step 2: Reaction trigger...\n\n### 4. Results & Analysis\n- Quantitative Findings: ...\n- Error Margin / Discussion: ...`,
  },
  {
    id: "summary",
    title: "Reading & Chapter Summary",
    desc: "Chapters, key terms, quotes, and questions.",
    icon: BookOpen,
    markdown: `# Chapter Title / Source\n\n### Core Thesis\nWhat is the author's primary argument?\n\n### Key Concepts & Vocabulary\n- **Term 1**: Definition and context.\n- **Term 2**: Definition and context.\n\n### Notable Passages & Evidence\n> "Insert relevant quote or passage here."\n\n### Reflection & Open Questions\n- Question 1: How does this connect to previous lectures?`,
  },
  {
    id: "exam",
    title: "Exam Cram & Formula Sheet",
    desc: "High-yield topics, equations, and exam traps.",
    icon: Sparkles,
    markdown: `# Exam Prep: Course Code\n\n### High-Yield Concepts (Must-Know)\n- [ ] Topic 1: ...\n- [ ] Topic 2: ...\n\n### Key Equations & Axioms\n$$\nE = mc^2\n$$\n\n### Common Exam Traps & Pitfalls\n- Avoid mistake: ...\n- Remember unit conversions: ...\n\n### Practice Review Prompts\n1. Can I derive equation X from scratch?\n2. What condition invalidates rule Y?`,
  },
];

export default function NotesView({
  workspaceId = "ws_default",
  onUpdatePageLinkedBooks,
  showWordCountHUD = true,
  autoPair = true,

  activePage,
  folders,
  tasks,
  handleMovePageToFolder,
  setColorPickerTarget,
  onUpdateColor,
  handleAssignActiveNoteToTask,
  handleGenerateFlashcardsFromNote,
  generatingDeck,
  handleExportMarkdown,
  onDeleteActiveNote,
  handleUpdatePageTitle,
  handleSendChatMessage,
  loaded,
  editorRef,
  handleDocChange,
  rightPanelOpen: controlledRightPanelOpen,
  setRightPanelOpen: setControlledRightPanelOpen,
}: NotesViewProps) {
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [vaultSnapshots, setVaultSnapshots] = useState<Array<{ timestamp: string; title: string; markdown: string; jsonContent: string }>>([]);
  const [localRightPanelOpen, setLocalRightPanelOpen] = useState(false);
  const rightPanelOpen = controlledRightPanelOpen !== undefined ? controlledRightPanelOpen : localRightPanelOpen;
  const setRightPanelOpen = setControlledRightPanelOpen || setLocalRightPanelOpen;
  const [activeTab, setActiveTab] = useState<"outline" | "attachments">("outline");
  const {
    containerRef: rightTabDockRef,
    setItemRef: setRightTabItemRef,
    rect: rightTabPillRect,
  } = useGlidingIndicator<"outline" | "attachments">(activeTab, [rightPanelOpen]);
  const [isResourcePdfDragging, setIsResourcePdfDragging] = useState(false);
  const [linkedBooks, setLinkedBooks] = useState<StoredBook[]>([]);
  const [libraryBooks, setLibraryBooks] = useState<StoredBook[]>([]);
  const [librarySearchQuery, setLibrarySearchQuery] = useState("");
  const [libraryScope, setLibraryScope] = useState<"subject" | "all">("subject");
  const resourcePdfInputRef = React.useRef<HTMLInputElement>(null);

  const normalizeSubjectKey = React.useCallback((val?: string) => {
    return (val || "")
      .toLowerCase()
      .replace(/^course-/, "")
      .replace(/[^a-z0-9äöüß]+/gi, " ")
      .trim();
  }, []);

  const toCourseSlug = React.useCallback((val: string) => {
    return val.trim().toLowerCase().replace(/\s+/g, "-");
  }, []);

  const readTimetableSubjects = React.useCallback((): string[] => {
    if (typeof window === "undefined") return [];
    try {
      const key =
        !workspaceId || workspaceId === "ws_default"
          ? "uni_planner_classes"
          : `uni_planner_classes_${workspaceId}`;
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return Array.from(
        new Set(
          parsed
            .map((c: any) => (c?.title || c?.course || "").trim())
            .filter(Boolean)
        )
      );
    } catch {
      return [];
    }
  }, [workspaceId]);

  const activeNoteSubjectName = useMemo(() => {
    if (!activePage) return null;
    if (activePage.folderId) {
      const folder = folders.find((f) => f.id === activePage.folderId);
      if (folder?.name?.trim()) return folder.name.trim();
    }
    if (activePage.linkedTaskId) {
      const t = tasks.find((task) => task.id === activePage.linkedTaskId);
      if (t?.course?.trim()) return t.course.trim();
    }
    return null;
  }, [activePage, folders, tasks]);

  const resolveLibraryFolderTarget = React.useCallback(
    (createIfMissing: boolean): { folderId: string; folderName: string } => {
      if (!activeNoteSubjectName) {
        return { folderId: "general", folderName: "General" };
      }

      const targetNorm = normalizeSubjectKey(activeNoteSubjectName);
      const targetSlug = toCourseSlug(activeNoteSubjectName);

      // 1. Check Timetable Subjects (CourseBooksView uses "course-" + slug)
      const timetableCourses = readTimetableSubjects();
      const matchedCourse = timetableCourses.find(
        (c) =>
          normalizeSubjectKey(c) === targetNorm ||
          toCourseSlug(c) === targetSlug
      );
      if (matchedCourse) {
        return {
          folderId: `course-${toCourseSlug(matchedCourse)}`,
          folderName: matchedCourse,
        };
      }

      // 2. Check existing Custom Library Folders
      const existingCustom = getCustomFolders(workspaceId);
      const matchedCustom = existingCustom.find(
        (cf) =>
          !cf.trashed &&
          (normalizeSubjectKey(cf.name) === targetNorm ||
            normalizeSubjectKey(cf.id) === targetNorm)
      );
      if (matchedCustom) {
        return {
          folderId: matchedCustom.id,
          folderName: matchedCustom.name,
        };
      }

      // 3. Create matching Library Custom Folder if requested
      if (createIfMissing) {
        const noteFolder = activePage?.folderId
          ? folders.find((f) => f.id === activePage.folderId)
          : undefined;
        const rawColor = (noteFolder?.color || "Indigo").trim();
        const titleColor = rawColor
          ? rawColor.charAt(0).toUpperCase() + rawColor.slice(1).toLowerCase()
          : "Indigo";

        const createdFolder: CustomBookFolder = {
          workspaceId,
          id: `folder-${targetSlug || Date.now()}`,
          name: activeNoteSubjectName,
          color: titleColor,
          icon: "folder",
        };
        saveCustomFolders([...existingCustom, createdFolder], workspaceId);
        return {
          folderId: createdFolder.id,
          folderName: createdFolder.name,
        };
      }

      return {
        folderId: `course-${targetSlug}`,
        folderName: activeNoteSubjectName,
      };
    },
    [
      activeNoteSubjectName,
      activePage?.folderId,
      folders,
      normalizeSubjectKey,
      readTimetableSubjects,
      toCourseSlug,
      workspaceId,
    ]
  );

  const refreshLibraryBooks = React.useCallback(() => {
    let cancelled = false;
    const bookIds = activePage?.linkedBookIds || [];
    getAllBooksFromDB(workspaceId)
      .then((all) => {
        if (cancelled) return;
        const activeAll = all.filter((b) => !b.trashed);
        setLibraryBooks(activeAll);
        if (bookIds.length === 0) {
          setLinkedBooks([]);
        } else {
          setLinkedBooks(activeAll.filter((b) => bookIds.includes(b.id)));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activePage?.linkedBookIds, workspaceId]);

  React.useEffect(() => {
    const cleanup = refreshLibraryBooks();
    const onBooksUpdated = () => refreshLibraryBooks();
    window.addEventListener("uni_planner_books_updated", onBooksUpdated);
    return () => {
      cleanup?.();
      window.removeEventListener("uni_planner_books_updated", onBooksUpdated);
    };
  }, [refreshLibraryBooks]);

  React.useEffect(() => {
    setLibraryScope(activeNoteSubjectName ? "subject" : "all");
  }, [activePage?.id, activeNoteSubjectName]);

  const handleLinkExistingLibraryBook = (book: StoredBook) => {
    if (!activePage) return;
    const existingIds = activePage.linkedBookIds || [];
    const updatedIds = Array.from(new Set([...existingIds, book.id]));
    onUpdatePageLinkedBooks?.(activePage.id, updatedIds);
    setLinkedBooks((prev) => (prev.some((b) => b.id === book.id) ? prev : [...prev, book]));
    window.dispatchEvent(new CustomEvent("uni_planner_open_split_book", { detail: { bookId: book.id } }));
  };

  const handleAttachPdfFiles = async (fileList: FileList | File[]) => {
    if (!activePage) return;
    const files = Array.from(fileList).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length === 0) return;

    const targetFolder = resolveLibraryFolderTarget(true);
    const existingIds = activePage.linkedBookIds || [];
    const newlyCreatedIds: string[] = [];
    const newlyCreatedBooks: StoredBook[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const newBook: StoredBook = {
        workspaceId,
        id: `book-note-${Date.now()}-${i}`,
        name: file.name.replace(/\.pdf$/i, ""),
        folderId: targetFolder.folderId,
        sizeBytes: file.size,
        uploadedAt: new Date().toLocaleDateString(),
        blob: file,
        fileType: "pdf",
      };
      await saveBookToDB(newBook);
      newlyCreatedIds.push(newBook.id);
      newlyCreatedBooks.push(newBook);
    }

    const updatedIds = Array.from(new Set([...existingIds, ...newlyCreatedIds]));
    onUpdatePageLinkedBooks?.(activePage.id, updatedIds);
    setLinkedBooks((prev) => [...prev, ...newlyCreatedBooks]);
    setLibraryBooks((prev) => [...newlyCreatedBooks, ...prev]);
    window.dispatchEvent(new Event("uni_planner_books_updated"));

    // Open the first dropped PDF directly in Split View beside this note
    const firstId = newlyCreatedIds[0];
    if (firstId) {
      window.dispatchEvent(new CustomEvent("uni_planner_open_split_book", { detail: { bookId: firstId } }));
    }
  };
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [courseMenuOpen, setCourseMenuOpen] = useState(false);
  const folderDropdownRef = React.useRef<HTMLDivElement>(null);
  const courseDropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!folderMenuOpen && !courseMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (folderMenuOpen && folderDropdownRef.current && !folderDropdownRef.current.contains(e.target as Node)) {
        setFolderMenuOpen(false);
      }
      if (courseMenuOpen && courseDropdownRef.current && !courseDropdownRef.current.contains(e.target as Node)) {
        setCourseMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFolderMenuOpen(false);
        setCourseMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [folderMenuOpen, courseMenuOpen]);
  const [localColor, setLocalColor] = useState<string | undefined>(activePage?.color);

  React.useEffect(() => {
    setLocalColor(activePage?.color);
  }, [activePage?.id, activePage?.color]);

  const currentColor = localColor || activePage?.color;

  const openHistory = async () => {
    if (!activePage) return;
    try {
      const list = await getVaultSnapshots(activePage.id);
      setVaultSnapshots(list || []);
      setShowHistoryModal(true);
    } catch (e) {
      console.warn("Could not load backup vault", e);
    }
  };

  const restoreSnapshot = (snap: { markdown: string; jsonContent: string }) => {
    if (!activePage) return;
    handleDocChange(snap.jsonContent || "[]", snap.markdown || "");
    setShowHistoryModal(false);
  };

  const wordCount = useMemo(() => {
    if (!activePage?.markdown) return 0;
    const words = activePage.markdown.trim().split(/\s+/).filter(Boolean);
    return words.length;
  }, [activePage?.markdown]);

  const readTime = useMemo(() => {
    const minutes = Math.ceil(wordCount / 200);
    return minutes < 1 ? "< 1 min read" : `${minutes} min read`;
  }, [wordCount]);

  const outline = useMemo(() => {
    if (!activePage?.markdown) return [];
    const lines = activePage.markdown.split("\n");
    const headings: Array<{ level: number; text: string; id: string }> = [];

    lines.forEach((line) => {
      const match = line.match(/^(#{1,3})\s+(.+)$/);
      if (match) {
        headings.push({
          level: match[1].length,
          text: match[2].replace(/[#*_`]/g, "").trim(),
          id: match[2].toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        });
      }
    });

    return headings;
  }, [activePage?.markdown]);

  const applyTemplate = async (templateMd: string) => {
    if (!activePage) return;
    if (editorRef.current?.loadMarkdown) {
      await editorRef.current.loadMarkdown(templateMd);
    } else {
      handleDocChange("[]", templateMd);
    }
  };

  const linkedTask = tasks.find((t) => t.id === activePage?.linkedTaskId);

  if (!activePage) {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full min-h-0 p-8 text-center select-none animate-in fade-in duration-150">
        <div className="apple-liquid-panel rounded-2xl p-8 max-w-sm w-full space-y-3">
          <div className="w-12 h-12 rounded-2xl apple-liquid-glass mx-auto flex items-center justify-center text-zinc-400">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-white">This folder is empty</h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            There are no notes in this folder yet. Create a new note from the sidebar to get started.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full min-h-0 overflow-hidden space-y-3 select-none">
      {/* Top Header Card */}
      <header className=" p-3 rounded-2xl apple-liquid-glass flex flex-wrap justify-between items-center gap-3 shrink-0 relative z-20">
        <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
          <span className="text-[10px] tabular-nums font-bold text-zinc-400 tracking-wider uppercase shrink-0">
            {activeNoteSubjectName || "Notes"}
          </span>
          <span className="text-xs text-white/20 shrink-0">/</span>
          <span className="text-xs font-medium text-zinc-300 truncate min-w-0">
            {activePage?.title?.trim() || "Untitled Note"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleGenerateFlashcardsFromNote()}
            disabled={generatingDeck}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 disabled:opacity-50 text-xs font-semibold text-sky-200 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer"
          >
            {generatingDeck ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5 text-zinc-300" />}
            <span>Flashcards</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-zinc-300" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={openHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-zinc-300" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            type="button"
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer text-xs ${
              rightPanelOpen
                ? "apple-liquid-glass-active text-white font-semibold shadow-lg"
                : "apple-liquid-pill text-zinc-300 hover:text-white"
            }`}
            title="Toggle Utilities Sidebar"
          >
            <Bookmark className="w-3.5 h-3.5 text-zinc-300" />
            <span className="hidden sm:inline">Outline</span>
            <ChevronLeft className={`w-3.5 h-3.5 transition-transform duration-200 ease-out ${rightPanelOpen ? "rotate-180" : "rotate-0"}`} />
          </button>

          {onDeleteActiveNote && activePage && (
            <>
              <span className="w-px h-4 bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onDeleteActiveNote(activePage.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-medium text-rose-400 hover:text-rose-300 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer"
                title="Delete Note"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex min-h-0 w-full gap-3 overflow-hidden">
        {/* Document Column */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pr-1 custom-scrollbar">
          <div className="w-full max-w-[98%] 2xl:max-w-[1850px] mx-auto flex flex-col gap-3 pb-20 px-2 sm:px-4 flex-1">
            {/* Title Block */}
            <div className="flex items-center gap-3 pt-2">
              <span className={`w-3.5 h-3.5 rounded-full ${getSwatch(currentColor).bg} shrink-0 ring-4 ring-white/10 shadow-sm transition-colors duration-150`} />
              <input
                type="text"
                value={activePage?.title || ""}
                onChange={(e) => handleUpdatePageTitle(e.target.value)}
                placeholder="Untitled Page"
                className="w-full bg-transparent text-3xl font-extrabold tracking-tight text-white outline-none placeholder:text-zinc-600"
              />
            </div>

            {/* Metadata & Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {/* Folder Selector Pill */}
                <div ref={folderDropdownRef} className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => {
                      setFolderMenuOpen((prev) => !prev);
                      setColorMenuOpen(false);
                      setCourseMenuOpen(false);
                      setTemplateMenuOpen(false);
                      setAiMenuOpen(false);
                    }}
                    className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                      folderMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
                    }`}
                    title="Assign Folder"
                  >
                    <Folder className={`w-3.5 h-3.5 shrink-0 transition-colors ${folderMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
                    <span className="max-w-[140px] truncate leading-none">
                      {folders.find((f) => f.id === activePage?.folderId)?.name || "No Folder"}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform duration-200 ${
                        folderMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"
                      }`}
                    />
                  </button>

                  {folderMenuOpen && (
                    <div
                      style={{ transformOrigin: "top left" }}
                      className="absolute left-0 top-full mt-2 w-68 p-2 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 motion-pop-origin space-y-1"
                    >
                      <div className="px-2 py-1 text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                        Move to Folder
                      </div>
                      <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (activePage) handleMovePageToFolder(activePage.id, undefined);
                            setFolderMenuOpen(false);
                          }}
                          className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                            !activePage?.folderId ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                              <Folder className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">No Folder</div>
                              <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Keep at top level of workspace</p>
                            </div>
                          </div>
                          {!activePage?.folderId && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                        </button>

                        {folders.map((f) => {
                          const isSelected = activePage?.folderId === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => {
                                if (activePage) handleMovePageToFolder(activePage.id, f.id);
                                setFolderMenuOpen(false);
                              }}
                              className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                                isSelected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                                  <Folder className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">{f.name}</div>
                                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Course folder</p>
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Color Swatch Picker */}
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setColorMenuOpen((prev) => !prev);
                      setFolderMenuOpen(false);
                      setCourseMenuOpen(false);
                      setTemplateMenuOpen(false);
                      setAiMenuOpen(false);
                    }}
                    className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                      colorMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
                    }`}
                    title="Change Note Color"
                  >
                    <Palette className={`w-3.5 h-3.5 shrink-0 transition-colors ${colorMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
                    <span className="capitalize leading-none">{currentColor || "Indigo"}</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${getSwatch(currentColor).bg} ring-1 ring-white/20 shrink-0`} />
                  </button>

                  {colorMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setColorMenuOpen(false)} />
                      <div
                        style={{ transformOrigin: "top left" }}
                        className="absolute left-0 top-full mt-2 w-60 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2.5 z-50 motion-pop-origin"
                      >
                        <div className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold px-1.5 mb-2">
                          Accent Color
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {COLOR_SWATCHES.map((swatch) => (
                            <button
                              key={swatch.name}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLocalColor(swatch.name);
                                if (onUpdateColor) {
                                  onUpdateColor(swatch.name);
                                } else if (activePage) {
                                  setColorPickerTarget({ id: activePage.id, type: "page" });
                                }
                                setColorMenuOpen(false);
                              }}
                              className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer group"
                            >
                              <span className={`w-5 h-5 rounded-full ${swatch.bg} shadow-md group-hover:scale-110 transition-transform ${currentColor === swatch.name ? "ring-2 ring-white" : ""}`} />
                              <span className="text-[9px] tabular-nums text-zinc-400 group-hover:text-white capitalize">{swatch.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Task / Course Link Pill */}
                <div ref={courseDropdownRef} className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => {
                      setCourseMenuOpen((prev) => !prev);
                      setFolderMenuOpen(false);
                      setColorMenuOpen(false);
                      setTemplateMenuOpen(false);
                      setAiMenuOpen(false);
                    }}
                    className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                      courseMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
                    }`}
                    title="Link Course / Task"
                  >
                    <Link2 className={`w-3.5 h-3.5 shrink-0 transition-colors ${courseMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
                    <span className="max-w-[150px] truncate leading-none">
                      {(() => {
                        const selectedTask = tasks.find((t) => t.id === activePage?.linkedTaskId);
                        if (!selectedTask) return "No Course";
                        return `${selectedTask.course ? `[${selectedTask.course}] ` : ""}${selectedTask.title}`;
                      })()}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform duration-200 ${
                        courseMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"
                      }`}
                    />
                  </button>

                  {courseMenuOpen && (
                    <div
                      style={{ transformOrigin: "top left" }}
                      className="absolute left-0 top-full mt-2 w-72 p-2 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 motion-pop-origin space-y-1"
                    >
                      <div className="px-2 py-1 text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                        Link to Course / Task
                      </div>
                      <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            handleAssignActiveNoteToTask("");
                            setCourseMenuOpen(false);
                          }}
                          className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                            !activePage?.linkedTaskId ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 shrink-0 mt-0.5">
                              <Link2 className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">No Course</div>
                              <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Unlinked standalone note</p>
                            </div>
                          </div>
                          {!activePage?.linkedTaskId && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                        </button>

                        {tasks.map((t) => {
                          const isSelected = activePage?.linkedTaskId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                handleAssignActiveNoteToTask(t.id);
                                setCourseMenuOpen(false);
                              }}
                              className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                                isSelected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                                  <BookOpen className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">{t.title}</div>
                                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                                    {t.course || "Linked coursework"}
                                  </p>
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Templates Dropdown */}
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen((prev) => !prev);
                      setFolderMenuOpen(false);
                      setColorMenuOpen(false);
                      setCourseMenuOpen(false);
                      setAiMenuOpen(false);
                    }}
                    className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                      templateMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    <FileText className={`w-3.5 h-3.5 shrink-0 transition-colors ${templateMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
                    <span className="leading-none">Templates</span>
                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform duration-200 ${templateMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"}`} />
                  </button>

                  {templateMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setTemplateMenuOpen(false)} />
                      <div
                        style={{ transformOrigin: "top left" }}
                        className="absolute left-0 top-full mt-2 w-[340px] rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2 z-50 space-y-1 motion-pop-origin"
                      >
                        {TEMPLATES.map((tmpl) => {
                          const Icon = tmpl.icon;
                          return (
                            <button
                              key={tmpl.id}
                              type="button"
                              onClick={() => {
                                applyTemplate(tmpl.markdown);
                                setTemplateMenuOpen(false);
                              }}
                              className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                            >
                              <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  {tmpl.title}
                                </div>
                                <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                                  {tmpl.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* AI Study Tools Dropdown */}
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => {
                      setAiMenuOpen((prev) => !prev);
                      setFolderMenuOpen(false);
                      setColorMenuOpen(false);
                      setCourseMenuOpen(false);
                      setTemplateMenuOpen(false);
                    }}
                    className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                      aiMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    <BookOpen className={`w-3.5 h-3.5 shrink-0 transition-colors ${aiMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
                    <span className="leading-none">AI Study Tools</span>
                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform duration-200 ${aiMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"}`} />
                  </button>

                  {aiMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setAiMenuOpen(false)} />
                      <div style={{ transformOrigin: "top left" }} className="absolute left-0 top-full mt-2 w-72 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2 z-50 space-y-1 motion-pop-origin">
                        <button
                          type="button"
                          onClick={() => {
                            handleSendChatMessage("Summarize the top key takeaways and core formulas from this lecture note.");
                            setAiMenuOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                        >
                          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                            <ListChecks className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-white">
                              Key Takeaways
                            </div>
                            <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                              Summarize core formulas &amp; main concepts
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handleSendChatMessage("Generate an active recall quiz based on this note. Ask me question 1 first, and wait for my answer before moving on to the next question.");
                            setAiMenuOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                        >
                          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                            <HelpCircle className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-white">
                              Active Recall Quiz
                            </div>
                            <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                              Interactive step-by-step quiz questions
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handleSendChatMessage("Explain the most complicated concept in this note using an everyday analogy (Feynman Technique).");
                            setAiMenuOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
                        >
                          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                            <Lightbulb className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-white">
                              Explain Like I&apos;m 5
                            </div>
                            <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                              Feynman technique with simple analogies
                            </p>
                          </div>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Insert Photo Pill */}
                <button
                  type="button"
                  onClick={() => editorRef.current?.triggerPhotoUpload?.()}
                  className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-xl apple-liquid-pill text-xs text-zinc-300 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
                  title="Insert Photo into Note"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                  <span className="leading-none">Photo</span>
                </button>
              </div>

              {/* Word count & Reading stats */}
              {showWordCountHUD && (
                <div className="flex items-center gap-2 text-[11px] tabular-nums text-zinc-400 select-none ml-auto">
                  <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
                  <span>·</span>
                  <span>{readTime}</span>
                </div>
              )}
            </div>

            {/* Document Editor Canvas */}
            <div className="w-full rounded-2xl border border-white/[0.08] bg-[#0b0c10] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_20px_44px_-12px_rgba(0,0,0,0.85)] p-2 sm:p-4 min-h-[650px] flex flex-col flex-1">
              {loaded && activePage && (
                <LectureWorkspace key={activePage.id} noteId={activePage.id}>
                  <div className="w-full h-full p-2 sm:p-4">
                    <BlockNoteEditor
                    autoPair={autoPair}
                    ref={editorRef}
                      key={activePage.id}
                      initialContentJson={activePage.jsonContent || undefined}
                      initialMarkdown={activePage.markdown || undefined}
                      onChangeDoc={handleDocChange}
                    />
                  </div>
                </LectureWorkspace>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Utility Sidebar (Outline & Attachments) */}
        {rightPanelOpen && (
          <aside className="w-72 shrink-0 flex flex-col border border-white/10 rounded-2xl apple-liquid-panel p-3 overflow-hidden motion-pop-origin">
            {/* Tabs */}
            <div className="pb-3 border-b border-white/10">
              <div
                ref={rightTabDockRef as React.RefObject<HTMLDivElement>}
                className="apple-liquid-glass relative flex items-center gap-1 p-1 rounded-2xl border border-white/10"
              >
                {rightTabPillRect.ready && (
                  <div
                    aria-hidden="true"
                    style={{
                      transform: `translate3d(${rightTabPillRect.left}px, ${rightTabPillRect.top}px, 0)`,
                      width: `${rightTabPillRect.width}px`,
                      height: `${rightTabPillRect.height}px`,
                      transition:
                        "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 190ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                    className="pointer-events-none absolute top-0 left-0 rounded-[11px] apple-liquid-glass-active shadow-md z-0 will-change-transform"
                  />
                )}
                <button
                  ref={setRightTabItemRef("outline")}
                  type="button"
                  onClick={() => setActiveTab("outline")}
                  className={`relative z-10 flex-1 py-1.5 rounded-[11px] text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    activeTab === "outline" ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Outline
                </button>
                <button
                  ref={setRightTabItemRef("attachments")}
                  type="button"
                  onClick={() => setActiveTab("attachments")}
                  className={`relative z-10 flex-1 py-1.5 rounded-[11px] text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    activeTab === "attachments" ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Resources
                </button>
              </div>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 flex flex-col overflow-y-auto py-3 space-y-2 custom-scrollbar">
              {activeTab === "outline" ? (
                outline.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-4 text-xs text-zinc-400 leading-relaxed">
                    <Bookmark className="w-6 h-6 mx-auto mb-2.5 opacity-30 text-zinc-300" />
                    <span>No headers found.</span>
                    <span className="mt-1">
                      Add headings{" "}
                      <span className="whitespace-nowrap">
                        (<code className="px-1.5 py-0.5 rounded-md apple-liquid-pill text-zinc-200 font-semibold">#</code>,{" "}
                        <code className="px-1.5 py-0.5 rounded-md apple-liquid-pill text-zinc-200 font-semibold">##</code>)
                      </span>{" "}
                      to populate your outline automatically.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[10px] tabular-nums tracking-wider text-zinc-400 uppercase px-2 font-bold">Table of Contents</span>
                    {outline.map((heading, i) => (
                      <div
                        key={i}
                        style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
                        className="py-1.5 pr-2 rounded-xl text-xs text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-default truncate"
                      >
                        <span className="text-zinc-300 mr-1.5 font-bold">•</span>
                        {heading.text}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <span className="text-[10px] tabular-nums tracking-wider text-zinc-400 uppercase px-1 font-bold">Linked Academic Material</span>

                  {linkedTask ? (
                    <div className=" apple-liquid-glass p-3 rounded-2xl border border-white/12 bg-white/[0.06] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{linkedTask.course || "Linked Task"}</span>
                      </div>
                      <p className="text-xs text-white">{linkedTask.title}</p>
                    </div>
                  ) : (
                    <div className="text-center py-6 px-2 text-xs text-zinc-400">
                      <Paperclip className="w-6 h-6 mx-auto mb-2 opacity-30 text-zinc-300" />
                      No linked assignment. Link this note from a task in Academic Planner.
                    </div>
                  )}

                  {linkedBooks.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <span className="text-[10px] tabular-nums tracking-wider text-zinc-400 uppercase px-1 font-bold">
                        Attached PDFs ({linkedBooks.length})
                      </span>
                      {linkedBooks.map((book) => (
                        <div
                          key={book.id}
                          className=" apple-liquid-glass p-2.5 rounded-2xl border border-white/10 bg-white/[0.04] hover:border-white/20 transition flex items-center justify-between gap-2 group"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              window.dispatchEvent(
                                new CustomEvent("uni_planner_open_split_book", { detail: { bookId: book.id } })
                              )
                            }
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                            title="Open in Split View"
                          >
                            <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium text-white truncate group-hover:text-zinc-100 transition">
                                {book.name}.pdf
                              </div>
                              <div className="text-[10px] text-zinc-400">Click to open in Split View</div>
                            </div>
                          </button>
                          {activePage && onUpdatePageLinkedBooks && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = (activePage.linkedBookIds || []).filter((id) => id !== book.id);
                                onUpdatePageLinkedBooks(activePage.id, next);
                                setLinkedBooks((prev) => prev.filter((b) => b.id !== book.id));
                              }}
                              className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/10 transition cursor-pointer shrink-0"
                              title="Unlink PDF from page"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = "copy";
                      if (!isResourcePdfDragging) setIsResourcePdfDragging(true);
                    }}
                    onDragLeave={(e) => {
                      e.stopPropagation();
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setIsResourcePdfDragging(false);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsResourcePdfDragging(false);
                      if (e.dataTransfer.files?.length) {
                        handleAttachPdfFiles(e.dataTransfer.files);
                      }
                    }}
                    onClick={() => resourcePdfInputRef.current?.click()}
                    className={`p-4 rounded-2xl border border-dashed text-center text-xs transition cursor-pointer ${
                      isResourcePdfDragging
                        ? "border-sky-400/50 bg-sky-500/15 text-sky-200 font-semibold"
                        : "border-white/[0.08] hover:border-white/20 hover:bg-white/[0.04] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <input
                      ref={resourcePdfInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleAttachPdfFiles(e.target.files);
                          e.target.value = "";
                        }
                      }}
                    />
                    <span>
                      {isResourcePdfDragging
                        ? "Release to link PDF & open Split View"
                        : activeNoteSubjectName
                        ? `Drop PDFs here to save into "${activeNoteSubjectName}" & open Split View`
                        : "Drop PDFs or lecture slides here (or click) to link to this page"}
                    </span>
                  </div>

                  {/* Quick Pick from Course Library */}
                  {(() => {
                    const linkedSet = new Set(activePage?.linkedBookIds || []);
                    const customFolderMap = new Map(
                      getCustomFolders(workspaceId).map((cf) => [cf.id, cf.name])
                    );
                    const timetableMap = new Map(
                      readTimetableSubjects().map((c) => [`course-${toCourseSlug(c)}`, c])
                    );

                    const getBookFolderLabel = (folderId?: string) => {
                      if (!folderId || folderId === "general") return "General";
                      if (customFolderMap.has(folderId)) return customFolderMap.get(folderId)!;
                      if (timetableMap.has(folderId)) return timetableMap.get(folderId)!;
                      return folderId.replace(/^course-/, "").replace(/-/g, " ");
                    };

                    const subjectNorm = normalizeSubjectKey(activeNoteSubjectName || "");
                    const targetFolderInfo = resolveLibraryFolderTarget(false);

                    const matchesCurrentSubject = (b: StoredBook) => {
                      if (!subjectNorm) return false;
                      const bFolderNorm = normalizeSubjectKey(b.folderId);
                      const bLabelNorm = normalizeSubjectKey(getBookFolderLabel(b.folderId));
                      return (
                        b.folderId === targetFolderInfo.folderId ||
                        bFolderNorm === subjectNorm ||
                        bLabelNorm === subjectNorm
                      );
                    };

                    const unlinkedAll = libraryBooks.filter((b) => !linkedSet.has(b.id));
                    const subjectCandidates = subjectNorm
                      ? unlinkedAll.filter(matchesCurrentSubject)
                      : [];
                    const effectiveScope =
                      libraryScope === "subject" && subjectNorm ? "subject" : "all";

                    const scopedList =
                      effectiveScope === "subject"
                        ? subjectCandidates
                        : [...unlinkedAll].sort((a, b) => {
                            const aMatch = matchesCurrentSubject(a) ? 0 : 1;
                            const bMatch = matchesCurrentSubject(b) ? 0 : 1;
                            return aMatch - bMatch;
                          });

                    const q = librarySearchQuery.trim().toLowerCase();
                    const visibleCandidates = q
                      ? scopedList.filter(
                          (b) =>
                            b.name.toLowerCase().includes(q) ||
                            getBookFolderLabel(b.folderId).toLowerCase().includes(q)
                        )
                      : scopedList;

                    return (
                      <div className="pt-2 border-t border-white/10 space-y-2">
                        <div className="flex items-center justify-between gap-1 px-1">
                          <span className="text-[10px] tabular-nums tracking-wider text-zinc-400 uppercase font-bold">
                            Course Library
                          </span>
                          {activeNoteSubjectName && (
                            <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
                              <button
                                type="button"
                                onClick={() => setLibraryScope("subject")}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                                  effectiveScope === "subject"
                                    ? "bg-white/[0.08] text-zinc-100"
                                    : "text-zinc-400 hover:text-white"
                                }`}
                              >
                                Subject ({subjectCandidates.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setLibraryScope("all")}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                                  effectiveScope === "all"
                                    ? "bg-white/[0.08] text-zinc-100"
                                    : "text-zinc-400 hover:text-white"
                                }`}
                              >
                                All ({unlinkedAll.length})
                              </button>
                            </div>
                          )}
                        </div>

                        {unlinkedAll.length > 0 && (
                          <div className="relative">
                            <Search className="w-3 h-3 absolute left-2.5 top-2 text-zinc-500" />
                            <input
                              type="text"
                              value={librarySearchQuery}
                              onChange={(e) => setLibrarySearchQuery(e.target.value)}
                              placeholder="Filter Library PDFs..."
                              className="w-full apple-liquid-pill rounded-[11px] pl-7 pr-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 outline-none"
                            />
                          </div>
                        )}

                        {visibleCandidates.length === 0 ? (
                          <div className="px-2.5 py-3 rounded-xl border border-white/5 bg-white/[0.02] text-[11px] text-zinc-500 text-center">
                            {unlinkedAll.length === 0
                              ? "No additional Library PDFs available."
                              : effectiveScope === "subject" && activeNoteSubjectName
                              ? `No unlinked PDFs in "${activeNoteSubjectName}" yet.`
                              : "No matching Library PDFs."}
                            {effectiveScope === "subject" && unlinkedAll.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setLibraryScope("all")}
                                className="block mx-auto mt-1.5 text-[10px] text-zinc-300 hover:text-sky-300 underline cursor-pointer"
                              >
                                Browse all {unlinkedAll.length} Library PDFs
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5 custom-scrollbar">
                            {visibleCandidates.map((book) => {
                              const folderLabel = getBookFolderLabel(book.folderId);
                              return (
                                <button
                                  key={book.id}
                                  type="button"
                                  onClick={() => handleLinkExistingLibraryBook(book)}
                                  className="w-full p-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/20 transition flex items-center justify-between gap-2 text-left group cursor-pointer"
                                  title="Attach to note & open in Split View"
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <FileText className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-[11px] font-medium text-zinc-200 group-hover:text-white truncate">
                                        {book.name}.pdf
                                      </div>
                                      <div className="text-[10px] text-zinc-500 truncate capitalize">
                                        {folderLabel}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/5 group-hover:bg-white/[0.08] text-[10px] text-zinc-400 group-hover:text-zinc-100 shrink-0 transition">
                                    <Plus className="w-2.5 h-2.5" />
                                    Link
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Version History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150">
          <div className="apple-liquid-panel rounded-2xl shadow-lg w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-zinc-300" />
                <h3 className="text-sm font-bold text-white">Version History</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1 custom-scrollbar">
              {vaultSnapshots.length === 0 ? (
                <div className="text-center py-8 text-xs text-zinc-400">
                  No previous snapshots found for this note yet. Snapshots are created as you type.
                </div>
              ) : (
                vaultSnapshots.slice().reverse().map((snap, idx) => (
                  <div
                    key={idx}
                    className=" flex items-center justify-between p-3 rounded-2xl border border-white/5 apple-liquid-glass transition"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {new Date(snap.timestamp).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {snap.title || "Untitled"} &middot; {snap.markdown ? snap.markdown.slice(0, 45) + "..." : "Empty note"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => restoreSnapshot(snap)}
                      className="px-3 py-1 text-xs font-semibold rounded-xl apple-liquid-glass-active hover:bg-white/[0.15] text-white border border-white/[0.12] transition cursor-pointer active:scale-95 shadow-sm"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
