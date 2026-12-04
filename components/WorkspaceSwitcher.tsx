"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Plus, Check, Trash2, Edit3, Sparkles , GraduationCap } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export default function WorkspaceSwitcher() {
  const { workspaces, activeWorkspace, switchWorkspace, createWorkspace, renameWorkspace, deleteWorkspace } = useWorkspace();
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
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsCreating(false);
        setEditingId(null);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createWorkspace(newTitle.trim(), "academic");
    setNewTitle("");
    setIsCreating(false);
    setIsOpen(false);
  };

  const handleRename = (id: string) => {
    if (editTitle.trim()) {
      renameWorkspace(id, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="relative w-full" ref={menuRef}>
      {/* Switcher Pill Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-app)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition group"
      >
        <div className="flex items-center gap-2 truncate">
          <div className="w-5 h-5 rounded-md bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0 text-indigo-400"><GraduationCap className="w-3 h-3" /></div>
          <span className="truncate">{activeWorkspace.name}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-main)] transition-transform duration-150 shrink-0 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Semesters & Workspaces
          </div>

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {workspaces.map((ws) => (
              <div
                key={ws.id}
                className={`group/item flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer transition ${
                  ws.id === activeWorkspace.id
                    ? "bg-[var(--bg-surface-hover)] text-amber-500 font-semibold"
                    : "text-[var(--text-main)] hover:bg-[var(--bg-app)]"
                }`}
                onClick={() => {
                  if (editingId !== ws.id) {
                    switchWorkspace(ws.id);
                    setIsOpen(false);
                  }
                }}
              >
                {editingId === ws.id ? (
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRename(ws.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onBlur={() => handleRename(ws.id)}
                    autoFocus
                    className="w-full bg-[var(--bg-app)] border border-amber-500/50 rounded px-1.5 py-0.5 text-xs text-[var(--text-main)] outline-none"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <>
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-4 h-4 rounded bg-white/5 flex items-center justify-center text-zinc-400 group-hover:text-indigo-400"><GraduationCap className="w-2.5 h-2.5" /></div>
                      <span className="truncate">{ws.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ws.id === activeWorkspace.id && <Check className="w-3.5 h-3.5 text-amber-500" />}
                      <button
                        title="Rename"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(ws.id);
                          setEditTitle(ws.name);
                        }}
                        className="opacity-0 group-hover/item:opacity-100 p-1 hover:bg-black/10 dark:hover:bg-white/10 rounded transition text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {workspaces.length > 1 && (
                        <button
                          title="Delete Workspace"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete "${ws.name}"? Data in this semester will no longer be active.`)) {
                              deleteWorkspace(ws.id);
                            }
                          }}
                          className="opacity-0 group-hover/item:opacity-100 p-1 hover:bg-red-500/20 text-red-400 rounded transition"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-[var(--border-color)] pt-1 mt-1">
            {isCreating ? (
              <form onSubmit={handleCreate} className="px-1.5 py-1 space-y-1.5">
                <input
                  type="text"
                  placeholder="e.g. Summer 2027"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  autoFocus
                  className="w-full bg-[var(--bg-app)] border border-[var(--border-color)] rounded px-2 py-1 text-xs text-[var(--text-main)] outline-none focus:border-amber-500/50"
                />
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-2 py-0.5 text-[10px] rounded hover:bg-[var(--bg-app)] text-[var(--text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2 py-0.5 text-[10px] bg-amber-500 text-stone-900 font-semibold rounded hover:bg-amber-400"
                  >
                    Create
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-app)] rounded-md transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Semester / Workspace</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
