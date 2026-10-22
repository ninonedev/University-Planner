import React, { useState } from "react";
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
  handleUpdatePageTitle: (title: string) => void;
  handleSendChatMessage: (msg: string) => void;
  loaded: boolean;
  editorRef: React.RefObject<EditorHandle | null>;
  handleDocChange: (docJson: string, markdown: string) => void;
}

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
  handleUpdatePageTitle,
  handleSendChatMessage,
  loaded,
  editorRef,
  handleDocChange,
}: NotesViewProps) {
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [vaultSnapshots, setVaultSnapshots] = useState<Array<{ timestamp: string; title: string; markdown: string; jsonContent: string }>>([]);

  const openHistory = () => {
    if (!activePage) return;
    try {
      const vault = JSON.parse(localStorage.getItem("uni_planner_backup_vault") || "{}");
      const list = vault[activePage.id] || [];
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

  return (
    <div className="flex flex-col h-full w-full min-h-0 overflow-hidden space-y-3">
      <header className="flex flex-wrap justify-between items-center gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-[#888]">DOCUMENT</span>

          {/* Move to Folder Dropdown */}
          <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] px-2.5 py-1 rounded-lg text-xs text-[var(--text-main)] shadow-sm">
            <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="text-[11px] text-[#777]">Folder:</span>
            <select
              value={activePage?.folderId || ""}
              onChange={(e) => activePage && handleMovePageToFolder(activePage.id, e.target.value || undefined)}
              className="bg-transparent text-[var(--text-main)] text-xs outline-none cursor-pointer max-w-[130px] truncate"
            >
              <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">
                Root (No Folder)
              </option>
              {folders.map((f) => (
                <option key={f.id} value={f.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Change Note Color Button */}
          <button
            onClick={(e) => { e.stopPropagation(); if (activePage) setColorPickerTarget({ id: activePage.id, type: "page" }); }}
            className="flex items-center gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] px-2.5 py-1 rounded-lg text-xs text-[var(--text-main)] transition cursor-pointer shadow-sm"
            title="Change Note Color" data-color-picker-trigger="true"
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
              <option value="" className="bg-[var(--bg-card)] text-[var(--text-main)]">
                None (Unlinked)
              </option>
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
            onClick={() => handleGenerateFlashcardsFromNote()}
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

          <button
            onClick={openHistory}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs text-[var(--text-main)] transition cursor-pointer shadow-sm"
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            <span>History</span>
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

      <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[var(--border-color)] shrink-0">
        <button
          onClick={() => handleSendChatMessage("Summarize the top key takeaways and core formulas from this lecture note.")}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-main)] font-medium transition cursor-pointer shadow-sm"
        >
          <ListChecks className="w-3.5 h-3.5 text-emerald-400" />
          <span>Key Takeaways</span>
        </button>
        <button
          type="button"
          onClick={() => handleSendChatMessage("Generate an active recall quiz based on this note. Ask me question 1 first, and wait for my answer before moving on to the next question.")}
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
          <span>Explain Like I&apos;m 5</span>
        </button>
      </div>

      <div className="w-full flex flex-col" style={{ height: "calc(100vh - 170px)", maxHeight: "calc(100vh - 170px)" }}>
        {loaded && activePage && (
          <LectureWorkspace key={activePage?.id} noteId={activePage?.id}>
            <div className="w-full min-h-full px-2 sm:px-6 py-4 pb-40">
              <div className="w-full max-w-4xl mx-auto">
                <BlockNoteEditor
                  ref={editorRef}
                  key={activePage.id}
                  initialContentJson={activePage.jsonContent || undefined}
                  initialMarkdown={activePage.markdown || undefined}
                  onChangeDoc={handleDocChange}
                />
              </div>
            </div>
          </LectureWorkspace>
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
