export interface StoredBook {
  workspaceId?: string;
  id: string;
  name: string;
  folderId: string; // folder ID or subject name
  sizeBytes: number;
  uploadedAt: string;
  blob?: Blob;
  url?: string;
  fileType?: "pdf" | "pptx" | "link";
  trashed?: boolean;
  trashedAt?: string;
}

export interface CustomBookFolder {
  workspaceId?: string;
  id: string;
  name: string;
  color: string;
  icon?: string;
  isTimetableSubject?: boolean;
  trashed?: boolean;
}

const DB_NAME = "UniPlannerBooksDB";
const STORE_NAME = "books";
const DB_VERSION = 1;

let dbInstancePromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.reject(new Error("IndexedDB not supported in this environment"));
  }
  if (dbInstancePromise) {
    return dbInstancePromise;
  }

  dbInstancePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        try { db.close(); } catch {}
        dbInstancePromise = null;
      };
      db.onclose = () => {
        dbInstancePromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbInstancePromise = null;
      reject(request.error || new Error("Failed to open IndexedDB"));
    };
    request.onblocked = () => {
      dbInstancePromise = null;
      reject(new Error("IndexedDB connection blocked by another open tab"));
    };
  });

  return dbInstancePromise;
}

export async function getBookByIdFromDB(id: string): Promise<StoredBook | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBookToDB(book: StoredBook): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(book);

    const formatStorageError = (err: DOMException | null | undefined) => {
      if (err?.name === "QuotaExceededError") {
        return new Error("Browser storage quota exceeded. Free up disk space or delete unused PDFs from the Recycle Bin.");
      }
      return err || new Error("Failed to save document to IndexedDB");
    };

    req.onerror = () => reject(formatStorageError(req.error));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(formatStorageError(tx.error));
    tx.onabort = () => reject(formatStorageError(tx.error));
  });
}

function getTrashMetaKey(workspaceId?: string): string {
  const targetWs = workspaceId || "ws_default";
  return targetWs === "ws_default" ? "uni_planner_trashed_books_meta" : `uni_planner_trashed_books_meta_${targetWs}`;
}

function getTrashedMeta(workspaceId?: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(getTrashMetaKey(workspaceId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setTrashedMeta(meta: Record<string, string>, workspaceId?: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getTrashMetaKey(workspaceId), JSON.stringify(meta));
  } catch (e) {
    console.error("Failed to save trashed book metadata:", e);
  }
}

export async function getAllBooksFromDB(workspaceId?: string): Promise<StoredBook[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const all: StoredBook[] = req.result || [];
      const targetWs = workspaceId || "ws_default";
      const trashedMap = getTrashedMeta(targetWs);
      const filtered = all
        .filter((b) => (b.workspaceId || "ws_default") === targetWs)
        .map((b) => {
          if (trashedMap[b.id]) {
            return { ...b, trashed: true, trashedAt: trashedMap[b.id] };
          }
          return { ...b, trashed: false };
        });
      resolve(filtered);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBookFromDB(id: string, workspaceId?: string): Promise<void> {
  const meta = getTrashedMeta(workspaceId);
  if (meta[id]) {
    delete meta[id];
    setTrashedMeta(meta, workspaceId);
  }
  if (typeof window !== "undefined") {
    try {
      const bmRaw = localStorage.getItem("uni_planner_book_bookmarks");
      if (bmRaw) {
        const bmMap = JSON.parse(bmRaw);
        if (bmMap && typeof bmMap === "object" && id in bmMap) {
          delete bmMap[id];
          localStorage.setItem("uni_planner_book_bookmarks", JSON.stringify(bmMap));
        }
      }
      if (localStorage.getItem("uni_planner_active_book_id") === id) {
        localStorage.removeItem("uni_planner_active_book_id");
      }
    } catch {}
  }
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    tx.oncomplete = () => resolve();
    req.onerror = () => reject(req.error);
    tx.onerror = () => reject(tx.error);
  });
}

export function getCustomFolders(workspaceId?: string): CustomBookFolder[] {
  if (typeof window === "undefined") return [];
  try {
    const key = !workspaceId || workspaceId === "ws_default"
      ? "uni_planner_book_custom_folders"
      : `uni_planner_book_custom_folders_${workspaceId}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomFolders(folders: CustomBookFolder[], workspaceId?: string): void {
  if (typeof window === "undefined") return;
  const key = !workspaceId || workspaceId === "ws_default"
    ? "uni_planner_book_custom_folders"
    : `uni_planner_book_custom_folders_${workspaceId}`;
  try {
    localStorage.setItem(key, JSON.stringify(folders));
  } catch (e) {
    console.error("Failed to save custom book folders:", e);
  }
}

export async function softDeleteBookFromDB(id: string, workspaceId?: string): Promise<void> {
  const meta = getTrashedMeta(workspaceId);
  meta[id] = new Date().toISOString();
  setTrashedMeta(meta, workspaceId);
}

export async function restoreBookFromDB(id: string, workspaceId?: string): Promise<void> {
  const meta = getTrashedMeta(workspaceId);
  delete meta[id];
  setTrashedMeta(meta, workspaceId);
}
