"use client";

import { useState, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { X, Filter } from "lucide-react";

interface SubjectFilterBarProps {
  availableSubjects: string[];
}

export default function SubjectFilterBar({ availableSubjects }: SubjectFilterBarProps) {
  const { activeSubjectFocus, setSubjectFocus } = useWorkspace();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || availableSubjects.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[var(--border-color)] bg-[var(--bg-app)]/80 backdrop-blur-sm overflow-x-auto select-none shrink-0 scrollbar-none text-xs">
      <div className="flex items-center gap-1 text-[var(--text-muted)] pr-1 font-mono text-[10px] uppercase tracking-wider shrink-0">
        <Filter className="w-3 h-3 text-amber-500/80" />
        <span>Focus:</span>
      </div>

      <button
        onClick={() => setSubjectFocus("all")}
        className={`px-2 py-0.5 rounded-md font-medium transition shrink-0 ${
          activeSubjectFocus === "all"
            ? "bg-amber-500/15 text-amber-500 border border-amber-500/30"
            : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
        }`}
      >
        All
      </button>

      {availableSubjects.map((subject) => {
        const isSelected = activeSubjectFocus.toLowerCase() === subject.toLowerCase();
        return (
          <button
            key={subject}
            onClick={() => setSubjectFocus(isSelected ? "all" : subject)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition shrink-0 ${
              isSelected
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] border border-transparent"
            }`}
          >
            <span>{subject}</span>
            {isSelected && <X className="w-3 h-3 ml-0.5 hover:opacity-75" />}
          </button>
        );
      })}
    </div>
  );
}
