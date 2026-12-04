"use client";

import React, { useState, useRef, useEffect } from "react";
import { parseFileToNote } from "@/lib/importers";
import { saveNoteFile } from "@/lib/storage";

interface PageDoc {
  id: string;
  title: string;
  jsonContent: string;
  markdown: string;
  folderId?: string;
  color?: string;
  linkedTaskId?: string;
}

interface NotesImportDropdownProps {
  onNoteCreated: (note: PageDoc) => void;
  onOpenPdfModal?: () => void;
}

export default function NotesImportDropdown({
  onNoteCreated,
  onOpenPdfModal,
}: NotesImportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleDropdownEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleDropdownEscape, true);
    return () => window.removeEventListener("keydown", handleDropdownEscape, true);
  }, [isOpen]);
  const [isProcessing, setIsProcessing] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentAccept, setCurrentAccept] = useState<string>("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const triggerPicker = (acceptTypes: string) => {
    setCurrentAccept(acceptTypes);
    setIsOpen(false);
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

    // Direct PDF files to existing PDF workflow if applicable
    if (file.name.toLowerCase().endsWith(".pdf") && onOpenPdfModal) {
      onOpenPdfModal();
      return;
    }

    try {
      setIsProcessing(true);
      const parsed = await parseFileToNote(file);

      const newPage: PageDoc = {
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

  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept={currentAccept}
      />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        disabled={isProcessing}
        className="text-[#888] hover:text-[var(--text-main)] px-1 py-0.5 rounded text-[10px] leading-none h-[18px] inline-flex items-center justify-center hover:bg-[var(--bg-surface-hover)] transition cursor-pointer font-medium"
        title="Import document into notes"
      >
        {isProcessing ? "Importing..." : "Import"}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-44 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl py-1 z-50 text-xs backdrop-blur-md">
          <button
            type="button"
            onClick={() => triggerPicker(".md,.txt")}
            className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
          >
            Markdown / Plain Text
          </button>
          <button
            type="button"
            onClick={() => triggerPicker(".docx")}
            className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
          >
            Word Document (.docx)
          </button>
          <button
            type="button"
            onClick={() => triggerPicker(".csv")}
            className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
          >
            CSV Spreadsheet
          </button>
          <button
            type="button"
            onClick={() => triggerPicker(".html,.htm")}
            className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
          >
            HTML Document
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              if (onOpenPdfModal) onOpenPdfModal();
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] transition"
          >
            PDF Slide Deck
          </button>
        </div>
      )}
    </div>
  );
}
