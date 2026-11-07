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
  X,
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
  markdown?: string;
  color?: string;
  folderId?: string;
  linkedTaskId?: string;
  updatedAt?: number;
}

export interface FolderItem {
  id: string;
  name: string;
  color?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  course?: string;
}

interface OutlineItem {
  level: number;
  text: string;
}

interface NotesViewProps {
  pages?: PageDoc[];
  activePageId: string | null;
  folders: FolderItem[];
  tasks: TaskItem[];
  onSelectPage: (id: string) => void;
  onUpdatePageTitle: (id: string, title: string) => void;
  onUpdatePageDoc: (id: string, json: string, md: string) => void;
  onMovePageToFolder: (pageId: string, folderId?: string) => void;
  onAssignNoteToTask: (pageId: string, taskId?: string) => void;
  onDeleteActiveNote?: (pageId: string) => void;
  onGenerateFlashcards?: (markdown: string) => Promise<void>;
  onSendChatMessage?: (prompt: string) => void;
}

const TEMPLATES = [
  {
    id: "cornell",
    title: "Cornell Lecture Notes",
    desc: "Cues, notes, and summary breakdown",
    icon: GraduationCap,
    markdown: `# Lecture: [Topic Name]\n\n## Cues / Questions\n- Key Question 1\n- Key Question 2\n\n## Lecture Notes\n- Core concept explanation\n- Supporting details and mechanisms\n\n## Summary\nBrief 2-3 sentence synthesis of this lecture.`,
  },
  {
    id: "lab",
    title: "Laboratory Protocol",
    desc: "Hypothesis, procedure, and calculations",
    icon: FlaskConical,
    markdown: `# Lab Protocol: [Experiment Title]\n\n## Objective & Hypothesis\nState purpose and theoretical expectations.\n\n## Chemicals & Safety\n- Reagent 1 (CAS, GHS hazards)\n- Equipment needed\n\n## Step-by-Step Procedure\n1. Initial preparation\n2. Titration / extraction\n\n## Observations & Data\nRecord raw measurements, yields, and notes.`,
  },
  {
    id: "exam-prep",
    title: "Exam High-Yield Review",
    desc: "Formulas, definitions, and pitfalls",
    icon: BookOpen,
    markdown: `# Exam Prep: [Subject]\n\n## Core Formulas & Laws\n- $$E = mc^2$$\n- Equation 2\n\n## Must-Know Definitions\n- **Term 1**: Definition\n- **Term 2**: Definition\n\n## Common Exam Traps\n- Pitfall to avoid\n- Misconception clarification`,
  },
];

