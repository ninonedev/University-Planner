export interface StoredBook {
  id: string;
  name: string;
  folderId: string; // folder ID or subject name
  sizeBytes: number;
  uploadedAt: string;
  blob: Blob;
  trashed?: boolean;
  trashedAt?: string;
}

export interface CustomBookFolder {
  id: string;
  name: string;
  color: string;
  icon?: string;
  isTimetableSubject?: boolean;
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

export async function getAllBooksFromDB(): Promise<StoredBook[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBookFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function getCustomFolders(): CustomBookFolder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("uni_planner_book_custom_folders");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomFolders(folders: CustomBookFolder[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("uni_planner_book_custom_folders", JSON.stringify(folders));
}

export async function softDeleteBookFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise(async (resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);

      getReq.onsuccess = async () => {
        const book = getReq.result as StoredBook | undefined;
        if (!book) {
          return resolve();
        }

        let cleanBlob = book.blob;
        if (book.blob && typeof book.blob.arrayBuffer === "function") {
          try {
            const buf = await book.blob.arrayBuffer();
            cleanBlob = new Blob([buf], { type: book.blob.type || "application/pdf" });
          } catch {
            cleanBlob = book.blob;
          }
        }

        const putTx = db.transaction(STORE_NAME, "readwrite");
        const putStore = putTx.objectStore(STORE_NAME);
        const updatedBook: StoredBook = {
          ...book,
          blob: cleanBlob,
          trashed: true,
          trashedAt: new Date().toISOString()
        };

        const putReq = putStore.put(updatedBook);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };

      getReq.onerror = () => reject(getReq.error);
    } catch (err) {
      reject(err);
    }
  });
}

export async function restoreBookFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const book = getReq.result as StoredBook | undefined;
      if (book) {
        const freshBlob = book.blob ? book.blob.slice(0, book.blob.size, book.blob.type) : book.blob;
        const updatedBook: StoredBook = {
          ...book,
          blob: freshBlob,
          trashed: false
        };
        delete updatedBook.trashedAt;
        const putReq = store.put(updatedBook);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      } else {
        resolve();
      }
    };
    getReq.onerror = () => reject(getReq.error);
  });
}
