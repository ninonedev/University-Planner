"use client";

import { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { Filter, Check } from "lucide-react";

interface SubjectFilterBarProps {
  availableSubjects: string[];
}

export default function SubjectFilterBar({ availableSubjects }: SubjectFilterBarProps) {
  const { activeSubjectFocus, setSubjectFocus } = useWorkspace();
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
        className={`p-1.5 rounded-xl transition cursor-pointer flex items-center justify-center backdrop-blur-md active:scale-95 ${
          isFiltered
            ? "apple-liquid-glass-active text-amber-300 border-amber-400/40 shadow-[0_0_12px_rgba(251,191,36,0.25)]"
            : "apple-liquid-pill text-zinc-400 hover:text-white hover:border-white/20"
        }`}
        title={isFiltered ? `Filtering: ${activeSubjectFocus} (click to change/clear)` : "Filter notes by course"}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div 
          onClick={(e) => e.stopPropagation()} 
          className="absolute right-0 top-full mt-2 w-64 apple-liquid-panel rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-400 border-b border-white/10 pb-1.5 mb-1.5 font-semibold">
            <span>Filter by Subject</span>
            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  setSubjectFocus("all");
                  setIsOpen(false);
                }}
                className="text-amber-400 hover:text-amber-300 cursor-pointer lowercase font-sans text-[11px] transition"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1 custom-scrollbar text-xs pr-1">
            <button
              type="button"
              onClick={() => {
                setSubjectFocus("all");
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer ${
                !isFiltered
                  ? "apple-liquid-glass-active text-amber-300 font-semibold"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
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
                  type="button"
                  onClick={() => {
                    setSubjectFocus(selected ? "all" : subject);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer truncate ${
                    selected
                      ? "apple-liquid-glass-active text-amber-300 font-semibold"
                      : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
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
