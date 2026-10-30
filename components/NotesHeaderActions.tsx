"use client";

import { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { ChevronDown, Check, Plus, FileText, FolderPlus, Upload, FileUp } from "lucide-react";

interface NotesHeaderActionsProps {
  availableSubjects: string[];
  onCreatePage: () => void;
  onCreateFolder: () => void;
  onNoteCreated: (note: any) => void;
  onOpenPdfModal: () => void;
}

export default function NotesHeaderActions({
  availableSubjects,
  onCreatePage,
  onCreateFolder,
  onNoteCreated,
  onOpenPdfModal,
}: NotesHeaderActionsProps) {
  const { activeSubjectFocus, setSubjectFocus } = useWorkspace();
  const [filterOpen, setFilterOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isFiltered = Boolean(activeSubjectFocus && activeSubjectFocus.toLowerCase() !== "all");
  const displayTitle = isFiltered ? activeSubjectFocus : "All Notes";

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const title = file.name.replace(/\.[^/.]+$/, "");
      onNoteCreated({
        id: `page_${Date.now()}`,
        title,
        markdown: content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setActionsOpen(false);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="flex items-center justify-between px-1.5 pt-1 pb-0.5 border-b border-[var(--border-color)]">
      {/* 1. Left: Dropdown Title (Linear / Raycast style) */}
      <div className="relative min-w-0" ref={filterRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFilterOpen((prev) => !prev);
            setActionsOpen(false);
          }}
          className={`flex items-center gap-1 py-0.5 px-1 rounded transition text-xs font-semibold cursor-pointer max-w-[140px] truncate ${
            isFiltered
              ? "text-amber-400 hover:bg-amber-500/10"
              : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
          }`}
          title="Switch view or course focus"
        >
          <span className="truncate">{displayTitle}</span>
          <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${filterOpen ? "rotate-180" : ""} ${isFiltered ? "text-amber-400" : "text-[#777]"}`} />
        </button>

        {filterOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 top-full mt-1.5 w-52 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg shadow-2xl p-1 z-50 animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="flex items-center justify-between px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-color)] pb-1 mb-1">
              <span>View Course</span>
              {isFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectFocus("all");
                    setFilterOpen(false);
                  }}
                  className="text-amber-400 hover:underline cursor-pointer lowercase font-sans text-[10px]"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto space-y-0.5 scrollbar-thin text-xs">
              <button
                type="button"
                onClick={() => {
                  setSubjectFocus("all");
                  setFilterOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs text-left transition cursor-pointer ${
                  !isFiltered
                    ? "bg-amber-500/15 text-amber-400 font-medium"
                    : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <span>All Notes</span>
                {!isFiltered && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
              </button>

              {availableSubjects.map((subject) => {
                const selected = activeSubjectFocus.toLowerCase() === subject.toLowerCase();
                return (
                  <button
                    key={subject}
                    type="button"
                    onClick={() => {
                      setSubjectFocus(selected ? "all" : subject);
                      setFilterOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs text-left transition cursor-pointer truncate ${
                      selected
                        ? "bg-amber-500/15 text-amber-400 font-medium"
                        : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    <span className="truncate">{subject}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Right: Single Unified "+" Action Menu */}
      <div className="relative" ref={actionsRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActionsOpen((prev) => !prev);
            setFilterOpen(false);
          }}
          className="p-1 rounded text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-center justify-center"
          title="New Note, Folder or Import"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        {actionsOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-full mt-1.5 w-44 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg shadow-2xl p-1 z-50 text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
          >
            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreatePage();
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>New Note</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreateFolder();
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
            >
              <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
              <span>New Folder</span>
            </button>

            <div className="border-t border-[var(--border-color)] my-1" />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Import Markdown</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onOpenPdfModal();
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left"
            >
              <FileUp className="w-3.5 h-3.5 text-rose-400" />
              <span>Import PDF</span>
            </button>
          </div>
        )}

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".md,.txt"
          className="hidden"
        />
      </div>
    </div>
  );
}
