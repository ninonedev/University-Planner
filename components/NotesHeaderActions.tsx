"use client";

import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { 
  ChevronRight, 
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
  availableSubjects?: string[];
  onCreatePage: () => void;
  onCreateFolder: () => void;
  onNoteCreated: (note: any) => void;
  onOpenPdfModal: () => void;
}

export default function NotesHeaderActions({
  onCreatePage,
  onCreateFolder,
  onNoteCreated,
  onOpenPdfModal,
}: NotesHeaderActionsProps) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [importHovered, setImportHovered] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentAccept, setCurrentAccept] = useState<string>("");
  const [mounted, setMounted] = useState(false);

  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [submenuPos, setSubmenuPos] = useState({ top: 0, left: 0 });

  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const importRowRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (
        !target.closest("[data-actions-menu]") &&
        actionsButtonRef.current &&
        !actionsButtonRef.current.contains(target)
      ) {
        setActionsOpen(false);
        setImportHovered(false);
      }
    }

    function handleScrollOrResize() {
      setActionsOpen(false);
      setImportHovered(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  const triggerPicker = (acceptTypes: string) => {
    setCurrentAccept(acceptTypes);
    setActionsOpen(false);
    setImportHovered(false);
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

  const toggleActions = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!actionsOpen && actionsButtonRef.current) {
      const rect = actionsButtonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 6,
        left: rect.right - 208, // 208px = w-52
      });
    }
    setActionsOpen((prev) => !prev);
    setImportHovered(false);
  };

  const handleMouseEnterImport = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    if (importRowRef.current) {
      const rect = importRowRef.current.getBoundingClientRect();
      setSubmenuPos({
        top: rect.top,
        left: rect.right + 6,
      });
    }
    setImportHovered(true);
  };

  const handleMouseLeaveImport = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setImportHovered(false);
    }, 150);
  };

  return (
    <div className="relative z-30 flex items-center justify-between px-2.5 py-1.5 border-b border-[var(--border-color)]/50 rounded-t-lg">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept={currentAccept}
      />

      {/* 1. Left: Subtle Section Title */}
      <span className="text-[11px] font-medium tracking-wider uppercase text-[var(--text-muted)] opacity-70">
        Folders
      </span>

      {/* 2. Right: Action Trigger Button */}
      <button
        ref={actionsButtonRef}
        type="button"
        onClick={toggleActions}
        disabled={isProcessing}
        className={`w-6 h-6 rounded-md transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer flex items-center justify-center border active:scale-90 disabled:opacity-50 ${
          actionsOpen
            ? "bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-main)] shadow-inner"
            : "border-transparent text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
        }`}
        title="Create note, folder, or import"
      >
        {isProcessing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
        ) : (
          <Plus
            className={`w-3.5 h-3.5 transition-transform duration-200 ease-in-out ${
              actionsOpen ? "rotate-45 text-rose-400 scale-110" : "rotate-0"
            }`}
          />
        )}
      </button>

      {/* 3. PORTAL MENUS: Rendered directly on document.body (Zero Clipping) */}
      {mounted && actionsOpen && createPortal(
        <>
          {/* Main Action Menu */}
          <div
            data-actions-menu="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              transformOrigin: "top left",
              zIndex: 99999,
            }}
            className="w-64 apple-liquid-panel motion-pop-origin border border-white/[0.08] rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.88)] p-2 space-y-1"
          >
            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreatePage();
              }}
              className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
            >
              <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white">New Note</div>
                <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                  Blank lecture page in workspace
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionsOpen(false);
                onCreateFolder();
              }}
              className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
            >
              <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                <FolderPlus className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white">New Folder</div>
                <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                  Group notes by course or module
                </p>
              </div>
            </button>

            <div className="border-t border-white/10 my-1 mx-1" />

            {/* Hover Trigger for Import File */}
            <div
              ref={importRowRef}
              onMouseEnter={handleMouseEnterImport}
              onMouseLeave={handleMouseLeaveImport}
              className={`w-full p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                importHovered ? "bg-white/[0.08]" : "hover:bg-white/[0.08]"
              }`}
            >
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                  <Upload className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">Import File</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                    Markdown, Word, CSV, HTML, or PDF
                  </p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white shrink-0" />
            </div>
          </div>

          {/* Submenu: Hover Flyout to the right */}
          {importHovered && (
            <div
              data-actions-menu="true"
              onMouseEnter={handleMouseEnterImport}
              onMouseLeave={handleMouseLeaveImport}
              style={{
                position: "fixed",
                top: `${submenuPos.top}px`,
                left: `${submenuPos.left}px`,
                transformOrigin: "top left",
                zIndex: 99999,
              }}
              className="w-60 apple-liquid-panel motion-pop-origin border border-white/[0.08] rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.88)] p-2 space-y-1"
            >
              <button
                type="button"
                onClick={() => triggerPicker(".md,.txt")}
                className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">Markdown / Text</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Import .md or .txt files</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => triggerPicker(".docx")}
                className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                  <FileType className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">Word Document</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Convert .docx into editable blocks</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => triggerPicker(".csv")}
                className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">CSV Spreadsheet</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Render .csv data as a note table</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => triggerPicker(".html,.htm")}
                className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                  <Code2 className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">HTML Document</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Import formatted .html pages</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActionsOpen(false);
                  setImportHovered(false);
                  onOpenPdfModal();
                }}
                className="w-full text-left p-2 rounded-xl hover:bg-white/[0.08] transition cursor-pointer flex items-start gap-2.5 group"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white transition shrink-0 mt-0.5">
                  <Presentation className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">PDF Slide Deck</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">Add slides to Course Library</p>
                </div>
              </button>
            </div>
          )}
        </>,
        document.body
      )}
    </div>
  );
}
