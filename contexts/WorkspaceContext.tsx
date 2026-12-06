"use client";

import { purgeWorkspaceData } from "@/lib/storage";
import React, { createContext, useContext, useState, useEffect } from "react";
import { Workspace, WorkspaceContextType } from "@/types/workspace";
import { initWorkspaces } from "@/lib/workspaceStorage";

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);
const TRASHED_WORKSPACES_KEY = "uni_planner_trashed_workspaces";

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [trashedWorkspaces, setTrashedWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("ws_default");
  const [activeSubjectFocus, setActiveSubjectFocus] = useState<string | "all">("all");

  useEffect(() => {
    const { workspaces: loadedWorkspaces, activeId } = initWorkspaces();
    let loadedTrashed: Workspace[] = [];
    if (typeof window !== "undefined") {
      try {
        const rawTrashed = localStorage.getItem(TRASHED_WORKSPACES_KEY);
        if (rawTrashed) {
          const parsed = JSON.parse(rawTrashed);
          if (Array.isArray(parsed)) loadedTrashed = parsed;
        }
      } catch {}
    }
    const trashedIds = new Set(loadedTrashed.map((w) => w.id));
    const cleanActiveList = loadedWorkspaces.filter((w) => !trashedIds.has(w.id));
    const finalWorkspaces = cleanActiveList.length > 0 ? cleanActiveList : loadedWorkspaces;
    const finalActiveId = finalWorkspaces.some((w) => w.id === activeId)
      ? activeId
      : finalWorkspaces[0]?.id || "ws_default";

    setWorkspaces(finalWorkspaces);
    setTrashedWorkspaces(loadedTrashed);
    setActiveWorkspaceId(finalActiveId);
  }, []);

  const persistTrashed = (list: Workspace[]) => {
    setTrashedWorkspaces(list);
    if (typeof window !== "undefined") {
      localStorage.setItem(TRASHED_WORKSPACES_KEY, JSON.stringify(list));
    }
  };

  const activeWorkspace: Workspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ||
    workspaces[0] || {
      id: "ws_default",
      name: "My Semester",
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

  const trashWorkspace = (workspaceId: string) => {
    if (workspaces.length <= 1) return;
    const target = workspaces.find((w) => w.id === workspaceId);
    if (!target) return;

    const remaining = workspaces.filter((w) => w.id !== workspaceId);
    const nextActive = workspaceId === activeWorkspaceId ? (remaining[0]?.id || "ws_default") : activeWorkspaceId;
    const updatedTrashed = [target, ...trashedWorkspaces.filter((w) => w.id !== workspaceId)];

    setWorkspaces(remaining);
    setActiveWorkspaceId(nextActive);
    setActiveSubjectFocus("all");
    persistTrashed(updatedTrashed);

    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_workspaces", JSON.stringify(remaining));
      localStorage.setItem("uni_planner_active_workspace_id", nextActive);
    }
  };

  const restoreWorkspace = (workspaceId: string) => {
    const target = trashedWorkspaces.find((w) => w.id === workspaceId);
    if (!target) return;

    const updatedTrashed = trashedWorkspaces.filter((w) => w.id !== workspaceId);
    const updatedWorkspaces = [...workspaces.filter((w) => w.id !== workspaceId), target];

    persistTrashed(updatedTrashed);
    setWorkspaces(updatedWorkspaces);
    if (typeof window !== "undefined") {
      localStorage.setItem("uni_planner_workspaces", JSON.stringify(updatedWorkspaces));
    }
  };

  const permanentlyDeleteWorkspace = async (workspaceId: string) => {
    const updatedTrashed = trashedWorkspaces.filter((w) => w.id !== workspaceId);
    persistTrashed(updatedTrashed);
    try {
      await purgeWorkspaceData(workspaceId);
    } catch (err) {
      console.error("Error during workspace data cleanup:", err);
    }
  };

  const emptyTrashedWorkspaces = async () => {
    const toPurge = [...trashedWorkspaces];
    persistTrashed([]);
    for (const ws of toPurge) {
      try {
        await purgeWorkspaceData(ws.id);
      } catch (err) {
        console.error("Error purging trashed workspace:", ws.id, err);
      }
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
        trashedWorkspaces,
        activeWorkspace,
        switchWorkspace,
        createWorkspace,
        renameWorkspace,
        trashWorkspace,
        restoreWorkspace,
        permanentlyDeleteWorkspace,
        emptyTrashedWorkspaces,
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
