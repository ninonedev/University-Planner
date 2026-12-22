/**
 * Unified Storage Layer for Uni-Planner
 * Automatically switches between Tauri FileSystem (Native Disk) and localStorage (Browser Dev).
 */

export interface NoteFolder {
  id: string;
  name: string;
  color?: string;
  parentId?: string;
  collapsed?: boolean;
  kind?: "folder" | "course";
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  easeFactor: number;
  intervalDays: number;
  nextReviewDate: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  course?: string;
  subject?: string;
  cards: Flashcard[];
}

export interface StudySessionLog {
  id: string;
  course: string;
  durationMinutes: number;
  date: string;
  startTime?: string;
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
const BACKUPS_DIR = `${BASE_FOLDER}/backups`;
const METADATA_FILE = `${DATA_DIR}/app_metadata.json`;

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

    for (const dir of [BASE_FOLDER, NOTES_DIR, VAULT_DIR, DATA_DIR, BACKUPS_DIR]) {
      const dirExists = await exists(dir, { baseDir: docBase });
      if (!dirExists) {
        await mkdir(dir, { baseDir: docBase, recursive: true });
      }
    }

    // Trigger automated weekly silent background backup
    runAutomatedWeeklyBackup().catch((e) => console.warn("Automated backup skipped or failed:", e));
  } catch (err) {
    console.error("Failed to initialize Tauri directories:", err);
  }
}

// -------------------------------------------------------------
// Unified Metadata Storage (folders, trash, todos, classes, settings)
// -------------------------------------------------------------

export interface AppMetadata {
  folders?: any[];
  trashedPages?: any[];
  trashedFolders?: any[];
  trashedExams?: any[];
  trashedSessions?: any[];
  classes?: any[];
  quickTodos?: any[];
  examReadiness?: any;
  layout?: string;
  theme?: string;
  bookCustomFolders?: any[];
  [key: string]: any;
}

let cachedMetadata: AppMetadata | null = null;
let saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export async function loadAppMetadata(): Promise<AppMetadata> {
  if (cachedMetadata) return cachedMetadata;

  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      if (await exists(METADATA_FILE, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(METADATA_FILE, { baseDir: BaseDirectory.Document });
        cachedMetadata = JSON.parse(raw);
        return cachedMetadata || {};
      }
    } catch (e) {
      console.warn("Failed reading app_metadata.json from disk, falling back to localStorage", e);
    }
  }

  // Fallback / One-time migration source
  try {
    const migrated: AppMetadata = {
      folders: JSON.parse(localStorage.getItem("uni_planner_folders") || "[]"),
      trashedPages: JSON.parse(localStorage.getItem("uni_planner_trash") || "[]"),
      trashedFolders: JSON.parse(localStorage.getItem("uni_planner_trashed_folders") || "[]"),
      trashedExams: JSON.parse(localStorage.getItem("uni_planner_trashed_exams") || "[]"),
      trashedSessions: JSON.parse(localStorage.getItem("uni_planner_trashed_sessions") || "[]"),
      classes: JSON.parse(localStorage.getItem("uni_planner_classes") || "[]"),
      quickTodos: JSON.parse(localStorage.getItem("uni_planner_quick_todos") || "[]"),
      examReadiness: JSON.parse(localStorage.getItem("uni_planner_exam_readiness") || "{}"),
      layout: localStorage.getItem("uni_planner_layout") || "list",
      theme: localStorage.getItem("uni_planner_theme") || "dark",
      bookCustomFolders: JSON.parse(localStorage.getItem("uni_planner_book_custom_folders") || "[]")
    };
    cachedMetadata = migrated;
    if (isTauri()) {
      saveAppMetadata(migrated);
    }
    return migrated;
  } catch {
    cachedMetadata = {};
    return cachedMetadata;
  }
}

