"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Terminal,
  Search,
  X,
  FileText,
  CheckSquare,
  GraduationCap,
  CornerDownLeft,
  Command,
  Layers,
  BookOpen,
  Calendar,
} from "lucide-react";
import { getAllBooksFromDB, StoredBook } from "@/lib/pdfStorage";

export type SearchCategory = "all" | "commands" | "books" | "notes" | "decks" | "timetable" | "tasks" | "exams";

export interface CommandItem {
  id: string;
  title: string;
  category: string;
  icon: any;
  action: () => void;
  shortcut?: string;
}

export interface SearchPageItem {
  id: string;
  title: string;
  folderId?: string;
  markdown?: string;
  color?: string;
}

export interface SearchTaskItem {
  id: string;
  title: string;
  dateStr?: string;
  done?: boolean;
  priority?: string;
  course?: string;
}

export interface SearchDeckItem {
  id: string;
  title: string;
  course?: string;
  cards?: any[];
}

export interface SearchExamItem {
  id: string;
  title: string;
  courseCode: string;
  examDate?: string;
}

interface SpotlightProps {
  isOpen: boolean;
  onClose: () => void;
  commands: CommandItem[];
  pages: SearchPageItem[];
  tasks: SearchTaskItem[];
  workspaceId?: string;
  decks?: SearchDeckItem[];
  exams?: SearchExamItem[];
  scheduleClasses?: any[];
  onSelectPage: (id: string) => void;
  onSelectBook?: (bookId: string) => void;
  onSelectSession?: (session: any) => void;
  onSelectTask: (task: any) => void;
  onSelectDeck?: (deckId: string) => void;
  onSelectExam?: (exam: any) => void;
}

const CATEGORIES: ReadonlyArray<{ id: SearchCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "commands", label: "Commands" },
  { id: "books", label: "PDFs" },
  { id: "notes", label: "Notes" },
  { id: "decks", label: "Flashcards" },
  { id: "timetable", label: "Schedule" },
  { id: "tasks", label: "Tasks" },
  { id: "exams", label: "Exams" },
];

