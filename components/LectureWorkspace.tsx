"use client";

import { useGlidingIndicator } from "@/lib/motion";

import React, { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { BookOpen, Columns, FileText } from "lucide-react";
import PdfViewer from "./PdfViewer";

type LayoutMode = "notes-only" | "split" | "book-only";

export default function LectureWorkspace({ children, noteId }: { children: ReactNode; noteId?: string }) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("notes-only");
  const {
    containerRef: layoutModeDockRef,
    setItemRef: setLayoutModeItemRef,
    rect: layoutModePillRect,
  } = useGlidingIndicator<"notes-only" | "split" | "book-only">(layoutMode, []);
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
      if (layoutMode === "book-only") {
        window.dispatchEvent(new CustomEvent("pdf-auto-fit"));
      }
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

  useEffect(() => {
    const handleOpenSplitBook = (e: Event) => {
      const detail = (e as CustomEvent<{ bookId?: string }>).detail;
      if (detail?.bookId) {
        try {
          localStorage.setItem("uni_planner_active_book_id", detail.bookId);
        } catch {}
      }
      setLayoutMode("split");
      setTimeout(() => {
        if (detail?.bookId) {
          window.dispatchEvent(new CustomEvent("uni_planner_open_book", { detail: { bookId: detail.bookId } }));
        }
      }, 80);
    };
    window.addEventListener("uni_planner_open_split_book", handleOpenSplitBook);
    return () => window.removeEventListener("uni_planner_open_split_book", handleOpenSplitBook);
  }, []);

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
          <span className="text-xs font-medium text-zinc-400 tracking-wide pl-1">
            {layoutMode === "notes-only" && "Notes View"}
            {layoutMode === "split" && "Split View"}
            {layoutMode === "book-only" && "Slides View"}
          </span>
        </div>

        <div
          ref={layoutModeDockRef as React.RefObject<HTMLDivElement>}
          className="apple-liquid-glass relative flex items-center p-1 rounded-2xl"
        >
          {layoutModePillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${layoutModePillRect.left}px, ${layoutModePillRect.top}px, 0)`,
                width: `${layoutModePillRect.width}px`,
                height: `${layoutModePillRect.height}px`,
                transition:
                  "transform 210ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-[11px] apple-liquid-glass-active shadow-lg z-0 will-change-transform"
            />
          )}
          <button
            ref={setLayoutModeItemRef("notes-only")}
            type="button"
            onClick={() => handleModeChange("notes-only")}
            className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[11px] transition-colors duration-150 cursor-pointer active:scale-[0.98] ${
              layoutMode === "notes-only" ? "text-white" : "text-zinc-400 hover:text-white"
            }`}
            title="Focus on Notes"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notes</span>
          </button>

          <button
            ref={setLayoutModeItemRef("split")}
            type="button"
            onClick={() => handleModeChange("split")}
            className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[11px] transition-colors duration-150 cursor-pointer active:scale-[0.98] ${
              layoutMode === "split" ? "text-white" : "text-zinc-400 hover:text-white"
            }`}
            title="Split Notes and Textbook"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            ref={setLayoutModeItemRef("book-only")}
            type="button"
            onClick={() => handleModeChange("book-only")}
            className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[11px] transition-colors duration-150 cursor-pointer active:scale-[0.98] ${
              layoutMode === "book-only" ? "text-white" : "text-zinc-400 hover:text-white"
            }`}
            title="Focus on Textbook Slides"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Slides</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div ref={containerRef} className={`flex flex-1 min-h-0 w-full select-text gap-1 ${layoutMode === "notes-only" ? "overflow-visible" : "overflow-hidden"}`}>
        {/* Textbook Side */}
        {layoutMode !== "notes-only" && (
          <div
            style={{ width: layoutMode === "book-only" ? "100%" : `${leftWidthPercent}%` }}
            className="h-full flex flex-col min-w-[240px] overflow-hidden rounded-xl border border-white/10 apple-liquid-panel shadow-lg"
          >
            <PdfViewer key={noteId || "default"} noteId={noteId} onClose={() => handleModeChange("notes-only")} />
          </div>
        )}

        {/* Resizer Handle */}
        {layoutMode === "split" && (
          <div
            onMouseDown={startDragging}
            onDoubleClick={resetSplitRatio}
            title="Drag to resize, double click to reset 50/50"
            className="group relative flex items-center justify-center w-3 cursor-col-resize z-10 mx-0.5 hover:bg-white/[0.08] active:bg-white/[0.12] rounded-xl transition"
          >
            <div className="w-1 h-10 rounded-full bg-white/20 group-hover:bg-sky-400 group-hover:h-16 group-active:bg-sky-300 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150" />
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
          className={`flex-1 h-full min-h-0 min-w-[280px] ${
            layoutMode === "split"
              ? "overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0b0c10] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_20px_44px_-12px_rgba(0,0,0,0.85)]"
              : "overflow-visible border-none bg-transparent"
          }`}
        >
          <div className="w-full min-h-full flex flex-col">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
