"use client";

import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";
import React, { useState } from "react";
import { useIsWindows, formatShortcut } from "../lib/platform";
import { useGlidingIndicator } from "../lib/motion";
import {
  BarChart2,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  GraduationCap,
  Layers,
  Library,
  Moon,
  Search,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import NotesHeaderActions from "@/components/NotesHeaderActions";

export type NavTab =
  | "coursehub"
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
  profileSlot?: React.ReactNode;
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
  activePageId?: string;
  isNotesDropdownOpen?: boolean;
  setIsNotesDropdownOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  onSelectFolder?: (folderId: string) => void;
  onSelectPage?: (pageId: string) => void;
  onCreatePageInFolder?: () => void;
  onCreateFolder?: () => void;
  onNoteImported?: (note: any) => void;
  onOpenPdfModal?: () => void;
  onToggleFolderCollapse?: (folderId: string) => void;
  onRenameFolder?: (folder: any, e: React.MouseEvent) => void;
  onDeletePage?: (pageId: string, e: React.MouseEvent) => void;
  onMovePageToFolder?: (pageId: string, folderId: string | undefined) => void;
}

const FOLDER_COLOR_MAP: Record<string, { bg: string; glow: string }> = {
  emerald: { bg: "bg-emerald-400", glow: "shadow-[0_0_8px_rgba(52,211,153,0.6)]" },
  green: { bg: "bg-emerald-400", glow: "shadow-[0_0_8px_rgba(52,211,153,0.6)]" },
  teal: { bg: "bg-teal-400", glow: "shadow-[0_0_8px_rgba(45,212,191,0.6)]" },
  blue: { bg: "bg-sky-400", glow: "shadow-[0_0_8px_rgba(56,189,248,0.6)]" },
  indigo: { bg: "bg-indigo-400", glow: "" },
  purple: { bg: "bg-purple-400", glow: "shadow-[0_0_8px_rgba(192,132,252,0.5)]" },
  violet: { bg: "bg-violet-400", glow: "shadow-[0_0_8px_rgba(167,139,250,0.5)]" },
  cyan: { bg: "bg-cyan-400", glow: "shadow-[0_0_8px_rgba(34,211,238,0.5)]" },
  sky: { bg: "bg-sky-400", glow: "shadow-[0_0_8px_rgba(56,189,248,0.5)]" },
  pink: { bg: "bg-pink-400", glow: "shadow-[0_0_8px_rgba(244,114,182,0.6)]" },
  rose: { bg: "bg-rose-400", glow: "shadow-[0_0_8px_rgba(251,113,133,0.6)]" },
  orange: { bg: "bg-orange-400", glow: "shadow-[0_0_8px_rgba(251,146,60,0.6)]" },
  amber: { bg: "bg-amber-400", glow: "shadow-[0_0_8px_rgba(251,191,36,0.6)]" },
  yellow: { bg: "bg-yellow-400", glow: "shadow-[0_0_8px_rgba(250,204,21,0.6)]" },
};

