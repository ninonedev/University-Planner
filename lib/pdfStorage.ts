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

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      return reject(new Error("IndexedDB not supported in this environment"));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBookToDB(book: StoredBook): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(book);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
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
  localStorage.setItem(getTrashMetaKey(workspaceId), JSON.stringify(meta));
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
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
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
  localStorage.setItem(key, JSON.stringify(folders));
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
