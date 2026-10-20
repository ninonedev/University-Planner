import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  FileText,
  Plus,
  ExternalLink,
  Paperclip,
  MoreVertical,
  Link2,
  FilePlus,
  Trash2,
} from "lucide-react";
import { getSwatch } from "@/components/views/NotesView";

export type Priority = "high" | "medium" | "low";

export interface TaskAttachment {
  name: string;
  path: string;
}

export interface Task {
  id: string;
  course: string;
  title: string;
  date: string;
  priority: Priority;
  done: boolean;
  linkedNoteIds?: string[];
  attachments?: TaskAttachment[];
}

export interface NoteFolder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface PageDoc {
  id: string;
  title: string;
  color?: string;
  [key: string]: any;
}

interface PlannerViewProps {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  navigateMonth: (direction: number) => void;
  MONTH_NAMES: string[];
  availableYears: number[];
  courseFilter: string;
  setCourseFilter: (c: string) => void;
  distinctCourses: string[];
  plannerLayout: "board" | "month" | "list";
  setPlannerLayout: (layout: "board" | "month" | "list") => void;
  setIsSyllabusOpen: (open: boolean) => void;
  handleAddTask: (e: React.FormEvent) => void;
  newCourse: string;
  setNewCourse: (course: string) => void;
  newTitle: string;
  setNewTitle: (title: string) => void;
  newPriority: Priority;
  setNewPriority: (p: Priority) => void;
  newTaskDate: string;
  setNewTaskDate: (date: string) => void;
  folders: NoteFolder[];
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  visibleTasks: Task[];
  currentWeekDays: Date[];
  monthGridDays: Date[];
  toLocalDateString: (d: Date) => string;
  onDropDay: (dateStr: string) => void;
  toggleTask: (taskId: string) => void;
  handleAttachFileToTask: (taskId: string, file: File) => void;
  handleJumpToPage: (pageId: string) => void;
  pages: PageDoc[];
  activeTaskMenuId: string | null;
  setActiveTaskMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  setLinkingTask: (task: Task) => void;
  handleCreateNoteForTask: (task: Task) => void;
  handleDeleteTask: (taskId: string) => void;
  priorityColor: (p: Priority) => string;
}

