import { purgeWorkspaceData } from "@/lib/storage";
"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Workspace, WorkspaceContextType } from "@/types/workspace";
import { initWorkspaces } from "@/lib/workspaceStorage";

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("ws_default");
  const [activeSubjectFocus, setActiveSubjectFocus] = useState<string | "all">("all");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const { workspaces: loadedWorkspaces, activeId } = initWorkspaces();
    setWorkspaces(loadedWorkspaces);
    setActiveWorkspaceId(activeId);
    setIsLoaded(true);
  }, []);

  const activeWorkspace: Workspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ||
    workspaces[0] || {
      id: "ws_default",
      name: "Winter 2026",
      icon: "🎓",
      createdAt: Date.now(),
    };

  const switchWorkspace = (workspaceId: string) => {
    if (workspaceId === activeWorkspaceId) return;
    setActiveWorkspaceId(workspaceId);
    setActiveSubjectFocus("all");
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_active_workspace_id", workspaceId);
    }
  };

  const createWorkspace = (name: string, icon = "🎓"): Workspace => {
    const newWs: Workspace = {
      id: "ws_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 6),
      name: name.trim() || "New Semester",
      icon,
      createdAt: Date.now(),
    };
    const updated = [...workspaces, newWs];
    setWorkspaces(updated);
    setActiveWorkspaceId(newWs.id);
    setActiveSubjectFocus("all");
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_workspaces", JSON.stringify(updated));
      localStorage.setItem("uni_planner_active_workspace_id", newWs.id);
    }
    return newWs;
  };

  const renameWorkspace = (workspaceId: string, newName: string) => {
    const updated = workspaces.map((w) => (w.id === workspaceId ? { ...w, name: newName.trim() } : w));
    setWorkspaces(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_workspaces", JSON.stringify(updated));
    }
  };

  const deleteWorkspace = async (workspaceId: string) => {
    if (workspaces.length <= 1) return;
    const remaining = workspaces.filter((w) => w.id !== workspaceId);
    const nextActive = remaining[0]?.id || "ws_default";
    setWorkspaces(remaining);
    setActiveWorkspaceId(nextActive);
    setActiveSubjectFocus("all");
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_workspaces", JSON.stringify(remaining));
      localStorage.setItem("uni_planner_active_workspace_id", nextActive);
    }
    // Issue 5: Purge disk files, IndexedDB books, and localStorage for the deleted workspace
    try {
      await purgeWorkspaceData(workspaceId);
    } catch (err) {
      console.error("Error during workspace data cleanup:", err);
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        switchWorkspace,
        createWorkspace,
        renameWorkspace,
        deleteWorkspace,
        activeSubjectFocus,
        setSubjectFocus: setActiveSubjectFocus,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
