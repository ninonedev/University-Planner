import { Workspace } from "@/types/workspace";

export function ensureCleanSlateMigration(): boolean {
  if (typeof window === "undefined") return false;
  if (localStorage.getItem("uni_planner_clean_slate_v3") === "true") return false;
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("uni_planner_") && k !== "uni_planner_clean_slate_v3") {
      keysToRemove.push(k);
    }
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
  try {
    if (window.indexedDB) {
      window.indexedDB.deleteDatabase("UniPlannerBooksDB");
    }
  } catch {}
  localStorage.setItem("uni_planner_clean_slate_v3", "true");
  return true;
}

export function getWorkspaceKey(workspaceId: string, key: string): string {
  return `uni_planner_${workspaceId}_${key}`;
}

export function initWorkspaces(): { workspaces: Workspace[]; activeId: string } {
  if (typeof window === "undefined") {
    const defaultWs: Workspace = {
      id: "ws_default",
      name: "My Semester",
      icon: "🎓",
      createdAt: Date.now(),
    };
    return { workspaces: [defaultWs], activeId: defaultWs.id };
  }

  try {
    ensureCleanSlateMigration();
    const savedWorkspaces = localStorage.getItem("uni_planner_workspaces");

    if (!savedWorkspaces) {
      const defaultWs: Workspace = {
        id: "ws_default",
        name: "My Semester",
        icon: "🎓",
        createdAt: Date.now(),
      };

      // Safe migration: clone existing un-prefixed keys to ws_default without deleting originals
      const legacyKeys = ["pages", "classes", "tasks", "timetable_events", "folders"];
      for (const k of legacyKeys) {
        const oldVal = localStorage.getItem(`uni_planner_${k}`);
        if (oldVal !== null) {
          localStorage.setItem(getWorkspaceKey(defaultWs.id, k), oldVal);
        }
      }

      localStorage.setItem("uni_planner_workspaces", JSON.stringify([defaultWs]));
      localStorage.setItem("uni_planner_active_workspace_id", defaultWs.id);
      return { workspaces: [defaultWs], activeId: defaultWs.id };
    }

    const workspaces: Workspace[] = JSON.parse(savedWorkspaces);
    const activeId = localStorage.getItem("uni_planner_active_workspace_id") || workspaces[0]?.id || "ws_default";
    return { workspaces, activeId };
  } catch (e) {
    console.error("Failed to initialize workspaces:", e);
    const fallbackWs: Workspace = {
      id: "ws_default",
      name: "My Semester",
      icon: "🎓",
      createdAt: Date.now(),
    };
    return { workspaces: [fallbackWs], activeId: fallbackWs.id };
  }
}
