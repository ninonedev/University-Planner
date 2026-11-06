"use client";
import * as pdfjsLib from "pdfjs-dist";
if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

import { ChevronLeft, ChevronRight, Folder as FolderIcon } from "lucide-react";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen,
  Upload,
  Trash2,
  FileText,
  Search,
  Link2,
  ExternalLink,
  Presentation,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FolderPlus,
  Folder,
  FolderOpen,
  MoreVertical,
  Edit2,
  EyeOff,
  Eye
} from "lucide-react";
import {
  StoredBook,
  CustomBookFolder,
  getAllBooksFromDB,
  saveBookToDB,
  deleteBookFromDB,
  softDeleteBookFromDB,
  restoreBookFromDB,
  getCustomFolders,
  saveCustomFolders
} from "@/lib/pdfStorage";

interface CourseBooksViewProps {
  courses: string[];
  initialSubject?: string | null;
  workspaceId?: string;
}

const PRESET_COLORS = [
  { name: "Indigo", bg: "bg-indigo-500", text: "text-indigo-400", border: "border-indigo-500/40" },
  { name: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/40" },
  { name: "Blue", bg: "bg-blue-500", text: "text-blue-400", border: "border-blue-500/40" },
  { name: "Purple", bg: "bg-purple-500", text: "text-purple-400", border: "border-purple-500/40" },
  { name: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/40" },
  { name: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/40" }
];

function PdfPageCanvas({
  doc,
  pageNum,
  zoom,
  containerWidth,
}: {
  doc: any;
  pageNum: number;
  zoom: number;
  containerWidth: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<any>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  // 1. Observe intersection so only visible / nearby pages render canvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting);
        }
      },
      {
        rootMargin: "800px 0px 800px 0px", // Pre-render 800px before scrolling into view
        threshold: 0,
      }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  // 2. Fetch page dimensions once for placeholder layout
  useEffect(() => {
    let cancelled = false;
    const fetchDim = async () => {
      try {
        const page = await doc.getPage(pageNum);
        if (cancelled) return;
        const unscaledViewport = page.getViewport({ scale: 1 });
        const maxComfortableWidth = 2600;
        const targetContainer = containerWidth ? Math.min(containerWidth, maxComfortableWidth) : 1100;
        const availableW = Math.max(340, Math.round(targetContainer * 0.98));
        const fitScale = (availableW / unscaledViewport.width) * (zoom / 100);

        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
        const viewport = page.getViewport({ scale: fitScale * dpr });
        const displayWidth = Math.round(viewport.width / dpr);
        const displayHeight = Math.round(viewport.height / dpr);

        if (!cancelled) {
          setDimensions({ width: displayWidth, height: displayHeight });
        }
      } catch (err) {}
    };
    fetchDim();
    return () => {
      cancelled = true;
    };
  }, [doc, pageNum, zoom, containerWidth]);

  // 3. Render canvas ONLY when visible in viewport
  useEffect(() => {
    if (!isVisible) {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const renderPage = async () => {
      try {
        const page = await doc.getPage(pageNum);
        if (cancelled) return;

        const unscaledViewport = page.getViewport({ scale: 1 });
        const maxComfortableWidth = 2600;
        const targetContainer = containerWidth ? Math.min(containerWidth, maxComfortableWidth) : 1100;
        const availableW = Math.max(340, Math.round(targetContainer * 0.98));
        const fitScale = (availableW / unscaledViewport.width) * (zoom / 100);

        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
        const viewport = page.getViewport({ scale: fitScale * dpr });
        const displayWidth = Math.round(viewport.width / dpr);
        const displayHeight = Math.round(viewport.height / dpr);

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${displayWidth}px`;
        canvas.style.height = `${displayHeight}px`;

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
        }

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        };
        const task = page.render(renderContext);
        renderTaskRef.current = task;
        await task.promise;
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.warn("Render error on page", pageNum, err);
        }
      }
    };

    renderPage();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [isVisible, doc, pageNum, zoom, containerWidth]);

  return (
    <div
      ref={containerRef}
      id={`pdf-page-${pageNum}`}
      data-page-num={pageNum}
      style={{
        width: dimensions ? `${dimensions.width}px` : "100%",
        minHeight: dimensions ? `${dimensions.height}px` : "600px",
      }}
      className="pdf-page-container flex justify-center mb-6 shadow-2xl rounded-md overflow-hidden bg-white shrink-0 relative snap-start"
    >
      {isVisible ? (
        <canvas ref={canvasRef} className="block" />
      ) : (
        <div className="flex items-center justify-center w-full h-full text-zinc-300 text-xs font-mono">
          Page {pageNum}
        </div>
      )}
    </div>
  );
}

function ContinuousPdfViewer({
  pdfUrl,
  currentPage,
  onPageVisible,
  zoom,
  setTotalPages,
}: {
  pdfUrl: string;
  currentPage: number;
  onPageVisible: (page: number) => void;
  zoom: number;
  setTotalPages: (total: number) => void;
}) {
  const [doc, setDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [containerWidth, setContainerWidth] = useState<number>(800);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lockScrollEventsRef = useRef(true);
  const hasPerformedInitialScrollRef = useRef(false);

  useEffect(() => {
    let active = true;
    let currentLoadingTask: any = null;

    const loadDoc = async () => {
      if (!pdfUrl) return;
      try {
        currentLoadingTask = pdfjsLib.getDocument({ url: pdfUrl });
        const loadedDoc = await currentLoadingTask.promise;
        if (!active) return;
        setDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setTotalPages(loadedDoc.numPages);
      } catch (e: any) {
        if (e?.name !== "RenderingCancelledException") {
          console.warn("PDF load skipped or cancelled:", e?.message || e);
        }
      }
    };
    loadDoc();
    return () => {
      active = false;
      if (currentLoadingTask) {
        try {
          currentLoadingTask.destroy();
        } catch {}
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => setContainerWidth(el.clientWidth);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const targetPageRef = useRef(currentPage);
  targetPageRef.current = currentPage;

  // 1. Initial jump to saved bookmark once doc is ready (runs only once per document load)
  useEffect(() => {
    if (!doc) return;
    hasPerformedInitialScrollRef.current = false;
    lockScrollEventsRef.current = true;

    const container = containerRef.current;
    if (!container) return;

    let attempts = 0;
    const initialTarget = targetPageRef.current;

    const tryScroll = () => {
      const el = document.getElementById(`pdf-page-${initialTarget}`);
      if (el) {
        const elTop = el.offsetTop - container.offsetTop;
        container.scrollTo({ top: Math.max(0, elTop), behavior: "instant" });
        hasPerformedInitialScrollRef.current = true;
        setTimeout(() => {
          lockScrollEventsRef.current = false;
        }, 200);
      } else if (attempts < 40) {
        attempts++;
        requestAnimationFrame(tryScroll);
      } else {
        hasPerformedInitialScrollRef.current = true;
        lockScrollEventsRef.current = false;
      }
    };

    const timer = setTimeout(tryScroll, 50);
    return () => clearTimeout(timer);
  }, [doc]);

  // 2. Programmatic jump when user changes page via buttons or input
  useEffect(() => {
    if (!hasPerformedInitialScrollRef.current) return;
    const container = containerRef.current;
    if (!container) return;

    const el = document.getElementById(`pdf-page-${currentPage}`);
    if (!el) return;

    const elTop = el.offsetTop - container.offsetTop;
    if (Math.abs(container.scrollTop - elTop) < 15) return;

    lockScrollEventsRef.current = true;
    container.scrollTo({ top: Math.max(0, elTop), behavior: "smooth" });

    const timer = setTimeout(() => {
      lockScrollEventsRef.current = false;
    }, 350);

    return () => clearTimeout(timer);
  }, [currentPage]);

  // 3. Anchor current page when zoom changes without triggering page-switch cascades
  useEffect(() => {
    if (!hasPerformedInitialScrollRef.current) return;
    const container = containerRef.current;
    if (!container) return;

    lockScrollEventsRef.current = true;
    const activePg = targetPageRef.current;

    // Temporarily turn off CSS scroll snapping so it doesn't fight the zoom layout shift
    container.style.scrollSnapType = "none";
    container.style.scrollBehavior = "auto";

    let rafId: number;
    // Wait for canvas and DOM resize cycle to settle
    rafId = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById(`pdf-page-${activePg}`);
        if (el) {
          const elTop = el.offsetTop - container.offsetTop;
          container.scrollTop = Math.max(0, elTop);
        }

        setTimeout(() => {
          if (container) {
            container.style.scrollSnapType = "";
            container.style.scrollBehavior = "";
          }
          lockScrollEventsRef.current = false;
        }, 120);
      });
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (container) {
        container.style.scrollSnapType = "";
        container.style.scrollBehavior = "";
      }
    };
  }, [zoom]);

  // 4. Viewport overlap spy: accurately tracks the page that occupies the most view area
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !doc) return;

    let debounceTimer: any = null;

    const detectCurrentPage = () => {
      if (lockScrollEventsRef.current || !hasPerformedInitialScrollRef.current) return;

      const pages = container.querySelectorAll<HTMLElement>(".pdf-page-container");
      if (!pages.length) return;

      const viewportTop = container.scrollTop;
      const viewportBottom = viewportTop + container.clientHeight;

      let maxOverlap = -1;
      let dominantPage = targetPageRef.current;

      pages.forEach((pageEl) => {
        const pageTop = pageEl.offsetTop - container.offsetTop;
        const pageBottom = pageTop + pageEl.offsetHeight;

        // Calculate vertical intersection between page and container viewport
        const overlap = Math.max(0, Math.min(viewportBottom, pageBottom) - Math.max(viewportTop, pageTop));
        if (overlap > maxOverlap) {
          maxOverlap = overlap;
          const p = Number(pageEl.getAttribute("data-page-num"));
          if (p) dominantPage = p;
        }
      });

      if (dominantPage && dominantPage !== targetPageRef.current && maxOverlap > 50) {
        onPageVisible(dominantPage);
      }
    };

    const handleScroll = () => {
      if (lockScrollEventsRef.current || !hasPerformedInitialScrollRef.current) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(detectCurrentPage, 80);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }, [doc, onPageVisible]);

  // Keyboard navigation for Arrow keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        if (currentPage < numPages) {
          onPageVisible(currentPage + 1);
        }
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        if (currentPage > 1) {
          onPageVisible(currentPage - 1);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentPage, numPages]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full overflow-y-auto flex flex-col items-center p-4 select-text snap-y snap-proximity scroll-smooth"
    >
      {doc &&
        Array.from({ length: numPages }, (_, i) => (
          <PdfPageCanvas
            key={i + 1}
            doc={doc}
            pageNum={i + 1}
            zoom={zoom}
            containerWidth={containerWidth}
          />
        ))}
    </div>
  );
}

export const CourseBooksView: React.FC<CourseBooksViewProps> = ({ courses, initialSubject, workspaceId }) => {
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [customFolders, setCustomFolders] = useState<CustomBookFolder[]>([]);
  const [hiddenSubjects, setHiddenSubjects] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("uni_planner_hidden_book_subjects");
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [showHiddenSubjects, setShowHiddenSubjects] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");
  const [activeBookId, setActiveBookId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("uni_planner_active_book_id");
    }
    return null;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [inputPage, setInputPage] = useState<string>("1");

  // Sync activeBookId when switching tabs or receiving open event
  useEffect(() => {
    const syncFromStorage = () => {
      const storedId = localStorage.getItem("uni_planner_active_book_id");
      if (storedId && storedId !== activeBookId) {
        setActiveBookId(storedId);
      }
    };

    const handleCustomOpen = (e: any) => {
      const targetId = e.detail?.bookId || localStorage.getItem("uni_planner_active_book_id");
      if (targetId) {
        setActiveBookId(targetId);
      }
    };

    syncFromStorage();
    window.addEventListener("uni_planner_open_book", handleCustomOpen);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener("uni_planner_open_book", handleCustomOpen);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [activeBookId]);

  // Load bookmark when activeBookId changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeBookId) {
      localStorage.setItem("uni_planner_active_book_id", activeBookId);
      try {
        const savedBookmarks = JSON.parse(localStorage.getItem("uni_planner_book_bookmarks") || "{}");
        const savedPage = savedBookmarks[activeBookId] || 1;
        setCurrentPage(savedPage);
        setInputPage(String(savedPage));
      } catch {
        setCurrentPage(1);
        setInputPage("1");
      }
    } else {
      localStorage.removeItem("uni_planner_active_book_id");
    }
  }, [activeBookId]);

  // Persist bookmark whenever currentPage updates
  useEffect(() => {
    if (typeof window === "undefined" || !activeBookId) return;
    try {
      const savedBookmarks = JSON.parse(localStorage.getItem("uni_planner_book_bookmarks") || "{}");
      savedBookmarks[activeBookId] = currentPage;
      localStorage.setItem("uni_planner_book_bookmarks", JSON.stringify(savedBookmarks));
    } catch (e) {
      console.warn("Failed to save book bookmark", e);
    }
  }, [currentPage, activeBookId]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);

  // New/Edit folder modal state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("Indigo");
  const [folderEmojiInput, setFolderEmojiInput] = useState("folder");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadBooks();
    setCustomFolders(getCustomFolders(workspaceId));
  }, [workspaceId]);

  
  const handleToggleHideSubject = (subjectName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = hiddenSubjects.includes(subjectName)
      ? hiddenSubjects.filter((s) => s !== subjectName)
      : [...hiddenSubjects, subjectName];
    setHiddenSubjects(updated);
    localStorage.setItem("uni_planner_hidden_book_subjects", JSON.stringify(updated));
    if (selectedFolderId === subjectName && updated.includes(subjectName)) {
      setSelectedFolderId("all");
    }
  };

  const loadBooks = async () => {
    setIsLoading(true);
    try {
      const all = await getAllBooksFromDB(workspaceId);
      // backward compatibility migration
      const migrated = all.map((b: any) => ({
        ...b,
        folderId: b.folderId || b.course || "general"
      }));
      setBooks(migrated);
    } catch (err) {
      console.error("Failed to load books from IndexedDB", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Combine timetable courses with custom user folders
  const allFolders = useMemo(() => {
    const list: CustomBookFolder[] = [];

    // 1. Timetable subjects
    courses.forEach((c) => {
      const clean = c?.trim();
      if (!clean) return;
      const id = "course-" + clean.toLowerCase().replace(/\s+/g, "-");
      list.push({
        id,
        name: clean,
        color: "Indigo",
        icon: "folder",
        isTimetableSubject: true
      });
    });

    // 2. Custom folders created by the user
    customFolders.forEach((cf) => {
      if (!list.some((existing) => existing.id === cf.id)) {
        list.push(cf);
      }
    });

    return list;
  }, [courses, customFolders]);

  useEffect(() => {
    if (initialSubject && allFolders && allFolders.length > 0) {
      const match = allFolders.find(
        (f) => f.name.toLowerCase() === initialSubject.toLowerCase() ||
               f.id.toLowerCase().includes(initialSubject.toLowerCase().replace(/\s+/g, "-"))
      );
      if (match) {
        setSelectedFolderId(match.id);
      } else {
        setSelectedFolderId(initialSubject);
      }
    }
  }, [initialSubject, allFolders]);

  const activeFolder = useMemo(() => {
    if (selectedFolderId === "all") return null;
    return allFolders.find((f) => f.id === selectedFolderId) || null;
  }, [allFolders, selectedFolderId]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const matchQuery =
        !searchQuery || b.name.toLowerCase().includes(searchQuery.toLowerCase());

      if (selectedFolderId === "trash") {
        return Boolean(b.trashed) && matchQuery;
      }

      if (b.trashed) return false;

      const matchFolder =
        selectedFolderId === "all" ||
        b.folderId === selectedFolderId ||
        (activeFolder && b.folderId === activeFolder.name);

      return matchFolder && matchQuery;
    });
  }, [books, selectedFolderId, activeFolder, searchQuery]);

  const trashedFolders = useMemo(() => customFolders.filter((f) => f.trashed), [customFolders]);
  const trashedCount = useMemo(
    () => books.filter((b) => b.trashed).length + trashedFolders.length,
    [books, trashedFolders]
  );

  const activeBook = useMemo(() => {


    return books.find((b) => b.id === activeBookId) || null;
  }, [books, activeBookId]);

  useEffect(() => {
    if ((activeBook as any)?.pageCount) {
      setTotalPages((activeBook as any).pageCount);
    }
  }, [activeBook]);

  const [isRenamingTitle, setIsRenamingTitle] = useState(false);
  const [renameTitleValue, setRenameTitleValue] = useState("");

  useEffect(() => {
    if (activeBook) {
      setRenameTitleValue(activeBook.name);
      setIsRenamingTitle(false);
    }
  }, [activeBook?.id, activeBook?.name]);

  const handleSaveBookRename = async (newName: string) => {
    const trimmed = newName.trim();
    if (!activeBook || !trimmed || trimmed === activeBook.name) {
      setIsRenamingTitle(false);
      return;
    }

    try {
      const updatedBooks = books.map((b) =>
        b.id === activeBook.id ? { ...b, name: trimmed } : b
      );
      setBooks(updatedBooks);
      setIsRenamingTitle(false);

      // Persist into IndexedDB
      const req = indexedDB.open("UniPlannerBooksDB", 1);
      req.onsuccess = (e: any) => {
        try {
          const db = e.target.result;
          const tx = db.transaction("books", "readwrite");
          const store = tx.objectStore("books");
          const getReq = store.get(activeBook.id);
          getReq.onsuccess = () => {
            const data = getReq.result;
            if (data) {
              data.name = trimmed;
              store.put(data);
            }
          };
        } catch (dbErr) {
          console.error("Failed to update book name in IndexedDB:", dbErr);
        }
      };
    } catch (err) {
      console.error("Rename error:", err);
      setIsRenamingTitle(false);
    }
  };

  const handleMoveBook = async (bookId: string, newFolderId: string) => {
    try {
      const updatedBooks = books.map((b) =>
        b.id === bookId ? { ...b, folderId: newFolderId } : b
      );
      setBooks(updatedBooks);

      const req = indexedDB.open("UniPlannerBooksDB", 1);
      req.onsuccess = (e: any) => {
        try {
          const db = e.target.result;
          const tx = db.transaction("books", "readwrite");
          const store = tx.objectStore("books");
          const getReq = store.get(bookId);
          getReq.onsuccess = () => {
            const data = getReq.result;
            if (data) {
              data.folderId = newFolderId;
              store.put(data);
            }
          };
        } catch (dbErr) {
          console.error("Failed to move book in IndexedDB:", dbErr);
        }
      };
    } catch (err) {
      console.error("Move book error:", err);
    }
  };

  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBook) {
      setActivePdfUrl(null);
      return;
    }

    let urlToUse: string | null = null;
    let createdBlobUrl = false;

    // If we have raw binary blob, always generate a valid, live blob URL for this session
    if (activeBook.blob) {
      urlToUse = URL.createObjectURL(activeBook.blob);
      createdBlobUrl = true;
    } else if (activeBook.url && !activeBook.url.startsWith("blob:")) {
      // Remote http / https URLs
      urlToUse = activeBook.url;
    }

    setActivePdfUrl(urlToUse);

    return () => {
      if (createdBlobUrl && urlToUse) {
        URL.revokeObjectURL(urlToUse);
      }
    };
  }, [activeBook]);

  // Automatically extract real page count from PDF
  useEffect(() => {
    let cancelled = false;
    if (!activePdfUrl) {
      setTotalPages(1);
      return;
    }

    const extractPageCount = async () => {
      try {
        // Fast direct binary scan of PDF /Type /Page objects
        const res = await fetch(activePdfUrl);
        if (!res.ok && res.status !== 0 && res.type !== "basic") {
          return;
        }
        const buffer = await res.arrayBuffer();
        const text = new TextDecoder("latin1").decode(new Uint8Array(buffer));
        
        // Match /Count in /Pages dictionary or count /Type /Page instances
        let pages = 0;
        const countMatch = text.match(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)/);
        if (countMatch && countMatch[1]) {
          pages = parseInt(countMatch[1], 10);
        } else {
          const pageMatches = text.match(/\/Type\s*\/Page(?![s\w])/g);
          if (pageMatches) {
            pages = pageMatches.length;
          }
        }

        if (!cancelled && pages > 0) {
          setTotalPages(pages);
          return;
        }

        // Secondary fallback: PDF.js with disabled worker
        if (typeof pdfjsLib !== "undefined" && pdfjsLib.getDocument) {
          const loadingTask = pdfjsLib.getDocument({
            data: new Uint8Array(buffer),
            
            
          });
          const doc = await loadingTask.promise;
          if (!cancelled && doc?.numPages) {
            setTotalPages(doc.numPages);
          }
        }
      } catch (err) {
        console.warn("Could not retrieve PDF page count:", err);
      }
    };

    extractPageCount();

    return () => {
      cancelled = true;
    };
  }, [activePdfUrl]);



    // Reader keyboard shortcuts: +, -, 0, f, Escape
  useEffect(() => {
    if (!activeBookId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keystrokes if typing inside text inputs or textareas
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setPdfZoom((prev) => Math.min(220, prev + 15));
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setPdfZoom((prev) => Math.max(70, prev - 15));
      } else if (e.key === "0") {
        e.preventDefault();
        setPdfZoom(100);
      } else if (e.key === "f" || e.key === "F") {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          setIsFullScreen((prev) => !prev);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (isFullScreen) {
          setIsFullScreen(false);
          setPdfZoom(100);
        } else {
          setActiveBookId(null);
          setPdfZoom(100);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeBookId, isFullScreen]);

  const determineFileType = (fileName: string): "pdf" | "pptx" | "link" => {
    const ext = fileName.toLowerCase().split(".").pop();
    if (ext === "pptx" || ext === "ppt") return "pptx";
    return "pdf";
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetFolderId =
      selectedFolderId !== "all"
        ? selectedFolderId
        : allFolders[0]?.id || "general";

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        alert(`${file.name} is not a PDF.`);
        continue;
      }

      const newBook: StoredBook = {
        id: "book-" + Date.now() + "-" + i,
        name: file.name.replace(/\.pdf$/i, ""),
        folderId: targetFolderId,
        sizeBytes: file.size,
        uploadedAt: new Date().toLocaleDateString(),
        blob: file
      };

      await saveBookToDB(newBook);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
    await loadBooks();
  };

  const handleDeleteBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) {
      if (activePdfUrl) {
        URL.revokeObjectURL(activePdfUrl);
        
      }
      setActiveBookId(null);
    }
    await softDeleteBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleRestoreBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await restoreBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handlePermanentDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) {
      if (activePdfUrl) {
        URL.revokeObjectURL(activePdfUrl);
        
      }
      setActiveBookId(null);
    }
    await deleteBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleSaveCustomFolder = () => {
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    if (editingFolderId) {
      const updated = customFolders.map((f) =>
        f.id === editingFolderId
          ? { ...f, name: trimmed, color: folderColorInput, icon: folderEmojiInput }
          : f
      );
      setCustomFolders(updated);
      saveCustomFolders(updated, workspaceId);
    } else {
      const newFolder: CustomBookFolder = {
        id: "cf-" + Date.now(),
        name: trimmed,
        color: folderColorInput,
        icon: folderEmojiInput || "folder",
        isTimetableSubject: false
      };
      const updated = [...customFolders, newFolder];
      setCustomFolders(updated);
      saveCustomFolders(updated, workspaceId);
      setSelectedFolderId(newFolder.id);
    }

    setIsFolderModalOpen(false);
    setEditingFolderId(null);
    setFolderNameInput("");
  };

  const handleDeleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updated = customFolders.map((f) =>
      f.id === id ? { ...f, trashed: true } : f
    );
    setCustomFolders(updated);
    saveCustomFolders(updated, workspaceId);
    if (selectedFolderId === id) {
      setSelectedFolderId("all");
    }
  };

  const handleRestoreFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updated = customFolders.map((f) =>
      f.id === id ? { ...f, trashed: false } : f
    );
    setCustomFolders(updated);
    saveCustomFolders(updated, workspaceId);
  };

  const handlePermanentDeleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updated = customFolders.filter((f) => f.id !== id);
    setCustomFolders(updated);
    saveCustomFolders(updated, workspaceId);
  };

  const handleEmptyRecycleBin = async () => {
    console.log("Emptying recycle bin...");
    // Delete all trashed books from IndexedDB
    const trashedBooks = books.filter((b) => b.trashed);
    for (const b of trashedBooks) {
      try {
        await deleteBookFromDB(b.id, workspaceId);
      } catch (err) {
        console.error("Failed to delete book:", b.id, err);
      }
    }
    setBooks((prev) => prev.filter((b) => !b.trashed));

    // Delete all trashed custom folders from storage
    const activeFoldersOnly = customFolders.filter((f) => !f.trashed);
    setCustomFolders(activeFoldersOnly);
    saveCustomFolders(activeFoldersOnly, workspaceId);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div className="flex flex-col h-full w-full space-y-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)] flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            Library
          </h1>
          <p className="text-xs text-[#888] pt-1">
            Dedicated workspace for your timetable subjects, lecture slides, and custom folders.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setEditingFolderId(null);
              setFolderNameInput("");
              setFolderColorInput("Indigo");
              setFolderEmojiInput("folder");
              setIsFolderModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-xs font-medium rounded-lg transition cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[var(--text-muted)]" />
            + New Folder
          </button>

          <input
            type="file"
            accept=".pdf,application/pdf,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,.ppt,application/vnd.ms-powerpoint"
            multiple
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload File
          </button>
        </div>
      </div>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex gap-4 min-h-[620px] border border-[var(--border-color)] bg-[var(--bg-card)] rounded-2xl overflow-hidden p-4">
        {/* Left Side: Folder Tree & Subject Shelves */}
        <div className="w-72 border-r border-[#27272B] pr-4 flex flex-col space-y-4 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search books..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* All Books Root Item */}
            <div>
              <button
                onClick={() => setSelectedFolderId("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  selectedFolderId === "all"
                    ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/40"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  <span>All Documents</span>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  {books.filter((b) => !b.trashed).length}
                </span>
              </button>
            </div>

            {/* Timetable Subjects */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Timetable Subjects
                </span>
                <span className="text-[10px] text-neutral-600 font-mono">Auto-Synced</span>
              </div>

              {allFolders.filter((f) => f.isTimetableSubject).length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)] px-2 py-1">No timetable subjects detected yet.</p>
              ) : (
                allFolders
                  .filter((f) => f.isTimetableSubject)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;

                    return (
                      <button
                        key={folder.id}
                        onClick={() => setSelectedFolderId(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer group ${
                          isSelected
                            ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 font-semibold"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <FolderIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="truncate">{folder.name}</span>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                          {count}
                        </span>
                      </button>
                    );
                  })
              )}
            </div>

            {/* Custom Folders */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Custom Folders
                </span>
                <button
                  onClick={() => {
                    setEditingFolderId(null);
                    setFolderNameInput("");
                    setFolderColorInput("Indigo");
                    setFolderEmojiInput("folder");
                    setIsFolderModalOpen(true);
                  }}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                >
                  + Add
                </button>
              </div>

              {allFolders.filter((f) => !f.isTimetableSubject && !f.trashed).length === 0 ? (
                <div className="px-2 py-2 text-center border border-dashed border-[#2C2C32] rounded-xl">
                  <p className="text-[11px] text-[var(--text-muted)]">Create your own custom folders (e.g. Past Exams, Research, Cheatsheets)</p>
                </div>
              ) : (
                allFolders
                  .filter((f) => !f.isTimetableSubject)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;
                    const palette = PRESET_COLORS.find((p) => p.name === folder.color) || PRESET_COLORS[0];

                    return (
                      <div
                        key={folder.id}
                        onClick={() => setSelectedFolderId(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer group ${
                          isSelected
                            ? "bg-indigo-600/20 text-white border border-indigo-500/40 font-semibold"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <FolderIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="truncate">{folder.name}</span>
                        </div>

                        <div className="relative z-30 flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)] mr-1">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setEditingFolderId(folder.id);
                              setFolderNameInput(folder.name);
                              setFolderColorInput(folder.color || "Indigo");
                              setFolderEmojiInput(folder.icon || "folder");
                              setIsFolderModalOpen(true);
                            }}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-indigo-300 hover:bg-[var(--bg-surface-hover)] transition"
                            title="Edit folder"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFolder(folder.id, e)}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/20 transition"
                            title="Delete folder"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          {/* Recycle Bin Navigation Item */}
          <div className="pt-2 border-t border-[#27272B] mt-auto">
            <button
              onClick={() => setSelectedFolderId("trash")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition ${
                selectedFolderId === "trash"
                  ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                  : "text-[var(--text-muted)] hover:text-rose-300 hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Recycle Bin</span>
              </div>
              {trashedCount > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                  {trashedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Center / Right Content: Bookshelf or Embedded PDF Reader */}
        <div className="flex-1 flex flex-col min-w-0">
          {activeBook && activePdfUrl ? (
            /* PDF In-App Reader */
            <div
              className={`flex flex-col h-full bg-[var(--bg-surface)] rounded-xl border border-[var(--border-color)] overflow-hidden ${
                isFullScreen ? "fixed inset-0 z-[100] rounded-none shadow-none border-0" : ""
              }`}
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-card)]">
                <div className="flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                  {isRenamingTitle ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameTitleValue}
                      onChange={(e) => setRenameTitleValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSaveBookRename(renameTitleValue);
                        } else if (e.key === "Escape") {
                          setRenameTitleValue(activeBook.name);
                          setIsRenamingTitle(false);
                        }
                      }}
                      onBlur={() => handleSaveBookRename(renameTitleValue)}
                      className="bg-[var(--bg-surface)] border border-indigo-500 rounded px-2 py-0.5 text-xs font-bold text-[var(--text-main)] outline-none ring-1 ring-indigo-500/50 min-w-[200px] max-w-[360px]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsRenamingTitle(true)}
                      className="group flex items-center gap-1.5 text-left text-xs font-bold text-[var(--text-main)] hover:text-indigo-300 transition truncate max-w-[340px] cursor-pointer"
                      title="Click to rename document"
                    >
                      <span className="truncate">{activeBook.name}</span>
                      <Edit2 className="w-3 h-3 text-[var(--text-muted)] group-hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
                    </button>
                  )}
                  <div className="relative inline-flex items-center shrink-0">
                    <select
                      value={activeBook.folderId}
                      onChange={(e) => handleMoveBook(activeBook.id, e.target.value)}
                      title="Move to another subject"
                      className="appearance-none bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] border border-[var(--border-color)] hover:border-indigo-500/50 rounded-md pl-2 pr-5 py-0.5 text-[10px] font-mono cursor-pointer transition outline-none"
                    >
                      {allFolders.map((folder) => (
                        <option key={folder.id} value={folder.id} className="bg-[var(--bg-card)] text-[var(--text-main)]">
                          {folder.name}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-[8px]">
                      ▼
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Page Chooser Pill */}
                  <div className="flex items-center gap-1 text-xs text-stone-400 select-none mr-2">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = Math.max(1, currentPage - 1);
                        setCurrentPage(prev);
                        setInputPage(String(prev));
                      }}
                      disabled={currentPage <= 1}
                      className="p-1 text-stone-400 hover:text-stone-100 disabled:opacity-25 transition cursor-pointer"
                      title="Previous Page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = parseInt(inputPage, 10);
                        if (!isNaN(val)) {
                          const clamped = Math.max(1, Math.min(totalPages || 999, val));
                          setCurrentPage(clamped);
                          setInputPage(String(clamped));
                        }
                      }}
                      className="flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                    >
                      <div className="px-2.5 py-0.5 rounded-lg bg-stone-800/80 hover:bg-stone-800 border border-stone-700/60 flex items-center justify-center transition">
                        <input
                          type="text"
                          size={Math.max(1, Math.min(4, String(inputPage || "").length))}
                          value={inputPage}
                          onChange={(e) => setInputPage(e.target.value)}
                          onBlur={() => {
                            const val = parseInt(inputPage, 10);
                            if (!isNaN(val)) {
                              const clamped = Math.max(1, Math.min(totalPages || 999, val));
                              setCurrentPage(clamped);
                              setInputPage(String(clamped));
                            }
                          }}
                          className="w-auto min-w-[1ch] text-center text-xs font-mono font-medium bg-transparent focus:outline-none text-stone-100 p-0 m-0"
                        />
                      </div>
                      <span className="text-xs text-stone-400 font-normal whitespace-nowrap shrink-0">/ {totalPages || "?"}</span>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(totalPages || 999, currentPage + 1);
                        setCurrentPage(next);
                        setInputPage(String(next));
                      }}
                      disabled={currentPage >= (totalPages || 999)}
                      className="p-1 text-stone-400 hover:text-stone-100 disabled:opacity-25 transition cursor-pointer"
                      title="Next Page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Zoom Controls */}
                  <div className="flex items-center gap-1 bg-[var(--bg-surface)] px-2 py-1 rounded-lg border border-[var(--border-color)] text-[var(--text-main)] mr-2">
                    <button
                      onClick={() => setPdfZoom((prev) => Math.max(80, prev - 15))}
                      className="p-1 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                      title="Zoom Out (-)"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPdfZoom(100)}
                      className="text-[11px] font-mono font-medium text-[var(--text-main)] hover:text-[var(--text-main)] px-1.5 py-0.5 rounded hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                      title="Reset Zoom to 100%"
                    >
                      {pdfZoom}%
                    </button>
                    <button
                      onClick={() => setPdfZoom((prev) => Math.min(250, prev + 15))}
                      className="p-1 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                      title="Zoom In (+)"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setIsFullScreen(!isFullScreen);
                    }}
                    className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                    title={isFullScreen ? "Exit Fullscreen" : "Fullscreen"}
                  >
                    {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => {
                      setActiveBookId(null);
                      setIsFullScreen(false);
                      setPdfZoom(100);
                    }}
                    className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                    title="Close Reader"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                className={`flex-1 w-full h-full bg-[#18181b] overflow-hidden flex justify-center items-start ${isFullScreen ? "p-0" : "p-1 sm:p-2"}`}
              >
                {activePdfUrl && (
                  <ContinuousPdfViewer
                    pdfUrl={activePdfUrl}
                    currentPage={currentPage}
                    zoom={pdfZoom}
                    setTotalPages={setTotalPages}
                    onPageVisible={(pg) => {
                      setCurrentPage(pg);
                      setInputPage(String(pg));
                    }}
                  />
                )}
              </div>
            </div>
          ) : (
            /* Books Grid View */
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-[#242428]">
                <div className="flex items-center gap-2">
                  <FolderIcon className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold text-[var(--text-main)]">
                    {activeFolder ? activeFolder.name : "All Documents"}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    ({selectedFolderId === "trash" ? trashedCount : filteredBooks.length} {(selectedFolderId === "trash" ? trashedCount : filteredBooks.length) === 1 ? "item" : "items"})
                  </span>
                </div>

                {selectedFolderId === "trash" && trashedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleEmptyRecycleBin}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Empty Recycle Bin
                  </button>
                )}

                {activeFolder && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload to {activeFolder.name}
                  </button>
                )}
              </div>

              {(selectedFolderId === "trash" ? trashedCount === 0 : filteredBooks.length === 0) ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                  {selectedFolderId === "trash" ? (
                    <>
                      <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] mb-3">
                        <Trash2 className="w-10 h-10 text-[var(--text-muted)]" />
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--text-main)]">
                        Recycle Bin is empty
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1">
                        Deleted documents will appear here. You can restore or permanently delete them at any time.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] mb-3">
                        <BookOpen className="w-10 h-10 text-[var(--text-muted)]" />
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--text-main)]">
                        No books in {activeFolder ? activeFolder.name : "library"}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1 mb-4">
                        Upload syllabus PDFs, slides, or chapter scans. They stay saved locally in your browser.
                      </p>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2 px-3.5 py-1.5 bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-main)] rounded-lg border border-[var(--border-color)] transition cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Select PDF to Upload
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-6 pt-2 overflow-y-auto">
                  {selectedFolderId === "trash" && trashedFolders.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-rose-400 font-semibold flex items-center gap-1.5">
                        <Folder className="w-3.5 h-3.5" />
                        Deleted Custom Folders ({trashedFolders.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {trashedFolders.map((folder) => (
                          <div
                            key={folder.id}
                            className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-surface)] border border-rose-500/20 text-[var(--text-main)] shadow-sm"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FolderIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                              <span className="text-xs font-semibold text-[var(--text-main)] truncate">{folder.name}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleRestoreFolder(folder.id, e)}
                                className="p-1.5 hover:text-emerald-400 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] rounded-lg transition"
                                title="Restore folder"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handlePermanentDeleteFolder(folder.id, e)}
                                className="p-1.5 hover:text-rose-400 text-[var(--text-muted)] hover:bg-rose-500/20 rounded-lg transition"
                                title="Delete permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedFolderId === "trash" && filteredBooks.length > 0 && (
                    <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      Deleted Documents ({filteredBooks.length})
                    </h3>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredBooks.map((book) => {
                    const folder = allFolders.find(
                      (f) => f.id === book.folderId || f.name === book.folderId
                    );

                    return (
                      <div
                        key={book.id}
                        onClick={() => {
                          if (book.fileType === "pptx" && book.blob) {
                            const url = URL.createObjectURL(book.blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = book.name;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            return;
                          }
                          setActiveBookId(book.id);
                        }}
                        className="group flex flex-col justify-between p-4 bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] hover:border-indigo-500/50 rounded-xl transition cursor-pointer space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`p-2.5 rounded-xl shrink-0 border ${
                              book.fileType === "pptx"
                                ? "bg-amber-950/40 border-amber-700/40 text-amber-400 group-hover:bg-amber-900/50"
                                : "bg-indigo-950/40 border-indigo-700/40 text-indigo-400 group-hover:bg-indigo-900/50"
                            }`}
                          >
                            {book.fileType === "pptx" ? (
                              <Presentation className="w-5 h-5" />
                            ) : (
                              <FileText className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-bold text-[var(--text-main)] group-hover:text-[var(--text-main)] truncate">
                              {book.name}
                            </h4>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono flex items-center gap-1 mt-0.5">
                              <FolderIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                              <span className="truncate">{folder?.name || "General"}</span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#29292F] text-[10px] text-[var(--text-muted)] font-mono">
                          <span>{formatSize(book.sizeBytes)} • {book.uploadedAt}</span>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {selectedFolderId === "trash" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => handleRestoreBook(book.id, e)}
                                  className="p-1 hover:text-emerald-400 transition text-[var(--text-muted)]"
                                  title="Restore document"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handlePermanentDelete(book.id, e)}
                                  className="p-1 hover:text-rose-400 transition text-[var(--text-muted)]"
                                  title="Delete permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleDeleteBook(book.id, e)}
                                className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition"
                                title="Move to Recycle Bin"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create / Edit Custom Folder */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl text-[var(--text-main)]">
            <div className="flex items-center justify-between border-b border-[#2A2A30] pb-3">
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                {editingFolderId ? "Edit Folder" : "Create Custom Folder"}
              </h3>
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] font-medium mb-1">Folder Name</label>
                <input
                  type="text"
                  placeholder="e.g. Past Midterms, Lab Work, Formula Sheets"
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg px-3 py-2 text-[var(--text-main)] outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[var(--text-muted)] font-medium mb-1">Emoji Icon</label>
                <div className="flex items-center gap-2">
                  {["general", "lectures", "labs", "exams", "readings"].map((tag) => (
      <button
        key={tag}
        type="button"
        onClick={() => setFolderEmojiInput(tag)}
        className={"px-2.5 py-1 text-xs font-mono font-medium rounded-lg border transition capitalize cursor-pointer " + (folderEmojiInput === tag ? "bg-indigo-600/30 text-indigo-300 border-indigo-500/50" : "bg-white/5 border-white/10 text-zinc-400 hover:text-white")}
      >
        {tag}
      </button>
    ))}
                </div>
              </div>

              <div>
                <label className="block text-[var(--text-muted)] font-medium mb-1">Theme Color</label>
                <div className="flex items-center gap-2">
                  {PRESET_COLORS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setFolderColorInput(p.name)}
                      className={`w-6 h-6 rounded-full ${p.bg} transition ${
                        folderColorInput === p.name ? "ring-2 ring-offset-2 ring-indigo-500 scale-110 opacity-100" : "opacity-65 hover:opacity-100"
                      }`}
                      title={p.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#2A2A30]">
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCustomFolder}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition"
              >
                {editingFolderId ? "Save Changes" : "Create Folder"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