export function saveAppMetadata(partial: Partial<AppMetadata>): void {
  cachedMetadata = { ...(cachedMetadata || {}), ...partial };

  // Safe helper to sync lightweight metadata without crashing on QuotaExceededError
  const safeSetItem = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // Quota reached or private mode: safely ignore since disk file is source of truth
    }
  };

  // Sync lightweight metadata to browser localStorage as fallback mirror
  if (partial.folders !== undefined) safeSetItem("uni_planner_folders", JSON.stringify(partial.folders));
  if (partial.trashedPages !== undefined) {
    // Strip heavy document bodies (jsonContent/markdown) so trash metadata never exceeds storage quota
    const lightTrash = (partial.trashedPages as any[]).map((p: any) => ({
      id: p.id,
      title: p.title || "Untitled",
      folderId: p.folderId,
      color: p.color,
      deletedAt: p.deletedAt || Date.now(),
    }));
    safeSetItem("uni_planner_trash", JSON.stringify(lightTrash));
  }
  if (partial.trashedFolders !== undefined) safeSetItem("uni_planner_trashed_folders", JSON.stringify(partial.trashedFolders));
  if (partial.trashedExams !== undefined) safeSetItem("uni_planner_trashed_exams", JSON.stringify(partial.trashedExams));
  if (partial.trashedSessions !== undefined) safeSetItem("uni_planner_trashed_sessions", JSON.stringify(partial.trashedSessions));
  if (partial.classes !== undefined) safeSetItem("uni_planner_classes", JSON.stringify(partial.classes));
  // quickTodos is strictly scoped per workspace
  // examReadiness is strictly scoped per workspace
  if (partial.layout !== undefined) safeSetItem("uni_planner_layout", partial.layout);
  if (partial.theme !== undefined) safeSetItem("uni_planner_theme", partial.theme);
  if (partial.bookCustomFolders !== undefined) safeSetItem("uni_planner_book_custom_folders", JSON.stringify(partial.bookCustomFolders));

  // Debounced write to physical disk
  if (isTauri()) {
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(async () => {
      try {
        const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
        await writeTextFile(METADATA_FILE, JSON.stringify(cachedMetadata, null, 2), {
          baseDir: BaseDirectory.Document,
        });
      } catch (e) {
        console.warn("Failed persisting app_metadata.json to disk", e);
      }
    }, 150);
  }
}

// -------------------------------------------------------------
// Note Files Storage & File Deletion
// -------------------------------------------------------------

export async function saveNoteFile(
  id: string,
  title: string,
  markdown: string,
  jsonContent: string,
  extra?: { folderId?: string; color?: string; linkedTaskId?: string; workspaceId?: string }
): Promise<void> {
  let finalWorkspaceId = extra?.workspaceId;

  // If caller didn't pass workspaceId, inspect existing note so we never silently re-assign to default
  if (!finalWorkspaceId) {
    if (isTauri()) {
      try {
        const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
        const filePath = `${NOTES_DIR}/${id}.json`;
        if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
          const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
          const parsed = JSON.parse(raw);
          if (parsed && parsed.workspaceId) {
            finalWorkspaceId = parsed.workspaceId;
          }
        }
      } catch {}
    }
    if (!finalWorkspaceId) {
      try {
        const current = JSON.parse(localStorage.getItem("uni_planner_pages") || "[]");
        const found = current.find((n: { id: string }) => n.id === id);
        if (found && found.workspaceId) {
          finalWorkspaceId = found.workspaceId;
        }
      } catch {}
    }
  }

  const notePayload = {
    id,
    title,
    markdown,
    jsonContent,
    folderId: extra?.folderId,
    color: extra?.color,
    linkedTaskId: extra?.linkedTaskId,
    workspaceId: finalWorkspaceId || "ws_default",
    updatedAt: new Date().toISOString()
  };

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${NOTES_DIR}/${id}.json`;
      await writeTextFile(filePath, JSON.stringify(notePayload, null, 2), {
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
      current[idx] = { ...current[idx], ...notePayload };
    } else {
      current.push(notePayload);
    }
    localStorage.setItem("uni_planner_pages", JSON.stringify(current));
  } catch (e: any) {
    console.error("localStorage save failed for note", e);
    if (typeof window !== "undefined" && e?.name === "QuotaExceededError") {
      window.dispatchEvent(
        new CustomEvent("app-notification", {
          detail: {
            title: "Browser Storage Full",
            body: "Note could not be saved because localStorage quota was exceeded. Remove large embedded images or export a backup.",
            type: "info",
          },
        })
      );
    }
  }
}

export async function deleteNoteFile(id: string): Promise<void> {
  if (isTauri()) {
    try {
      const { remove, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${NOTES_DIR}/${id}.json`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        await remove(filePath, { baseDir: BaseDirectory.Document });
      }
    } catch (e) {
      console.warn(`Failed to delete note file ${id}.json from disk`, e);
    }
  }

  try {
    const current = JSON.parse(localStorage.getItem("uni_planner_pages") || "[]");
    const filtered = current.filter((n: { id: string }) => n.id !== id);
    localStorage.setItem("uni_planner_pages", JSON.stringify(filtered));
  } catch (e) {
    console.error("localStorage delete error", e);
  }
}

