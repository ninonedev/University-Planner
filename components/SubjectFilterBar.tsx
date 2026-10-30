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
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer shadow-sm ${
          isFiltered
            ? "bg-amber-500/15 border-amber-500/40 text-amber-400 hover:bg-amber-500/20"
            : "bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border-[var(--border-color)] text-[var(--text-main)]"
        }`}
        title="Filter by subject"
      >
        <Filter className={`w-3.5 h-3.5 ${isFiltered ? "text-amber-400" : "text-amber-500"}`} />
        <span className="truncate max-w-[130px]">
          {isFiltered ? activeSubjectFocus : "Filter"}
        </span>
        {isFiltered && (
          <span
            onClick={(e) => {
              e.stopPropagation();
              setSubjectFocus("all");
            }}
            className="ml-0.5 p-0.5 rounded hover:bg-amber-500/30 text-amber-300 transition"
            title="Clear filter"
          >
            <X className="w-3 h-3" />
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 w-64 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-color)] pb-1 mb-1">
            <span>Filter by Course</span>
            {isFiltered && (
              <button
                onClick={() => {
                  setSubjectFocus("all");
                  setIsOpen(false);
                }}
                className="text-amber-400 hover:underline cursor-pointer lowercase font-sans text-xs"
              >
                Reset
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto space-y-0.5 scrollbar-thin">
            <button
              onClick={() => {
                setSubjectFocus("all");
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs text-left transition cursor-pointer ${
                !isFiltered
                  ? "bg-amber-500/15 text-amber-400 font-semibold"
                  : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <span>All Courses</span>
              {!isFiltered && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            </button>

            {availableSubjects.map((subject) => {
              const selected = activeSubjectFocus.toLowerCase() === subject.toLowerCase();
              return (
                <button
                  key={subject}
                  onClick={() => {
                    setSubjectFocus(selected ? "all" : subject);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs text-left transition cursor-pointer truncate ${
                    selected
                      ? "bg-amber-500/15 text-amber-400 font-semibold"
                      : "text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                  }`}
                >
                  <span className="truncate">{subject}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
