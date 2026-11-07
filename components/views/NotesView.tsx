"use client";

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
  Clock,
  BookOpen,
  FileText,
  FlaskConical,
  GraduationCap,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Paperclip,
  Bookmark,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import LectureWorkspace from "@/components/LectureWorkspace";
import type { EditorHandle } from "@/components/Editor";

const BlockNoteEditor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64 text-xs text-[var(--text-muted)]">
      Loading Document Editor...
    </div>
  ),
});

export const COLOR_SWATCHES = [
  { name: "indigo", label: "Indigo", bg: "bg-indigo-500", text: "text-indigo-400", border: "border-indigo-500/50" },
  { name: "violet", label: "Violet", bg: "bg-purple-500", text: "text-purple-400", border: "border-purple-500/50" },
  { name: "rose", label: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/50" },
  { name: "amber", label: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/50" },
  { name: "emerald", label: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/50" },
  { name: "cyan", label: "Cyan", bg: "bg-cyan-500", text: "text-cyan-400", border: "border-cyan-500/50" },
  { name: "slate", label: "Slate", bg: "bg-zinc-500", text: "text-[var(--text-muted)]", border: "border-zinc-500/50" },
];

export const getSwatch = (colorName?: string) => {
  return COLOR_SWATCHES.find((s) => s.name === colorName) || COLOR_SWATCHES[0];
};

export interface PageDoc {
  id: string;
  title: string;
  jsonContent: string;
  markdown: string;
  folderId?: string;
  color?: string;
  linkedTaskId?: string;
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
  activePage: PageDoc | undefined;
  folders: NoteFolder[];
  tasks: TaskItem[];
  handleMovePageToFolder: (pageId: string, folderId?: string) => void;
  setColorPickerTarget: (target: { id: string; type: "page" | "folder" }) => void;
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
    desc: "Cues, detailed notes, and a concluding review summary block.",
    icon: GraduationCap,
    markdown: `# Lecture Topic\n\n### Essential Questions & Cues\n- What is the main thesis or problem statement?\n- Key theorem / core concept definition?\n\n### Detailed Lecture Notes\n- Point 1: ...\n- Point 2: ...\n  - Sub-detail or observation\n- Critical formula or reference: \`f(x) = ...\`\n\n### Summary\nWrite a 2-3 sentence distillation of this lecture's core takeaway.`,
  },
  {
    id: "lab",
    title: "Lab / Experiment Report",
    desc: "Objective, hypothesis, apparatus, procedures, and data logs.",
    icon: FlaskConical,
    markdown: `# Experiment Title\n\n### 1. Objective & Hypothesis\n- **Goal**: ...\n- **Hypothesis**: If [variable], then [outcome] because [reasoning].\n\n### 2. Materials & Setup\n- Item 1\n- Item 2\n\n### 3. Procedure & Observations\n1. Step 1: Initial measurement...\n2. Step 2: Reaction trigger...\n\n### 4. Results & Analysis\n- Quantitative Findings: ...\n- Error Margin / Discussion: ...`,
  },
  {
    id: "summary",
    title: "Reading & Chapter Summary",
    desc: "Synthesize textbook chapters, literature sources, and key vocabulary.",
    icon: BookOpen,
    markdown: `# Chapter Title / Source\n\n### Core Thesis\nWhat is the author's primary argument?\n\n### Key Concepts & Vocabulary\n- **Term 1**: Definition and context.\n- **Term 2**: Definition and context.\n\n### Notable Passages & Evidence\n> "Insert relevant quote or passage here."\n\n### Reflection & Open Questions\n- Question 1: How does this connect to previous lectures?`,
  },
  {
    id: "exam",
    title: "Exam Cram & Formula Sheet",
    desc: "High-yield topics, must-know formulas, and common traps.",
    icon: Sparkles,
    markdown: `# Exam Prep: Course Code\n\n### High-Yield Concepts (Must-Know)\n- [ ] Topic 1: ...\n- [ ] Topic 2: ...\n\n### Key Equations & Axioms\n$$\nE = mc^2\n$$\n\n### Common Exam Traps & Pitfalls\n- Avoid mistake: ...\n- Remember unit conversions: ...\n\n### Practice Review Prompts\n1. Can I derive equation X from scratch?\n2. What condition invalidates rule Y?`,
  },
];

export default function NotesView({
  activePage,
  folders,
  tasks,
  handleMovePageToFolder,
  setColorPickerTarget,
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
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(false);

  const openHistory = async () => {
    if (!activePage) return;
    try {
      const list = await getVaultSnapshots(activePage.id);
      setVaultSnapshots(list);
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

  return (
    <div className="flex flex-col h-full w-full min-h-0 overflow-hidden space-y-4 animate-in fade-in duration-150">
      {/* Top Header Controls */}
      <header className="p-4 rounded-3xl apple-liquid-panel flex flex-wrap justify-between items-center gap-3 shrink-0 relative z-20 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-medium text-[var(--text-muted)] tracking-wider">DOCUMENTS</span>
          <span className="text-xs text-[var(--border-color)]">/</span>
          <span className="text-xs font-medium text-[var(--text-main)] truncate max-w-[200px]">
            {activePage?.title || "Untitled Page"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          

        <button
            onClick={() => handleGenerateFlashcardsFromNote()}
            disabled={generatingDeck}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition-all duration-150 active:scale-95 cursor-pointer shadow-sm"
          >
            {generatingDeck ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
            <span>Flashcards</span>
          </button>

          <button
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] transition-all duration-150 active:scale-95 cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {onDeleteActiveNote && activePage && (
            <button
              onClick={() => onDeleteActiveNote(activePage.id)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-rose-500/10 border border-[var(--border-color)] hover:border-rose-500/30 text-xs text-rose-400 transition-all duration-150 active:scale-95 cursor-pointer shadow-sm"
              title="Delete Note"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}

          <button
            onClick={openHistory}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] transition cursor-pointer shadow-sm"
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all duration-150 active:scale-95 cursor-pointer shadow-sm text-xs ${
              rightPanelOpen
                ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-400 font-medium"
                : "bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-main)]"
            }`}
            title="Toggle Utilities Sidebar"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Outline</span>
            <ChevronLeft className={`w-3.5 h-3.5 transition-transform duration-200 ease-out ${rightPanelOpen ? "rotate-180" : "rotate-0"}`} />
          </button>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex min-h-0 w-full gap-4 overflow-hidden apple-liquid-panel rounded-3xl p-4 relative z-10 shadow-2xl">
        {/* Document Column */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pr-1">
          <div className="w-full max-w-[98%] 2xl:max-w-[1850px] mx-auto flex flex-col gap-3 pb-20 px-2 sm:px-4 flex-1">
            {/* Title Block */}
            <div className="flex items-center gap-3 pt-2">
              <span className={`w-3.5 h-3.5 rounded-full ${getSwatch(activePage?.color).bg} shrink-0 ring-4 ring-indigo-500/10`} />
              <input
                type="text"
                value={activePage?.title || ""}
                onChange={(e) => handleUpdatePageTitle(e.target.value)}
                placeholder="Untitled Page"
                className="w-full bg-transparent text-3xl font-extrabold tracking-tight text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)]"
              />
            </div>

            {/* Sleek Inline Metadata Tag Row */}
            <div className="flex flex-wrap items-center gap-2 pt-1 pb-3 border-b border-[var(--border-color)] text-xs">
              {/* Folder Selector Badge */}
              {/* Folder Selector (Subtle hover tag) */}
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer">
                <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <select
                  value={activePage?.folderId || ""}
                  onChange={(e) => activePage && handleMovePageToFolder(activePage.id, e.target.value || undefined)}
                  className="bg-transparent text-xs text-inherit outline-none cursor-pointer max-w-[180px] truncate py-0.5"
                >
                  <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">
                    No Folder
                  </option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Course / Task Association */}
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer">
                <Link2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <select
                  value={activePage?.linkedTaskId || ""}
                  onChange={(e) => handleAssignActiveNoteToTask(e.target.value)}
                  className="bg-transparent text-xs text-inherit outline-none cursor-pointer max-w-[200px] truncate py-0.5"
                >
                  <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">
                    Unlinked Course
                  </option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                      {t.course ? `[${t.course}] ` : ""}{t.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Swatch Trigger */}
              <button
                onClick={(e) => { e.stopPropagation(); if (activePage) setColorPickerTarget({ id: activePage.id, type: "page" }); }}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                title="Change Note Color"
                data-color-picker-trigger="true"
              >
                <Palette className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="capitalize">{activePage?.color || "Indigo"}</span>
                <span className={`w-2 h-2 rounded-full ${getSwatch(activePage?.color).bg}`} />
              </button>

              {/* Muted stats aligned neatly to the right */}
              <div className="ml-auto flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]/70 select-none">
                <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
                <span>·</span>
                <span>{readTime}</span>
              </div>
            </div>

            {/* Permanent Action Strip: Templates Menu & Quick AI Buttons */}
            <div className="flex flex-wrap items-center gap-2 py-1 relative z-20">
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setTemplateMenuOpen(!templateMenuOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Templates</span>
                  <ChevronDown className={`w-3 h-3 text-[var(--text-muted)] transition-transform duration-200 ${templateMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {templateMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setTemplateMenuOpen(false)}
                    />
                    <div className="absolute left-0 mt-1.5 w-72 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl p-1.5 z-30 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Insert Template
                      </div>
                      {TEMPLATES.map((tmpl) => {
                        const Icon = tmpl.icon;
                        return (
                          <button
                            key={tmpl.id}
                            onClick={() => {
                              applyTemplate(tmpl.markdown);
                              setTemplateMenuOpen(false);
                            }}
                            className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-start gap-2.5 group"
                          >
                            <div className="p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] group-hover:border-indigo-500/40 text-indigo-400 shrink-0 mt-0.5">
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-[var(--text-main)] group-hover:text-indigo-400 transition">
                                {tmpl.title}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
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
                  onClick={() => setAiMenuOpen(!aiMenuOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>AI Study Tools</span>
                  <ChevronDown className={`w-3 h-3 text-[var(--text-muted)] transition-transform duration-200 ${aiMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {aiMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setAiMenuOpen(false)}
                    />
                    <div className="absolute left-0 mt-1.5 w-72 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl p-1.5 z-30 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Generate with AI
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleSendChatMessage("Summarize the top key takeaways and core formulas from this lecture note.");
                          setAiMenuOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] group-hover:border-emerald-500/40 text-emerald-400 shrink-0 mt-0.5">
                          <ListChecks className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-main)] group-hover:text-emerald-400 transition">
                            Key Takeaways
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                            Summarize core formulas & main concepts
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleSendChatMessage("Generate an active recall quiz based on this note. Ask me question 1 first, and wait for my answer before moving on to the next question.");
                          setAiMenuOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] group-hover:border-amber-500/40 text-amber-400 shrink-0 mt-0.5">
                          <HelpCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-main)] group-hover:text-amber-400 transition">
                            Active Recall Quiz
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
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
                        className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] group-hover:border-indigo-500/40 text-indigo-400 shrink-0 mt-0.5">
                          <Lightbulb className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-main)] group-hover:text-indigo-400 transition">
                            Explain Like I&apos;m 5
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                            Feynman technique with simple analogies
                          </p>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Workspace & Editor Canvas (Fluid Width) */}
            <div className="w-full rounded-2xl bg-[var(--bg-surface)]/20 border border-[var(--border-color)]/70 p-2 sm:p-4 shadow-sm min-h-[650px] flex flex-col flex-1">
              {loaded && activePage && (
                <LectureWorkspace key={activePage.id} noteId={activePage.id}>
                  <div className="w-full h-full p-2 sm:p-4">
                    <BlockNoteEditor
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
          <aside className="w-72 shrink-0 flex flex-col border border-[var(--border-color)] rounded-xl bg-[var(--bg-surface)]/50 p-3 overflow-hidden shadow-sm animate-in slide-in-from-right duration-200">
            {/* Tabs */}
            <div className="flex items-center gap-1 pb-3 border-b border-[var(--border-color)]">
              <button
                onClick={() => setActiveTab("outline")}
                className={`flex-1 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  activeTab === "outline"
                    ? "bg-indigo-500/15 text-indigo-400 font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                Outline
              </button>
              <button
                onClick={() => setActiveTab("attachments")}
                className={`flex-1 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  activeTab === "attachments"
                    ? "bg-indigo-500/15 text-indigo-400 font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                Resources
              </button>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {activeTab === "outline" ? (
                outline.length === 0 ? (
                  <div className="text-center py-10 px-4 text-xs text-[var(--text-muted)]">
                    <Bookmark className="w-6 h-6 mx-auto mb-2 opacity-30" />
                    No headers found. Add headings (<code className="text-indigo-400">#</code>, <code className="text-indigo-400">##</code>) to populate your outline automatically.
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono tracking-wider text-[var(--text-muted)] uppercase px-2">Table of Contents</span>
                    {outline.map((heading, i) => (
                      <div
                        key={i}
                        style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
                        className="py-1 pr-2 rounded text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-default truncate"
                      >
                        <span className="text-indigo-400 mr-1.5">•</span>
                        {heading.text}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <span className="text-[10px] font-mono tracking-wider text-[var(--text-muted)] uppercase px-1">Linked Academic Material</span>

                  {linkedTask ? (
                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{linkedTask.course || "Linked Task"}</span>
                      </div>
                      <p className="text-xs text-[var(--text-main)]">{linkedTask.title}</p>
                    </div>
                  ) : (
                    <div className="text-center py-6 px-2 text-xs text-[var(--text-muted)]">
                      <Paperclip className="w-6 h-6 mx-auto mb-2 opacity-30" />
                      No linked assignment. Connect this document to a task using the badge above.
                    </div>
                  )}

                  <div className="p-3 rounded-lg border border-dashed border-[var(--border-color)] text-center text-xs text-[var(--text-muted)]">
                    <span>Drop PDFs or lecture slides to link to this page</span>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Version History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-[var(--text-main)]">Version History</h3>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                Close
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {vaultSnapshots.length === 0 ? (
                <div className="text-center py-8 text-xs text-[var(--text-muted)]">
                  No previous snapshots found for this note yet. Snapshots are created as you type.
                </div>
              ) : (
                vaultSnapshots.slice().reverse().map((snap, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)] hover:border-indigo-500/50 transition"
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--text-main)]">
                        {new Date(snap.timestamp).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {snap.title || "Untitled"} &middot; {snap.markdown ? snap.markdown.slice(0, 45) + "..." : "Empty note"}
                      </div>
                    </div>

                    <button
                      onClick={() => restoreSnapshot(snap)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition cursor-pointer"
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
