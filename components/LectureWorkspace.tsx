"use client";

import React, { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { BookOpen, Columns, FileText } from "lucide-react";
import PdfViewer from "./PdfViewer";

type LayoutMode = "notes-only" | "split" | "book-only";

export default function LectureWorkspace({ children, noteId }: { children: ReactNode; noteId?: string }) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("notes-only");
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("lecture_split_width");
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed >= 20 && parsed <= 80) return parsed;
      }
    }
    return 50;
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const notesContainerRef = useRef<HTMLDivElement>(null);
  const notesScrollTopRef = useRef<number>(0);

  useEffect(() => {
    const triggerRelayout = () => {
      if (notesContainerRef.current) {
        notesContainerRef.current.dispatchEvent(new Event("scroll"));
      }
      window.dispatchEvent(new Event("resize"));
    };
    const rafId = requestAnimationFrame(triggerRelayout);
    const timer = setTimeout(triggerRelayout, 60);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [layoutMode]);


  const isDraggingRef = useRef(false);

  // Reset scroll position only when switching to a different lecture note
  useEffect(() => {
    notesScrollTopRef.current = 0;
    if (notesContainerRef.current) {
      notesContainerRef.current.scrollTop = 0;
    }
  }, [noteId]);

  // Handle layout mode transitions smoothly without pushing into blank offset space
  useEffect(() => {
    if (layoutMode === "book-only" || !notesContainerRef.current) return;

    const el = notesContainerRef.current;

    // Trigger an immediate layout recalc for ProseMirror/BlockNote
    const pulseRelayout = () => {
      if (!el) return;
      // Clamp scroll position to new maximum scroll bounds
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (el.scrollTop > maxScroll) {
        el.scrollTop = maxScroll;
      }
      // Nudge scroll slightly to force ProseMirror repaint if blank
      el.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("resize"));
    };

    pulseRelayout();
    const raf = requestAnimationFrame(pulseRelayout);
    const timer = setTimeout(pulseRelayout, 60);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [layoutMode]);

  const handleModeChange = (newMode: LayoutMode) => {
    if (notesContainerRef.current && layoutMode !== "book-only") {
      notesScrollTopRef.current = notesContainerRef.current.scrollTop;
    }
    setLayoutMode(newMode);
  };

  const startDragging = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relativeX = moveEvent.clientX - rect.left;
      const percentage = (relativeX / rect.width) * 100;

      const clamped = Math.min(Math.max(percentage, 20), 80);
      setLeftWidthPercent(clamped);
    };

    const onMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      document.body.style.cursor = "default";
      document.body.style.userSelect = "auto";
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);

      setLeftWidthPercent((curr) => {
        try {
          localStorage.setItem("lecture_split_width", curr.toFixed(1));
        } catch {}
        return curr;
      });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  const resetSplitRatio = () => {
    setLeftWidthPercent(50);
    try {
      localStorage.setItem("lecture_split_width", "50");
    } catch {}
  };

  return (
    <div className="flex flex-col w-full h-full min-h-0 px-0 gap-2 select-none">
      {/* Top Segmented Workspace Mode Switcher */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center">
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/50 shadow-xs tracking-wide">
            {layoutMode === "notes-only" && "Notes View"}
            {layoutMode === "split" && "Split View"}
            {layoutMode === "book-only" && "Textbook Fullscreen"}
          </span>
        </div>

        <div className="flex items-center bg-black/5 dark:bg-white/5 p-0.5 rounded-lg border border-[var(--border-color)]">
          <button
            type="button"
            onClick={() => handleModeChange("notes-only")}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition ${
              layoutMode === "notes-only"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
            }`}
            title="Focus on Notes"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("split")}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition ${
              layoutMode === "split"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
            }`}
            title="Split Notes and Textbook"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("book-only")}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition ${
              layoutMode === "book-only"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
            }`}
            title="Focus on Textbook Slides"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Slides</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div ref={containerRef} className="flex flex-1 min-h-0 w-full overflow-hidden select-text gap-1">
        {/* Textbook Side */}
        {layoutMode !== "notes-only" && (
          <div
            style={{ width: layoutMode === "book-only" ? "100%" : `${leftWidthPercent}%` }}
            className="h-full flex flex-col min-w-[240px] overflow-hidden rounded-xl border border-[var(--border-color)] bg-stone-50 dark:bg-stone-900/60"
          >
            <PdfViewer noteId={noteId} onClose={() => handleModeChange("notes-only")} />
          </div>
        )}

        {/* Resizer Handle */}
        {layoutMode === "split" && (
          <div
            onMouseDown={startDragging}
            onDoubleClick={resetSplitRatio}
            title="Drag to resize, double click to reset 50/50"
            className="group relative flex items-center justify-center w-3 cursor-col-resize z-10 mx-0.5 hover:bg-amber-500/10 active:bg-amber-500/20 rounded-md transition"
          >
            <div className="w-1 h-10 rounded-full bg-stone-300 dark:bg-stone-700 group-hover:bg-amber-500 group-hover:h-16 group-active:bg-amber-500 transition-all duration-150" />
          </div>
        )}

        {/* Notes Side */}
        <div
          ref={notesContainerRef}
          onScroll={(e) => {
            notesScrollTopRef.current = e.currentTarget.scrollTop;
          }}
          style={{
            display: layoutMode === "book-only" ? "none" : undefined,
          }}
          className={`flex-1 h-full min-h-0 min-w-[280px] overflow-y-auto flex flex-col ${
            layoutMode === "split"
              ? "rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]"
              : "border-none bg-transparent items-center"
          }`}
        >
          <div className={layoutMode === "notes-only" ? "w-full max-w-4xl py-6 px-4 sm:px-8" : "w-full h-full flex flex-col"}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
