"use client";

import { useState, useRef, ReactNode } from "react";
import { BookOpen, BookMinus, FileText, Minimize2 } from "lucide-react";
import PdfViewer from "./PdfViewer";

export default function LectureWorkspace({ children }: { children: ReactNode }) {
  // layoutMode: "split" | "book-only" | "notes-only"
  const [layoutMode, setLayoutMode] = useState<"split" | "book-only" | "notes-only">("split");
  const [leftWidthPercent, setLeftWidthPercent] = useState(52);
  const isDraggingRef = useRef(false);

  const startDragging = () => {
    isDraggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const newWidth = (moveEvent.clientX / window.innerWidth) * 100;
      if (newWidth > 15 && newWidth < 85) {
        setLeftWidthPercent(newWidth);
      }
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = "default";
      document.body.style.userSelect = "auto";
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      // Trigger a resize event so PDF recalculates fit-to-width
      window.dispatchEvent(new Event("resize"));
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const setMode = (mode: "split" | "book-only" | "notes-only") => {
    setLayoutMode(mode);
    setTimeout(() => {
      window.dispatchEvent(new Event("resize"));
    }, 50);
  };

  return (
    <div className="flex flex-col w-full h-[calc(100vh-50px)] px-1 gap-1.5">
      {/* Top action bar with quick view switches */}
      <div className="flex items-center justify-end px-1 gap-1.5">
        <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-xl border border-[var(--border-color)]">
          {/* Presentation only */}
          <button
            type="button"
            onClick={() => setMode(layoutMode === "book-only" ? "split" : "book-only")}
            title="Focus Slides (Hide Notes)"
            className={
              "flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition " +
              (layoutMode === "book-only"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white")
            }
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{layoutMode === "book-only" ? "Exit Fullscreen Slides" : "Hide Notes"}</span>
          </button>

          {/* Split View */}
          {layoutMode !== "split" && (
            <button
              type="button"
              onClick={() => setMode("split")}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 transition"
            >
              <Minimize2 className="w-3.5 h-3.5 text-amber-500" />
              <span>Split View</span>
            </button>
          )}

          {/* Notes only */}
          <button
            type="button"
            onClick={() => setMode(layoutMode === "notes-only" ? "split" : "notes-only")}
            title="Focus Notes (Hide Textbook)"
            className={
              "flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition " +
              (layoutMode === "notes-only"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white")
            }
          >
            <BookMinus className="w-3.5 h-3.5 text-amber-500" />
            <span>{layoutMode === "notes-only" ? "Show Textbook" : "Hide Textbook"}</span>
          </button>
        </div>
      </div>

      {/* Dynamic Workspace Layout */}
      <div className="flex flex-1 w-full overflow-hidden gap-2">
        {/* Textbook / Slides Viewport */}
        {layoutMode !== "notes-only" && (
          <div
            style={{ width: layoutMode === "book-only" ? "100%" : `${leftWidthPercent}%` }}
            className="h-full flex flex-col transition-all duration-150"
          >
            <PdfViewer onClose={() => setMode("notes-only")} />
          </div>
        )}

        {/* Resizable handle only visible during split mode */}
        {layoutMode === "split" && (
          <div
            onMouseDown={startDragging}
            className="w-2 hover:w-2.5 cursor-col-resize flex items-center justify-center transition-all bg-black/5 dark:bg-white/5 hover:bg-amber-500/40 rounded-full my-4"
          >
            <div className="w-0.5 h-10 bg-stone-400/50 rounded-full" />
          </div>
        )}

        {/* Notes Viewport */}
        {layoutMode !== "book-only" && (
          <div className="flex-1 h-full overflow-y-auto">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
