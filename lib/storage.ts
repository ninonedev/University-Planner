/**
 * Unified Storage Layer for Uni-Planner
 * Automatically switches between Tauri FileSystem (Native) and localStorage (Browser Dev).
 */

export interface NoteFolder {
  id: string;
  name: string;
  color?: string;
  parentId?: string;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  easeFactor?: number;
  intervalDays?: number;
  nextReviewDate?: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject?: string;
  cards: Flashcard[];
}

export interface StudySessionLog {
  id: string;
  startTime: string;
  durationMinutes: number;
  subject?: string;
  notes?: string;
}

export interface NoteSnapshot {
  timestamp: string;
  title: string;
  markdown: string;
  jsonContent: string;
}

const BASE_FOLDER = "UniPlanner";
const NOTES_DIR = `${BASE_FOLDER}/notes`;
const VAULT_DIR = `${BASE_FOLDER}/vault`;
const DATA_DIR = `${BASE_FOLDER}/data`;

// Detect if running inside the Tauri native runtime
export const isTauri = (): boolean => {
  return typeof window !== "undefined" && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
};

// Initialize folders on disk when running inside Tauri
export async function initFilesystem(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { exists, mkdir, BaseDirectory } = await import("@tauri-apps/plugin-fs");
    const docBase = BaseDirectory.Document;

    for (const dir of [BASE_FOLDER, NOTES_DIR, VAULT_DIR, DATA_DIR]) {
      const dirExists = await exists(dir, { baseDir: docBase });
      if (!dirExists) {
        await mkdir(dir, { baseDir: docBase, recursive: true });
      }
    }
  } catch (err) {
    console.error("Failed to initialize Tauri directories:", err);
  }
}

// -------------------------------------------------------------
// Tasks Storage
// -------------------------------------------------------------

export async function saveLocalTasks(tasks: unknown): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/tasks.json`, JSON.stringify(tasks, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for tasks, falling back to localStorage", e);
    }
  }
  localStorage.setItem("uni_planner_tasks", JSON.stringify(tasks));
}

export async function loadLocalTasks<T = unknown>(): Promise<T | null> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/tasks.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Tauri read failed for tasks, falling back to localStorage", e);
    }
  }
  const raw = localStorage.getItem("uni_planner_tasks");
  return raw ? JSON.parse(raw) : null;
}

// -------------------------------------------------------------
// Grades Storage
// -------------------------------------------------------------

export async function saveLocalGrades(grades: unknown): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/grades.json`, JSON.stringify(grades, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for grades, falling back to localStorage", e);
    }
  }
  localStorage.setItem("uni_planner_grades", JSON.stringify(grades));
}

export async function loadLocalGrades<T = unknown>(): Promise<T | null> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/grades.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Tauri read failed for grades, falling back to localStorage", e);
    }
  }
  const raw = localStorage.getItem("uni_planner_grades");
  return raw ? JSON.parse(raw) : null;
}

// -------------------------------------------------------------
// Note Files Storage
// -------------------------------------------------------------

export async function saveNoteFile(id: string, noteData: unknown): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${NOTES_DIR}/${id}.json`;
      await writeTextFile(filePath, JSON.stringify(noteData, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for note, falling back to localStorage", e);
    }
  }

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
    console.error("localStorage save failed for note", e);
  }
}

// -------------------------------------------------------------
// Study Sessions Storage
// -------------------------------------------------------------

export async function saveStudySessions(sessions: StudySessionLog[]): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/study_sessions.json`, JSON.stringify(sessions, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for study sessions, falling back", e);
    }
  }
  localStorage.setItem("uni_planner_study_sessions", JSON.stringify(sessions));
}

export async function loadStudySessions(): Promise<StudySessionLog[] | null> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/study_sessions.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Tauri read failed for study sessions, falling back", e);
    }
  }
  const raw = localStorage.getItem("uni_planner_study_sessions");
  return raw ? JSON.parse(raw) : null;
}

// -------------------------------------------------------------
// Flashcard Decks Storage
// -------------------------------------------------------------

export async function saveDecks(decks: FlashcardDeck[]): Promise<void> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/flashcards.json`, JSON.stringify(decks, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for decks, falling back", e);
    }
  }
  localStorage.setItem("uni_planner_flashcard_decks", JSON.stringify(decks));
}

export async function loadDecks(): Promise<FlashcardDeck[] | null> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/flashcards.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Tauri read failed for decks, falling back", e);
    }
  }
  const raw = localStorage.getItem("uni_planner_flashcard_decks");
  return raw ? JSON.parse(raw) : null;
}

// -------------------------------------------------------------
// Attachments Storage
// -------------------------------------------------------------

export async function saveAttachmentFile(fileName: string, base64OrBinary: string): Promise<string> {
  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/${fileName}`;
      await writeTextFile(filePath, base64OrBinary, { baseDir: BaseDirectory.Document });
      return filePath;
    } catch (e) {
      console.warn("Tauri attachment save failed", e);
    }
  }
  return fileName;
}

// -------------------------------------------------------------
// Version History Vault Operations
// -------------------------------------------------------------

export async function getVaultSnapshots(noteId: string): Promise<NoteSnapshot[]> {
  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${VAULT_DIR}/${noteId}.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
      return [];
    } catch (e) {
      console.warn("Failed reading vault from disk, falling back", e);
    }
  }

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
