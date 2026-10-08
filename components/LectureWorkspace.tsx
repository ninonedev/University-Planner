"use client";

import { useState, useRef, ReactNode, useEffect } from "react";
import { BookOpen, BookMinus, Minimize2 } from "lucide-react";
import PdfViewer from "./PdfViewer";

export default function LectureWorkspace({ children, noteId }: { children: ReactNode; noteId?: string }) {
  const [layoutMode, setLayoutMode] = useState<"split" | "book-only" | "notes-only">("notes-only");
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
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return (
    <div className="flex flex-col w-full h-[calc(100vh-50px)] px-1 gap-1.5">
      <div className="flex items-center justify-end px-1 gap-1.5">
        <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-xl border border-[var(--border-color)]">
          <button
            type="button"
            onClick={() => setLayoutMode(layoutMode === "book-only" ? "split" : "book-only")}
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

          {layoutMode !== "split" && (
            <button
              type="button"
              onClick={() => setLayoutMode("split")}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 transition"
            >
              <Minimize2 className="w-3.5 h-3.5 text-amber-500" />
              <span>Split View</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setLayoutMode(layoutMode === "notes-only" ? "split" : "notes-only")}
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

      <div className="flex flex-1 w-full overflow-hidden gap-2">
        {layoutMode !== "notes-only" && (
          <div
            style={{ width: layoutMode === "book-only" ? "100%" : `${leftWidthPercent}%` }}
            className="h-full flex flex-col"
          >
            <PdfViewer noteId={noteId} onClose={() => setLayoutMode("notes-only")} />
          </div>
        )}

        {layoutMode === "split" && (
          <div
            onMouseDown={startDragging}
            className="w-2 hover:w-2.5 cursor-col-resize flex items-center justify-center transition-all bg-black/5 dark:bg-white/5 hover:bg-amber-500/40 rounded-full my-4"
          >
            <div className="w-0.5 h-10 bg-stone-400/50 rounded-full" />
          </div>
        )}

        {layoutMode !== "book-only" && (
          <div className="flex-1 h-full overflow-y-auto">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
