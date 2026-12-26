"use client";

import React, { useState, useRef, useEffect } from "react";
import { useAnimatedNumber, useGlidingIndicator } from "@/lib/motion";
import {
  Plus,
  Calendar,
  Trash2,
  CheckCircle2,
  Circle,
  ListTodo,
  Sparkles,
  ArrowRight,
  Pin,
  Play,
  X,
  FileText,
  Search,
  ExternalLink,
} from "lucide-react";

export interface QuickTodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt?: string;
  linkedNoteIds?: string[];
}

export interface PageDoc {
  id: string;
  title: string;
  color?: string;
  [key: string]: any;
}

interface TodosViewProps {
  quickTodos: QuickTodoItem[];
  filteredQuickTodos: QuickTodoItem[];
  incompleteTodosCount: number;
  todoFilter: "all" | "active" | "completed";
  setTodoFilter: (filter: "all" | "active" | "completed") => void;
  newTodoInput: string;
  setNewTodoInput: (val: string) => void;
  handleAddQuickTodo: (e: React.FormEvent) => void;
  handleToggleQuickTodo: (id: string) => void;
  handleDeleteQuickTodo: (id: string) => void;
  handlePromoteTodoToPlanner: (todo: QuickTodoItem) => void;
  handleClearCompletedTodos: () => void;
  pages?: PageDoc[];
  onTogglePinNote?: (todoId: string, noteId: string) => void;
  handleJumpToPage?: (pageId: string) => void;
}

