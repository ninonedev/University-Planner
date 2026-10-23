/**
 * Unified Storage Layer for Uni-Planner
 * Automatically switches between Tauri FileSystem (Native) and localStorage (Browser Dev).
 */

export interface NoteSnapshot {
  timestamp: string;
  title: string;
  markdown: string;
  jsonContent: string;
}

const BASE_FOLDER = "UniPlanner";
const NOTES_DIR = `${BASE_FOLDER}/notes`;
const VAULT_DIR = `${BASE_FOLDER}/vault`;

// Check if running inside the Tauri native runtime
export const isTauri = (): boolean => {
  return typeof window !== "undefined" && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
};

// Initialize folder hierarchy in Documents when running inside Tauri
export async function initStorage(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { exists, mkdir, BaseDirectory } = await import("@tauri-apps/plugin-fs");
    const docBase = BaseDirectory.Document;

    const baseExists = await exists(BASE_FOLDER, { baseDir: docBase });
    if (!baseExists) {
      await mkdir(BASE_FOLDER, { baseDir: docBase, recursive: true });
    }

    const notesExists = await exists(NOTES_DIR, { baseDir: docBase });
    if (!notesExists) {
      await mkdir(NOTES_DIR, { baseDir: docBase, recursive: true });
    }

    const vaultExists = await exists(VAULT_DIR, { baseDir: docBase });
    if (!vaultExists) {
      await mkdir(VAULT_DIR, { baseDir: docBase, recursive: true });
    }
  } catch (err) {
    console.error("Failed to initialize Tauri storage directories:", err);
  }
}

// -------------------------------------------------------------
// Note Storage Operations
// -------------------------------------------------------------

export async function saveNoteToDisk(id: string, noteData: unknown): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${NOTES_DIR}/${id}.json`;
      await writeTextFile(filePath, JSON.stringify(noteData, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed, falling back to localStorage", e);
    }
  }

  // Fallback / Browser
  try {
    const current = JSON.parse(localStorage.getItem("uni_planner_pages") || "[]");
    const idx = current.findIndex((n: { id: string }) => n.id === id);
    if (idx >= 0) {
      current[idx] = noteData;
    } else {
      current.push(noteData);
    }
    localStorage.setItem("uni_planner_pages", JSON.stringify(current));
  } catch (e) {
    console.error("localStorage save failed", e);
  }
}

// -------------------------------------------------------------
// Version History Vault Operations
// -------------------------------------------------------------

export async function getVaultSnapshots(noteId: string): Promise<NoteSnapshot[]> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${VAULT_DIR}/${noteId}.json`;
      const fileExists = await exists(filePath, { baseDir: BaseDirectory.Document });
      if (fileExists) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
      return [];
    } catch (e) {
      console.warn("Failed reading vault from disk, falling back to localStorage", e);
    }
  }

  // Browser Fallback
  try {
    const vault = JSON.parse(localStorage.getItem("uni_planner_backup_vault") || "{}");
    return vault[noteId] || [];
  } catch {
    return [];
  }
}

export async function saveVaultSnapshot(noteId: string, snapshot: NoteSnapshot): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const snapshots = await getVaultSnapshots(noteId);
      snapshots.push(snapshot);
      // Keep latest 50 snapshots
      const trimmed = snapshots.slice(-50);
      const filePath = `${VAULT_DIR}/${noteId}.json`;
      await writeTextFile(filePath, JSON.stringify(trimmed, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Failed saving vault snapshot to disk", e);
    }
  }

  // Browser Fallback
  try {
    const vault = JSON.parse(localStorage.getItem("uni_planner_backup_vault") || "{}");
    if (!vault[noteId]) vault[noteId] = [];
    vault[noteId].push(snapshot);
    if (vault[noteId].length > 50) vault[noteId] = vault[noteId].slice(-50);
    localStorage.setItem("uni_planner_backup_vault", JSON.stringify(vault));
  } catch (e) {
    console.warn("Failed saving vault snapshot to localStorage", e);
  }
}