export default function LiquidGlassSidebar({
  activeTab,
  setActiveTab,
  openSettings,
  profileSlot,
  openSearch,
  openTrash,
  trashCount = 0,
  incompleteTodosCount = 0,
  upcomingExamsCount = 0,
  theme = "dark",
  toggleTheme,
  folders = [],
  pages = [],
  activePageId = "",
  isNotesDropdownOpen = true,
  setIsNotesDropdownOpen,
  onSelectFolder,
  onSelectPage,
  onCreatePageInFolder,
  onCreateFolder,
  onNoteImported,
  onOpenPdfModal,
  onRenameFolder,
  onMovePageToFolder,
}: LiquidGlassSidebarProps) {
  const isWindows = useIsWindows();
  const [collapsed, setCollapsed] = useState(false);
  const [isTogglingCollapse, setIsTogglingCollapse] = useState(false);

  const handleSetCollapsed = React.useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setCollapsed(next);
  }, []);
  const [isMacDesktop, setIsMacDesktop] = useState(false);

  React.useEffect(() => {
    const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    setIsMacDesktop(inTauri && /Mac/i.test(navigator.platform || navigator.userAgent || ""));
  }, []);
  const [hasMounted, setHasMounted] = useState(false);

  React.useEffect(() => {
    setHasMounted(true);
  }, []);

  React.useEffect(() => {
    const onToggle = () => handleSetCollapsed((prev) => !prev);
    window.addEventListener("toggle-left-sidebar", onToggle);
    return () => window.removeEventListener("toggle-left-sidebar", onToggle);
  }, []);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [sidebarCourseColors, setSidebarCourseColors] = React.useState<Record<string, string>>(() => getSavedCourseColors());
  React.useEffect(() => {
    const handleColorChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ colors?: Record<string, string> }>;
      if (customEvent.detail?.colors) {
        setSidebarCourseColors(customEvent.detail.colors);
      } else {
        setSidebarCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("uni_planner_color_change", handleColorChange);
    return () => window.removeEventListener("uni_planner_color_change", handleColorChange);
  }, []);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const {
    containerRef: navRef,
    setItemRef: setNavItemRef,
    rect: activePillRect,
    measure: measureActivePill,
  } = useGlidingIndicator<NavTab>(activeTab, [isNotesDropdownOpen, folders.length, pages.length, Object.keys(expandedFolders).join(",")]);

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => measureActivePill());
    const t = window.setTimeout(measureActivePill, 235);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [collapsed, measureActivePill]);

  const toggleFolderExpand = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  };

  const navItems: { id: NavTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "coursehub", label: "Course Hub", icon: Compass },
    { id: "planner", label: "Academic Planner", icon: Calendar },
    { id: "notes", label: "Lecture Notes", icon: BookOpen },
    { id: "grades", label: "Grades & Exam Readiness", icon: GraduationCap, badge: hasMounted ? upcomingExamsCount : 0 },
    { id: "timetable", label: "Timetable", icon: Clock },
    { id: "todos", label: "Tasks / Deadlines", icon: CheckSquare, badge: hasMounted ? incompleteTodosCount : 0 },
    { id: "coursebooks", label: "Library", icon: Library },
    { id: "pomodoro", label: "Focus Timer", icon: Clock },
    { id: "flashcards", label: "Flashcards & Active Recall", icon: Layers },
    { id: "analytics", label: "Analytics", icon: BarChart2 },
  ];

  return (
      <aside
      className={`relative my-2 ml-2 flex flex-col shrink-0 apple-liquid-panel bg-[#0c0d12] rounded-2xl p-3 select-none text-[var(--text-main)] z-30 overflow-hidden [contain:layout_style] transition-[width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        collapsed ? "w-16" : "w-80"
      } ${isMacDesktop ? "pt-9" : ""}`}
    >
      {isMacDesktop && (
        <div
          data-tauri-drag-region
          className="absolute top-0 left-0 right-0 h-8 rounded-t-3xl z-40"
        />
      )}

      {/* Header: Fixed-track Workspace Switcher + Collapse/Expand Toggle */}
      <div className="pb-2.5 border-b border-white/10 shrink-0 relative z-50 min-h-[42px] flex items-center overflow-visible">
        <div
          className={`w-[256px] shrink-0 pr-2 transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed ? "opacity-0 -translate-x-2 pointer-events-none" : "opacity-100 translate-x-0"
          }`}
        >
          <WorkspaceSwitcher />
        </div>
        <button
          type="button"
          onClick={() => {
            const root = document.documentElement;
            root.setAttribute("data-sidebar-animating", "true");
            const w = window as unknown as { __sidebarAnimTimer?: number };
            if (w.__sidebarAnimTimer) window.clearTimeout(w.__sidebarAnimTimer);
            w.__sidebarAnimTimer = window.setTimeout(() => {
              root.removeAttribute("data-sidebar-animating");
            }, 260);
            handleSetCollapsed((prev) => !prev);
          }}
          className={`absolute right-0 top-0.5 w-10 h-8 flex items-center justify-center rounded-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-[transform,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-95`}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft
            className={`w-4 h-4 transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>
      </div>

      {/* Search Trigger */}
      {openSearch && (
        <div className="pt-2.5 pb-2 shrink-0">
          <button
            onClick={openSearch}
            title={collapsed ? "Quick Search (⌘K)" : undefined}
            className={`flex items-center w-full h-9 rounded-[11px] text-xs text-zinc-300 hover:text-white apple-liquid-pill whitespace-nowrap overflow-hidden transition-colors duration-150 cursor-pointer hover:border-white/25 active:scale-[0.98] ${
              collapsed ? "justify-center px-0 gap-0" : "pl-3 pr-2.5 gap-3"
            }`}
          >
            <Search className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <div
              className={`flex items-center justify-between min-w-0 transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed
                  ? "w-0 overflow-hidden opacity-0 -translate-x-1.5 pointer-events-none"
                  : "flex-1 opacity-100 translate-x-0"
              }`}
            >
              <span className="font-medium">Quick Search</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-black/40 rounded-lg border border-white/10 text-zinc-400 shadow-sm shrink-0">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>
      )}

      {/* Nav items list */}
      <nav
        ref={navRef as React.RefObject<HTMLElement>}
        className="relative flex-1 overflow-y-auto overflow-x-hidden space-y-1.5 pt-1 pb-14 custom-scrollbar"
      >
        {activePillRect.ready && (
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(0, ${activePillRect.top}px, 0)`,
              width: "100%",
              height: `${activePillRect.height}px`,
              transition:
                "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="pointer-events-none absolute top-0 left-0 rounded-[11px] apple-liquid-glass-active shadow-lg z-0 will-change-transform"
          />
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isNotes = item.id === "notes";

          return (
            <div key={item.id} className="space-y-1">
              <div
                ref={setNavItemRef(item.id)}
                onClick={() => setActiveTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`group relative z-10 flex items-center h-10 gap-2.5 rounded-[11px] ${collapsed ? "px-[11px]" : "px-3"} text-xs font-medium whitespace-nowrap overflow-hidden transition-colors duration-150 cursor-pointer active:scale-[0.985] ${
                  isActive
                    ? "text-white font-semibold"
                    : "text-zinc-300 hover:text-white hover:bg-white/[0.05] border border-transparent"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? "text-white" : "text-zinc-400 group-hover:text-white"
                  }`}
                />

                <div
                  className={`flex items-center gap-2 w-[238px] shrink-0 min-w-0 transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    collapsed ? "opacity-0 -translate-x-1.5 pointer-events-none" : "opacity-100 translate-x-0"
                  }`}
                >
                  <span className="truncate tracking-tight text-left flex-1">
                    {item.label}
                  </span>

                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[10px] tabular-nums rounded-full bg-white/[0.08] text-zinc-100 border border-white/[0.10] shrink-0">
                      {item.badge}
                    </span>
                  )}

                  {isNotes && setIsNotesDropdownOpen && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsNotesDropdownOpen((prev) => !prev);
                      }}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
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
              </div>

              {/* TREE BRANCH FOLDERS + NESTED NOTES */}
              {(isNotes && isNotesDropdownOpen) && (
                <div
                  className={`grid transition-opacity duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    collapsed ? "grid-rows-[0fr] opacity-0 pointer-events-none" : "grid-rows-[1fr] opacity-100"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="pt-1 pb-2 pl-1">
                  <div className="mb-2">
                    <NotesHeaderActions
                      availableSubjects={folders.map((f) => f.name)}
                      onCreatePage={() => onCreatePageInFolder && onCreatePageInFolder()}
                      onCreateFolder={() => onCreateFolder && onCreateFolder()}
                      onNoteCreated={(note) => onNoteImported && onNoteImported(note)}
                      onOpenPdfModal={() => onOpenPdfModal && onOpenPdfModal()}
                    />
                  </div>

                  {folders.length === 0 && pages.filter((p) => !p.folderId).length === 0 ? (
                    <div className="text-[11px] text-zinc-500 pl-6 py-1">No folders or notes yet.</div>
                  ) : (
                    <div className="relative pl-1">
                      {/* Vertical continuous trunk line for folders & notes */}
                      <div className="absolute left-[17px] top-0 bottom-3 w-[1.5px] bg-white/10" />

                      {/* Quick / Unfiled Notes Folder */}
                      {(() => {
                        const unfiled = pages.filter((p) => !p.folderId);
                        if (unfiled.length === 0) return null;
                        const isExpanded = expandedFolders["unfiled_notes"] ?? true;

                        return (
                          <div className="relative">
                            {/* FOLDER ROW */}
                            <div
                              onDragOver={(e) => {
                                if (!onMovePageToFolder) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                if (dragOverFolderId !== "unfiled_notes") setDragOverFolderId("unfiled_notes");
                              }}
                              onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverFolderId === "unfiled_notes") {
                                  setDragOverFolderId(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const noteId = e.dataTransfer.getData("application/x-uni-note") || draggedNoteId;
                                setDragOverFolderId(null);
                                setDraggedNoteId(null);
                                if (noteId && onMovePageToFolder) {
                                  onMovePageToFolder(noteId, undefined);
                                  setExpandedFolders((prev) => ({ ...prev, unfiled_notes: true }));
                                }
                              }}
                              className={`relative flex items-center group/item cursor-pointer rounded-xl transition ${
                                dragOverFolderId === "unfiled_notes" ? "ring-1 ring-indigo-400/70 bg-white/[0.08]" : ""
                              }`}
                              onClick={() => {
                                setExpandedFolders((prev) => ({
                                  ...prev,
                                  unfiled_notes: !(prev.unfiled_notes ?? true),
                                }));
                                if (unfiled.length > 0 && onSelectPage) {
                                  setActiveTab("notes");
                                  onSelectPage(unfiled[0].id);
                                }
                              }}
                            >
                              <div className="relative w-7 h-7 shrink-0 flex items-center">
                                <div className="absolute left-[17px] top-0 w-3 h-3.5 border-b-[1.5px] border-l-[1.5px] border-white/[0.10] rounded-bl-[6px]" />
                                {folders.length === 0 && !isExpanded && (
                                  <div className="absolute left-[17px] top-3.5 w-[2px] h-3.5 bg-[#0d0d11]" />
                                )}
                              </div>

                              <div className="flex-1 flex items-center justify-between py-1.5 px-2.5 rounded-xl hover:bg-white/[0.06] transition group/row min-w-0">
                                <div className="flex items-center gap-2 truncate min-w-0 pr-1">
                                  <span className="w-2 h-2 rounded-full shrink-0 bg-slate-400 shadow-[0_0_8px_rgba(148,163,184,0.5)]" />
                                  <span
                                    className="truncate text-xs font-normal text-zinc-300 group-hover/row:text-white transition"
                                    title="Quick Notes"
                                  >
                                    Quick Notes
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[10px] tabular-nums text-zinc-500">
                                    ({unfiled.length})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExpandedFolders((prev) => ({
                                        ...prev,
                                        unfiled_notes: !(prev.unfiled_notes ?? true),
                                      }));
                                    }}
                                    className="p-1 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer"
                                    title={isExpanded ? "Collapse notes" : "Show notes"}
                                  >
                                    <ChevronDown
                                      className={`w-3 h-3 transition-transform duration-200 ${
                                        isExpanded ? "rotate-0" : "-rotate-90"
                                      }`}
                                    />
                                  </button>
                                  <div className="w-[28px] shrink-0" aria-hidden="true" />
                                </div>
                              </div>
                            </div>

                            {/* Unfiled notes branch */}
                            {isExpanded && (
                              <div className="relative pl-7 space-y-0.5 mt-0.5 mb-1">
                                <div className="absolute left-[33px] top-0 bottom-2.5 w-[1px] bg-white/10" />
                                {unfiled.map((page, pageIdx) => {
                                  const isLastPage = pageIdx === unfiled.length - 1;
                                  const isSelectedPage = activePageId === page.id;

                                  return (
                                    <div
                                      key={page.id}
                                      draggable={!!onMovePageToFolder}
                                      onDragStart={(e) => {
                                        e.stopPropagation();
                                        e.dataTransfer.effectAllowed = "move";
                                        e.dataTransfer.setData("application/x-uni-note", page.id);
                                        setDraggedNoteId(page.id);
                                      }}
                                      onDragEnd={() => {
                                        setDraggedNoteId(null);
                                        setDragOverFolderId(null);
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveTab("notes");
                                        if (onSelectPage) onSelectPage(page.id);
                                      }}
                                      className={`relative flex items-center group/page cursor-pointer transition ${
                                        draggedNoteId === page.id ? "opacity-45" : ""
                                      }`}
                                    >
                                      <div className="relative w-5 h-6 shrink-0 flex items-center">
                                        <div className="absolute left-[6px] top-0 w-2.5 h-3 border-b border-l border-white/[0.10] rounded-bl-[4px]" />
                                        {isLastPage && (
                                          <div className="absolute left-[6px] top-3 w-[2px] h-3 bg-[#0d0d11]" />
                                        )}
                                      </div>
                                      <div
                                        className={`flex-1 flex items-center justify-between gap-1.5 py-1 px-2.5 rounded-xl text-[11px] min-w-0 transition ${
                                          isSelectedPage
                                            ? "apple-liquid-glass-active text-zinc-100 font-medium"
                                            : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
                                        }`}
                                      >
                                        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                                          <FileText className="w-3 h-3 shrink-0 text-zinc-500" />
                                          <span className="truncate" title={page.title || "Untitled Note"}>
                                            {page.title || "Untitled Note"}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {folders.map((folder, index) => {
                        const folderPages = pages.filter((p) => p.folderId === folder.id);
                        const isExpanded = !!expandedFolders[folder.id];
                        const isLastFolder = index === folders.length - 1;
                        const resolvedColorKey = getThemeForCourse(
                          folder.name,
                          sidebarCourseColors
                        ).name.toLowerCase();
                        const colorConf =
                          FOLDER_COLOR_MAP[resolvedColorKey] ||
                          FOLDER_COLOR_MAP[folder.color?.toLowerCase() || ""] || {
                            bg: "bg-indigo-400",
                            glow: "",
                          };

                        return (
                          <div key={folder.id} className="relative">
                            {/* FOLDER ROW */}
                            <div
                              onDragOver={(e) => {
                                if (!onMovePageToFolder) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
                              }}
                              onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverFolderId === folder.id) {
                                  setDragOverFolderId(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const noteId = e.dataTransfer.getData("application/x-uni-note") || draggedNoteId;
                                setDragOverFolderId(null);
                                setDraggedNoteId(null);
                                if (noteId && onMovePageToFolder) {
                                  onMovePageToFolder(noteId, folder.id);
                                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                                }
                              }}
                              className={`relative flex items-center group/item cursor-pointer rounded-xl transition ${
                                dragOverFolderId === folder.id ? "ring-1 ring-indigo-400/70 bg-white/[0.08]" : ""
                              }`}
                              onClick={() => {
                                setExpandedFolders((prev) => ({
                                  ...prev,
                                  [folder.id]: !prev[folder.id],
                                }));
                                if (onSelectFolder) onSelectFolder(folder.id);
                                setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                              }}
                            >
                              <div className="relative w-7 h-7 shrink-0 flex items-center">
                                <div className="absolute left-[17px] top-0 w-3 h-3.5 border-b-[1.5px] border-l-[1.5px] border-white/[0.10] rounded-bl-[6px]" />
                                {isLastFolder && !isExpanded && (
                                  <div className="absolute left-[17px] top-3.5 w-[2px] h-3.5 bg-[#0d0d11]" />
                                )}
                              </div>

                              <div className="flex-1 flex items-center justify-between py-1.5 px-2.5 rounded-xl hover:bg-white/[0.06] transition group/row min-w-0">
                                <div className="flex items-center gap-2 truncate min-w-0 pr-1">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${colorConf.bg} ${colorConf.glow}`}
                                  />
                                  <span
                                    className="truncate text-xs font-normal text-zinc-300 group-hover/row:text-white transition"
                                    title={folder.name}
                                  >
                                    {folder.name}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[10px] tabular-nums text-zinc-500">
                                    ({folderPages.length})
                                  </span>
                                  {folderPages.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={(e) => toggleFolderExpand(folder.id, e)}
                                      className="p-1 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer"
                                      title={isExpanded ? "Collapse notes" : "Show notes"}
                                    >
                                      <ChevronDown
                                        className={`w-3 h-3 transition-transform duration-200 ${
                                          isExpanded ? "rotate-0" : "-rotate-90"
                                        }`}
                                      />
                                    </button>
                                  )}
                                  {onRenameFolder && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onRenameFolder(folder, e);
                                      }}
                                      className="opacity-0 group-hover/row:opacity-100 text-[10px] text-zinc-400 hover:text-white px-1.5 py-0.5 rounded-md hover:bg-white/10 transition cursor-pointer"
                                      title="Rename folder"
                                    >
                                      Edit
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* NESTED NOTE PAGES TREE */}
                            {isExpanded && folderPages.length > 0 && (
                              <div className="relative pl-7 space-y-0.5 mt-0.5 mb-1">
                                <div className="absolute left-[33px] top-0 bottom-2.5 w-[1px] bg-white/10" />

                                {folderPages.map((page, pageIdx) => {
                                  const isLastPage = pageIdx === folderPages.length - 1;
                                  const isSelectedPage = activePageId === page.id;

                                  return (
                                    <div
                                      key={page.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveTab("notes");
                                        if (onSelectPage) {
                                          onSelectPage(page.id);
                                        }
                                      }}
                                      className="relative flex items-center group/page cursor-pointer"
                                    >
                                      <div className="relative w-5 h-6 shrink-0 flex items-center">
                                        <div className="absolute left-[6px] top-0 w-2.5 h-3 border-b border-l border-white/[0.10] rounded-bl-[4px]" />
                                        {isLastPage && (
                                          <div className="absolute left-[6px] top-3 w-[2px] h-3 bg-[#0d0d11]" />
                                        )}
                                      </div>

                                      <div
                                        className={`flex-1 flex items-center justify-between gap-1.5 py-1 px-2.5 rounded-xl text-[11px] min-w-0 transition ${
                                          isSelectedPage
                                            ? "apple-liquid-glass-active text-zinc-100 font-medium"
                                            : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
                                        }`}
                                      >
                                        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                                          <FileText className="w-3 h-3 shrink-0 text-zinc-500" />
                                          <span className="truncate" title={page.title || "Untitled Note"}>
                                            {page.title || "Untitled Note"}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Controls */}
      <div className="pt-2.5 mt-auto border-t border-white/10 space-y-1 shrink-0">
        {React.isValidElement(profileSlot) ? React.cloneElement(profileSlot as React.ReactElement<{ collapsed?: boolean }>, { collapsed }) : profileSlot}
        {openSettings && (
          <button
            onClick={openSettings}
            title={collapsed ? "Settings" : undefined}
            className="flex items-center w-full h-9 px-3 gap-2.5 rounded-[11px] whitespace-nowrap overflow-hidden transition-colors duration-150 text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer text-xs font-medium"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span
              className={`w-[230px] shrink-0 text-left transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? "opacity-0 -translate-x-1.5 pointer-events-none" : "opacity-100 translate-x-0"
              }`}
            >
              Settings
            </span>
          </button>
        )}

        {openTrash && (
          <button
            onClick={openTrash}
            title={collapsed ? `Trash (${hasMounted ? trashCount : 0})` : undefined}
            className="relative flex items-center w-full h-9 px-3 gap-2.5 rounded-[11px] whitespace-nowrap overflow-hidden transition-colors duration-150 text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer text-xs font-medium"
          >
            <div className="relative shrink-0">
              <Trash2 className="w-4 h-4 shrink-0" />
              {hasMounted && trashCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 transition-opacity duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    collapsed ? "opacity-100" : "opacity-0"
                  }`}
                />
              )}
            </div>
            <div
              className={`flex items-center justify-between w-[238px] shrink-0 transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? "opacity-0 -translate-x-1.5 pointer-events-none" : "opacity-100 translate-x-0"
              }`}
            >
              <span>Trash</span>
              {hasMounted && trashCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] tabular-nums bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full font-semibold shadow-[0_0_8px_rgba(244,63,94,0.2)]">
                  {trashCount}
                </span>
              )}
            </div>
          </button>
        )}

        
      </div>
    </aside>
  );
}

export { LiquidGlassSidebar };