export default function NotesView({
  pages = [],
  activePageId,
  folders,
  tasks,
  onSelectPage,
  onUpdatePageTitle,
  onUpdatePageDoc,
  onMovePageToFolder,
  onAssignNoteToTask,
  onDeleteActiveNote,
  onGenerateFlashcards,
  onSendChatMessage,
}: NotesViewProps) {
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"outline" | "attachments">("outline");
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [generatingDeck, setGeneratingDeck] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [vaultSnapshots, setVaultSnapshots] = useState<any[]>([]);

  const editorRef = React.useRef<EditorHandle>(null);

  const activePage = useMemo(() => {
    const list = Array.isArray(pages) ? pages : [];
    return list.find((p) => p.id === activePageId) || list[0] || null;
  }, [pages, activePageId]);

  const outline = useMemo(() => {
    if (!activePage?.markdown) return [];
    const lines = activePage.markdown.split("\n");
    const headings: OutlineItem[] = [];
    for (const line of lines) {
      const match = line.match(/^(#{1,3})\s+(.*)$/);
      if (match) {
        headings.push({
          level: match[1].length,
          text: match[2].trim(),
        });
      }
    }
    return headings;
  }, [activePage?.markdown]);

  const wordCount = useMemo(() => {
    if (!activePage?.markdown) return 0;
    return activePage.markdown.trim().split(/\s+/).filter(Boolean).length;
  }, [activePage?.markdown]);

  const readTime = useMemo(() => {
    const mins = Math.max(1, Math.ceil(wordCount / 200));
    return `${mins} min read`;
  }, [wordCount]);

  const handleDocChange = (json: string, md: string) => {
    if (!activePage) return;
    onUpdatePageDoc(activePage.id, json, md);
  };

  const handleUpdatePageTitle = (val: string) => {
    if (!activePage) return;
    onUpdatePageTitle(activePage.id, val);
  };

  const applyTemplate = (tmplMd: string) => {
    if (!activePage || !editorRef.current) return;
    const combined = activePage.markdown ? `${activePage.markdown}\n\n${tmplMd}` : tmplMd;
    editorRef.current.setMarkdown(combined);
    onUpdatePageDoc(activePage.id, "", combined);
  };

  const handleGenerateFlashcardsFromNote = async () => {
    if (!activePage?.markdown || !onGenerateFlashcards) return;
    try {
      setGeneratingDeck(true);
      await onGenerateFlashcards(activePage.markdown);
    } finally {
      setGeneratingDeck(false);
    }
  };

  const handleExportMarkdown = () => {
    if (!activePage) return;
    const blob = new Blob([activePage.markdown || ""], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(activePage.title || "Untitled Note").replace(/[/\\?%*:|"<>]/g, "-")}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openHistory = async () => {
    if (!activePage) return;
    try {
      const snaps = await getVaultSnapshots(activePage.id);
      setVaultSnapshots(snaps || []);
      setShowHistoryModal(true);
    } catch (e) {
      console.warn("Failed to retrieve vault snapshots", e);
    }
  };

  const restoreSnapshot = (snap: any) => {
    if (!activePage || !editorRef.current) return;
    editorRef.current.setMarkdown(snap.markdown || "");
    onUpdatePageDoc(activePage.id, snap.jsonContent || "", snap.markdown || "");
    setShowHistoryModal(false);
  };

  const linkedTask = tasks.find((t) => t.id === activePage?.linkedTaskId);

  return (
    <div className="flex flex-col h-full w-full space-y-4 animate-in fade-in duration-150 select-none">
      {/* Top Header Card — Strict Liquid Glass standard */}
      <div className="p-4 rounded-3xl apple-liquid-panel flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20 shadow-2xl">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className={`w-3.5 h-3.5 rounded-full ${getSwatch(activePage?.color).bg} shrink-0 ring-4 ring-indigo-500/10 shadow-sm`} />
          <input
            type="text"
            value={activePage?.title || ""}
            onChange={(e) => handleUpdatePageTitle(e.target.value)}
            placeholder="Untitled Note"
            className="w-full bg-transparent text-xl font-extrabold tracking-tight text-white outline-none placeholder:text-zinc-600 truncate"
          />
        </div>

        {/* Action Controls Dock */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleGenerateFlashcardsFromNote}
            disabled={generatingDeck}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm disabled:opacity-50"
            title="Generate Flashcards"
          >
            {generatingDeck ? <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" /> : <Layers className="w-3.5 h-3.5 text-indigo-400" />}
            <span>Flashcards</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm"
            title="Export Markdown"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={openHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm"
            title="Version History"
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">History</span>
          </button>

          {onDeleteActiveNote && activePage && (
            <button
              type="button"
              onClick={() => onDeleteActiveNote(activePage.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-medium text-rose-400 hover:text-rose-300 transition cursor-pointer active:scale-95 shadow-sm"
              title="Delete Note"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer active:scale-95 shadow-sm ${
              rightPanelOpen
                ? "apple-liquid-glass-active text-white font-semibold shadow-lg"
                : "bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-zinc-300 hover:text-white backdrop-blur-md"
            }`}
            title="Toggle Outline & Resources"
          >
            <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Outline</span>
            <ChevronLeft className={`w-3.5 h-3.5 transition-transform duration-200 ${rightPanelOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {/* Main Glass Workspace Frame — Exact match to Library & Timetable */}
      <div className="flex-1 flex gap-4 min-h-[620px] apple-liquid-panel rounded-3xl overflow-hidden p-4 relative z-10 shadow-2xl">
        {/* Document Column */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pr-1 space-y-3 custom-scrollbar">
          {/* Metadata & Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-white/10 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {/* Folder Selector Pill */}
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl apple-liquid-pill text-zinc-300 hover:text-white transition cursor-pointer">
                <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <select
                  value={activePage?.folderId || ""}
                  onChange={(e) => activePage && onMovePageToFolder(activePage.id, e.target.value || undefined)}
                  className="bg-transparent text-xs text-inherit outline-none cursor-pointer max-w-[130px] truncate py-0.5"
                >
                  <option value="" className="bg-zinc-900 text-white">No Folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id} className="bg-zinc-900 text-white">
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Course / Task Link Pill */}
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl apple-liquid-pill text-zinc-300 hover:text-white transition cursor-pointer">
                <Link2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <select
                  value={activePage?.linkedTaskId || ""}
                  onChange={(e) => activePage && onAssignNoteToTask(activePage.id, e.target.value || undefined)}
                  className="bg-transparent text-xs text-inherit outline-none cursor-pointer max-w-[130px] truncate py-0.5"
                >
                  <option value="" className="bg-zinc-900 text-white">No Course</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id} className="bg-zinc-900 text-white">
                      {t.course ? `[${t.course}] ` : ""}{t.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Templates Dropdown */}
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setTemplateMenuOpen(!templateMenuOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl apple-liquid-pill text-xs text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Templates</span>
                  <ChevronDown className={`w-3 h-3 text-zinc-400 transition-transform duration-200 ${templateMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {templateMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setTemplateMenuOpen(false)} />
                    <div className="absolute left-0 mt-2 w-72 rounded-2xl apple-liquid-panel shadow-2xl p-2 z-50 space-y-1 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-100">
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
                            className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition cursor-pointer flex items-start gap-2.5 group"
                          >
                            <div className="p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/30 text-indigo-400 shrink-0 mt-0.5">
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-white group-hover:text-indigo-400 transition">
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
                  onClick={() => setAiMenuOpen(!aiMenuOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl apple-liquid-pill text-xs text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>AI Study Tools</span>
                  <ChevronDown className={`w-3 h-3 text-zinc-400 transition-transform duration-200 ${aiMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {aiMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setAiMenuOpen(false)} />
                    <div className="absolute left-0 mt-2 w-72 rounded-2xl apple-liquid-panel shadow-2xl p-2 z-50 space-y-1 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          onSendChatMessage?.("Summarize the top key takeaways and core formulas from this lecture note.");
                          setAiMenuOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 shrink-0 mt-0.5">
                          <ListChecks className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white group-hover:text-emerald-400 transition">
                            Key Takeaways
                          </div>
                          <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                            Summarize core formulas & main concepts
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSendChatMessage?.("Generate an active recall quiz based on this note. Ask me question 1 first, and wait for my answer before moving on to the next question.");
                          setAiMenuOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-400 shrink-0 mt-0.5">
                          <HelpCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white group-hover:text-amber-400 transition">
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
                          onSendChatMessage?.("Explain the most complicated concept in this note using an everyday analogy (Feynman Technique).");
                          setAiMenuOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/30 text-indigo-400 shrink-0 mt-0.5">
                          <Lightbulb className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white group-hover:text-indigo-400 transition">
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
            </div>

            {/* Word count & Reading stats */}
            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400 select-none ml-auto">
              <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
              <span>·</span>
              <span>{readTime}</span>
            </div>
          </div>

          {/* Original Native Document & Editor Canvas (Restored for Full Functionality) */}
          <div className="w-full rounded-2xl bg-[var(--bg-surface)]/20 border border-[var(--border-color)]/70 p-2 sm:p-4 shadow-sm min-h-[650px] flex flex-col flex-1">
            {activePage && (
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

        {/* Collapsible Utility Sidebar (Outline & Attachments) */}
        {rightPanelOpen && (
          <aside className="w-72 shrink-0 flex flex-col border border-white/10 rounded-2xl apple-liquid-glass p-3 overflow-hidden shadow-xl animate-in slide-in-from-right duration-200">
            {/* Tabs */}
            <div className="flex items-center gap-1 pb-3 border-b border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab("outline")}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeTab === "outline"
                    ? "apple-liquid-glass-active text-white shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Outline
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("attachments")}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeTab === "attachments"
                    ? "apple-liquid-glass-active text-white shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Resources
              </button>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2 custom-scrollbar">
              {activeTab === "outline" ? (
                outline.length === 0 ? (
                  <div className="text-center py-10 px-4 text-xs text-zinc-400">
                    <Bookmark className="w-6 h-6 mx-auto mb-2 opacity-30 text-indigo-400" />
                    No headers found. Add headings (<code className="text-indigo-400 font-mono">#</code>, <code className="text-indigo-400 font-mono">##</code>) to populate your outline automatically.
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase px-2 font-bold">Table of Contents</span>
                    {outline.map((heading, i) => (
                      <div
                        key={i}
                        style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
                        className="py-1.5 pr-2 rounded-xl text-xs text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-default truncate"
                      >
                        <span className="text-indigo-400 mr-1.5 font-bold">•</span>
                        {heading.text}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase px-1 font-bold">Linked Academic Material</span>

                  {linkedTask ? (
                    <div className="p-3 rounded-2xl border border-indigo-400/30 bg-indigo-500/10 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{linkedTask.course || "Linked Task"}</span>
                      </div>
                      <p className="text-xs text-white">{linkedTask.title}</p>
                    </div>
                  ) : (
                    <div className="text-center py-6 px-2 text-xs text-zinc-400">
                      <Paperclip className="w-6 h-6 mx-auto mb-2 opacity-30 text-indigo-400" />
                      No linked assignment. Connect this document to a task using the selector above.
                    </div>
                  )}

                  <div className="p-3 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150">
          <div className="apple-liquid-panel rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-white">Version History</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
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
                    className="flex items-center justify-between p-3 rounded-2xl border border-white/5 apple-liquid-glass transition"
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
                      className="px-3 py-1 text-xs font-semibold rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 transition cursor-pointer active:scale-95 shadow-sm"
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