export async function loadNoteFiles<T = any[]>(workspaceId?: string): Promise<T | null> {
  const targetWs = workspaceId || "ws_default";

  if (isTauri()) {
    try {
      const { readDir, readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const docBase = BaseDirectory.Document;

      const folderExists = await exists(NOTES_DIR, { baseDir: docBase });
      if (folderExists) {
        const entries = await readDir(NOTES_DIR, { baseDir: docBase });
        const loadedNotes: any[] = [];

        for (const entry of entries) {
          if (entry.isFile && entry.name.endsWith(".json")) {
            try {
              const content = await readTextFile(`${NOTES_DIR}/${entry.name}`, { baseDir: docBase });
              const note = JSON.parse(content);
              const noteWs = note.workspaceId || "ws_default";
              if (noteWs === targetWs) {
                loadedNotes.push(note);
              }
            } catch (err) {
              console.warn(`Failed to parse note file ${entry.name}`, err);
            }
          }
        }

        return loadedNotes as T;
      }
    } catch (e) {
      console.warn("Tauri loadNoteFiles failed, falling back to localStorage", e);
    }
  }

  const raw = localStorage.getItem("uni_planner_pages");
  if (raw) {
    try {
      const all = JSON.parse(raw);
      if (Array.isArray(all)) {
        return all.filter((n: any) => (n.workspaceId || "ws_default") === targetWs) as T;
      }
    } catch {}
  }
  return [] as unknown as T;
}

// -------------------------------------------------------------
// Tasks Storage
// -------------------------------------------------------------

export async function saveLocalTasks(tasks: any[], workspaceId?: string): Promise<void> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "tasks.json" : `tasks_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_tasks" : `uni_planner_tasks_${workspaceId}`;

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/${fileName}`, JSON.stringify(tasks, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for tasks, falling back to localStorage", e);
    }
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  } catch (e) {
    console.error("localStorage save failed for tasks", e);
  }
}

export async function loadLocalTasks<T = any[]>(workspaceId?: string): Promise<T | null> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "tasks.json" : `tasks_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_tasks" : `uni_planner_tasks_${workspaceId}`;

  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/${fileName}`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw) as T;
      }
    } catch (e) {
      console.warn("Tauri read failed for tasks, falling back to localStorage", e);
    }
  }
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (e) {
    console.error("Corrupted tasks JSON in localStorage:", e);
    return null;
  }
}

// -------------------------------------------------------------
// Grades Storage
// -------------------------------------------------------------

export async function saveLocalGrades(grades: any[], workspaceId?: string): Promise<void> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "grades.json" : `grades_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_grades" : `uni_planner_grades_${workspaceId}`;

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/${fileName}`, JSON.stringify(grades, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for grades, falling back to localStorage", e);
    }
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(grades));
  } catch (e) {
    console.error("localStorage save failed for grades", e);
  }
}

export async function loadLocalGrades<T = any[]>(workspaceId?: string): Promise<T | null> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "grades.json" : `grades_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_grades" : `uni_planner_grades_${workspaceId}`;

  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/${fileName}`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw) as T;
      }
    } catch (e) {
      console.warn("Tauri read failed for grades, falling back to localStorage", e);
    }
  }
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (e) {
    console.error("Corrupted grades JSON in localStorage:", e);
    return null;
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
  try {
    localStorage.setItem("uni_planner_study_sessions", JSON.stringify(sessions));
  } catch (e) {
    console.error("localStorage save failed for study sessions", e);
  }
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
  try {
    const raw = localStorage.getItem("uni_planner_study_sessions");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error("Corrupted study sessions JSON in localStorage:", e);
    return null;
  }
}

// -------------------------------------------------------------
// Flashcard Decks Storage
// -------------------------------------------------------------

