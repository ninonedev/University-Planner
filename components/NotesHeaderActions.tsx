"use client";

import React, { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { 
  ChevronDown, 
  ChevronRight, 
  Check, 
  Plus, 
  FileText, 
  FolderPlus, 
  Upload, 
  FileSpreadsheet, 
  FileType, 
  Code2, 
  Presentation,
  Loader2
} from "lucide-react";
import { parseFileToNote } from "@/lib/importers";
import { saveNoteFile } from "@/lib/storage";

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
  const [importSubmenuOpen, setImportSubmenuOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentAccept, setCurrentAccept] = useState<string>("");

  const filterRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importHoverTimer = useRef<NodeJS.Timeout | null>(null);
  const importOpenTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
        setImportSubmenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isFiltered = Boolean(activeSubjectFocus && activeSubjectFocus.toLowerCase() !== "all");
  const displayTitle = isFiltered ? activeSubjectFocus : "All Notes";

  const triggerPicker = (acceptTypes: string) => {
    setCurrentAccept(acceptTypes);
    setActionsOpen(false);
    setImportSubmenuOpen(false);
    setTimeout(() => {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
        fileInputRef.current.accept = acceptTypes;
        fileInputRef.current.click();
      }
    }, 50);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith(".pdf")) {
      onOpenPdfModal();
      return;
    }

    try {
      setIsProcessing(true);
      const parsed = await parseFileToNote(file);

      const newPage = {
        id: parsed.id,
        title: parsed.title,
        markdown: parsed.markdown,
        jsonContent: parsed.jsonContent,
      };

      await saveNoteFile(newPage.id, newPage.title, newPage.markdown, newPage.jsonContent);
      onNoteCreated(newPage);
    } catch (err) {
      console.error("Failed to import note:", err);
      alert("Failed to parse file into note.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportMouseEnter = () => {
    if (importHoverTimer.current) clearTimeout(importHoverTimer.current);
    setImportSubmenuOpen(true);
  };

  const handleImportMouseLeave = () => {
    if (importHoverTimer.current) clearTimeout(importHoverTimer.current);
    // brief debounce before closing in case cursor moves slightly
    importHoverTimer.current = setTimeout(() => {
      setImportSubmenuOpen(false);
    }, 600);
  };

  return (
    <div className="flex items-center justify-between px-1.5 pt-1 pb-0.5 border-b border-[var(--border-color)]">
      {/* Hidden File Picker */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept={currentAccept}
      />

      {/* 1. Left: Dropdown Title */}
      <div className="relative min-w-0" ref={filterRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFilterOpen((prev) => !prev);
            setActionsOpen(false);
            setImportSubmenuOpen(false);
          }}
          className={`flex items-center gap-1 py-0.5 px-1 rounded transition text-xs font-semibold cursor-pointer max-w-[140px] truncate ${
            isFiltered
              ? "text-amber-400 hover:bg-amber-500/10"
              : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
          }`}
          title="Switch course focus"
        >
          <span className="truncate">{displayTitle}</span>
          <ChevronDown
            className={`w-3 h-3 shrink-0 transition-transform ${
              filterOpen ? "rotate-180" : ""
            } ${isFiltered ? "text-amber-400" : "text-[#777]"}`}
          />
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

      {/* 2. Right: Action Menu */}
      <div className="relative" ref={actionsRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActionsOpen((prev) => !prev);
            setFilterOpen(false);
            setImportSubmenuOpen(false);
          }}
          disabled={isProcessing}
          className="p-1 rounded text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer flex items-center justify-center disabled:opacity-50"
          title="Create or import"
        >
          {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" /> : <Plus className="w-3.5 h-3.5" />}
        </button>

        {actionsOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-full mt-1.5 w-48 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg shadow-2xl p-1 z-50 text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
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

            {/* Hover + Click Wrapper for Import File */}
            <div
              onMouseEnter={handleImportMouseEnter}
              onMouseLeave={handleImportMouseLeave}
              className="relative"
            >
              <button
                type="button"
                onClick={() => {
                  if (importOpenTimer.current) clearTimeout(importOpenTimer.current);
                  if (importHoverTimer.current) clearTimeout(importHoverTimer.current);
                  setImportSubmenuOpen((prev) => !prev);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded transition cursor-pointer text-left ${
                  importSubmenuOpen
                    ? "bg-[var(--bg-surface-hover)] text-[var(--text-main)]"
                    : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Import File</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 text-[#777] transition-transform ${importSubmenuOpen ? "rotate-90" : ""}`} />
              </button>

              {/* Submenu options */}
              {importSubmenuOpen && (
                <div className="pl-2 pr-1 py-1 space-y-0.5 border-l border-[var(--border-color)] ml-2 mt-0.5 bg-[var(--bg-surface)]/40 rounded-r-md">
                  <button
                    type="button"
                    onClick={() => triggerPicker(".md,.txt")}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileText className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate">Markdown / Plain Text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".docx")}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileType className="w-3 h-3 text-blue-400 shrink-0" />
                    <span className="truncate">Word (.docx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".csv")}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">CSV Spreadsheet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".html,.htm")}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <Code2 className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">HTML Document</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      setImportSubmenuOpen(false);
                      onOpenPdfModal();
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <Presentation className="w-3 h-3 text-rose-400 shrink-0" />
                    <span className="truncate">PDF Slide Deck</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
