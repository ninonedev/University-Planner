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
    importOpenTimer.current = setTimeout(() => {
      setImportSubmenuOpen(true);
    }, 250);
  };

  const handleImportMouseLeave = () => {
    if (importOpenTimer.current) clearTimeout(importOpenTimer.current);
    importHoverTimer.current = setTimeout(() => {
      setImportSubmenuOpen(false);
    }, 150);
  };

  return (
    <div className="relative z-30 flex items-center justify-between px-2 py-1.5 border-b border-[var(--border-color)]/70 rounded-t-lg">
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
          className={`group flex items-center gap-1.5 py-1 px-2 rounded-md transition-all duration-150 text-xs font-medium cursor-pointer max-w-[150px] border active:scale-[0.98] ${
            isFiltered
              ? "bg-amber-500/10 border-amber-500/25 text-amber-300 shadow-sm shadow-amber-500/5 hover:bg-amber-500/15"
              : "bg-[var(--bg-surface)]/60 hover:bg-[var(--bg-surface-hover)] border-[var(--border-color)]/50 text-[var(--text-main)] shadow-xs"
          }`}
          title="Switch view or course focus"
        >
          <span className="truncate">{displayTitle}</span>
          <ChevronDown
            className={`w-3 h-3 shrink-0 transition-transform duration-200 ease-out ${
              filterOpen ? "rotate-180" : ""
            } ${isFiltered ? "text-amber-400" : "text-[#777] group-hover:text-[var(--text-main)]"}`}
          />
        </button>

        {filterOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 top-full mt-1.5 w-52 bg-[#18181b] backdrop-blur-xl border border-[var(--border-color)] rounded-xl shadow-2xl ring-1 ring-black/20 p-1 z-50 animate-in fade-in zoom-in-95 duration-150 max-h-56 overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-center justify-between px-2.5 py-1.5 text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-color)]/60 pb-1 mb-1">
              <span>Filter Course</span>
              {isFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectFocus("all");
                    setFilterOpen(false);
                  }}
                  className="text-amber-400 hover:text-amber-300 hover:underline cursor-pointer lowercase font-sans text-[10px]"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSubjectFocus("all");
                  setFilterOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition cursor-pointer ${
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
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition cursor-pointer truncate ${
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

      {/* 2. Right: Action Trigger with smooth rotation */}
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
          className={`w-6 h-6 rounded-md transition-all duration-200 cursor-pointer flex items-center justify-center border active:scale-90 disabled:opacity-50 ${
            actionsOpen
              ? "bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-main)] shadow-inner"
              : "border-transparent text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
          }`}
          title="Create note, folder, or import"
        >
          {isProcessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
          ) : (
            <Plus
              className={`w-3.5 h-3.5 transition-transform duration-200 ease-in-out ${
                actionsOpen ? "rotate-45 text-rose-400 scale-110" : "rotate-0"
              }`}
            />
          )}
        </button>

        {actionsOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-full mt-1.5 w-56 max-h-[300px] overflow-y-auto custom-scrollbar bg-[#18181b] backdrop-blur-xl border border-[var(--border-color)] rounded-xl shadow-2xl ring-1 ring-black/30 p-1.5 z-50 text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-150"
          >
            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreatePage();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left font-medium"
            >
              <div className="w-5 h-5 rounded-md bg-indigo-500/10 flex items-center justify-center shrink-0">
                <FileText className="w-3 h-3 text-indigo-400" />
              </div>
              <span>New Note</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreateFolder();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer text-left font-medium"
            >
              <div className="w-5 h-5 rounded-md bg-amber-500/10 flex items-center justify-center shrink-0">
                <FolderPlus className="w-3 h-3 text-amber-400" />
              </div>
              <span>New Folder</span>
            </button>

            <div className="border-t border-[var(--border-color)]/60 my-1 mx-1" />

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
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition cursor-pointer text-left font-medium ${
                  importSubmenuOpen
                    ? "bg-[var(--bg-surface-hover)] text-[var(--text-main)]"
                    : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <Upload className="w-3 h-3 text-emerald-400" />
                  </div>
                  <span>Import File</span>
                </div>
                <ChevronRight
                  className={`w-3.5 h-3.5 text-[#777] transition-transform duration-200 ${
                    importSubmenuOpen ? "rotate-90" : ""
                  }`}
                />
              </button>

              {/* Submenu Options - all 5 options guaranteed scrollable and visible */}
              {importSubmenuOpen && (
                <div className="pl-2 pr-1 py-1 space-y-0.5 border-l-2 border-emerald-500/30 ml-3.5 mt-1 bg-[var(--bg-surface)]/70 rounded-r-lg">
                  <button
                    type="button"
                    onClick={() => triggerPicker(".md,.txt")}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileText className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate">Markdown / Text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".docx")}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileType className="w-3 h-3 text-blue-400 shrink-0" />
                    <span className="truncate">Word (.docx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".csv")}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">CSV Spreadsheet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerPicker(".html,.htm")}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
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
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition text-left cursor-pointer"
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