export async function saveDecks(decks: FlashcardDeck[], workspaceId?: string): Promise<void> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "flashcards.json" : `flashcards_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_flashcard_decks" : `uni_planner_flashcard_decks_${workspaceId}`;

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(`${DATA_DIR}/${fileName}`, JSON.stringify(decks, null, 2), {
        baseDir: BaseDirectory.Document,
      });
      return;
    } catch (e) {
      console.warn("Tauri write failed for decks, falling back", e);
    }
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(decks));
  } catch (e) {
    console.error("localStorage save failed for decks", e);
  }
}

export async function loadDecks(workspaceId?: string): Promise<FlashcardDeck[] | null> {
  const isDefault = !workspaceId || workspaceId === "ws_default";
  const fileName = isDefault ? "flashcards.json" : `flashcards_${workspaceId}.json`;
  const storageKey = isDefault ? "uni_planner_flashcard_decks" : `uni_planner_flashcard_decks_${workspaceId}`;

  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filePath = `${DATA_DIR}/${fileName}`;
      if (await exists(filePath, { baseDir: BaseDirectory.Document })) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Tauri read failed for decks, falling back", e);
    }
  }
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error("Corrupted flashcard decks JSON in localStorage:", e);
    return null;
  }
}

// -------------------------------------------------------------
// Attachments Storage
// -------------------------------------------------------------

export async function saveAttachmentFile(file: File): Promise<string> {
  if (isTauri()) {
    try {
      const { writeFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const relativePath = `${DATA_DIR}/${safeName}`;
      const arrayBuffer = await file.arrayBuffer();
      await writeFile(relativePath, new Uint8Array(arrayBuffer), {
        baseDir: BaseDirectory.Document,
      });
      return relativePath;
    } catch (e) {
      console.warn("Tauri attachment save failed", e);
    }
  }
  return file.name;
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
  const existing = await getVaultSnapshots(noteId);
  const latest = existing[existing.length - 1];

  if (latest) {
    const timeDiff = new Date(snapshot.timestamp).getTime() - new Date(latest.timestamp).getTime();
    const minCooldownMs = 2 * 60 * 1000; // 2 minutes cooldown

    const charDiff = Math.abs((snapshot.markdown || "").length - (latest.markdown || "").length);
    const contentIdentical = snapshot.markdown === latest.markdown;

    // Skip snapshot if identical, or if under 2 minutes AND less than 40 chars changed
    if (contentIdentical || (timeDiff < minCooldownMs && charDiff < 40)) {
      return;
    }
  }

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      existing.push(snapshot);
      const trimmed = existing.slice(-20);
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
    if (vault[noteId].length > 20) vault[noteId] = vault[noteId].slice(-20);
    localStorage.setItem("uni_planner_backup_vault", JSON.stringify(vault));
  } catch (e) {
    console.warn("Failed saving vault snapshot to localStorage", e);
  }
}

export interface ChatSessionMessage {
  role: "user" | "model" | "assistant";
  text: string;
}

export interface AIChatSession {
  id: string;
  title: string;
  messages: ChatSessionMessage[];
  createdAt: number;
  updatedAt: number;
}

const CHAT_STORAGE_KEY = "uni_planner_chat_sessions_v1";

export function loadChatSessions(): AIChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error("Failed to load chat sessions", e);
    return [];
  }
}

export function saveChatSessions(sessions: AIChatSession[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(sessions));
  } catch (e) {
    console.warn("Storage quota exceeded saving chat sessions", e);
  }
}

// -------------------------------------------------------------
// Storage & Quota Estimation Helpers
// -------------------------------------------------------------
export interface StorageBreakdown {
  usedBytes: number;
  quotaBytes: number;
  usedFormatted: string;
  quotaFormatted: string;
  percentage: number;
}

export function formatBytes(bytes: number, decimals: number = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export async function getStorageEstimate(): Promise<StorageBreakdown> {
  if (typeof window !== "undefined" && "storage" in navigator && "estimate" in navigator.storage) {
    try {
      const estimate = await navigator.storage.estimate();
      const usedBytes = estimate.usage || 0;
      const quotaBytes = estimate.quota || 0;
      const percentage = quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0;
      return {
        usedBytes,
        quotaBytes,
        usedFormatted: formatBytes(usedBytes),
        quotaFormatted: formatBytes(quotaBytes),
        percentage: Math.min(percentage, 100),
      };
    } catch (err) {
      console.warn("Storage estimate failed:", err);
    }
  }

  // Fallback: estimate raw localStorage byte usage
  let lsBytes = 0;
  if (typeof window !== "undefined") {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i) || "";
        const val = localStorage.getItem(key) || "";
        lsBytes += (key.length + val.length) * 2;
      }
    } catch {}
  }
  return {
    usedBytes: lsBytes,
    quotaBytes: 10 * 1024 * 1024, // typical 10MB localStorage threshold
    usedFormatted: formatBytes(lsBytes),
    quotaFormatted: "10 MB",
    percentage: Math.min((lsBytes / (10 * 1024 * 1024)) * 100, 100),
  };
}

// -------------------------------------------------------------
// Automated Silent Weekly Backup (Native Tauri)
// -------------------------------------------------------------
const LAST_AUTO_BACKUP_KEY = "uni_planner_last_auto_backup_ts";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function runAutomatedWeeklyBackup(force: boolean = false): Promise<boolean> {
  if (!isTauri() || typeof window === "undefined") return false;

  let lastRun = parseInt(localStorage.getItem(LAST_AUTO_BACKUP_KEY) || "0", 10);
  const now = Date.now();

  if (!force && now - lastRun < SEVEN_DAYS_MS) {
    return false;
  }

  try {
    const { writeTextFile, writeFile, readDir, readTextFile, remove, BaseDirectory } = await import("@tauri-apps/plugin-fs");

    // Also verify actual backup files on disk so origin switches (dev vs .app) never trigger duplicate backups
    if (!force) {
      try {
        const existingEntries = await readDir(BACKUPS_DIR, { baseDir: BaseDirectory.Document });
        let latestDiskTs = 0;
        for (const entry of existingEntries) {
          if (!entry.isFile || !entry.name.startsWith("backup_") || !entry.name.endsWith(".zip")) continue;
          const tsMatch = entry.name.match(/_(\d{13})\.zip$/);
          if (tsMatch) {
            latestDiskTs = Math.max(latestDiskTs, Number(tsMatch[1]));
          } else {
            const dateMatch = entry.name.match(/^backup_(\d{4}-\d{2}-\d{2})/);
            if (dateMatch) {
              const parsed = Date.parse(dateMatch[1] + "T00:00:00");
              if (!Number.isNaN(parsed)) latestDiskTs = Math.max(latestDiskTs, parsed);
            }
          }
        }
        if (latestDiskTs > lastRun) {
          lastRun = latestDiskTs;
          localStorage.setItem(LAST_AUTO_BACKUP_KEY, String(latestDiskTs));
          const manualTs = Number(localStorage.getItem("uni_planner_last_backup_at") || "0");
          if (latestDiskTs > manualTs) {
            localStorage.setItem("uni_planner_last_backup_at", String(latestDiskTs));
          }
        }
        if (now - lastRun < SEVEN_DAYS_MS) {
          return false;
        }
      } catch {}
    }
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();

    // 1. Pack workspaces configuration
    const workspacesJson = localStorage.getItem("uni_planner_workspaces") || "[]";
    zip.file("workspaces.json", workspacesJson);
    const profileJson = localStorage.getItem("uni_planner_profile_v1");
    if (profileJson) {
      zip.file("profile_calibration.json", profileJson);
    }

    // 2. Package ALL data files from Documents/UniPlanner/data/ (tasks, grades, quick_todos for all workspaces)
    const dataFolder = zip.folder("data");
    try {
      const dataEntries = await readDir(DATA_DIR, { baseDir: BaseDirectory.Document });
      for (const entry of dataEntries) {
        if (entry.isFile && entry.name.endsWith(".json")) {
          const raw = await readTextFile(`${DATA_DIR}/${entry.name}`, { baseDir: BaseDirectory.Document });
          dataFolder?.file(entry.name, raw);
        }
      }
    } catch (e) {
      console.warn("[AutoBackup] Could not read all data directory entries:", e);
    }

    // 3. Package all notes from Documents/UniPlanner/notes/
    const notesFolder = zip.folder("notes");
    try {
      const noteEntries = await readDir(NOTES_DIR, { baseDir: BaseDirectory.Document });
      for (const entry of noteEntries) {
        if (entry.isFile && entry.name.endsWith(".json")) {
          const raw = await readTextFile(`${NOTES_DIR}/${entry.name}`, { baseDir: BaseDirectory.Document });
          notesFolder?.file(entry.name, raw);
        }
      }
    } catch (e) {
      console.warn("[AutoBackup] Could not read all note entries:", e);
    }

    // 4. Generate zip binary
    const zipContent = await zip.generateAsync({ type: "uint8array" });

    // 5. Save to Documents/UniPlanner/backups/
    const nowLocal = new Date(); const dateStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;
    const backupFileName = `${BACKUPS_DIR}/backup_${dateStr}_${Date.now()}.zip`;

    await writeFile(backupFileName, zipContent, {
      baseDir: BaseDirectory.Document,
    });

    localStorage.setItem(LAST_AUTO_BACKUP_KEY, String(now));
    localStorage.setItem("uni_planner_last_backup_at", String(now));
    window.dispatchEvent(new Event("uni_planner_backup_updated"));
    window.dispatchEvent(new CustomEvent("uni_planner_auto_backup_done", { detail: { fileName: backupFileName } }));
    console.log("[AutoBackup] Successfully created comprehensive multi-workspace backup:", backupFileName);

    // 6. Prune old backups (keep latest 4)
    try {
      const entries = await readDir(BACKUPS_DIR, { baseDir: BaseDirectory.Document });
      const backupFiles = entries
        .filter((e) => e.isFile && e.name.startsWith("backup_") && e.name.endsWith(".zip"))
        .sort((a, b) => b.name.localeCompare(a.name));

      if (backupFiles.length > 4) {
        for (let i = 4; i < backupFiles.length; i++) {
          try {
            await remove(`${BACKUPS_DIR}/${backupFiles[i].name}`, { baseDir: BaseDirectory.Document });
          } catch (e) {
            // Ignored if already cleaned up
          }
        }
      }
    } catch (pruneErr) {
      console.warn("[AutoBackup] Error pruning old backups:", pruneErr);
    }

    return true;
  } catch (err) {
    console.error("[AutoBackup] Failed to create backup:", err);
    return false;
  }
}

if (typeof window !== "undefined") {
  (window as any).__triggerWeeklyBackup = runAutomatedWeeklyBackup;
}

// -------------------------------------------------------------
// Backup Restoration & Listing
// -------------------------------------------------------------
export interface BackupEntry {
  filename: string;
  timestamp: number;
  formattedDate: string;
  sizeBytes?: number;
}

export async function listAvailableBackups(): Promise<BackupEntry[]> {
  if (!isTauri() || typeof window === "undefined") return [];
  try {
    const { readDir, stat, BaseDirectory } = await import("@tauri-apps/plugin-fs");
    const entries = await readDir(BACKUPS_DIR, { baseDir: BaseDirectory.Document });
    const backups: BackupEntry[] = [];

    for (const entry of entries) {
      if (entry.isFile && entry.name.startsWith("backup_") && entry.name.endsWith(".zip")) {
        const parts = entry.name.replace(".zip", "").split("_");
        const ts = parseInt(parts[parts.length - 1], 10) || 0;
        let size = 0;
        try {
          const info = await stat(`${BACKUPS_DIR}/${entry.name}`, { baseDir: BaseDirectory.Document });
          size = info.size || 0;
        } catch (_) {}

        backups.push({
          filename: entry.name,
          timestamp: ts,
          formattedDate: ts ? new Date(ts).toLocaleString() : entry.name,
          sizeBytes: size,
        });
      }
    }

    return backups.sort((a, b) => b.timestamp - a.timestamp);
  } catch (err) {
    console.error("Failed to list backups:", err);
    return [];
  }
}

export async function restoreFromBackupFile(filename: string): Promise<boolean> {
  if (!isTauri() || typeof window === "undefined") return false;
  try {
    const { readFile, writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
    const JSZip = (await import("jszip")).default;
    const safeBackupName = filename.split("/").pop() || filename;
    const fileBytes = await readFile(`${BACKUPS_DIR}/${safeBackupName}`, { baseDir: BaseDirectory.Document });
    const zip = await JSZip.loadAsync(fileBytes);

    // 1. Restore Workspaces definitions
    const wsFile = zip.file("workspaces.json");
    if (wsFile) {
      const wsText = await wsFile.async("text");
      localStorage.setItem("uni_planner_workspaces", wsText);
    }
    const profileFile = zip.file("profile_calibration.json");
    if (profileFile) {
      const profileText = await profileFile.async("text");
      localStorage.setItem("uni_planner_profile_v1", profileText);
    }

    // 2. Restore all data/ files (handles all semesters/workspaces)
    const dataZip = zip.folder("data");
    if (dataZip) {
      const files = Object.keys(zip.files).filter((p) => p.startsWith("data/") && p.endsWith(".json") && !zip.files[p].dir);
      for (const p of files) {
        const fileName = (p.split("/").pop() || "").replace(/[^a-zA-Z0-9._-]/g, "_");
        if (!fileName || fileName.startsWith(".")) continue;
        const content = await zip.files[p].async("text");
        JSON.parse(content); // Validate JSON integrity before writing
        await writeTextFile(`${DATA_DIR}/${fileName}`, content, { baseDir: BaseDirectory.Document });
      }
    } else {
      // Backward compatibility with legacy single-workspace backups
      const metaFile = zip.file("app_metadata.json");
      if (metaFile) {
        const metaText = await metaFile.async("text");
        await writeTextFile(METADATA_FILE, metaText, { baseDir: BaseDirectory.Document });
      }
      const tasksFile = zip.file("tasks.json");
      if (tasksFile) {
        const tasksText = await tasksFile.async("text");
        await writeTextFile(`${DATA_DIR}/tasks.json`, tasksText, { baseDir: BaseDirectory.Document });
      }
      const gradesFile = zip.file("grades.json");
      if (gradesFile) {
        const gradesText = await gradesFile.async("text");
        await writeTextFile(`${DATA_DIR}/grades.json`, gradesText, { baseDir: BaseDirectory.Document });
      }
    }

    // 3. Restore notes
    const notesZip = zip.folder("notes");
    if (notesZip) {
      const noteFiles = Object.keys(zip.files).filter((p) => p.startsWith("notes/") && p.endsWith(".json") && !zip.files[p].dir);
      for (const p of noteFiles) {
        const fileName = (p.split("/").pop() || "").replace(/[^a-zA-Z0-9._-]/g, "_");
        if (!fileName || fileName.startsWith(".")) continue;
        const content = await zip.files[p].async("text");
        JSON.parse(content); // Validate JSON integrity before writing
        await writeTextFile(`${NOTES_DIR}/${fileName}`, content, { baseDir: BaseDirectory.Document });
      }
    }

    cachedMetadata = null;
    try {
      [
        "uni_planner_folders",
        "uni_planner_ws_default_folders",
        "uni_planner_trash",
        "uni_planner_trashed_folders",
        "uni_planner_trashed_exams",
        "uni_planner_trashed_sessions",
        "uni_planner_classes",
        "uni_planner_quick_todos",
        "uni_planner_ws_default_quick_todos",
        "uni_planner_exam_readiness",
        "uni_planner_ws_default_exam_readiness",
      ].forEach((k) => localStorage.removeItem(k));
    } catch {}
    console.log("[Restore] Successfully restored multi-workspace backup:", filename);
    return true;
  } catch (err) {
    console.error("[Restore] Failed to restore backup:", err);
    return false;
  }
}

// -------------------------------------------------------------
// Workspace Folders Helper
// -------------------------------------------------------------
export function saveWorkspaceFolders(folders: any[], workspaceId?: string): void {
  const targetWs = workspaceId || "ws_default";
  try {
    const json = JSON.stringify(folders);
    if (targetWs === "ws_default") {
      localStorage.setItem("uni_planner_folders", json);
      localStorage.setItem("uni_planner_ws_default_folders", json);
    } else {
      localStorage.setItem(`uni_planner_folders_${targetWs}`, json);
      localStorage.setItem(`uni_planner_${targetWs}_folders`, json);
    }
  } catch (e) {
    console.error("Failed to save workspace folders:", e);
  }
}

export function loadWorkspaceFolders<T = any[]>(workspaceId?: string): T {
  const targetWs = workspaceId || "ws_default";
  try {
    if (targetWs === "ws_default") {
      const raw = localStorage.getItem("uni_planner_ws_default_folders") || localStorage.getItem("uni_planner_folders");
      if (raw && raw !== "[]") return JSON.parse(raw) as T;
    } else {
      const raw = localStorage.getItem(`uni_planner_${targetWs}_folders`) || localStorage.getItem(`uni_planner_folders_${targetWs}`);
      if (raw && raw !== "[]") return JSON.parse(raw) as T;
    }
  } catch (e) {
    console.error("Failed to load workspace folders:", e);
  }
  return [] as unknown as T;
}

// ==================== WORKSPACE-SCOPED TODOS & EXAMS ====================

export async function loadWorkspaceQuickTodos<T = any[]>(workspaceId?: string): Promise<T> {
  const targetWs = workspaceId || "ws_default";
  const fileName = targetWs === "ws_default" ? "quick_todos.json" : `quick_todos_${targetWs}.json`;
  const filePath = `${DATA_DIR}/${fileName}`;

  if (isTauri()) {
    try {
      const { readTextFile, exists, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const fileExists = await exists(filePath, { baseDir: BaseDirectory.Document });
      if (fileExists) {
        const raw = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
        if (raw && raw.trim().length > 0) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed as T;
        }
      }
    } catch (e) {
      console.warn("Failed to read quick todos from disk:", e);
    }
  }

  // Fallback to localStorage
  try {
    const key = targetWs === "ws_default" ? "uni_planner_quick_todos" : `uni_planner_quick_todos_${targetWs}`;
    const raw = localStorage.getItem(key) || (targetWs === "ws_default" ? localStorage.getItem("uni_planner_ws_default_quick_todos") : null);
    if (raw && raw !== "[]") return JSON.parse(raw) as T;
  } catch (e) {
    console.error("Failed to load workspace quick todos from localStorage:", e);
  }
  return [] as unknown as T;
}

export async function saveWorkspaceQuickTodos(todos: any[], workspaceId?: string): Promise<void> {
  const targetWs = workspaceId || "ws_default";
  const fileName = targetWs === "ws_default" ? "quick_todos.json" : `quick_todos_${targetWs}.json`;
  const filePath = `${DATA_DIR}/${fileName}`;

  if (isTauri()) {
    try {
      const { writeTextFile, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      await writeTextFile(filePath, JSON.stringify(todos, null, 2), {
        baseDir: BaseDirectory.Document,
      });
    } catch (e) {
      console.warn("Failed to write quick todos to disk:", e);
    }
  }

  // Mirror in localStorage
  try {
    const key = targetWs === "ws_default" ? "uni_planner_quick_todos" : `uni_planner_quick_todos_${targetWs}`;
    localStorage.setItem(key, JSON.stringify(todos));
    if (targetWs === "ws_default") {
      localStorage.setItem("uni_planner_ws_default_quick_todos", JSON.stringify(todos));
    }
  } catch (e) {
    console.error("Failed to save workspace quick todos to localStorage:", e);
  }
}

export function loadWorkspaceExamReadiness<T = any[]>(workspaceId?: string): T {
  const targetWs = workspaceId || "ws_default";
  try {
    const key = targetWs === "ws_default" ? "uni_planner_exam_readiness" : `uni_planner_exam_readiness_${targetWs}`;
    const raw = localStorage.getItem(key) || (targetWs === "ws_default" ? localStorage.getItem("uni_planner_ws_default_exam_readiness") : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as T;
    }
  } catch (e) {
    console.error("Failed to load workspace exam readiness:", e);
  }
  return [] as unknown as T;
}

export function saveWorkspaceExamReadiness(exams: any[], workspaceId?: string): void {
  const targetWs = workspaceId || "ws_default";
  try {
    const key = targetWs === "ws_default" ? "uni_planner_exam_readiness" : `uni_planner_exam_readiness_${targetWs}`;
    localStorage.setItem(key, JSON.stringify(exams));
    if (targetWs === "ws_default") {
      localStorage.setItem("uni_planner_ws_default_exam_readiness", JSON.stringify(exams));
    }
  } catch (e) {
    console.error("Failed to save workspace exam readiness:", e);
  }
}

// -------------------------------------------------------------
// Workspace Purge / Cleanup Routine
// -------------------------------------------------------------
export async function purgeWorkspaceData(workspaceId: string): Promise<void> {
  if (!workspaceId || workspaceId === "ws_default") return;

  // 1. Remove disk files via Tauri
  if (isTauri()) {
    try {
      const { remove, exists, readDir, BaseDirectory } = await import("@tauri-apps/plugin-fs");
      const filesToRemove = [
        `${DATA_DIR}/tasks_${workspaceId}.json`,
        `${DATA_DIR}/grades_${workspaceId}.json`,
        `${DATA_DIR}/flashcards_${workspaceId}.json`,
        `${DATA_DIR}/quick_todos_${workspaceId}.json`
      ];

      for (const f of filesToRemove) {
        if (await exists(f, { baseDir: BaseDirectory.Document })) {
          await remove(f, { baseDir: BaseDirectory.Document });
        }
      }

      // Remove notes tagged with this workspace in NOTES_DIR
      try {
        const noteFiles = await readDir(NOTES_DIR, { baseDir: BaseDirectory.Document });
        for (const file of noteFiles) {
          if (file.isFile && file.name.endsWith(".json")) {
            const path = `${NOTES_DIR}/${file.name}`;
            try {
              const { readTextFile } = await import("@tauri-apps/plugin-fs");
              const raw = await readTextFile(path, { baseDir: BaseDirectory.Document });
              const note = JSON.parse(raw);
              if (note.workspaceId === workspaceId) {
                await remove(path, { baseDir: BaseDirectory.Document });
              }
            } catch (_) {}
          }
        }
      } catch (_) {}
    } catch (e) {
      console.warn("Failed to delete workspace files from disk:", e);
    }
  }

  // 2. Remove Books in IndexedDB for this workspace (awaited + db.close())
  try {
    if (typeof window !== "undefined" && window.indexedDB) {
      await new Promise<void>((resolve) => {
        const openReq = window.indexedDB.open("UniPlannerBooksDB", 1);
        openReq.onerror = () => resolve();
        openReq.onsuccess = () => {
          const db = openReq.result;
          try {
            if (!db.objectStoreNames.contains("books")) {
              db.close();
              resolve();
              return;
            }
            const tx = db.transaction("books", "readwrite");
            const store = tx.objectStore("books");
            const getAllReq = store.getAll();
            getAllReq.onsuccess = () => {
              const books = getAllReq.result || [];
              for (const b of books) {
                if (b.workspaceId === workspaceId) {
                  store.delete(b.id);
                }
              }
            };
            tx.oncomplete = () => {
              try { db.close(); } catch {}
              resolve();
            };
            tx.onerror = () => {
              try { db.close(); } catch {}
              resolve();
            };
          } catch {
            try { db.close(); } catch {}
            resolve();
          }
        };
      });
    }
  } catch (e) {
    console.warn("Failed to delete workspace books from IndexedDB:", e);
  }

  // 3. Clear all workspace-scoped localStorage keys
  if (typeof window !== "undefined") {
    const keysToRemove = [
      `uni_planner_classes_${workspaceId}`,
      `uni_planner_folders_${workspaceId}`,
      `uni_planner_${workspaceId}_folders`,
      `uni_planner_tasks_${workspaceId}`,
      `uni_planner_grades_${workspaceId}`,
      `uni_planner_flashcard_decks_${workspaceId}`,
      `uni_planner_quick_todos_${workspaceId}`,
      `uni_planner_exam_readiness_${workspaceId}`,
      `uni_planner_book_custom_folders_${workspaceId}`,
      `uni_planner_trashed_books_meta_${workspaceId}`
    ];

    keysToRemove.forEach((k) => localStorage.removeItem(k));
  }
}
