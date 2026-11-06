"use client";

import React, { useState } from "react";
import {
  Calendar,
  BookOpen,
  GraduationCap,
  BarChart2,
  CheckSquare,
  Clock,
  Library,
  Layers,
  Search,
  Settings,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sun,
  Moon,
  Folder,
} from "lucide-react";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import NotesHeaderActions from "@/components/NotesHeaderActions";

export type NavTab =
  | "planner"
  | "notes"
  | "grades"
  | "analytics"
  | "todos"
  | "timetable"
  | "coursebooks"
  | "pomodoro"
  | "flashcards";

interface FolderItem {
  id: string;
  name: string;
  color?: string;
  collapsed?: boolean;
}

interface PageItem {
  id: string;
  title: string;
  folderId?: string;
}

interface LiquidGlassSidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  openSettings?: () => void;
  openSearch?: () => void;
  openTrash?: () => void;
  trashCount?: number;
  incompleteTodosCount?: number;
  upcomingExamsCount?: number;
  theme?: string;
  toggleTheme?: () => void;

  // Notes dropdown integration
  folders?: FolderItem[];
  pages?: PageItem[];
  isNotesDropdownOpen?: boolean;
  setIsNotesDropdownOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  onCreatePageInFolder?: () => void;
  onCreateFolder?: () => void;
  onNoteImported?: (note: any) => void;
  onOpenPdfModal?: () => void;
  onToggleFolderCollapse?: (folderId: string) => void;
  onRenameFolder?: (folder: any, e: React.MouseEvent) => void;
}

