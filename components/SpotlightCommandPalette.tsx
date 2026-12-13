"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Terminal,
  Search,
  X,
  Sparkles,
  FileText,
  CheckSquare,
  GraduationCap,
  Folder,
  ArrowRight,
  CornerDownLeft,
  Command,
  Clock,
  Layers,
  ChevronRight,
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
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen, workspaceId]);

  // Unified items list
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    // 1. Filter commands
    const matchingCommands = (selectedCategory === "all" || selectedCategory === "commands")
      ? commands
          .filter((c) => !q || c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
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
    const matchingPages = (selectedCategory === "all" || selectedCategory === "notes")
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
    const matchingTasks = (selectedCategory === "all" || selectedCategory === "tasks")
      ? tasks
          .filter((t) => !q || t.title.toLowerCase().includes(q) || (t.course || "").toLowerCase().includes(q))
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
    const matchingExams = (selectedCategory === "all" || selectedCategory === "exams")
      ? exams
          .filter((e) => !q || e.title.toLowerCase().includes(q) || e.courseCode.toLowerCase().includes(q))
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
    const matchingBooks = (selectedCategory === "all" || selectedCategory === "books")
      ? libraryBooks
          .filter((b) => !q || (b.name || "").toLowerCase().includes(q) || (b.folderId || "").toLowerCase().includes(q))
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
    const matchingDecks = (selectedCategory === "all" || selectedCategory === "decks")
      ? decks
          .filter((d) => !q || (d.title || "").toLowerCase().includes(q) || (d.course || "").toLowerCase().includes(q))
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
    const matchingSessions = (selectedCategory === "timetable" || (selectedCategory === "all" && Boolean(q)))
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
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ transformOrigin: "top center" }}
        className="w-full max-w-2xl apple-liquid-panel rounded-3xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[82vh] motion-pop-origin"
      >
        {/* Top Input Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_12px_rgba(99,102,241,0.2)] shrink-0">
            <Search className="w-4 h-4" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, deadlines, course targets, or commands..."
            className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 outline-none font-medium"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1 rounded-lg text-zinc-500 hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-mono text-zinc-400 bg-white/[0.05] border border-white/10 rounded-md">
            ESC
          </kbd>
        </div>

        {/* Filter Category Pills Bar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-white/5 bg-black/20 overflow-x-auto text-xs">
          {(
            [
              { id: "all", label: "All" },
              { id: "commands", label: "Commands" },
              { id: "books", label: "PDFs" },
              { id: "notes", label: "Notes" },
              { id: "decks", label: "Flashcards" },
              { id: "timetable", label: "Schedule" },
              { id: "tasks", label: "Tasks" },
              { id: "exams", label: "Exams" },
            ] as const
          ).map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? "apple-liquid-glass-active text-white font-semibold shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
          <div className="ml-auto text-[11px] font-mono text-zinc-500 whitespace-nowrap shrink-0 whitespace-nowrap shrink-0">
            {results.length} result{results.length === 1 ? "" : "s"}
          </div>
        </div>

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-1.5 max-h-[460px]">
          {results.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Terminal className="w-7 h-7 mx-auto text-zinc-600 opacity-60" />
              <p className="text-xs text-zinc-400 font-medium">No results found for &ldquo;{query}&rdquo;</p>
              <p className="text-[11px] text-zinc-600">Try searching for lecture keywords, note titles, or course codes.</p>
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
                  className={`group flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 ${
                    isSelected
                      ? "apple-liquid-glass-active text-white shadow-lg ring-1 ring-white/20"
                      : "apple-liquid-glass text-zinc-300 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div
                      className={`p-2 rounded-xl shrink-0 transition ${
                        isSelected
                          ? "bg-white/10 text-white"
                          : "bg-white/[0.04] text-zinc-400 group-hover:text-white group-hover:bg-white/[0.08]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate leading-tight">{item.title}</div>
                      {item.sub && (
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5 font-normal">
                          {item.sub}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        item.type === "command"
                          ? "bg-indigo-500/15 border-indigo-500/30 text-indigo-300"
                          : item.type === "page"
                          ? "bg-sky-500/15 border-sky-500/30 text-sky-300"
                          : item.type === "deck"
                          ? "bg-purple-500/15 border-purple-500/30 text-purple-300"
                          : item.type === "task"
                          ? "bg-teal-500/15 border-teal-500/30 text-teal-300"
                          : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                      }`}
                    >
                      {item.badge}
                    </span>

                    {isSelected && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-zinc-300 pl-1">
                        <CornerDownLeft className="w-3 h-3 text-indigo-400" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="px-5 py-2.5 border-t border-white/10 bg-white/[0.02] flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.06] border border-white/10 rounded font-mono text-[10px] text-zinc-400">↑↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.06] border border-white/10 rounded font-mono text-[10px] text-zinc-400">↵</kbd>
              <span>Select</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/[0.06] border border-white/10 rounded font-mono text-[10px] text-zinc-400">ESC</kbd>
              <span>Close</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-zinc-400">
            <Sparkles className="w-3 h-3 text-indigo-400" />
            <span>Spotlight Command Hub</span>
          </div>
        </div>
      </div>
    </div>
  );
}
