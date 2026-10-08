"use client";

import { useState, useRef, ReactNode } from "react";
import { BookOpen, BookMinus } from "lucide-react";
import PdfViewer from "./PdfViewer";

interface LectureWorkspaceProps {
  children: ReactNode; // Note Editor
}

export default function LectureWorkspace({ children }: LectureWorkspaceProps) {
  const [showBook, setShowBook] = useState(true);
  const [leftWidthPercent, setLeftWidthPercent] = useState(48); // default 48% book, 52% notes
  const isDraggingRef = useRef(false);

  const startDragging = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const newWidthPercent = (moveEvent.clientX / window.innerWidth) * 100;
      if (newWidthPercent > 20 && newWidthPercent < 75) {
        setLeftWidthPercent(newWidthPercent);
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
    <div className="flex flex-col w-full h-[calc(100vh-60px)] gap-2">
      {/* Mode header toggle */}
      <div className="flex justify-end px-2">
        <button
          onClick={() => setShowBook(!showBook)}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-amber-500 transition-colors shadow-xs"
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

      {/* Split layout */}
      <div className="flex flex-1 w-full overflow-hidden gap-1">
        {showBook && (
          <>
            <div style={{ width: `${leftWidthPercent}%` }} className="h-full">
              <PdfViewer onClose={() => setShowBook(false)} />
            </div>

            {/* Draggable divider */}
            <div
              onMouseDown={startDragging}
              className="w-1.5 hover:w-2 hover:bg-amber-500/50 cursor-col-resize flex items-center justify-center transition-all bg-transparent group rounded-full"
            >
              <div className="w-1 h-6 bg-stone-400/40 rounded-full group-hover:bg-amber-500" />
            </div>
          </>
        )}

        {/* Note Editor Pane */}
        <div className="flex-1 h-full overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
