"use client";

import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";

import * as pdfjsLib from "pdfjs-dist";
import { useIsWindows, formatShortcut } from "../lib/platform";
if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

import React, { useState, useEffect, useMemo, useRef, useLayoutEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { LayoutGrid,
  BookOpen,
  Upload,
  Trash2,
  FileText,
  Search,
  Presentation,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FolderPlus,
  Folder as FolderIcon,
  Folder,
  Edit2,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  ChevronUp,
  ChevronDown,   Layers,
  Loader2,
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
  saveCustomFolders,
} from "@/lib/pdfStorage";

export interface SlideLinkPayload {
  course: string;
  bookTitle: string;
  pageNumber: number;
  slideText: string;
}

interface CourseBooksViewProps {
  courses: string[];
  initialSubject?: string | null;
  workspaceId?: string;
  onCreateSlideFlashcard?: (payload: SlideLinkPayload) => void | Promise<void>;
}

const PRESET_COLORS = [
  { name: "Indigo", bg: "bg-indigo-500" },
  { name: "Emerald", bg: "bg-emerald-500" },
  { name: "Blue", bg: "bg-sky-500" },
  { name: "Purple", bg: "bg-white/[0.08]" },
  { name: "Amber", bg: "bg-amber-500" },
  { name: "Rose", bg: "bg-rose-500" },
];

function PdfPageCanvas({
  doc,
  pageNum,
  zoom,
  containerWidth,
  defaultAspectRatio,
}: {
  doc: any;
  pageNum: number;
  zoom: number;
  containerWidth: number;
  defaultAspectRatio: number;
}) {
  const isWindows = useIsWindows();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<any>(null);
  const [isVisible, setIsVisible] = useState(false);

  const estimatedWidth = useMemo(() => {
    const maxComfortableWidth = 2200;
    const targetContainer = containerWidth ? Math.min(containerWidth, maxComfortableWidth) : 1100;
    const availableW = Math.max(340, Math.round(targetContainer * 0.96));
    return Math.round(availableW * (Math.min(zoom, 100) / 100));
  }, [containerWidth, zoom]);

  const estimatedHeight = useMemo(
    () => Math.round(estimatedWidth * defaultAspectRatio),
    [estimatedWidth, defaultAspectRatio]
  );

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
        rootMargin: "350px 0px 350px 0px",
        threshold: 0,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      return;
    }

    let cancelled = false;
    let activePage: any = null;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          try {
            const prevTask = renderTaskRef.current;
            renderTaskRef.current = null;
            prevTask.cancel();
            await prevTask.promise.catch(() => {});
          } catch {}
        }

        const page = await doc.getPage(pageNum);
        activePage = page;
        if (cancelled) {
          try { page.cleanup?.(); } catch {}
          return;
        }

        const unscaledViewport = page.getViewport({ scale: 1 });
        const maxComfortableWidth = 2200;
        const targetContainer = containerWidth ? Math.min(containerWidth, maxComfortableWidth) : 1100;
        const availableW = Math.max(340, Math.round(targetContainer * 0.96));
        const fitScale = (availableW / unscaledViewport.width) * (Math.min(zoom, 100) / 100);

        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;
        const viewport = page.getViewport({ scale: fitScale * dpr });
        const displayWidth = Math.round(viewport.width / dpr);
        const displayHeight = Math.round(viewport.height / dpr);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) return;

        // Render offscreen first so the visible canvas never flashes blank/white on resize or fullscreen
        const offscreen = document.createElement("canvas");
        offscreen.width = viewport.width;
        offscreen.height = viewport.height;
        const offCtx = offscreen.getContext("2d", { alpha: false });
        if (!offCtx || cancelled) return;

        const task = page.render({ canvasContext: offCtx, viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (cancelled) return;

        // Swap the finished frame into the visible canvas synchronously
        if (canvas.width !== viewport.width || canvas.height !== viewport.height) {
          canvas.width = viewport.width;
          canvas.height = viewport.height;
        }
        canvas.style.width = `${displayWidth}px`;
        canvas.style.height = `${displayHeight}px`;
        context.drawImage(offscreen, 0, 0);
        try { page.cleanup?.(); } catch {}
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
      if (activePage) {
        try { activePage.cleanup?.(); } catch {}
      }
    };
  }, [isVisible, doc, pageNum, zoom, containerWidth]);

  return (
    <div
      ref={containerRef}
      id={`pdf-page-${pageNum}`}
      data-page-num={pageNum}
      style={{
        width: `${estimatedWidth}px`,
        height: `${estimatedHeight}px`,
      }}
      className="pdf-page-container flex justify-center mb-5 rounded-2xl overflow-hidden bg-[#0a0b0f] shrink-0 relative border border-white/10 shadow-xl"
    >
      {isVisible ? (
        <canvas ref={canvasRef} className="block pointer-events-none" />
      ) : (
        <div className="flex items-center justify-center w-full h-full text-zinc-400 text-xs tabular-nums">
          Page {pageNum}
        </div>
      )}
    </div>
  );
}

function VirtualThumbnailItem({
  doc,
  pageNum,
  isActive,
  isMatch,
  defaultAspectRatio,
  onSelect,
}: {
  doc: any;
  pageNum: number;
  isActive: boolean;
  isMatch: boolean;
  defaultAspectRatio: number;
  onSelect: (pg: number) => void;
}) {
  const itemRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = itemRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setInView(true);
      },
      { rootMargin: "200px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !doc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: any = null;

    (async () => {
      try {
        const page = await doc.getPage(pageNum);
        if (cancelled || !canvasRef.current) {
          try { page.cleanup?.(); } catch {}
          return;
        }
        const unscaled = page.getViewport({ scale: 1 });
        const targetW = 104;
        const scale = targetW / unscaled.width;
        const vp = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        renderTask = page.render({ canvasContext: ctx, viewport: vp });
        await renderTask.promise;
        try { page.cleanup?.(); } catch {}
      } catch {}
    })();

    return () => {
      cancelled = true;
      try { renderTask?.cancel?.(); } catch {}
    };
  }, [inView, doc, pageNum]);

  return (
    <button
      ref={itemRef}
      type="button"
      onClick={() => onSelect(pageNum)}
      className={`w-full p-1.5 rounded-2xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 flex flex-col items-center gap-1 cursor-pointer border ${
        isActive
          ? "apple-liquid-glass-active border-white/[0.10] shadow-lg"
          : isMatch
          ? "bg-amber-500/15 border-white/[0.12] hover:bg-amber-500/20"
          : "bg-white/[0.02] border-white/5 hover:border-white/15 hover:bg-white/[0.05]"
      }`}
    >
      <div
        className="w-[104px] rounded-lg overflow-hidden bg-zinc-900/90 border border-white/10 flex items-center justify-center relative"
        style={{ height: Math.max(58, Math.round(104 * defaultAspectRatio)) }}
      >
        {inView ? (
          <canvas ref={canvasRef} className="w-full h-full object-contain block" />
        ) : (
          <span className="text-[10px] tabular-nums text-zinc-600">{pageNum}</span>
        )}
        {isMatch && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
        )}
      </div>
      <span
        className={`text-[10px] tabular-nums ${
          isActive ? "text-zinc-100 font-bold" : isMatch ? "text-white font-semibold" : "text-zinc-400"
        }`}
      >
        {pageNum}
      </span>
    </button>
  );
}