export default function SpotlightCommandPalette({
  isOpen,
  onClose,
  commands,
  pages,
  tasks,
  workspaceId,
  decks = [],
  exams = [],
  scheduleClasses = [],
  onSelectPage,
  onSelectBook,
  onSelectSession,
  onSelectTask,
  onSelectDeck,
  onSelectExam,
}: SpotlightProps) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<SearchCategory>("all");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [libraryBooks, setLibraryBooks] = useState<StoredBook[]>([]);
  const [bookBookmarks, setBookBookmarks] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedCategory("all");
      setSelectedIndex(0);
      getAllBooksFromDB(workspaceId)
        .then((all) => setLibraryBooks(all.filter((b) => !b.trashed)))
        .catch(() => setLibraryBooks([]));
      try {
        const bm = localStorage.getItem("uni_planner_book_bookmarks");
        if (bm) setBookBookmarks(JSON.parse(bm));
      } catch {}
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen, workspaceId]);

  // Unified items list
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    // 1. Filter commands
    const matchingCommands =
      selectedCategory === "all" || selectedCategory === "commands"
        ? commands
            .filter(
              (c) =>
                !q ||
                c.title.toLowerCase().includes(q) ||
                c.category.toLowerCase().includes(q)
            )
            .map((c) => ({
              type: "command" as const,
              id: c.id,
              title: c.title,
              sub: c.category,
              icon: c.icon,
              badge: "Command",
              action: c.action,
            }))
        : [];

    // 2. Filter notes (search title + body snippet)
    const matchingPages =
      selectedCategory === "all" || selectedCategory === "notes"
        ? pages
            .filter((p) => {
              if (!q) return true;
              const titleMatch = (p.title || "").toLowerCase().includes(q);
              const contentMatch = (p.markdown || "").toLowerCase().includes(q);
              return titleMatch || contentMatch;
            })
            .map((p) => {
              let snippet = "";
              if (q && p.markdown) {
                const lower = p.markdown.toLowerCase();
                const idx = lower.indexOf(q);
                if (idx !== -1) {
                  const start = Math.max(0, idx - 20);
                  const end = Math.min(p.markdown.length, idx + 40);
                  snippet = "..." + p.markdown.substring(start, end).replace(/\n/g, " ") + "...";
                }
              }
              return {
                type: "page" as const,
                id: p.id,
                title: p.title || "Untitled Notebook",
                sub: snippet || "Lecture Note",
                icon: FileText,
                badge: "Note",
                action: () => onSelectPage(p.id),
              };
            })
        : [];

    // 3. Filter tasks
    const matchingTasks =
      selectedCategory === "all" || selectedCategory === "tasks"
        ? tasks
            .filter(
              (t) =>
                !q ||
                t.title.toLowerCase().includes(q) ||
                (t.course || "").toLowerCase().includes(q)
            )
            .map((t) => ({
              type: "task" as const,
              id: t.id,
              title: t.title,
              sub: t.course ? `${t.course} • ${t.dateStr || "No date"}` : t.dateStr || "Task",
              icon: CheckSquare,
              badge: t.done ? "Completed" : "Deadline",
              action: () => onSelectTask(t),
            }))
        : [];

    // 4. Filter exams
    const matchingExams =
      selectedCategory === "all" || selectedCategory === "exams"
        ? exams
            .filter(
              (e) =>
                !q ||
                e.title.toLowerCase().includes(q) ||
                e.courseCode.toLowerCase().includes(q)
            )
            .map((e) => ({
              type: "exam" as const,
              id: e.id,
              title: `${e.courseCode}: ${e.title}`,
              sub: e.examDate ? `Exam Target: ${e.examDate}` : "Exam Target",
              icon: GraduationCap,
              badge: "Exam",
              action: () => (onSelectExam ? onSelectExam(e) : null),
            }))
        : [];

    // 5. Filter Library PDFs
    const matchingBooks =
      selectedCategory === "all" || selectedCategory === "books"
        ? libraryBooks
            .filter(
              (b) =>
                !q ||
                (b.name || "").toLowerCase().includes(q) ||
                (b.folderId || "").toLowerCase().includes(q)
            )
            .map((b) => {
              const pg = bookBookmarks[b.id] || 1;
              return {
                type: "book" as const,
                id: b.id,
                title: b.name,
                sub: `Library PDF • Resume at Page ${pg}`,
                icon: BookOpen,
                badge: `Page ${pg}`,
                action: () => onSelectBook?.(b.id),
              };
            })
        : [];

    // 5b. Filter Flashcard Decks
    const matchingDecks =
      selectedCategory === "all" || selectedCategory === "decks"
        ? decks
            .filter(
              (d) =>
                !q ||
                (d.title || "").toLowerCase().includes(q) ||
                (d.course || "").toLowerCase().includes(q)
            )
            .map((d) => {
              const count = Array.isArray(d.cards) ? d.cards.length : 0;
              return {
                type: "deck" as const,
                id: d.id,
                title: d.title || "Untitled Deck",
                sub: `${d.course ? d.course + " • " : ""}${count} flashcard${count === 1 ? "" : "s"}`,
                icon: Layers,
                badge: `${count} cards`,
                action: () => onSelectDeck?.(d.id),
              };
            })
        : [];

    // 6. Filter Timetable Sessions & Rooms
    const matchingSessions =
      selectedCategory === "timetable" || (selectedCategory === "all" && Boolean(q))
        ? scheduleClasses
            .filter(
              (s) =>
                (s.title || "").toLowerCase().includes(q) ||
                (s.course || "").toLowerCase().includes(q) ||
                (s.room || "").toLowerCase().includes(q) ||
                (s.instructor || "").toLowerCase().includes(q)
            )
            .slice(0, 12)
            .map((s, i) => ({
              type: "session" as const,
              id: `${s.id || s.title}-${s.dateStr}-${i}`,
              title: s.title || s.course,
              sub: `${s.dateStr} • ${s.startTime}–${s.endTime}${s.room ? ` • Room ${s.room}` : ""}`,
              icon: Calendar,
              badge: s.room || "Lecture",
              action: () => onSelectSession?.(s),
            }))
        : [];

    return [
      ...matchingCommands,
      ...matchingBooks,
      ...matchingPages,
      ...matchingDecks,
      ...matchingSessions,
      ...matchingTasks,
      ...matchingExams,
    ];
  }, [
    query,
    selectedCategory,
    commands,
    libraryBooks,
    bookBookmarks,
    pages,
    decks,
    scheduleClasses,
    tasks,
    exams,
    onSelectPage,
    onSelectBook,
    onSelectSession,
    onSelectTask,
    onSelectDeck,
    onSelectExam,
  ]);

  // Reset index bounds on search/filter changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, selectedCategory]);

  // Global capture-phase keyboard navigation while Command Hub is open
  useEffect(() => {
    if (!isOpen) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (results[selectedIndex]) {
          results[selectedIndex].action();
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onWinKeyDown, true);
    return () => window.removeEventListener("keydown", onWinKeyDown, true);
  }, [isOpen, results, selectedIndex, onClose]);

  // Scroll active item into view smoothly
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const badgeTone = (type: string, isSelected: boolean) => {
    if (type === "command") {
      return isSelected
        ? "bg-sky-500/20 border-sky-400/40 text-sky-200"
        : "bg-white/[0.04] border-white/10 text-zinc-400";
    }
    if (type === "page") {
      return "bg-sky-500/12 border-sky-400/30 text-sky-300";
    }
    if (type === "task") {
      return "bg-teal-500/12 border-teal-400/30 text-teal-300";
    }
    if (type === "exam") {
      return "bg-amber-500/12 border-amber-400/30 text-amber-300";
    }
    if (type === "book") {
      return "bg-indigo-500/12 border-indigo-400/30 text-indigo-300";
    }
    return "bg-white/[0.05] border-white/12 text-zinc-300";
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ transformOrigin: "top center" }}
        className="relative w-full max-w-2xl apple-liquid-panel rounded-2xl overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.88)] border border-white/[0.08] flex flex-col max-h-[78vh] motion-pop-origin"
      >
        {/* Specular Top Edge Rim + Faint Cerulean Ambient Bloom */}
        <div className="pointer-events-none absolute inset-x-10 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent z-20" />
        <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-sky-500/[0.09] blur-3xl" />

        {/* Top Input Bar */}
        <div className="relative z-10 flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <div className="w-8 h-8 rounded-xl bg-sky-500/12 border border-sky-400/25 flex items-center justify-center text-sky-300 shrink-0">
            <Search className="w-4 h-4" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, PDFs, tasks, exams, or commands..."
            className="flex-1 bg-transparent text-[15px] text-white placeholder-zinc-500 outline-none font-medium tracking-[-0.01em]"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="w-6 h-6 rounded-lg flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 transition-colors duration-150 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono text-zinc-400 bg-white/[0.05] border border-white/10 rounded-lg">
            ESC
          </kbd>
        </div>

        {/* Filter Category Pills Bar */}
        <div className="relative z-10 flex items-center gap-1.5 px-4 py-2 border-b border-white/[0.06] bg-black/25 overflow-x-auto">
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] border whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] cursor-pointer ${
                  isActive
                    ? "bg-sky-500/15 border-sky-400/40 text-sky-200 font-semibold shadow-[0_0_12px_rgba(56,189,248,0.16)]"
                    : "border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.06] font-medium"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
          <div className="ml-auto pl-2 text-[11px] tabular-nums text-zinc-500 whitespace-nowrap shrink-0">
            {results.length} result{results.length === 1 ? "" : "s"}
          </div>
        </div>

        {/* Results List — Concentric 14px rows inside 24px shell with 8px padding */}
        <div ref={listRef} className="relative z-10 flex-1 overflow-y-auto p-2 space-y-0.5 max-h-[440px]">
          {results.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <div className="w-10 h-10 mx-auto rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-500">
                <Terminal className="w-4 h-4" />
              </div>
              <p className="text-xs text-zinc-300 font-medium">
                No results for &ldquo;{query}&rdquo;
              </p>
              <p className="text-[11px] text-zinc-500">
                Try a lecture keyword, note title, PDF name, or course code.
              </p>
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = item.icon;

              return (
                <div
                  key={item.type + "-" + item.id}
                  data-index={idx}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-[14px] border cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] ${
                    isSelected
                      ? "bg-sky-500/[0.13] border-sky-400/35 text-white shadow-[0_0_20px_rgba(56,189,248,0.08)]"
                      : "bg-transparent border-transparent text-zinc-300 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-3">
                    <div
                      className={`w-8 h-8 rounded-[10px] border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                        isSelected
                          ? "bg-sky-500/20 border-sky-400/35 text-sky-200"
                          : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate leading-tight">
                        {item.title}
                      </div>
                      {item.sub && (
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? "text-sky-100/70" : "text-zinc-500"
                          }`}
                        >
                          {item.sub}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-medium tabular-nums px-2 py-0.5 rounded-lg border ${badgeTone(
                        item.type,
                        isSelected
                      )}`}
                    >
                      {item.badge}
                    </span>

                    <CornerDownLeft
                      className={`w-3.5 h-3.5 transition-opacity duration-150 ${
                        isSelected ? "opacity-90 text-sky-300" : "opacity-0"
                      }`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="relative z-10 px-4 py-2 border-t border-white/[0.07] bg-black/25 flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-3.5">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.05] border border-white/10 rounded-md font-mono text-[10px] text-zinc-400">
                ↑↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.05] border border-white/10 rounded-md font-mono text-[10px] text-zinc-400">
                ↵
              </kbd>
              <span>Open</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.05] border border-white/10 rounded-md font-mono text-[10px] text-zinc-400">
                ESC
              </kbd>
              <span>Close</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-zinc-400 font-medium">
            <Command className="w-3 h-3 text-sky-300/80" />
            <span>Quick Search</span>
          </div>
        </div>
      </div>
    </div>
  );
}
