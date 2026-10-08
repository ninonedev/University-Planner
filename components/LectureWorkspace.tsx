"use client";

import { useState, useRef, ReactNode } from "react";
import { BookOpen, BookMinus } from "lucide-react";
import PdfViewer from "./PdfViewer";

export default function LectureWorkspace({ children }: { children: ReactNode }) {
  const [showBook, setShowBook] = useState(true);
  const [leftWidthPercent, setLeftWidthPercent] = useState(52); // Balanced default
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
      {/* Top action bar */}
      <div className="flex justify-end px-1">
        <button
          type="button"
          onClick={() => setShowBook(!showBook)}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-amber-500 transition shadow-xs"
        >
          {showBook ? (
            <>
              <BookMinus className="w-3.5 h-3.5 text-amber-500" />
              <span>Hide Textbook</span>
            </>
          ) : (
            <>
              <BookOpen className="w-3.5 h-3.5 text-amber-500" />
              <span>Split View (Open Textbook)</span>
            </>
          )}
        </button>
      </div>

      {/* Edge-to-edge dual viewport */}
      <div className="flex flex-1 w-full overflow-hidden gap-2">
        {showBook && (
          <>
            <div style={{ width: `${leftWidthPercent}%` }} className="h-full flex flex-col min-w-[280px]">
              <PdfViewer onClose={() => setShowBook(false)} />
            </div>

            {/* Draggable divider handle */}
            <div
              onMouseDown={startDragging}
              className="w-2 hover:w-2.5 cursor-col-resize flex items-center justify-center transition-all bg-black/5 dark:bg-white/5 hover:bg-amber-500/40 rounded-full my-4"
            >
              <div className="w-0.5 h-10 bg-stone-400/50 rounded-full" />
            </div>
          </>
        )}

        {/* Note editor viewport */}
        <div className="flex-1 h-full overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