function ContinuousPdfViewer({
  pdfData,
  pdfUrl,
  initialPage,
  currentPage,
  onPageVisible,
  onDocReady,
  zoom,
  setTotalPages,
  showThumbnails = false,
  searchQuery = "",
  onSearchMatchesChange,
}: {
  pdfData?: ArrayBuffer | null;
  pdfUrl?: string | null;
  initialPage: number;
  currentPage: number;
  onPageVisible: (page: number, explicit?: boolean) => void;
  onDocReady?: (doc: any) => void;
  zoom: number;
  setTotalPages: (total: number) => void;
  showThumbnails?: boolean;
  searchQuery?: string;
  onSearchMatchesChange?: (pages: number[]) => void;
}) {
  const [doc, setDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<number>(0.75);
  const [containerWidth, setContainerWidth] = useState<number>(800);
  const [loadError, setLoadError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const textCacheRef = useRef(new Map<number, string>());
  const [matchedPages, setMatchedPages] = useState<number[]>([]);

  useEffect(() => {
    textCacheRef.current.clear();
    setMatchedPages([]);
    onSearchMatchesChange?.([]);
  }, [doc]);

  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!doc || numPages <= 0 || !q) {
      setMatchedPages([]);
      onSearchMatchesChange?.([]);
      return;
    }

    let cancelled = false;
    (async () => {
      const hits: number[] = [];
      for (let p = 1; p <= numPages; p++) {
        if (cancelled) return;
        let cached: string = textCacheRef.current.get(p) ?? "";
        if (!textCacheRef.current.has(p)) {
          try {
            const page = await doc.getPage(p);
            const tc = await page.getTextContent();
            cached = (tc.items || []).map((it: any) => it.str || "").join(" ").toLowerCase();
            textCacheRef.current.set(p, cached);
            try { page.cleanup?.(); } catch {}
          } catch {
            cached = "";
          }
        }
        if (cached.includes(q)) {
          hits.push(p);
          if (!cancelled) {
            setMatchedPages([...hits]);
            onSearchMatchesChange?.([...hits]);
          }
        }
        if (p % 15 === 0) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      if (!cancelled) {
        setMatchedPages(hits);
        onSearchMatchesChange?.(hits);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [doc, numPages, searchQuery]);

  const userInteractedRef = useRef<boolean>(false);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const currentPageRef = useRef<number>(initialPage);
  currentPageRef.current = currentPage;

  useEffect(() => {
    let cancelled = false;
    let loadingTask: any = null;
    let activeDoc: any = null;

    userInteractedRef.current = false;
    setDoc(null);
    setNumPages(0);
    setLoadError(null);

    const loadDocument = async () => {
      try {
        if (pdfData && pdfData.byteLength > 0) {
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfData.slice(0)) });
        } else if (pdfUrl) {
          loadingTask = pdfjsLib.getDocument({ url: pdfUrl });
        } else {
          return;
        }

        const loadedDoc = await loadingTask.promise;
        activeDoc = loadedDoc;
        if (cancelled) {
          try { await loadedDoc.destroy(); } catch {}
          return;
        }

        try {
          const p1 = await loadedDoc.getPage(1);
          const vp = p1.getViewport({ scale: 1 });
          if (vp.width > 0 && vp.height > 0 && !cancelled) {
            setDefaultAspectRatio(vp.height / vp.width);
          }
          try { p1.cleanup?.(); } catch {}
        } catch {}

        if (cancelled) return;
        setDoc(loadedDoc);
        onDocReady?.(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setTotalPages(loadedDoc.numPages);
      } catch (err: any) {
        if (!cancelled && err?.name !== "RenderingCancelledException" && err?.name !== "AbortException") {
          console.error("Failed to load PDF document:", err);
          setLoadError(err?.message || "Failed to render PDF document.");
        }
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
      onDocReady?.(null);
      if (loadingTask) {
        try { loadingTask.destroy(); } catch {}
      }
      if (activeDoc) {
        try { activeDoc.destroy(); } catch {}
      }
    };
  }, [pdfData, pdfUrl, setTotalPages]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncWidth = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const getPageTopOffset = useCallback(
    (pageNumber: number): number => {
      const clamped = Math.max(1, Math.min(numPages || 1, pageNumber));
      if (clamped <= 1) return 0;
      const track = trackRef.current;
      if (track && track.children.length >= clamped) {
        let sum = 0;
        for (let i = 0; i < clamped - 1; i++) {
          sum += (track.children[i] as HTMLElement).offsetHeight + 20;
        }
        return sum;
      }
      const maxComfortableWidth = 2200;
      const targetContainer = containerWidth ? Math.min(containerWidth, maxComfortableWidth) : 1100;
      const availableW = Math.max(340, Math.round(targetContainer * 0.96));
      const estH = Math.round(availableW * (zoom / 100) * defaultAspectRatio);
      return (clamped - 1) * (estH + 20);
    },
    [numPages, containerWidth, zoom, defaultAspectRatio]
  );

  useLayoutEffect(() => {
    if (!doc || numPages <= 0) return;
    const container = containerRef.current;
    if (!container) return;

    const target = Math.max(1, Math.min(numPages, initialPage));
    if (target <= 1) {
      container.scrollTop = 0;
      return;
    }

    const applyInitialPosition = () => {
      if (userInteractedRef.current || !containerRef.current) return;
      isProgrammaticScrollRef.current = true;
      containerRef.current.scrollTop = getPageTopOffset(target);
    };

    applyInitialPosition();
    const raf = requestAnimationFrame(applyInitialPosition);
    const timer = setTimeout(applyInitialPosition, 80);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [doc, numPages, initialPage, getPageTopOffset]);

  useEffect(() => {
    if (!doc || numPages <= 0) return;
    if (!userInteractedRef.current && currentPage === initialPage) return;
    userInteractedRef.current = true;

    const container = containerRef.current;
    if (!container) return;

    const targetTop = currentPage <= 1 ? 0 : getPageTopOffset(currentPage);
    if (Math.abs(container.scrollTop - targetTop) < 8) return;

    isProgrammaticScrollRef.current = true;
    container.scrollTo({ top: targetTop, behavior: currentPage <= 1 ? "auto" : "smooth" });

    const done = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 300);

    return () => clearTimeout(done);
  }, [currentPage, initialPage, doc, numPages, getPageTopOffset]);

  useEffect(() => {
    if (!doc || numPages <= 0) return;
    const container = containerRef.current;
    if (!container) return;

    isProgrammaticScrollRef.current = true;
    const raf = requestAnimationFrame(() => {
      if (containerRef.current) {
        containerRef.current.scrollTop = currentPageRef.current <= 1 ? 0 : getPageTopOffset(currentPageRef.current);
      }
      setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 100);
    });

    return () => cancelAnimationFrame(raf);
  }, [zoom, doc, numPages, getPageTopOffset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !doc) return;

    let debounce: ReturnType<typeof setTimeout> | null = null;

    const enableUserTracking = () => {
      userInteractedRef.current = true;
      isProgrammaticScrollRef.current = false;
    };

    const detectVisiblePage = () => {
      if (!userInteractedRef.current || isProgrammaticScrollRef.current) return;
      if (container.scrollTop <= 12) {
        if (currentPageRef.current !== 1) onPageVisible(1);
        return;
      }

      const pages = container.querySelectorAll<HTMLElement>(".pdf-page-container");
      if (!pages.length) return;

      const cRect = container.getBoundingClientRect();
      const viewTop = container.scrollTop;
      const viewBottom = viewTop + container.clientHeight;

      let bestOverlap = -1;
      let bestPage = currentPageRef.current;

      pages.forEach((el) => {
        const r = el.getBoundingClientRect();
        const pTop = r.top - cRect.top + container.scrollTop;
        const pBottom = pTop + r.height;
        const overlap = Math.max(0, Math.min(viewBottom, pBottom) - Math.max(viewTop, pTop));
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          const num = Number(el.getAttribute("data-page-num"));
          if (num >= 1) bestPage = num;
        }
      });

      if (bestPage !== currentPageRef.current && bestOverlap > 40) {
        onPageVisible(bestPage);
      }
    };

    const onScroll = () => {
      if (!userInteractedRef.current || isProgrammaticScrollRef.current) return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(detectVisiblePage, 80);
    };

    container.addEventListener("wheel", enableUserTracking, { passive: true });
    container.addEventListener("touchmove", enableUserTracking, { passive: true });
    container.addEventListener("mousedown", enableUserTracking, { passive: true });
    container.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      container.removeEventListener("wheel", enableUserTracking);
      container.removeEventListener("touchmove", enableUserTracking);
      container.removeEventListener("mousedown", enableUserTracking);
      container.removeEventListener("scroll", onScroll);
      if (debounce) clearTimeout(debounce);
    };
  }, [doc, onPageVisible]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        userInteractedRef.current = true;
        if (currentPage < numPages) onPageVisible(currentPage + 1, true);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        userInteractedRef.current = true;
        if (currentPage > 1) onPageVisible(currentPage - 1, true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentPage, numPages, onPageVisible]);

  if (loadError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
        <p className="text-xs font-semibold text-rose-400">Unable to load PDF</p>
        <p className="text-[11px] text-zinc-400 mt-1 max-w-md">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex min-h-0 overflow-hidden">
      {showThumbnails && doc && numPages > 0 && (
        <div className="w-[138px] shrink-0 h-full overflow-y-auto border-r border-white/10 bg-black/50 p-2 space-y-2 custom-scrollbar select-none">
          {Array.from({ length: numPages }, (_, idx) => {
            const pg = idx + 1;
            return (
              <VirtualThumbnailItem
                key={pg}
                doc={doc}
                pageNum={pg}
                isActive={currentPage === pg}
                isMatch={matchedPages.includes(pg)}
                defaultAspectRatio={defaultAspectRatio}
                onSelect={(targetPg) => {
                  userInteractedRef.current = true;
                  onPageVisible(targetPg, true);
                }}
              />
            );
          })}
        </div>
      )}
      <div
        ref={containerRef}
        style={{ overflowAnchor: "none" }}
        className="flex-1 min-w-0 min-h-0 h-full overflow-y-auto overflow-x-hidden p-4 select-text"
      >
      <div ref={trackRef} className="w-full flex flex-col items-center">
        {doc &&
          Array.from({ length: numPages }, (_, i) => (
            <PdfPageCanvas
              key={i + 1}
              doc={doc}
              pageNum={i + 1}
              zoom={zoom}
              containerWidth={containerWidth}
              defaultAspectRatio={defaultAspectRatio}
            />
          ))}
      </div>
      </div>
    </div>
  );
}

