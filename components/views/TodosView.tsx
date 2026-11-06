"use client";

import React from "react";
import {
  Plus,
  Calendar,
  Trash2,
  CheckCircle2,
  Circle,
  ListTodo,
  Sparkles,
  CheckCheck,
  Clock,
  ArrowRight
} from "lucide-react";

export interface QuickTodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt?: string;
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
}: TodosViewProps) {
  const completedCount = quickTodos.filter((t) => t.done).length;
  const progressPercent =
    quickTodos.length > 0
      ? Math.round((completedCount / quickTodos.length) * 100)
      : 0;

  return (
    <div className="space-y-6 w-full max-w-5xl mx-auto pb-16 select-none animate-in fade-in duration-200">
      {/* Liquid Glass Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.35)] relative overflow-hidden">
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
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-400 hover:text-white transition-all cursor-pointer backdrop-blur-md hover:border-white/20 active:scale-95"
          >
            Clear Completed ({completedCount})
          </button>
        )}
      </div>

      {/* Floating Glass Input Dock */}
      <form
        onSubmit={handleAddQuickTodo}
        className="relative group p-2 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl shadow-xl hover:border-teal-500/40 focus-within:border-teal-500/50 transition-all duration-300"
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
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white text-xs font-semibold shadow-lg shadow-teal-500/20 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shrink-0"
          >
            <span>Add Task</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {/* Controls: Filter Pills & Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-xl">
        {/* Filter Segmented Control */}
        <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/10 backdrop-blur-md self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTodoFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              todoFilter === "all"
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            All <span className="opacity-70 font-mono text-[11px] ml-1">({quickTodos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTodoFilter("active")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              todoFilter === "active"
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Active <span className="opacity-70 font-mono text-[11px] ml-1">({incompleteTodosCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setTodoFilter("completed")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              todoFilter === "completed"
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Completed <span className="opacity-70 font-mono text-[11px] ml-1">({completedCount})</span>
          </button>
        </div>

        {/* Completion Progress Gauge */}
        <div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
          <span className="text-zinc-300 font-semibold">{progressPercent}%</span>
          <div className="w-32 bg-white/[0.05] h-2 rounded-full overflow-hidden border border-white/10 p-0.5">
            <div
              className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-sm"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Task List Items */}
      <div className="space-y-2.5">
        {filteredQuickTodos.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-xl">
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
          filteredQuickTodos.map((todo) => (
            <div
              key={todo.id}
              className={`group relative flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 backdrop-blur-xl ${
                todo.done
                  ? "bg-white/[0.015] border-white/5 opacity-60 hover:opacity-85"
                  : "bg-white/[0.03] border-white/10 hover:border-teal-500/30 hover:bg-white/[0.04] shadow-sm"
              }`}
            >
              {/* Task Title & Custom Check Toggle */}
              <div
                onClick={() => handleToggleQuickTodo(todo.id)}
                className="flex items-center gap-3.5 flex-1 min-w-0 pr-3 cursor-pointer select-none"
              >
                <button
                  type="button"
                  aria-label={todo.done ? "Mark as incomplete" : "Mark as complete"}
                  className="shrink-0 transition-transform active:scale-90"
                >
                  {todo.done ? (
                    <CheckCircle2 className="w-5 h-5 text-teal-400 transition-colors" />
                  ) : (
                    <Circle className="w-5 h-5 text-zinc-500 group-hover:text-teal-400 transition-colors" />
                  )}
                </button>

                <span
                  className={`text-sm break-words transition-all ${
                    todo.done
                      ? "line-through text-zinc-500"
                      : "text-zinc-200 group-hover:text-white"
                  }`}
                >
                  {todo.text}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePromoteTodoToPlanner(todo)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-teal-500/30 text-teal-300 text-xs transition cursor-pointer backdrop-blur-md active:scale-95"
                  title="Schedule on Academic Planner"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline font-medium">Add to Planner</span>
                </button>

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
          ))
        )}
      </div>
    </div>
  );
}
