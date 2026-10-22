import React from "react";
import { Plus, Calendar, Trash2 } from "lucide-react";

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
  return (
    <div className="space-y-6 w-full [contain:layout_paint]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Tasks List</h1>
          <p className="text-xs text-[#888]">Quick action items, errands, and micro-tasks for your day.</p>
        </div>
        <div className="flex items-center gap-2">
          {quickTodos.some((t) => t.done) && (
            <button
              onClick={handleClearCompletedTodos}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] hover:bg-[#2C2C30] border border-[var(--border-color)] text-xs text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer"
            >
              Clear Completed
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Form */}
      <form onSubmit={handleAddQuickTodo} className="flex gap-2 p-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-sm">
        <input
          type="text"
          placeholder="What do you need to do today? (e.g. Email professor, print assignment rubric...)"
          value={newTodoInput}
          onChange={(e) => setNewTodoInput(e.target.value)}
          className="flex-1 bg-[var(--bg-card)] border border-[#333] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-teal-500"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-[var(--text-main)] px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer shadow-md"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Task</span>
        </button>
      </form>

      {/* Filter and Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface)] border border-[var(--border-color)] p-3 rounded-xl shadow-sm">
        <div className="flex items-center gap-1 bg-[var(--bg-card)] p-1 rounded-lg border border-[var(--border-color)] text-xs">
          <button
            onClick={() => setTodoFilter("all")}
            className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "all" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
          >
            All ({quickTodos.length})
          </button>
          <button
            onClick={() => setTodoFilter("active")}
            className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "active" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
          >
            Active ({incompleteTodosCount})
          </button>
          <button
            onClick={() => setTodoFilter("completed")}
            className={`px-3 py-1 rounded-md transition cursor-pointer ${todoFilter === "completed" ? "bg-teal-600 text-white font-medium" : "text-[#888] hover:text-[var(--text-main)]"}`}
          >
            Completed ({quickTodos.filter((t) => t.done).length})
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
          <span>
            {quickTodos.length > 0
              ? `${Math.round(((quickTodos.length - incompleteTodosCount) / quickTodos.length) * 100)}% Complete`
              : "0% Complete"}
          </span>
          <div className="w-24 bg-[var(--bg-card)] h-2 rounded-full overflow-hidden border border-[var(--border-color)]">
            <div
              className="bg-teal-500 h-full rounded-full transition-all duration-300"
              style={{
                width: `${quickTodos.length > 0 ? ((quickTodos.length - incompleteTodosCount) / quickTodos.length) * 100 : 0}%`
              }}
            />
          </div>
        </div>
      </div>

      {/* To-Do Items List */}
      <div className="space-y-2">
        {filteredQuickTodos.length === 0 ? (
          <div className="text-center py-16 text-xs text-[#666] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl">
            {todoFilter === "completed"
              ? "No completed tasks yet."
              : "No tasks right now. Add one above to get started!"}
          </div>
        ) : (
          filteredQuickTodos.map((todo) => (
            <div
              key={todo.id}
              className={`group flex items-center justify-between p-3.5 rounded-xl border text-xs transition ${
                todo.done
                  ? "bg-[var(--bg-card)] border-[var(--border-color)] opacity-60"
                  : "bg-[var(--bg-card)] border-[var(--border-color)] hover:border-[var(--border-color)] text-[var(--text-main)] shadow-sm"
              }`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0 pr-2">
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={() => handleToggleQuickTodo(todo.id)}
                  className="rounded border-[#444] bg-[#2A2A2A] text-teal-500 w-4 h-4 cursor-pointer"
                />
                <span className={`text-sm break-all ${todo.done ? "line-through text-[#666]" : "text-[var(--text-main)]"}`}>
                  {todo.text}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handlePromoteTodoToPlanner(todo)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--bg-card)] hover:bg-[#323238] border border-[var(--border-color)] text-emerald-400 text-[11px] transition cursor-pointer"
                  title="Schedule on Academic Planner"
                >
                  <Calendar className="w-3 h-3" />
                  <span className="hidden sm:inline">Add to Planner</span>
                </button>
                <button
                  onClick={() => handleDeleteQuickTodo(todo.id)}
                  className="p-1.5 text-[#666] hover:text-rose-400 transition cursor-pointer"
                  title="Delete"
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