export const CourseBooksView: React.FC<CourseBooksViewProps> = ({
  courses,
  initialSubject,
  workspaceId,
  onCreateSlideFlashcard,
}) => {
  const isWindows = useIsWindows();
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [customFolders, setCustomFolders] = useState<CustomBookFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");

  const isRememberPageEnabled = () => {
    if (typeof window === "undefined") return true;
    const raw = localStorage.getItem("uni_planner_auto_resume_folder_doc");
    return raw === null ? true : raw === "true";
  };

  const getSavedPageForBook = (bookId: string): number => {
    if (typeof window === "undefined" || !isRememberPageEnabled()) return 1;
    try {
      const bmRaw = localStorage.getItem("uni_planner_book_bookmarks");
      const bmMap: Record<string, number> = bmRaw ? JSON.parse(bmRaw) : {};
      const saved = Number(bmMap[bookId]);
      return Number.isFinite(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  };

  const persistBookPage = (bookId: string | null, page: number, allowPageOne = false) => {
    if (typeof window === "undefined" || !bookId || page < 1) return;
    if (!isRememberPageEnabled()) return;
    try {
      const bmRaw = localStorage.getItem("uni_planner_book_bookmarks");
      const bmMap: Record<string, number> = bmRaw ? JSON.parse(bmRaw) : {};
      if (page === 1 && !allowPageOne && (bmMap[bookId] || 1) > 1) {
        return;
      }
      bmMap[bookId] = page;
      localStorage.setItem("uni_planner_book_bookmarks", JSON.stringify(bmMap));
    } catch {}
  };

  const openBookWithSavedPage = (bookId: string) => {
    const targetPage = getSavedPageForBook(bookId);
    setActiveBookId(bookId);
    setCurrentPage(targetPage);
    setInputPage(String(targetPage));
    setPdfZoom(100);
  };

  const [activeBookId, setActiveBookId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("uni_planner_active_book_id");
    }
    return null;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [isFullScreen, setIsFullScreen] = useState(false);
  /* library-fullscreen-attr */
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isFullScreen) {
      root.setAttribute("data-library-fullscreen", "true");
    } else {
      root.removeAttribute("data-library-fullscreen");
    }
    return () => {
      root.removeAttribute("data-library-fullscreen");
    };
  }, [isFullScreen]);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  /* library-fs-fit-attr */
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isFullScreen && pdfZoom <= 100) {
      root.setAttribute("data-library-fs-fit", "true");
    } else {
      root.removeAttribute("data-library-fs-fit");
    }
    return () => root.removeAttribute("data-library-fs-fit");
  }, [isFullScreen, pdfZoom]);
  const [currentPage, setCurrentPage] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const initialId = localStorage.getItem("uni_planner_active_book_id");
      if (initialId) return getSavedPageForBook(initialId);
    }
    return 1;
  });
  const [inputPage, setInputPage] = useState<string>(() => String(currentPage));
  const pageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [isLibrarySidebarCollapsed, setIsLibrarySidebarCollapsed] = useState(false);
  const [isPdfSearchOpen, setIsPdfSearchOpen] = useState(false);
  const [pdfSearchQuery, setPdfSearchQuery] = useState("");
  const [pdfSearchMatches, setPdfSearchMatches] = useState<number[]>([]);
  const [pdfMatchCursor, setPdfMatchCursor] = useState(0);

  useEffect(() => {
    setIsPdfSearchOpen(false);
    setPdfSearchQuery("");
    setPdfSearchMatches([]);
    setPdfMatchCursor(0);
  }, [activeBookId]);

  useEffect(() => {
    const onPdfFindKey = (e: KeyboardEvent) => {
      if (!activeBookId) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setIsPdfSearchOpen(true);
        setTimeout(() => {
          pdfSearchInputRef.current?.focus();
          pdfSearchInputRef.current?.select();
        }, 40);
      } else if (e.key === "Escape" && isPdfSearchOpen) {
        e.preventDefault();
        setIsPdfSearchOpen(false);
        setPdfSearchQuery("");
      }
    };
    window.addEventListener("keydown", onPdfFindKey);
    return () => window.removeEventListener("keydown", onPdfFindKey);
  }, [activeBookId, isPdfSearchOpen]);

  useEffect(() => {
    const onGoToPageKey = (e: KeyboardEvent) => {
      if (!activeBookId || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        pageInputRef.current?.focus();
        pageInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onGoToPageKey);
    return () => window.removeEventListener("keydown", onGoToPageKey);
  }, [activeBookId]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [, setIsLoading] = useState(true);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() => getSavedCourseColors());

  useEffect(() => {
    const syncColors = (e?: any) => {
      if (e?.detail?.colors) {
        setCourseColors(e.detail.colors);
      } else {
        setCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("focus", syncColors);
    window.addEventListener("storage", syncColors);
    window.addEventListener("uni_planner_color_change" as any, syncColors);
    return () => {
      window.removeEventListener("focus", syncColors);
      window.removeEventListener("storage", syncColors);
      window.removeEventListener("uni_planner_color_change" as any, syncColors);
    };
  }, []);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("Indigo");
  const [folderEmojiInput, setFolderEmojiInput] = useState("folder");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadBooks = useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await getAllBooksFromDB(workspaceId);
      const migrated = all.map((b: any) => ({
        ...b,
        folderId: b.folderId || b.course || "general",
      }));
      setBooks(migrated);
    } catch (err) {
      console.error("Failed to load books from IndexedDB", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadBooks();
    setCustomFolders(getCustomFolders(workspaceId));
  }, [workspaceId, loadBooks]);

  useEffect(() => {
    const syncFromStorage = (e: StorageEvent) => {
      if (e.key !== "uni_planner_active_book_id") return;
      if (e.newValue) {
        openBookWithSavedPage(e.newValue);
      } else {
        setActiveBookId(null);
      }
    };

    const handleCustomOpen = (e: any) => {
      const targetId = e.detail?.bookId || localStorage.getItem("uni_planner_active_book_id");
      if (targetId) {
        openBookWithSavedPage(targetId);
      }
    };

    const handleBooksUpdated = () => {
      loadBooks();
      setCustomFolders(getCustomFolders(workspaceId));
    };

    window.addEventListener("uni_planner_open_book", handleCustomOpen);
    window.addEventListener("uni_planner_books_updated", handleBooksUpdated);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener("uni_planner_open_book", handleCustomOpen);
      window.removeEventListener("uni_planner_books_updated", handleBooksUpdated);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [loadBooks, workspaceId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeBookId) {
      localStorage.setItem("uni_planner_active_book_id", activeBookId);
      const savedPage = getSavedPageForBook(activeBookId);
      setCurrentPage(savedPage);
      setInputPage(String(savedPage));
    } else {
      localStorage.removeItem("uni_planner_active_book_id");
    }
  }, [activeBookId]);

  const allFolders = useMemo(() => {
    const list: CustomBookFolder[] = [];

    courses.forEach((c) => {
      const clean = c?.trim();
      if (!clean) return;
      const id = "course-" + clean.toLowerCase().replace(/\s+/g, "-");
      list.push({
        id,
        name: clean,
        color: "Indigo",
        icon: "folder",
        isTimetableSubject: true,
      });
    });

    customFolders.forEach((cf) => {
      if (!list.some((existing) => existing.id === cf.id)) {
        list.push(cf);
      }
    });

    return list;
  }, [courses, customFolders]);

  useEffect(() => {
    if (initialSubject && allFolders.length > 0) {
      const match = allFolders.find(
        (f) =>
          f.name.toLowerCase() === initialSubject.toLowerCase() ||
          f.id.toLowerCase().includes(initialSubject.toLowerCase().replace(/\s+/g, "-"))
      );
      setSelectedFolderId(match ? match.id : initialSubject);
    }
  }, [initialSubject, allFolders]);

  const activeFolder = useMemo(() => {
    if (selectedFolderId === "all") return null;
    return allFolders.find((f) => f.id === selectedFolderId) || null;
  }, [allFolders, selectedFolderId]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const matchQuery = !searchQuery || b.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (selectedFolderId === "trash") return Boolean(b.trashed) && matchQuery;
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

  const [isExtractingSlide, setIsExtractingSlide] = useState(false);
  const loadedPdfDocRef = useRef<any>(null);

  const extractCurrentSlideText = useCallback(async (): Promise<string> => {
    const existingDoc = loadedPdfDocRef.current;
    if (existingDoc) {
      try {
        const safePage = Math.max(1, Math.min(existingDoc.numPages || 1, currentPage));
        const pageObj = await existingDoc.getPage(safePage);
        const textContent = await pageObj.getTextContent();
        const joined = (textContent.items || [])
          .map((it: any) => (typeof it.str === "string" ? it.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        try { pageObj.cleanup?.(); } catch {}
        return joined;
      } catch (err) {
        console.warn("Falling back to blob slide extraction:", err);
      }
    }

    if (!activeBook?.blob) return "";
    let pdf: any = null;
    try {
      const buf = await activeBook.blob.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      pdf = await loadingTask.promise;
      const safePage = Math.max(1, Math.min(pdf.numPages, currentPage));
      const pageObj = await pdf.getPage(safePage);
      const textContent = await pageObj.getTextContent();
      const joined = (textContent.items || [])
        .map((it: any) => (typeof it.str === "string" ? it.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      try { pageObj.cleanup?.(); } catch {}
      return joined;
    } catch (err) {
      console.error("Failed to extract slide text:", err);
      return "";
    } finally {
      if (pdf) {
        try { await pdf.destroy?.(); } catch {}
      }
    }
  }, [activeBook, currentPage]);

  const handleSlideAction = useCallback(async () => {
    if (!activeBook || isExtractingSlide || !onCreateSlideFlashcard) return;
    setIsExtractingSlide(true);
    try {
      const slideText = await extractCurrentSlideText();
      const matchedFolder = customFolders.find((f) => f.id === activeBook.folderId);
      const resolvedCourse = (matchedFolder?.name || activeBook.folderId || "General").trim();
      const cleanBookTitle = (activeBook.name || "Untitled Deck").replace(/\.pdf$/i, "");
      await onCreateSlideFlashcard({
        course: resolvedCourse,
        bookTitle: cleanBookTitle,
        pageNumber: currentPage,
        slideText,
      });
    } finally {
      setIsExtractingSlide(false);
    }
  }, [activeBook, currentPage, customFolders, extractCurrentSlideText, isExtractingSlide, onCreateSlideFlashcard]);


  const initialPageForActiveBook = useMemo(() => {
    if (!activeBookId) return 1;
    return getSavedPageForBook(activeBookId);
  }, [activeBookId]);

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
      const updatedBook: StoredBook = { ...activeBook, name: trimmed };
      setBooks((prev) => prev.map((b) => (b.id === activeBook.id ? updatedBook : b)));
      setIsRenamingTitle(false);
      await saveBookToDB(updatedBook);
    } catch (err) {
      console.error("Rename error:", err);
      setIsRenamingTitle(false);
    }
  };

  const handleMoveBook = async (bookId: string, newFolderId: string) => {
    try {
      const target = books.find((b) => b.id === bookId);
      if (!target) return;
      const updatedBook: StoredBook = { ...target, folderId: newFolderId };
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updatedBook : b)));
      await saveBookToDB(updatedBook);
    } catch (err) {
      console.error("Move book error:", err);
    }
  };

  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [activePdfData, setActivePdfData] = useState<ArrayBuffer | null>(null);
  const loadedUrlBookIdRef = useRef<string | null>(null);

  const closeReader = useCallback(() => {
    if (activeBookId && currentPage >= 1) {
      persistBookPage(activeBookId, currentPage, true);
    }
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("uni_planner_active_book_id");
      } catch {}
    }
    loadedUrlBookIdRef.current = null;
    setActivePdfUrl(null);
    setActivePdfData(null);
    setActiveBookId(null);
    setIsFullScreen(false);
    setPdfZoom(100);
  }, [activeBookId, currentPage]);

  const handleSelectFolder = (folderId: string) => {
    closeReader();
    setSelectedFolderId(folderId);
  };

  useEffect(() => {
    if (!activeBook) {
      loadedUrlBookIdRef.current = null;
      setActivePdfUrl(null);
      setActivePdfData(null);
      return;
    }

    if (loadedUrlBookIdRef.current === activeBook.id) {
      return;
    }

    loadedUrlBookIdRef.current = activeBook.id;
    let cancelled = false;

    if (activeBook.blob) {
      setActivePdfUrl(null);
      activeBook.blob
        .arrayBuffer()
        .then((buf) => {
          if (!cancelled) setActivePdfData(buf);
        })
        .catch(() => {});
    } else if (activeBook.url && !activeBook.url.startsWith("blob:")) {
      setActivePdfData(null);
      setActivePdfUrl(activeBook.url);
    }

    return () => {
      cancelled = true;
    };
  }, [activeBook]);

  useEffect(() => {
    if (!activeBookId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setPdfZoom((prev) => Math.min(100, prev + 15));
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
          closeReader();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeBookId, isFullScreen, closeReader]);

  useEffect(() => {
    const handleBooksEscapeCapture = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isRenamingTitle) {
        e.preventDefault();
        e.stopPropagation();
        setIsRenamingTitle(false);
        return;
      }
      if (isPdfSearchOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsPdfSearchOpen(false);
        setPdfSearchQuery("");
        return;
      }
      if (isFolderModalOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsFolderModalOpen(false);
        return;
      }
      if (isFullScreen) {
        e.preventDefault();
        e.stopPropagation();
        setIsFullScreen(false);
        setPdfZoom(100);
        return;
      }
      if (activeBookId) {
        e.preventDefault();
        e.stopPropagation();
        closeReader();
      }
    };
    window.addEventListener("keydown", handleBooksEscapeCapture, true);
    return () => window.removeEventListener("keydown", handleBooksEscapeCapture, true);
  }, [isFolderModalOpen, isRenamingTitle, isPdfSearchOpen, isFullScreen, activeBookId, closeReader]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetFolderId =
      selectedFolderId !== "all" && selectedFolderId !== "trash"
        ? selectedFolderId
        : allFolders[0]?.id || "general";

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isPptx = /\.(pptx|ppt)$/i.test(file.name);
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);

      if (!isPdf && !isPptx) {
        alert(`${file.name} is not a supported PDF or presentation file.`);
        continue;
      }

      const newBook: StoredBook = {
        workspaceId: workspaceId || "ws_default",
        id: "book-" + Date.now() + "-" + i,
        name: file.name.replace(/\.pdf$/i, ""),
        folderId: targetFolderId,
        sizeBytes: file.size,
        uploadedAt: new Date().toLocaleDateString(),
        blob: file,
        fileType: isPptx ? "pptx" : "pdf",
      };

      try {
        await saveBookToDB(newBook);
      } catch (err: any) {
        alert(err?.message || `Failed to save "${file.name}" to local storage.`);
        break;
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleDeleteBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) closeReader();
    await softDeleteBookFromDB(id, workspaceId);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleRestoreBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await restoreBookFromDB(id, workspaceId);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handlePermanentDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) closeReader();
    await deleteBookFromDB(id, workspaceId);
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
        workspaceId: workspaceId || "ws_default",
        id: "cf-" + Date.now(),
        name: trimmed,
        color: folderColorInput,
        icon: folderEmojiInput || "folder",
        isTimetableSubject: false,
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
    const updated = customFolders.map((f) => (f.id === id ? { ...f, trashed: true } : f));
    setCustomFolders(updated);
    saveCustomFolders(updated, workspaceId);
    if (selectedFolderId === id) setSelectedFolderId("all");
  };

  const handleRestoreFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updated = customFolders.map((f) => (f.id === id ? { ...f, trashed: false } : f));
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
    const trashedBooks = books.filter((b) => b.trashed);
    for (const b of trashedBooks) {
      try {
        await deleteBookFromDB(b.id, workspaceId);
      } catch (err) {
        console.error("Failed to delete book:", b.id, err);
      }
    }
    setBooks((prev) => prev.filter((b) => !b.trashed));

    const activeFoldersOnly = customFolders.filter((f) => !f.trashed);
    setCustomFolders(activeFoldersOnly);
    saveCustomFolders(activeFoldersOnly, workspaceId);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div className={isFullScreen ? "library-fs-root fixed inset-0 z-[9999] flex flex-col w-full h-full bg-[#0a0b0f] overflow-hidden select-none" : "flex flex-col h-full w-full space-y-4 select-none motion-view-enter"}>
      {!isFullScreen && (
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-zinc-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Course Library
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Slides, textbooks, and course PDFs with page resume
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingFolderId(null);
              setFolderNameInput("");
              setFolderColorInput("Indigo");
              setFolderEmojiInput("folder");
              setIsFolderModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[11px] apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer active:scale-[0.98] shadow-sm"
          >
            <FolderPlus className="w-3.5 h-3.5 text-zinc-300" />
            <span>New Folder</span>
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
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 hover:text-white border border-sky-400/40 text-xs font-semibold rounded-[11px] shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-[0.98]"
          >
            <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Upload PDF</span>
          </button>
        </div>
      </div>
      )}

      <div className={isFullScreen ? "flex-1 min-h-0 flex w-full h-full overflow-hidden p-0 bg-black" : "flex-1 flex gap-4 min-h-[520px] h-[calc(100vh-148px)] apple-liquid-panel rounded-2xl overflow-hidden p-4 relative z-10"}>
        <div className={isFullScreen || isLibrarySidebarCollapsed ? "hidden" : "w-80 border-r border-white/10 pr-4 flex flex-col space-y-4 shrink-0"}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full apple-liquid-pill rounded-[11px] pl-8 pr-3 py-2 text-xs text-white placeholder-zinc-400 outline-none focus:border-sky-400/45 transition"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div>
              <button
                type="button"
                onClick={() => handleSelectFolder("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  selectedFolderId === "all"
                    ? "apple-liquid-glass-active text-white font-semibold"
                    : "text-zinc-300 hover:text-white hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-zinc-300" />
                  <span>All Documents</span>
                </div>
                <span className="text-[11px] tabular-nums text-zinc-500">
                  {books.filter((b) => !b.trashed).length}
                </span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-500 font-semibold">
                  Timetable Subjects
                </span>
                <span className="text-[10px] text-zinc-500 tabular-nums">Auto-Synced</span>
              </div>

              {allFolders.filter((f) => f.isTimetableSubject).length === 0 ? (
                <p className="text-[11px] text-zinc-500 px-2 py-1">No timetable subjects detected yet.</p>
              ) : (
                allFolders
                  .filter((f) => f.isTimetableSubject)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;
                    const theme = getThemeForCourse(folder.name, courseColors);

                    return (
                      <button
                        type="button"
                        key={folder.id}
                        onClick={() => handleSelectFolder(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors duration-150 cursor-pointer group ${
                          isSelected
                            ? "apple-liquid-glass-active border-sky-400/35 text-white font-semibold"
                            : "text-zinc-300 hover:text-white hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 pr-1">
                          <span
                            className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                            style={{ backgroundColor: theme.dotHex }}
                          />
                          <span className="text-left leading-snug break-words whitespace-normal font-medium">{folder.name}</span>
                        </div>
                        <span className="text-[11px] tabular-nums text-zinc-500">
                          {count}
                        </span>
                      </button>
                    );
                  })
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-500 font-semibold">
                  Custom Folders
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingFolderId(null);
                    setFolderNameInput("");
                    setFolderColorInput("Indigo");
                    setFolderEmojiInput("folder");
                    setIsFolderModalOpen(true);
                  }}
                  className="text-[11px] text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  + Add
                </button>
              </div>

              {allFolders.filter((f) => !f.isTimetableSubject && !f.trashed).length === 0 ? (
                <div className="apple-liquid-glass px-3 py-3 text-center border border-dashed border-white/10 rounded-2xl bg-white/[0.01]">
                  <p className="text-[11px] text-zinc-500">
                    Create your own custom folders (e.g. Past Exams, Cheatsheets)
                  </p>
                </div>
              ) : (
                allFolders
                  .filter((f) => !f.isTimetableSubject && !f.trashed)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;

                    return (
                      <div
                        key={folder.id}
                        onClick={() => handleSelectFolder(folder.id)}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-[11px] text-xs font-medium transition cursor-pointer group ${
                          isSelected
                            ? "apple-liquid-glass-active text-white font-semibold shadow-lg"
                            : "text-zinc-300 hover:text-white hover:bg-white/[0.06] rounded-2xl"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 pr-1">
                          <FolderIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0 mt-0.5" />
                          <span className="text-left leading-snug break-words whitespace-normal font-medium">{folder.name}</span>
                        </div>

                        <div className="relative z-30 flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[10px] tabular-nums px-2 py-0.5 rounded-lg bg-black/40 text-zinc-300 border border-white/5 mr-1">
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
                            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
                            title="Edit folder"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFolder(folder.id, e)}
                            className="p-1 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/20 transition"
                            title="Delete folder"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 mt-auto">
            <button
              type="button"
              onClick={() => handleSelectFolder("trash")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition ${
                selectedFolderId === "trash"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-[0_0_15px_rgba(244,63,94,0.2)]"
                  : "text-zinc-400 hover:text-rose-300 hover:bg-white/[0.05] border border-transparent"
              }`}
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Recycle Bin</span>
              </div>
              {trashedCount > 0 && (
                <span className="text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-500/30">
                  {trashedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
          {activeBook && (activePdfData || activePdfUrl) ? (
            <div
              className={`flex flex-col h-full bg-black/60 rounded-2xl border border-white/10 overflow-hidden ${
                isFullScreen ? "w-full h-full rounded-none shadow-none border-0 bg-black" : ""
              }`}
            >
              <div className={`flex items-center justify-between px-4 py-2.5 border-b border-white/10 shrink-0 z-20 ${isFullScreen ? "bg-[#0d0e14]/95" : "bg-white/[0.02]"}`}>
                <div className="flex items-center gap-2.5 truncate">
                  {!isFullScreen && (
                    <button
                      type="button"
                      onClick={() => setIsLibrarySidebarCollapsed((prev) => !prev)}
                      className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
                        isLibrarySidebarCollapsed
                          ? "apple-liquid-glass-active text-white border-white/[0.10]"
                          : "bg-black/40 border-white/10 text-zinc-400 hover:text-white"
                      }`}
                      title={isLibrarySidebarCollapsed ? "Show Course Library Sidebar" : "Collapse Course Library Sidebar"}
                    >
                      <PanelLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <FileText className="w-4 h-4 text-zinc-300 shrink-0" />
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
                      className="apple-liquid-pill border border-white/[0.10] rounded-xl px-2.5 py-1 text-xs font-bold text-white outline-none ring-1 ring-white/20 min-w-[200px] max-w-[360px]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsRenamingTitle(true)}
                      className="group flex items-center gap-1.5 text-left text-xs font-bold text-white hover:text-white transition truncate max-w-[340px] cursor-pointer"
                      title="Click to rename document"
                    >
                      <span className="truncate">{activeBook.name}</span>
                      <Edit2 className="w-3 h-3 text-zinc-500 group-hover:text-zinc-300 opacity-0 group-hover:opacity-100 transition shrink-0" />
                    </button>
                  )}

                  <div className="relative inline-flex items-center shrink-0">
                    <select
                      value={activeBook.folderId}
                      onChange={(e) => handleMoveBook(activeBook.id, e.target.value)}
                      title="Move to another subject"
                      className="apple-liquid-glass appearance-none hover:bg-white/[0.08] text-zinc-300 border border-white/10 hover:border-white/20 rounded-xl pl-2.5 pr-6 py-1 text-[10px] tabular-nums cursor-pointer transition outline-none"
                    >
                      {allFolders.map((folder) => (
                        <option key={folder.id} value={folder.id} className="bg-zinc-900 text-white">
                          {folder.name}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 text-[8px]">
                      ▼
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowThumbnails((prev) => !prev)}
                    className={`p-1.5 rounded-xl border transition cursor-pointer ${
                      showThumbnails
                        ? "apple-liquid-glass-active text-white border-white/[0.10]"
                        : "bg-black/40 border-white/10 text-zinc-400 hover:text-white"
                    }`}
                    title="Toggle Slide Thumbnails"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfSearchOpen((prev) => {
                        const next = !prev;
                        if (next) {
                          setTimeout(() => pdfSearchInputRef.current?.focus(), 40);
                        } else {
                          setPdfSearchQuery("");
                        }
                        return next;
                      });
                    }}
                    className={`p-1.5 rounded-xl border transition cursor-pointer ${
                      isPdfSearchOpen
                        ? "apple-liquid-glass-active text-white border-white/[0.12]"
                        : "bg-black/40 border-white/10 text-zinc-400 hover:text-white"
                    }`}
                    title={formatShortcut("Search inside PDF (⌘F)", isWindows)}
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-1 text-xs text-zinc-400 select-none mr-2">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = Math.max(1, currentPage - 1);
                        setCurrentPage(prev);
                        setInputPage(String(prev));
                        persistBookPage(activeBookId, prev, true);
                      }}
                      disabled={currentPage <= 1}
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 transition cursor-pointer"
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
                          persistBookPage(activeBookId, clamped, true);
                        }
                      }}
                      className="flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                    >
                      <div className="apple-liquid-glass px-2.5 py-0.5 rounded-xl hover: border border-white/10 flex items-center justify-center transition">
                        <input
                          ref={pageInputRef}
                          type="text"
                          title="Press G anywhere in viewer to jump to page"
                          size={Math.max(1, Math.min(4, String(inputPage || "").length))}
                          value={inputPage}
                          onChange={(e) => setInputPage(e.target.value)}
                          onBlur={() => {
                            const val = parseInt(inputPage, 10);
                            if (!isNaN(val)) {
                              const clamped = Math.max(1, Math.min(totalPages || 999, val));
                              setCurrentPage(clamped);
                              setInputPage(String(clamped));
                              persistBookPage(activeBookId, clamped, true);
                            }
                          }}
                          className="w-auto min-w-[1ch] text-center text-xs tabular-nums font-medium bg-transparent focus:outline-none text-white p-0 m-0"
                        />
                      </div>
                      <span className="text-xs text-zinc-400 font-normal whitespace-nowrap shrink-0">
                        / {totalPages || "?"}
                      </span>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(totalPages || 999, currentPage + 1);
                        setCurrentPage(next);
                        setInputPage(String(next));
                        persistBookPage(activeBookId, next, true);
                      }}
                      disabled={currentPage >= (totalPages || 999)}
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 transition cursor-pointer"
                      title="Next Page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="apple-liquid-glass flex items-center gap-1 px-2 py-1 rounded-xl border border-white/10 text-white mr-2">
                    <button
                      type="button"
                      onClick={() => setPdfZoom((prev) => Math.max(80, prev - 15))}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                      title="Zoom Out (-)"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfZoom(100)}
                      className="text-[11px] tabular-nums font-medium text-zinc-300 hover:text-white px-1.5 py-0.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
                      title="Reset Zoom to 100%"
                    >
                      {pdfZoom}%
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfZoom((prev) => Math.min(100, prev + 15))}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                      title="Zoom In (+)"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {onCreateSlideFlashcard && (
                    <button
                      type="button"
                      disabled={isExtractingSlide}
                      onClick={handleSlideAction}
                      className="apple-liquid-pill flex items-center gap-1.5 hover:bg-white/[0.06] px-2.5 py-1.5 rounded-xl border border-white/10 hover:border-white/[0.08] text-[11px] font-medium text-zinc-200 hover:text-white disabled:opacity-50 transition cursor-pointer mr-1"
                      title="Generate an AI active-recall flashcard from the current slide"
                    >
                      {isExtractingSlide ? (
                        <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                      ) : (
                        <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span className="hidden sm:inline">
                        {isExtractingSlide ? "Generating..." : "Slide → Card"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const next = !isFullScreen;
                      const root = document.documentElement;
                      if (next) {
                        root.setAttribute("data-library-fullscreen", "true");
                        root.setAttribute("data-library-fs-fit", "true");
                      } else {
                        root.removeAttribute("data-library-fullscreen");
                        root.removeAttribute("data-library-fs-fit");
                      }
                      setIsFullScreen(next);
                      setPdfZoom(100);
                    }}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                    title={isFullScreen ? "Exit Fullscreen" : "Fullscreen"}
                  >
                    {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={closeReader}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                    title="Close Reader (Esc)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isPdfSearchOpen && (
                <div className="px-4 py-2 border-b border-white/10 bg-black/70 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0 z-20">
                  <div className="flex items-center gap-2 flex-1 max-w-md">
                    <Search className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                    <input
                      ref={pdfSearchInputRef}
                      type="text"
                      value={pdfSearchQuery}
                      onChange={(e) => {
                        setPdfSearchQuery(e.target.value);
                        setPdfMatchCursor(0);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && pdfSearchMatches.length > 0) {
                          e.preventDefault();
                          const step = e.shiftKey ? -1 : 1;
                          const nextIdx =
                            (pdfMatchCursor + step + pdfSearchMatches.length) %
                            pdfSearchMatches.length;
                          setPdfMatchCursor(nextIdx);
                          const targetPg = pdfSearchMatches[nextIdx];
                          setCurrentPage(targetPg);
                          setInputPage(String(targetPg));
                          persistBookPage(activeBookId!, targetPg, true);
                        }
                      }}
                      placeholder="Find keywords across all slides..."
                      className="w-full bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] tabular-nums">
                    {pdfSearchQuery.trim() && (
                      <span className="text-zinc-300">
                        {pdfSearchMatches.length > 0
                          ? `Slide ${pdfSearchMatches[pdfMatchCursor] || pdfSearchMatches[0]} (${pdfMatchCursor + 1}/${pdfSearchMatches.length})`
                          : "0 matches"}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={pdfSearchMatches.length === 0}
                      onClick={() => {
                        const prevIdx =
                          (pdfMatchCursor - 1 + pdfSearchMatches.length) %
                          pdfSearchMatches.length;
                        setPdfMatchCursor(prevIdx);
                        const targetPg = pdfSearchMatches[prevIdx];
                        setCurrentPage(targetPg);
                        setInputPage(String(targetPg));
                        persistBookPage(activeBookId!, targetPg, true);
                      }}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-300 disabled:opacity-30 cursor-pointer"
                      title="Previous match (Shift+Enter)"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={pdfSearchMatches.length === 0}
                      onClick={() => {
                        const nextIdx = (pdfMatchCursor + 1) % pdfSearchMatches.length;
                        setPdfMatchCursor(nextIdx);
                        const targetPg = pdfSearchMatches[nextIdx];
                        setCurrentPage(targetPg);
                        setInputPage(String(targetPg));
                        persistBookPage(activeBookId!, targetPg, true);
                      }}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-300 disabled:opacity-30 cursor-pointer"
                      title="Next match (Enter)"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPdfSearchOpen(false);
                        setPdfSearchQuery("");
                      }}
                      className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                      title="Close Find (Esc)"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`flex-1 min-h-0 w-full bg-black/80 overflow-hidden flex justify-center items-stretch ${
                  isFullScreen ? "p-0" : "p-2 sm:p-4"
                }`}
              >
                {activeBookId && (
                  <ContinuousPdfViewer
                    key={activeBookId}
                    pdfData={activePdfData}
                    pdfUrl={activePdfUrl}
                    initialPage={initialPageForActiveBook}
                    currentPage={currentPage}
                    zoom={pdfZoom}
                    setTotalPages={setTotalPages}
                    showThumbnails={showThumbnails}
                    searchQuery={pdfSearchQuery}
                    onSearchMatchesChange={(hits) => {
                      setPdfSearchMatches(hits);
                      if (hits.length > 0 && !hits.includes(currentPage)) {
                        setPdfMatchCursor(0);
                      }
                    }}
                    onDocReady={(loadedDoc) => {
                      loadedPdfDocRef.current = loadedDoc;
                    }}
                    onPageVisible={(pg, explicit = false) => {
                      setCurrentPage(pg);
                      setInputPage(String(pg));
                      persistBookPage(activeBookId, pg, explicit);
                    }}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <FolderIcon className="w-4 h-4 text-zinc-300" />
                  <span className="text-xs font-bold text-white">
                    {activeFolder ? activeFolder.name : selectedFolderId === "trash" ? "Recycle Bin" : "All Documents"}
                  </span>
                  <span className="text-[11px] tabular-nums text-zinc-500">
                    (
                    {selectedFolderId === "trash" ? trashedCount : filteredBooks.length}{" "}
                    {(selectedFolderId === "trash" ? trashedCount : filteredBooks.length) === 1 ? "item" : "items"}
                    )
                  </span>
                </div>

                {selectedFolderId === "trash" && trashedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleEmptyRecycleBin}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-xl transition cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Empty Recycle Bin</span>
                  </button>
                )}

                {activeFolder && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white font-medium transition cursor-pointer"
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
                      <div className="p-4 rounded-2xl apple-liquid-glass text-white mb-3 shadow-lg">
                        <Trash2 className="w-8 h-8 text-zinc-500" />
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        Recycle Bin is empty
                      </h3>
                      <p className="text-xs text-zinc-500 max-w-sm mt-1">
                        Deleted documents will appear here. You can restore or permanently delete them at any time.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="p-4 rounded-2xl apple-liquid-glass text-white mb-3 shadow-lg">
                        <BookOpen className="w-8 h-8 text-zinc-500" />
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        No books in {activeFolder ? activeFolder.name : "library"}
                      </h3>
                      <p className="text-xs text-zinc-500 max-w-sm mt-1 mb-4">
                        Upload syllabus PDFs, slides, or chapter scans. They stay saved locally in your browser.
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2 px-4 py-2 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-white rounded-xl border border-white/10 transition cursor-pointer active:scale-95 shadow-sm"
                      >
                        <Upload className="w-3.5 h-3.5 text-zinc-300" />
                        <span>Select PDF to Upload</span>
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-6 pt-3 overflow-y-auto">
                  {selectedFolderId === "trash" && trashedFolders.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs tabular-nums uppercase tracking-wider text-rose-400 font-semibold flex items-center gap-1.5">
                        <Folder className="w-3.5 h-3.5" />
                        Deleted Custom Folders ({trashedFolders.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {trashedFolders.map((folder) => (
                          <div
                            key={folder.id}
                            className="apple-liquid-glass flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-rose-500/20 text-white shadow-lg"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FolderIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                              <span className="text-xs font-semibold text-white truncate">{folder.name}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleRestoreFolder(folder.id, e)}
                                className="p-1.5 hover:text-emerald-400 text-zinc-400 hover:bg-white/10 rounded-xl transition"
                                title="Restore folder"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handlePermanentDeleteFolder(folder.id, e)}
                                className="p-1.5 hover:text-rose-400 text-zinc-400 hover:bg-rose-500/20 rounded-xl transition"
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
                    <h3 className="text-xs tabular-nums uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-zinc-300" />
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
                            openBookWithSavedPage(book.id);
                          }}
                          onMouseMove={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
                            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
                          }}
                          className="group flex flex-col justify-between p-4 apple-liquid-glass rounded-2xl transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer space-y-3 active:scale-[0.99]"
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className="p-2.5 rounded-xl shrink-0 apple-liquid-glass text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]"
                            >
                              {book.fileType === "pptx" ? (
                                <Presentation className="w-5 h-5" />
                              ) : (
                                <FileText className="w-5 h-5" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-xs font-semibold text-white truncate">
                                {book.name}
                              </h4>
                              {(() => {
                                const folderLabel = folder?.name || "General";
                                const theme = folder?.isTimetableSubject
                                  ? getThemeForCourse(folderLabel, courseColors)
                                  : null;
                                return (
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] tabular-nums mt-1.5 border max-w-full ${
                                      theme
                                        ? theme.badgeBg
                                        : "apple-liquid-pill text-zinc-300 border-white/10"
                                    }`}
                                  >
                                    {theme ? (
                                      <span
                                        className="w-1.5 h-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: theme.dotHex }}
                                      />
                                    ) : (
                                      <FolderIcon className="w-2.5 h-2.5 text-zinc-300 shrink-0" />
                                    )}
                                    <span className="truncate">{folderLabel}</span>
                                  </span>
                                );
                              })()}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] text-[10px] text-zinc-400 tabular-nums">
                            <span>{formatSize(book.sizeBytes)} • {book.uploadedAt}</span>
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {selectedFolderId === "trash" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => handleRestoreBook(book.id, e)}
                                    className="p-1 hover:text-emerald-400 transition text-zinc-400 hover:bg-white/10 rounded-lg"
                                    title="Restore document"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handlePermanentDelete(book.id, e)}
                                    className="p-1 hover:text-rose-400 transition text-zinc-400 hover:bg-rose-500/20 rounded-lg"
                                    title="Delete permanently"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteBook(book.id, e)}
                                  className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition text-zinc-400 hover:bg-rose-500/20 rounded-lg"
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

      {typeof document !== "undefined" &&
        isFolderModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/75 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-100">
            <div
              onClick={(e) => e.stopPropagation()}
              className="apple-liquid-panel border border-white/[0.08] rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.88)] text-white motion-pop-origin select-none"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold text-white">
                  {editingFolderId ? "Edit Folder" : "Create Custom Folder"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFolderModalOpen(false)}
                  className="text-zinc-400 hover:text-white p-1 rounded-xl hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Folder Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Past Midterms, Lab Work, Formula Sheets"
                    value={folderNameInput}
                    onChange={(e) => setFolderNameInput(e.target.value)}
                    className="w-full apple-liquid-pill rounded-[11px] px-3 py-2 text-white outline-none focus:border-sky-400/50 transition select-text"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Tag Category</label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {["general", "lectures", "labs", "exams", "readings"].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setFolderEmojiInput(tag)}
                        className={`px-2.5 py-1 text-xs tabular-nums font-medium rounded-xl border transition capitalize cursor-pointer ${
                          folderEmojiInput === tag
                            ? "bg-white/[0.08] text-white border-white/[0.10]"
                            : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Theme Color</label>
                  <div className="flex items-center gap-2">
                    {PRESET_COLORS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setFolderColorInput(p.name)}
                        className={`w-6 h-6 rounded-full ${p.bg} transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer ${
                          folderColorInput === p.name
                            ? "ring-2 ring-white scale-110 opacity-100 shadow-md"
                            : "opacity-60 hover:opacity-100 hover:scale-105"
                        }`}
                        title={p.name}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsFolderModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomFolder}
                  className="apple-liquid-pill px-4 py-1.5 bg-white/[0.06] hover:bg-white/[0.10] text-sky-100 hover:text-white -white/[0.08] text-xs font-semibold rounded-xl shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
                >
                  {editingFolderId ? "Save Changes" : "Create Folder"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default CourseBooksView;
