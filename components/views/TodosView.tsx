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

  return (
    <div className="space-y-6 w-full max-w-5xl mx-auto pb-16 select-none animate-in fade-in duration-200">
      {/* Liquid Glass Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl apple-liquid-panel relative overflow-hidden shadow-2xl">
        <div className="absolute -right-16 -top-16 w-52 h-52 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400">
              <ListTodo className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Daily Action Items
            </h1>
          </div>
          <p className="text-xs text-zinc-400 pl-9">
            Fast micro-tasks, errands, and quick actions to execute throughout your day.
          </p>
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

      {/* Floating Glass Input Dock */}
      <form
        onSubmit={handleAddQuickTodo}
        className="relative group p-2 rounded-2xl apple-liquid-panel hover:border-teal-400/40 focus-within:border-teal-400/50 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 shadow-xl"
      >
        <div className="flex items-center gap-2">
          <div className="pl-3 text-zinc-500 group-focus-within:text-teal-400 transition-colors">
            <Plus className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Add a new action item or quick errand... (press Enter)"
            value={newTodoInput}
            onChange={(e) => setNewTodoInput(e.target.value)}
            className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-zinc-500 outline-none font-sans"
          />
          <button
            type="submit"
            disabled={!newTodoInput.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white text-xs font-semibold shadow-lg shadow-teal-500/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shrink-0"
          >
            <span>Add Task</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {/* Controls: Filter Pills & Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl apple-liquid-panel">
        <div
          ref={filterDockRef as React.RefObject<HTMLDivElement>}
          className="apple-liquid-glass relative flex items-center p-1 rounded-2xl border border-white/10 self-start sm:self-auto shadow-inner"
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
            All <span className="opacity-70 font-mono text-[11px] ml-1">({quickTodos.length})</span>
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
            Active <span className="opacity-70 font-mono text-[11px] ml-1">({incompleteTodosCount})</span>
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
            Completed <span className="opacity-70 font-mono text-[11px] ml-1">({completedCount})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
          <span className="text-zinc-300 font-semibold tabular-nums">{animatedProgress}%</span>
          <div className="w-32 bg-white/[0.05] h-2 rounded-full overflow-hidden border border-white/10 p-0.5">
            <div
              className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 duration-500 shadow-sm"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Task List Items */}
      <div className="space-y-2.5">
        {filteredQuickTodos.length === 0 ? (
          <div className="lg-tilt-card text-center py-16 px-4 rounded-3xl apple-liquid-glass">
            <Sparkles className="w-6 h-6 text-teal-400/60 mx-auto mb-2" />
            <p className="text-sm font-medium text-zinc-300">
              {todoFilter === "completed"
                ? "No completed tasks yet."
                : "You have no active tasks right now."}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {todoFilter === "completed"
                ? "Complete some items from your active list."
                : "Add items above to stay structured throughout your study sessions."}
            </p>
          </div>
        ) : (
          filteredQuickTodos.map((todo) => {
            const linkedNotes = (todo.linkedNoteIds || [])
              .map((id) => pages.find((p) => p.id === id))
              .filter(Boolean) as PageDoc[];

            const isPickerOpen = activePickerTodoId === todo.id;

            return (
              <div
                key={todo.id}
                className={`relative flex flex-col p-3.5 sm:p-4 rounded-2xl border transition-colors duration-150 gap-2.5 ${
                  todo.done
                    ? "bg-white/[0.015] border-white/5 opacity-55 hover:opacity-85"
                    : "apple-liquid-glass hover:border-teal-400/35"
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
                        <CheckCircle2 className="w-5 h-5 text-teal-400 transition-colors motion-peak-check" />
                      ) : (
                        <Circle className="w-5 h-5 text-zinc-500 hover:text-teal-400 transition-colors" />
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

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
                            ? "bg-indigo-500/15 border-indigo-500/30 text-indigo-300"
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
                          className="absolute right-0 top-full mt-2 w-72 p-3.5 rounded-2xl apple-liquid-panel shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-2.5"
                        >
                          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                              <Pin className="w-3.5 h-3.5 text-indigo-400" />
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
                                        ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-200"
                                        : "bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-zinc-300 hover:text-white"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 truncate">
                                      <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                      <span className="truncate">{page.title || "Untitled Note"}</span>
                                    </div>
                                    <span
                                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                        isPinned
                                          ? "bg-indigo-500/30 text-indigo-200 font-bold"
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
                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl apple-liquid-pill hover:border-teal-500/30 text-teal-300 text-xs transition cursor-pointer backdrop-blur-md active:scale-95"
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
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 flex items-center gap-1">
                      <Pin className="w-3 h-3 text-indigo-400" />
                      Pinned Notes:
                    </span>
                    {linkedNotes.map((note) => (
                      <div
                        key={note.id}
                        className="group/pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs bg-indigo-500/10 border border-indigo-500/20 hover:border-indigo-500/40 text-indigo-300 transition"
                      >
                        <FileText className="w-3 h-3 text-indigo-400" />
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
    </div>
  );
}