export default function LiquidGlassSidebar({
  activeTab,
  setActiveTab,
  openSettings,
  openSearch,
  openTrash,
  trashCount = 0,
  incompleteTodosCount = 0,
  upcomingExamsCount = 0,
  theme = "dark",
  toggleTheme,
  folders = [],
  pages = [],
  isNotesDropdownOpen = true,
  setIsNotesDropdownOpen,
  onCreatePageInFolder,
  onCreateFolder,
  onNoteImported,
  onOpenPdfModal,
  onToggleFolderCollapse,
  onRenameFolder,
}: LiquidGlassSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const navItems: { id: NavTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "planner", label: "Academic Planner", icon: Calendar },
    { id: "notes", label: "Lecture Notes", icon: BookOpen },
    { id: "grades", label: "Grades & Exam Readiness", icon: GraduationCap, badge: upcomingExamsCount },
    { id: "timetable", label: "Timetable", icon: Clock },
    { id: "todos", label: "Tasks / Deadlines", icon: CheckSquare, badge: incompleteTodosCount },
    { id: "coursebooks", label: "Course Books", icon: Library },
    { id: "pomodoro", label: "Focus Timer", icon: Clock },
    { id: "flashcards", label: "Flashcards & Active Recall", icon: Layers },
    { id: "analytics", label: "Analytics", icon: BarChart2 },
  ];

  return (
    <aside
      className={`fixed left-3 top-3 bottom-3 z-40 transition-all duration-300 ease-in-out flex flex-col liquid-glass-panel rounded-3xl p-3 select-none text-[var(--text-main)] ${
        collapsed ? "w-16" : "w-64"
      }`}
    >
      {/* Collapse Toggle Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3.5 top-6 z-50 flex items-center justify-center w-7 h-7 rounded-full bg-white text-zinc-900 border border-zinc-200 shadow-md hover:bg-zinc-100 transition cursor-pointer"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {/* Header: Workspace Switcher */}
      <div className="pb-3 border-b border-white/10 shrink-0">
        <WorkspaceSwitcher />
      </div>

      {/* Search Trigger */}
      {openSearch && (
        <div className="pt-3 pb-2 shrink-0">
          <button
            onClick={openSearch}
            className={`flex items-center w-full gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-white/70 hover:text-white liquid-glass-hover transition cursor-pointer ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <Search className="w-4 h-4 shrink-0 text-white/50" />
            {!collapsed && (
              <div className="flex items-center justify-between w-full">
                <span>Quick Search</span>
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white/10 rounded border border-white/10 text-white/60">
                  ⌘K
                </kbd>
              </div>
            )}
          </button>
        </div>
      )}

      {/* Nav items list */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden space-y-1 py-2 custom-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isNotes = item.id === "notes";

          return (
            <div key={item.id} className="space-y-1">
              <div
                onClick={() => setActiveTab(item.id)}
                className={`group relative flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  collapsed ? "justify-center px-2" : ""
                } ${
                  isActive
                    ? "liquid-glass-active text-white font-semibold"
                    : "text-white/70 hover:text-white liquid-glass-hover"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-indigo-300" : "text-white/60"}`} />

                {!collapsed && (
                  <span className="flex-1 truncate tracking-tight">{item.label}</span>
                )}

                {!collapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-mono rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                    {item.badge}
                  </span>
                )}

                {/* Collapsible toggle for Lecture Notes */}
                {!collapsed && isNotes && setIsNotesDropdownOpen && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsNotesDropdownOpen((prev) => !prev);
                    }}
                    className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
                    title={isNotesDropdownOpen ? "Collapse folders" : "Expand folders"}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isNotesDropdownOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </button>
                )}
              </div>

              {/* Notes Folder Dropdown */}
              {!collapsed && isNotes && isNotesDropdownOpen && (
                <div className="pl-3 pr-1 pt-1 pb-2 rounded-xl bg-black/20 border border-white/5 space-y-2 mt-1">
                  <NotesHeaderActions
                    availableSubjects={folders.map((f) => f.name)}
                    onCreatePage={() => onCreatePageInFolder && onCreatePageInFolder()}
                    onCreateFolder={() => onCreateFolder && onCreateFolder()}
                    onNoteCreated={(note) => onNoteImported && onNoteImported(note)}
                    onOpenPdfModal={() => onOpenPdfModal && onOpenPdfModal()}
                  />

                  <div className="max-h-28 overflow-y-auto space-y-0.5 pr-1 text-xs custom-scrollbar">
                    {folders.length === 0 ? (
                      <div className="text-[10px] text-white/40 px-2 py-1">No folders yet.</div>
                    ) : (
                      folders.map((folder) => {
                        const folderPages = pages.filter((p) => p.folderId === folder.id);
                        return (
                          <div
                            key={folder.id}
                            onClick={() => onToggleFolderCollapse && onToggleFolderCollapse(folder.id)}
                            className="group flex items-center justify-between px-2 py-1 rounded-lg text-xs cursor-pointer hover:bg-white/10 text-white/80 transition"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <Folder className="w-3 h-3 text-indigo-400 shrink-0" />
                              <span className="truncate text-[11px]">{folder.name}</span>
                              <span className="text-[9px] font-mono text-white/40">({folderPages.length})</span>
                            </div>
                            {onRenameFolder && (
                              <button
                                onClick={(e) => onRenameFolder(folder, e)}
                                className="opacity-0 group-hover:opacity-100 text-[10px] text-white/50 hover:text-white px-1"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Controls */}
      <div className="pt-2 mt-auto border-t border-white/10 space-y-1 shrink-0">
        {openTrash && (
          <button
            onClick={openTrash}
            title={collapsed ? `Trash (${trashCount})` : undefined}
            className={`relative flex items-center w-full gap-3 rounded-xl transition text-white/60 hover:text-rose-400 liquid-glass-hover cursor-pointer ${
              collapsed ? "justify-center p-2" : "px-3 py-2 text-xs"
            }`}
          >
            <div className="relative">
              <Trash2 className="w-4 h-4 shrink-0" />
              {collapsed && trashCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </div>
            {!collapsed && (
              <div className="flex items-center justify-between w-full">
                <span>Trash</span>
                {trashCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full font-semibold">
                    {trashCount}
                  </span>
                )}
              </div>
            )}
          </button>
        )}

        {openSettings && (
          <button
            onClick={openSettings}
            className={`flex items-center w-full gap-3 rounded-xl transition text-white/60 hover:text-white liquid-glass-hover cursor-pointer ${
              collapsed ? "justify-center p-2" : "px-3 py-2 text-xs"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Settings</span>}
          </button>
        )}

        {toggleTheme && (
          <button
            onClick={toggleTheme}
            className={`flex items-center w-full gap-3 rounded-xl transition text-white/60 hover:text-white liquid-glass-hover cursor-pointer ${
              collapsed ? "justify-center p-2" : "px-3 py-2 text-xs"
            }`}
          >
            {theme === "white" ? <Moon className="w-4 h-4 shrink-0" /> : <Sun className="w-4 h-4 shrink-0" />}
            {!collapsed && <span>{theme === "white" ? "Dark Theme" : "Light Theme"}</span>}
          </button>
        )}
      </div>
    </aside>
  );
}

export { LiquidGlassSidebar };
