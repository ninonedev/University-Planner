"use client";

import { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { Filter, Check, X } from "lucide-react";

interface SubjectFilterBarProps {
  availableSubjects: string[];
}

export default function SubjectFilterBar({ availableSubjects }: SubjectFilterBarProps) {
  const { activeSubjectFocus, setSubjectFocus } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  if (!mounted || availableSubjects.length === 0) return null;

  const isFiltered = activeSubjectFocus && activeSubjectFocus.toLowerCase() !== "all";

  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`p-0.5 rounded transition cursor-pointer flex items-center justify-center ${
          isFiltered
            ? "text-amber-400 bg-amber-500/15 hover:bg-amber-500/25 ring-1 ring-amber-500/30"
            : "text-[#888] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
        }`}
        title={isFiltered ? `Filtering: ${activeSubjectFocus} (click to change/clear)` : "Filter notes by course"}
      >
        <Filter className="w-3 h-3" />
      </button>

      {isOpen && (
        <div 
          onClick={(e) => e.stopPropagation()} 
          className="absolute right-0 top-full mt-1.5 w-56 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="flex items-center justify-between px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-color)] pb-1 mb-1">
            <span>Filter Courses</span>
            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  setSubjectFocus("all");
                  setIsOpen(false);
                }}
                className="text-amber-400 hover:underline cursor-pointer lowercase font-sans text-[10px]"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-0.5 scrollbar-thin text-xs">
            <button
              type="button"
              onClick={() => {
                setSubjectFocus("all");
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs text-left transition cursor-pointer ${
                !isFiltered
                  ? "bg-amber-500/15 text-amber-400 font-medium"
                  : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <span>All Courses</span>
              {!isFiltered && <Check className="w-3 h-3 text-amber-400 shrink-0" />}
            </button>

            {availableSubjects.map((subject) => {
              const selected = activeSubjectFocus.toLowerCase() === subject.toLowerCase();
              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => {
                    setSubjectFocus(selected ? "all" : subject);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs text-left transition cursor-pointer truncate ${
                    selected
                      ? "bg-amber-500/15 text-amber-400 font-medium"
                      : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                  }`}
                >
                  <span className="truncate">{subject}</span>
                  {selected && <Check className="w-3 h-3 text-amber-400 shrink-0 ml-1.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
