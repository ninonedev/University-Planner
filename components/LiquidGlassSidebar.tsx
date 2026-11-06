"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  CheckSquare,
  FileText,
  BarChart3,
  Layers,
  Timer,
  ChevronLeft,
  ChevronRight,
  Search,
  Settings,
  Trash2,
  Sun,
  Moon,
  GraduationCap
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";

interface LiquidGlassSidebarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  openSettings?: () => void;
  openSearch?: () => void;
  openTrash?: () => void;
  trashCount?: number;
  incompleteTodosCount?: number;
  upcomingExamsCount?: number;
  theme?: string;
  toggleTheme?: () => void;
}

export function LiquidGlassSidebar({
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
}: LiquidGlassSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { activeWorkspace, workspaces, switchWorkspace } = useWorkspace();
  const [showWsMenu, setShowWsMenu] = useState(false);

  const mainNavItems = [
    { id: "planner", label: "Dashboard", icon: LayoutDashboard },
    { id: "timetable", label: "Schedule", icon: Calendar, badge: upcomingExamsCount > 0 ? `${upcomingExamsCount}` : null, badgeColor: "bg-rose-500" },
    { id: "todos", label: "Tasks", icon: CheckSquare, badge: incompleteTodosCount > 0 ? `${incompleteTodosCount}` : null, badgeColor: "bg-white/20" },
    { id: "pomodoro", label: "Focus Timer", icon: Timer },
  ];

  const workspaceNavItems = [
    { id: "coursebooks", label: "Course Books", icon: BookOpen },
    { id: "notes", label: "Study Notes", icon: FileText },
    { id: "flashcards", label: "Flashcards", icon: Layers },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  return (
    <aside
      className={`relative z-40 my-3 ml-3 flex flex-col liquid-glass-sidebar rounded-[28px] overflow-hidden select-none ${
        collapsed ? "w-[68px] p-2" : "w-[260px] p-3"
      }`}
      style={{ height: "calc(100vh - 24px)" }}
    >
      {/* Top Floating Toggle Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute top-4 -right-1 z-50 flex items-center justify-center w-6 h-6 rounded-full liquid-toggle-btn cursor-pointer"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Header: Workspace Badge / Avatar */}
      <div className="relative mb-3 flex items-center gap-2.5 px-1 py-1">
        <button
          onClick={() => setShowWsMenu(!showWsMenu)}
          className={`flex items-center gap-2.5 rounded-2xl p-1.5 transition-all text-left w-full cursor-pointer ${
            showWsMenu ? "bg-white/10" : "hover:bg-white/5"
          }`}
        >
          <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-tr from-orange-500 to-rose-500 text-white font-bold shadow-md shadow-orange-500/20 shrink-0">
            {activeWorkspace.icon || <GraduationCap className="w-5 h-5" />}
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-[#161518] rounded-full" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0 pr-4">
              <div className="text-sm font-semibold text-white truncate tracking-tight">
                {activeWorkspace.name}
              </div>
              <div className="text-[11px] text-white/50 truncate font-mono">
                Academic Workspace
              </div>
            </div>
          )}
        </button>

        {/* Workspace Quick Switcher Dropdown */}
        {showWsMenu && !collapsed && (
          <div className="absolute top-14 left-0 w-full z-50 p-1.5 rounded-2xl bg-[#1a191f]/95 backdrop-blur-xl border border-white/10 shadow-2xl">
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/40 px-2 py-1">
              Switch Semester
            </div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => {
                  switchWorkspace(ws.id);
                  setShowWsMenu(false);
                }}
                className={`flex items-center gap-2 w-full px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer ${
                  ws.id === activeWorkspace.id
                    ? "bg-white/15 text-white font-semibold"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span>{ws.icon || "🎓"}</span>
                <span className="truncate">{ws.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Search Bar / Quick Action (⌘K) */}
      {!collapsed ? (
        <button
          onClick={openSearch}
          className="flex items-center justify-between w-full px-3 py-2 mb-3 rounded-xl liquid-glass-input text-xs text-white/50 hover:text-white/80 transition group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-white/40 group-hover:text-white/70" />
            <span>Search pages...</span>
          </div>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white/10 text-white/60 rounded">
            ⌘K
          </kbd>
        </button>
      ) : (
        <button
          onClick={openSearch}
          className="flex items-center justify-center w-full py-2 mb-3 rounded-xl hover:bg-white/5 text-white/50 hover:text-white transition cursor-pointer"
          title="Search (⌘K)"
        >
          <Search className="w-4 h-4" />
        </button>
      )}

      {/* Navigation Groups Container */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-0.5 custom-scrollbar">
        {/* MAIN Group */}
        <div>
          {!collapsed && (
            <div className="px-2 mb-1.5 text-[10px] font-bold tracking-wider uppercase text-white/35 font-mono">
              Main
            </div>
          )}
          <nav className="space-y-1">
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`relative flex items-center w-full gap-3 rounded-2xl transition-all duration-200 cursor-pointer ${
                    collapsed ? "justify-center p-2.5" : "px-3 py-2 text-left"
                  } ${
                    isActive
                      ? "liquid-glass-active text-white font-medium shadow-sm"
                      : "text-white/65 liquid-glass-hover hover:text-white"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-white/60"}`} />
                  {!collapsed && (
                    <span className="text-xs truncate flex-1 tracking-tight">
                      {item.label}
                    </span>
                  )}
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full text-white ${item.badgeColor} ${
                        collapsed ? "absolute top-1 right-1 w-2 h-2 p-0 rounded-full" : ""
                      }`}
                    >
                      {collapsed ? "" : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* WORKSPACE Group */}
        <div>
          {!collapsed && (
            <div className="px-2 mb-1.5 text-[10px] font-bold tracking-wider uppercase text-white/35 font-mono">
              Workspace
            </div>
          )}
          <nav className="space-y-1">
            {workspaceNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`relative flex items-center w-full gap-3 rounded-2xl transition-all duration-200 cursor-pointer ${
                    collapsed ? "justify-center p-2.5" : "px-3 py-2 text-left"
                  } ${
                    isActive
                      ? "liquid-glass-active text-white font-medium shadow-sm"
                      : "text-white/65 liquid-glass-hover hover:text-white"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-white/60"}`} />
                  {!collapsed && (
                    <span className="text-xs truncate flex-1 tracking-tight">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Controls: Theme Toggle & Settings & User Profile */}
      <div className="pt-2 mt-auto border-t border-white/10 space-y-1">
        {/* Trash Bin Button */}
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

        {/* Settings Button */}
        {openSettings && (
          <button
            onClick={openSettings}
            title={collapsed ? "Settings" : undefined}
            className={`flex items-center w-full gap-3 rounded-xl transition text-white/60 hover:text-white liquid-glass-hover cursor-pointer ${
              collapsed ? "justify-center p-2" : "px-3 py-2 text-xs"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Settings</span>}
          </button>
        )}

        {/* Night mode toggle row matching the screenshot */}
        {!collapsed ? (
          <div className="flex items-center justify-between px-3 py-2 text-xs text-white/65">
            <div className="flex items-center gap-2.5">
              {theme === "dark" ? <Moon className="w-3.5 h-3.5 text-indigo-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              <span>Night mode</span>
            </div>
            {toggleTheme && (
              <button
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className={`relative w-8 h-4 rounded-full transition-colors cursor-pointer ${
                  theme === "dark" ? "bg-indigo-500" : "bg-white/20"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${
                    theme === "dark" ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            )}
          </div>
        ) : (
          toggleTheme && (
            <button
              onClick={toggleTheme}
              title="Toggle theme"
              className="flex items-center justify-center w-full p-2 text-white/60 hover:text-white cursor-pointer"
            >
              {theme === "dark" ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>
          )
        )}
      </div>
    </aside>
  );
}