export default function PlannerView({
  selectedDate,
  setSelectedDate,
  navigateMonth,
  MONTH_NAMES,
  availableYears,
  courseFilter,
  setCourseFilter,
  distinctCourses,
  plannerLayout,
  setPlannerLayout,
  setIsSyllabusOpen,
  handleAddTask,
  newCourse,
  setNewCourse,
  newTitle,
  setNewTitle,
  newPriority,
  setNewPriority,
  newTaskDate,
  setNewTaskDate,
  folders,
  tasks,
  setTasks,
  visibleTasks,
  currentWeekDays,
  monthGridDays,
  toLocalDateString,
  onDropDay,
  toggleTask,
  handleAttachFileToTask,
  handleJumpToPage,
  pages,
  activeTaskMenuId,
  setActiveTaskMenuId,
  setLinkingTask,
  handleCreateNoteForTask,
  handleDeleteTask,
  priorityColor,
}: PlannerViewProps) {
  return (
    <div className="space-y-6 w-full [contain:layout_paint]">
      <header className="flex flex-wrap justify-between items-center gap-4 bg-[var(--bg-card)] border border-[var(--border-color)] p-4 rounded-xl shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigateMonth(-1)}
            className="p-1.5 rounded-md bg-[var(--bg-card)] hover:bg-[#333] text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            value={selectedDate.getMonth()}
            onChange={(e) => {
              const next = new Date(selectedDate);
              next.setMonth(Number(e.target.value));
              setSelectedDate(next);
            }}
            className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-semibold rounded-md px-3 py-1.5 outline-none cursor-pointer"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={selectedDate.getFullYear()}
            onChange={(e) => {
              const next = new Date(selectedDate);
              next.setFullYear(Number(e.target.value));
              setSelectedDate(next);
            }}
            className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-semibold rounded-md px-2.5 py-1.5 outline-none cursor-pointer"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            onClick={() => navigateMonth(1)}
            className="p-1.5 rounded-md bg-[var(--bg-card)] hover:bg-[#333] text-[#AAA] hover:text-[var(--text-main)] transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate(new Date())}
            className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] hover:border-amber-500/40 text-[var(--text-main)] font-semibold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Jump to current date"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Today
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-[var(--bg-card)] border border-[#333] px-2.5 py-1 rounded-md text-xs">
            <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="bg-transparent text-[var(--text-main)] text-xs outline-none cursor-pointer"
            >
              {distinctCourses.map((c) => (
                <option key={c} value={c} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                  {c === "ALL" ? "All Courses" : c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center bg-[var(--bg-card)] border border-[#333] rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setPlannerLayout("board")}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                plannerLayout === "board" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"
              }`}
            >
              Week
            </button>
            <button
              onClick={() => setPlannerLayout("month")}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                plannerLayout === "month" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"
              }`}
            >
              Month
            </button>
            <button
              onClick={() => setPlannerLayout("list")}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                plannerLayout === "list" ? "bg-indigo-600 text-white" : "text-[#888] hover:text-white"
              }`}
            >
              All Tasks
            </button>
          </div>

          <button
            onClick={() => setIsSyllabusOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-medium text-white transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Import Syllabus</span>
          </button>
        </div>
      </header>

      {/* Task Add Form */}
      <form
        onSubmit={handleAddTask}
        className="flex flex-wrap gap-2.5 p-3.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl w-full shadow-sm"
      >
        <div className="relative">
          <input
            type="text"
            list="available-courses-list"
            placeholder="Subject (optional)"
            value={newCourse}
            onChange={(e) => setNewCourse(e.target.value)}
            className="w-36 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] outline-none focus:border-indigo-500 placeholder:text-[var(--text-muted)]"
          />
          <datalist id="available-courses-list">
            {Array.from(
              new Set([
                ...folders.map((f) => f.name.toUpperCase()),
                ...tasks.map((t) => t.course).filter((c) => Boolean(c) && !c.includes("GENERAL")),
              ])
            ).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </datalist>
        </div>
        <input
          type="text"
          placeholder="Assignment or task title..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          className="flex-1 min-w-[200px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] outline-none focus:border-indigo-500"
        />
        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as Priority)}
          className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-main)] outline-none cursor-pointer"
        >
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
        <input
          type="date"
          value={newTaskDate}
          onChange={(e) => setNewTaskDate(e.target.value)}
          className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-main)] outline-none cursor-pointer"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 bg-white hover:bg-neutral-200 text-black px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Task
        </button>
      </form>

      {/* Week Kanban */}
      {plannerLayout === "board" && (
        <div className="grid grid-flow-col auto-cols-[minmax(210px,1fr)] xl:auto-cols-[minmax(230px,1fr)] gap-3.5 w-full overflow-x-auto pb-4">
          {currentWeekDays.map((dayDate) => {
            const dateStr = toLocalDateString(dayDate);
            const dayTasks = visibleTasks.filter((t) => t.date === dateStr);
            const isToday = toLocalDateString(new Date()) === dateStr;

            return (
              <div
                key={dateStr}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDropDay(dateStr)}
                className={`border rounded-xl p-3 flex flex-col min-h-[390px] transition ${
                  isToday
                    ? "bg-[var(--bg-surface)] border-indigo-500/60 shadow-sm ring-2 ring-indigo-500/20"
                    : "bg-[var(--bg-surface)] border-[var(--border-color)]"
                }`}
              >
                <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2 mb-3">
                  <div>
                    <span className="text-xs font-semibold block text-[var(--text-main)]">
                      {dayDate.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {dayDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-hover)] text-[var(--text-muted)] border border-[var(--border-color)]">
                    {dayTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1 overflow-y-auto">
                  {dayTasks.map((task) => {
                    const linkedNotes = pages.filter((p) => (task.linkedNoteIds || []).includes(p.id));

                    return (
                      <div
                        id={`task-card-${task.id}`}
                        key={task.id}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleAttachFileToTask(task.id, file);
                        }}
                        className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg p-2.5 space-y-2 transition group shadow-sm"
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => toggleTask(task.id)}
                            className="rounded border-[#444] bg-[#2A2A2A] text-indigo-500 w-3.5 h-3.5 cursor-pointer mt-0.5"
                          />
                          <span
                            className={`text-xs leading-snug flex-1 ${
                              task.done ? "line-through text-[#666]" : "text-[var(--text-main)]"
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>

                        {/* Explicit Linked Lecture Notes Chips */}
                        {linkedNotes.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            {linkedNotes.map((note) => {
                              const noteSwatch = getSwatch(note.color);

                              return (
                                <button
                                  key={note.id}
                                  onClick={() => handleJumpToPage(note.id)}
                                  className="w-full flex items-center justify-between gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-[10px] px-2 py-0.5 rounded text-left transition cursor-pointer truncate"
                                >
                                  <div className="flex items-center gap-1.5 truncate">
                                    <span className={`w-1.5 h-1.5 rounded-full ${noteSwatch.bg} shrink-0`} />
                                    <span className="truncate">{note.title}</span>
                                  </div>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 text-[var(--text-muted)]" />
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Attached Rubric / PDF files */}
                        {task.attachments && task.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {task.attachments.map((att, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] text-[9px] px-1.5 py-0.5 rounded truncate max-w-full"
                                title={att.name}
                              >
                                <Paperclip className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{att.name}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Task Actions Footer */}
                        <div className="pt-1.5 border-t border-[var(--border-color)] space-y-1.5">
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="flex-1 min-w-0">
                              {task.course && task.course.trim().toUpperCase() !== "GENERAL" ? (
                                <span
                                  className="inline-block text-[9.5px] leading-snug bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 px-1.5 py-0.5 rounded font-mono font-medium break-words whitespace-normal"
                                  title={task.course}
                                >
                                  {task.course}
                                </span>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveTaskMenuId((prev) => (prev === task.id ? null : task.id));
                              }}
                              className={`p-1 rounded-md shrink-0 transition cursor-pointer ${
                                activeTaskMenuId === task.id
                                  ? "bg-[var(--bg-surface-hover)] text-[var(--text-main)]"
                                  : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
                              }`}
                              title="Task Options"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Action drawer */}
                          {activeTaskMenuId === task.id && (
                            <div
                              className="mt-2 pt-2 border-t border-dashed border-[var(--border-color)] space-y-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-around gap-1 bg-[var(--bg-surface)] p-1.5 rounded-lg text-xs">
                                <button
                                  onClick={() => {
                                    setActiveTaskMenuId(null);
                                    setLinkingTask(task);
                                  }}
                                  className="p-1.5 rounded hover:bg-[var(--bg-card)] text-indigo-600 dark:text-indigo-400 transition cursor-pointer"
                                  title="Link Lecture Notes"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveTaskMenuId(null);
                                    handleCreateNoteForTask(task);
                                  }}
                                  className="p-1.5 rounded hover:bg-[var(--bg-card)] text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                                  title="Create New Note for Task"
                                >
                                  <FilePlus className="w-3.5 h-3.5" />
                                </button>
                                <label
                                  className="p-1.5 rounded hover:bg-[var(--bg-card)] text-sky-600 dark:text-sky-400 transition cursor-pointer"
                                  title="Attach PDF / Rubric"
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                  <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => {
                                      setActiveTaskMenuId(null);
                                      const file = e.target.files?.[0];
                                      if (file) handleAttachFileToTask(task.id, file);
                                    }}
                                  />
                                </label>
                                <button
                                  onClick={() => {
                                    setActiveTaskMenuId(null);
                                    handleDeleteTask(task.id);
                                  }}
                                  className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition cursor-pointer"
                                  title="Delete Task"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="pt-1.5 flex items-center justify-between gap-1.5 text-[10px] px-1 border-t border-[var(--border-color)]">
                                <span className="text-[var(--text-muted)] text-[10px] font-medium shrink-0">
                                  Subject:
                                </span>
                                <input
                                  type="text"
                                  list={`sub-list-${task.id}`}
                                  placeholder="None (click or type)"
                                  value={task.course === "GENERAL" ? "" : task.course || ""}
                                  onChange={(e) => {
                                    const val = e.target.value.toUpperCase();
                                    setTasks((prev) =>
                                      prev.map((t) => (t.id === task.id ? { ...t, course: val } : t))
                                    );
                                  }}
                                  className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded px-2 py-0.5 text-[10px] text-[var(--text-main)] outline-none focus:border-indigo-500"
                                />
                                <datalist id={`sub-list-${task.id}`}>
                                  {Array.from(new Set(folders.map((f) => f.name.toUpperCase()))).map((subj) => (
                                    <option key={subj} value={subj} />
                                  ))}
                                </datalist>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Month View */}
      {plannerLayout === "month" && (
        <div className="border border-[var(--border-color)] rounded-xl overflow-hidden bg-[#1B1B1B] w-full shadow-md">
          <div className="grid grid-cols-7 border-b border-[var(--border-color)] text-center text-xs font-semibold text-[#888] py-2.5 bg-[var(--bg-card)]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthGridDays.map((d, idx) => {
              const dStr = toLocalDateString(d);
              const dayTasks = visibleTasks.filter((t) => t.date === dStr);
              const isSelectedMonth = d.getMonth() === selectedDate.getMonth();
              const isToday = toLocalDateString(new Date()) === dStr;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDate(d);
                    setNewTaskDate(dStr);
                  }}
                  className={`min-h-[110px] p-2.5 border-b border-r border-[var(--border-color)] transition flex flex-col justify-between hover:bg-[var(--bg-card)] cursor-pointer ${
                    !isSelectedMonth ? "bg-[var(--bg-card)] opacity-35" : "bg-[#1B1B1B]"
                  } ${isToday ? "ring-1 ring-inset ring-indigo-500/80 bg-[#1D1D24]" : ""}`}
                >
                  <span
                    className={`text-xs font-mono px-1.5 py-0.5 rounded w-max ${
                      isToday ? "bg-indigo-600 text-white font-bold" : "text-[var(--text-main)]"
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  <div className="space-y-1">
                    {dayTasks.slice(0, 3).map((t) => (
                      <div
                        key={t.id}
                        className="truncate text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-color)]"
                      >
                        {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All Tasks List */}
      {plannerLayout === "list" && (
        <div className="space-y-2.5 w-full">
          {visibleTasks.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#666] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl">
              No tasks found. Add a task above to populate your workspace!
            </div>
          ) : (
            visibleTasks.map((task) => {
              const linkedNotes = pages.filter((p) => (task.linkedNoteIds || []).includes(p.id));

              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-color)] transition w-full shadow-sm"
                >
                  <div className="flex items-center gap-3.5">
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={() => toggleTask(task.id)}
                      className="rounded border-[#444] bg-[#2A2A2A] text-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <div>
                      <span
                        className={`text-sm ${task.done ? "line-through text-[#666]" : "text-[var(--text-main)]"}`}
                      >
                        {task.title}
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] bg-[#2E2836] text-purple-300 px-1.5 py-0.5 rounded font-mono font-medium">
                          {task.course}
                        </span>
                        <span
                          className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded border ${priorityColor(
                            task.priority
                          )}`}
                        >
                          {task.priority}
                        </span>
                        <span className="text-[10px] text-[#888] font-mono">{task.date}</span>

                        {linkedNotes.length > 0 && (
                          <span className="flex items-center gap-1 text-[10px] text-indigo-400 font-mono">
                            <FileText className="w-2.5 h-2.5" />
                            <span>{linkedNotes.length} notes linked</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setLinkingTask(task)}
                      className="text-[#777] hover:text-indigo-400 p-1.5 cursor-pointer"
                      title="Connect Notes"
                    >
                      <Link2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleCreateNoteForTask(task)}
                      className="text-[#777] hover:text-emerald-400 p-1.5 cursor-pointer"
                      title="Create note for this task"
                    >
                      <FilePlus className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-[#666] hover:text-red-400 p-1.5 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