export default function TodosView({
  quickTodos,
  filteredQuickTodos,
  incompleteTodosCount,
  todoFilter,
  setTodoFilter,
  newTodoInput,
  setNewTodoInput,
  handleAddQuickTodo,
  handleToggleQuickTodo,
  handleDeleteQuickTodo,
  handlePromoteTodoToPlanner,
  handleClearCompletedTodos,
  pages = [],
  onTogglePinNote,
  handleJumpToPage,
}: TodosViewProps) {
  const [activePickerTodoId, setActivePickerTodoId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [burstTodoId, setBurstTodoId] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [taskSearch, setTaskSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const formatRelativeDate = (iso?: string) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfTarget) / 86400000);
    if (diffDays <= 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const completedCount = quickTodos.filter((t) => t.done).length;
  const progressPercent =
    quickTodos.length > 0
      ? Math.round((completedCount / quickTodos.length) * 100)
      : 0;
  const animatedProgress = useAnimatedNumber(progressPercent, 240);
  const {
    containerRef: filterDockRef,
    setItemRef: setFilterItemRef,
    rect: filterPillRect,
  } = useGlidingIndicator<"all" | "active" | "completed">(todoFilter, [
    quickTodos.length,
    incompleteTodosCount,
    completedCount,
  ]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setActivePickerTodoId(null);
        setSearchQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredPages = pages.filter((p) =>
    (p.title || "Untitled Note").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const allLinkedNoteIds = Array.from(
    new Set(quickTodos.flatMap((t) => t.linkedNoteIds || []))
  );
  const allLinkedNotes = allLinkedNoteIds
    .map((id) => pages.find((p) => p.id === id))
    .filter(Boolean) as PageDoc[];

  const normalizedTaskSearch = taskSearch.trim().toLowerCase();
  const visibleTodos = normalizedTaskSearch
    ? filteredQuickTodos.filter((t) =>
        t.text.toLowerCase().includes(normalizedTaskSearch)
      )
    : filteredQuickTodos;

  const quickTemplates = [
    "Review lecture slides",
    "Lab prep",
    "Finish assignment",
    "Revise key formulas",
  ];

  return (
    <div className="space-y-5 w-full pb-12 select-none motion-view-enter">
      {/* Workspace Header */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-emerald inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Tasks
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Quick action items, linked notes, and planner errands
            </p>
          </div>
        </div>

        {completedCount > 0 && (
          <button
            onClick={handleClearCompletedTodos}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white hover:border-white/25 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
          >
            Clear Completed ({completedCount})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
      {/* Floating Glass Input Dock */}
      <form
        onSubmit={handleAddQuickTodo}
        className="relative group p-1.5 rounded-2xl apple-liquid-panel hover:border-white/20 focus-within:border-sky-400/40 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
      >
        <div className="flex items-center gap-2">
          <div className="pl-3 text-zinc-500 group-focus-within:text-sky-400 transition-colors">
            <Plus className="w-4 h-4" />
          </div>
          <input
            ref={inputRef}
            type="text"
            placeholder="Add a new action item or quick errand... (press Enter)"
            value={newTodoInput}
            onChange={(e) => setNewTodoInput(e.target.value)}
            className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-zinc-500 outline-none font-sans"
          />
          <button
            type="submit"
            disabled={!newTodoInput.trim()}
            className="apple-liquid-pill flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.08] text-sky-100 hover:text-white text-xs font-semibold shadow-[0_8px_24px_-4px_rgba(56,189,248,0.24)] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shrink-0"
          >
            <span>Add Task</span>
          </button>
        </div>
      </form>

      {/* Controls: Filter Pills & Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-0.5 pt-1">
        <div
          ref={filterDockRef as React.RefObject<HTMLDivElement>}
          className="apple-liquid-glass relative flex items-center p-1 rounded-xl self-start sm:self-auto"
        >
          {filterPillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${filterPillRect.left}px, ${filterPillRect.top}px, 0)`,
                width: `${filterPillRect.width}px`,
                height: `${filterPillRect.height}px`,
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-xl apple-liquid-glass-active shadow-md z-0 will-change-transform"
            />
          )}
          <button
            ref={setFilterItemRef("all")}
            type="button"
            onClick={() => setTodoFilter("all")}
            className={`relative z-10 px-3.5 py-1.5 rounded-xl text-xs transition-colors duration-150 cursor-pointer ${
              todoFilter === "all"
                ? "text-white font-semibold"
                : "font-medium text-zinc-400 hover:text-white"
            }`}
          >
            All <span className="opacity-70 tabular-nums text-[11px] ml-1">({quickTodos.length})</span>
          </button>
          <button
            ref={setFilterItemRef("active")}
            type="button"
            onClick={() => setTodoFilter("active")}
            className={`relative z-10 px-3.5 py-1.5 rounded-xl text-xs transition-colors duration-150 cursor-pointer ${
              todoFilter === "active"
                ? "text-white font-semibold"
                : "font-medium text-zinc-400 hover:text-white"
            }`}
          >
            Active <span className="opacity-70 tabular-nums text-[11px] ml-1">({incompleteTodosCount})</span>
          </button>
          <button
            ref={setFilterItemRef("completed")}
            type="button"
            onClick={() => setTodoFilter("completed")}
            className={`relative z-10 px-3.5 py-1.5 rounded-xl text-xs transition-colors duration-150 cursor-pointer ${
              todoFilter === "completed"
                ? "text-white font-semibold"
                : "font-medium text-zinc-400 hover:text-white"
            }`}
          >
            Completed <span className="opacity-70 tabular-nums text-[11px] ml-1">({completedCount})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.025] border border-white/[0.06] focus-within:border-white/[0.15] transition-colors w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <input
            type="text"
            value={taskSearch}
            onChange={(e) => setTaskSearch(e.target.value)}
            placeholder="Filter tasks..."
            className="w-full bg-transparent text-xs text-zinc-200 placeholder-zinc-500 outline-none"
          />
          {taskSearch && (
            <button
              type="button"
              onClick={() => setTaskSearch("")}
              className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
              aria-label="Clear filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Task List Items */}
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.015] min-h-[360px] flex flex-col justify-between overflow-visible">
        <div className={visibleTodos.length > 0 ? "divide-y divide-white/[0.05]" : "flex-1 flex items-center justify-center"}>
        {visibleTodos.length === 0 ? (
          <div className="text-center py-16 px-4">
            <p className="text-sm font-medium text-zinc-300">
              {normalizedTaskSearch
                ? "No tasks match your filter."
                : todoFilter === "completed"
                  ? "No completed tasks yet."
                  : "You have no active tasks right now."}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {normalizedTaskSearch
                ? "Try clearing the filter text above."
                : todoFilter === "completed"
                  ? "Complete some items from your active list."
                  : "Add items above or pick a Quick Add chip on the right."}
            </p>
          </div>
        ) : (
          visibleTodos.map((todo) => {
            const linkedNotes = (todo.linkedNoteIds || [])
              .map((id) => pages.find((p) => p.id === id))
              .filter(Boolean) as PageDoc[];

            const isPickerOpen = activePickerTodoId === todo.id;

            return (
              <div
                key={todo.id}
                className={`group/row relative flex flex-col px-4 py-3 first:rounded-t-2xl last:rounded-b-2xl transition-colors duration-150 gap-2 ${
                  todo.done
                    ? "bg-transparent opacity-55 hover:opacity-85"
                    : "hover:bg-white/[0.03]"
                }`}
              >
                {/* Main Task Row */}
                <div className="flex items-start sm:items-center justify-between gap-3">
                  <div
                    onClick={() => {
                      if (!todo.done) {
                        setBurstTodoId(todo.id);
                        window.setTimeout(() => setBurstTodoId((prev) => (prev === todo.id ? null : prev)), 360);
                      }
                      handleToggleQuickTodo(todo.id);
                    }}
                    className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0 cursor-pointer select-none"
                  >
                    <button
                      type="button"
                      aria-label={todo.done ? "Mark as incomplete" : "Mark as complete"}
                      className={`mt-0.5 sm:mt-0 shrink-0 rounded-full transition-transform active:scale-90 cursor-pointer ${
                        burstTodoId === todo.id ? "motion-burst" : ""
                      }`}
                    >
                      {todo.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 transition-colors motion-peak-check" />
                      ) : (
                        <Circle className="w-5 h-5 text-zinc-500 hover:text-sky-400 transition-colors" />
                      )}
                    </button>

                    <span
                      className={`text-sm break-words transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 ${
                        todo.done
                          ? "line-through text-zinc-500"
                          : "text-zinc-200 hover:text-white"
                      }`}
                    >
                      {todo.text}
                    </span>
                  </div>

                  {formatRelativeDate(todo.createdAt) && (
                    <span className="hidden sm:inline text-[11px] tabular-nums text-zinc-500 shrink-0 mr-1">
                      {formatRelativeDate(todo.createdAt)}
                    </span>
                  )}

                  {/* Actions */}
                  <div className={`flex items-center gap-1.5 shrink-0 transition-opacity duration-150 ${
                    isPickerOpen || linkedNotes.length > 0
                      ? "opacity-100"
                      : "opacity-100 sm:opacity-35 sm:group-hover/row:opacity-100 focus-within:opacity-100"
                  }`}>
                    {/* Pin Note Button */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePickerTodoId(isPickerOpen ? null : todo.id);
                          setSearchQuery("");
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium transition cursor-pointer backdrop-blur-md active:scale-95 border ${
                          isPickerOpen || linkedNotes.length > 0
                            ? "apple-liquid-glass-active border-sky-400/35 text-sky-200"
                            : "bg-white/[0.02] hover:bg-white/[0.06] border-white/5 text-zinc-400 hover:text-zinc-200"
                        }`}
                        title="Pin existing notes to this task"
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span className="hidden md:inline text-[11px]">
                          {linkedNotes.length > 0 ? `${linkedNotes.length} Pinned` : "Pin Note"}
                        </span>
                      </button>

                      {/* Dropdown Floating Note Picker */}
                      {isPickerOpen && (
                        <div
                          ref={pickerRef}
                          style={{ transformOrigin: "top right" }}
                          className="absolute right-0 top-full mt-2 w-72 p-3.5 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.9)] z-50 motion-pop-origin space-y-2.5"
                        >
                          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                              <Pin className="w-3.5 h-3.5 text-zinc-300" />
                              Pin Existing Notes
                            </span>
                            <button
                              type="button"
                              onClick={() => setActivePickerTodoId(null)}
                              className="text-zinc-400 hover:text-white p-0.5"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Quick Search */}
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl apple-liquid-glass text-xs">
                            <Search className="w-3 h-3 text-zinc-400 shrink-0" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search notes..."
                              className="w-full bg-transparent text-white placeholder-zinc-500 outline-none text-xs"
                              autoFocus
                            />
                          </div>

                          {/* Notes List */}
                          <div className="max-h-48 overflow-y-auto space-y-1 pr-2 custom-scrollbar">
                            {filteredPages.length === 0 ? (
                              <div className="text-center py-4 text-[11px] text-zinc-500">
                                {pages.length === 0 ? "No notes found in workspace" : "No matching notes"}
                              </div>
                            ) : (
                              filteredPages.map((page) => {
                                const isPinned = (todo.linkedNoteIds || []).includes(page.id);
                                return (
                                  <button
                                    key={page.id}
                                    type="button"
                                    onClick={() => onTogglePinNote?.(todo.id, page.id)}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs transition cursor-pointer border ${
                                      isPinned
                                        ? "bg-white/[0.08] border-white/[0.10] text-zinc-100"
                                        : "bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-zinc-300 hover:text-white"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 truncate">
                                      <FileText className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                                      <span className="truncate">{page.title || "Untitled Note"}</span>
                                    </div>
                                    <span
                                      className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                                        isPinned
                                          ? "bg-white/[0.08] text-zinc-100 font-bold"
                                          : "text-zinc-500"
                                      }`}
                                    >
                                      {isPinned ? "Pinned" : "Pin"}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Add To Planner */}
                    <button
                      type="button"
                      onClick={() => handlePromoteTodoToPlanner(todo)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl apple-liquid-pill hover:border-sky-400/35 text-sky-300 hover:text-sky-200 text-xs transition cursor-pointer active:scale-95"
                      title="Schedule on Academic Planner"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline font-medium text-[11px]">Add to Planner</span>
                    </button>

                    {/* Delete Task */}
                    <button
                      type="button"
                      onClick={() => handleDeleteQuickTodo(todo.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition cursor-pointer active:scale-95"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Pinned Notes Inside the Task */}
                {linkedNotes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.04]">
                    <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-500 flex items-center gap-1">
                      <Pin className="w-3 h-3 text-zinc-300" />
                      Pinned Notes:
                    </span>
                    {linkedNotes.map((note) => (
                      <div
                        key={note.id}
                        className="group/pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs bg-white/[0.06] border border-white/12 hover:border-sky-400/35 text-sky-300 transition"
                      >
                        <FileText className="w-3 h-3 text-zinc-300" />
                        <button
                          type="button"
                          onClick={() => handleJumpToPage?.(note.id)}
                          className="hover:underline truncate max-w-[150px] cursor-pointer text-left"
                          title="Open note in Notes view"
                        >
                          {note.title || "Untitled Note"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePinNote?.(todo.id, note.id);
                          }}
                          className="text-zinc-500 hover:text-rose-400 p-0.5 rounded cursor-pointer transition"
                          title="Unpin note"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        </div>
        <div className="px-4 py-2.5 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-zinc-500">
          <span className="tabular-nums">
            {incompleteTodosCount} active · {completedCount} completed
          </span>
          <span>Press Enter to add</span>
        </div>
      </div>
        </div>

        {/* Right Overview Rail */}
        <aside className="space-y-4 lg:sticky lg:top-0">
          {/* Progress Overview */}
          <div className="p-4 rounded-2xl apple-liquid-panel space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Overview
              </span>
              <span className="text-lg font-bold tabular-nums text-white leading-none">
                {animatedProgress}%
              </span>
            </div>

            <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-sky-400 to-emerald-400 h-full rounded-full transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                <div className="text-[11px] text-zinc-500">Active</div>
                <div className="text-xl font-semibold tabular-nums text-zinc-100 mt-0.5">
                  {incompleteTodosCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                <div className="text-[11px] text-zinc-500">Completed</div>
                <div className="text-xl font-semibold tabular-nums text-emerald-300 mt-0.5">
                  {completedCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                <div className="text-[11px] text-zinc-500">Total</div>
                <div className="text-xl font-semibold tabular-nums text-zinc-100 mt-0.5">
                  {quickTodos.length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                <div className="text-[11px] text-zinc-500">Linked Notes</div>
                <div className="text-xl font-semibold tabular-nums text-sky-300 mt-0.5">
                  {allLinkedNotes.length}
                </div>
              </div>
            </div>
          </div>

          {/* Linked Notes Rail */}
          <div className="p-4 rounded-2xl apple-liquid-panel space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Linked Notes
              </span>
              <span className="text-[11px] tabular-nums text-zinc-500">
                {allLinkedNotes.length}
              </span>
            </div>

            {allLinkedNotes.length === 0 ? (
              <p className="text-xs text-zinc-500 leading-relaxed">
                Pin a note to any task to keep quick references right here.
              </p>
            ) : (
              <div className="space-y-1.5">
                {allLinkedNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => handleJumpToPage?.(note.id)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.05] hover:border-white/[0.12] text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span className="text-xs text-zinc-200 group-hover:text-white truncate">
                        {note.title || "Untitled Note"}
                      </span>
                    </div>
                    <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-zinc-300 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Add Chips */}
          <div className="p-4 rounded-2xl apple-liquid-panel space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Quick Add
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickTemplates.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setNewTodoInput(label);
                    inputRef.current?.focus();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/[0.14] text-[11px] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  + {label}
                </button>
              ))}
            </div>
          </div>

          {/* Shortcuts */}
          <div className="px-4 py-3 rounded-2xl bg-white/[0.015] border border-white/[0.05] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Add task</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-zinc-300">
                Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Complete / reopen</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-zinc-300">
                Click row
              </kbd>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
