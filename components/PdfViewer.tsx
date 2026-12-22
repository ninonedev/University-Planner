"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  BookOpen,
  ChevronDown,
  Maximize2,
  Bookmark,
  Check,
  X,
  Plus,
  Columns,
  Rows,
  SplitSquareVertical
} from "lucide-react";
import { getAllBooksFromDB, getBookByIdFromDB, restoreBookFromDB, StoredBook } from "@/lib/pdfStorage";
import { useWorkspace } from "@/contexts/WorkspaceContext";

if (typeof window !== "undefined") { pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"; }

interface TabState {
  id: string;
  bookId: string;
  bookName: string;
  pageNum: number;
  scale: number;
  autoFit: boolean;
}

interface SinglePaneProps {
  tabState: TabState;
  storedBooks: StoredBook[];
  onUpdateTab: (updated: Partial<TabState>) => void;
  onSelectBook: (book: StoredBook) => void;
  noteId?: string;
  isActive?: boolean;
  onFocusPane?: () => void;
}

function SinglePdfPane({ tabState, storedBooks, onUpdateTab, onSelectBook, isActive = true, onFocusPane }: SinglePaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRefA = useRef<HTMLCanvasElement>(null);
  const canvasRefB = useRef<HTMLCanvasElement>(null);
  const activeCanvasRef = useRef<"A" | "B">("A");
  const activeTaskRef = useRef<any>(null);
  const resizeDebounceRef = useRef<any>(null);

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [inputPage, setInputPage] = useState<string>(String(tabState.pageNum || 1));
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dropdownOpen]);

  useEffect(() => {
    setInputPage(String(tabState.pageNum || 1));
  }, [tabState.pageNum]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Listen for slide jumps from pins in the notes
  useEffect(() => {
    const handleSlideJump = (e: any) => {
      const targetPage = e?.detail?.page;
      if (typeof targetPage === "number" && targetPage >= 1) {
        const clampedPage = totalPages > 1 ? Math.min(Math.max(1, targetPage), totalPages) : targetPage;
        onUpdateTab({ pageNum: clampedPage });
      }
    };

    window.addEventListener("jump-to-slide", handleSlideJump);
    return () => {
      window.removeEventListener("jump-to-slide", handleSlideJump);
    };
  }, [totalPages, onUpdateTab]);

    // Load PDF when bookId changes
  const activeBookIdRef = useRef<string>("");
  useEffect(() => {
    if (activeBookIdRef.current !== tabState.bookId) {
      activeBookIdRef.current = tabState.bookId;
      lastRenderSignatureRef.current = "";
      renderingPageRef.current = null;
    }

    if (!tabState.bookId) {
      setPdfDoc(null);
      return;
    }

    let isCancelled = false;
    let loadedDoc: any = null;
    (async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const book = await getBookByIdFromDB(tabState.bookId);
        if (isCancelled) return;
        if (!book) {
          throw new Error("Book not found in database");
        }

        let loadingTask: any;
        if (book.blob) {
          const arrayBuffer = await book.blob.arrayBuffer();
          if (isCancelled) return;
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer.slice(0)) });
        } else if (book.url) {
          loadingTask = pdfjsLib.getDocument({ url: book.url });
        } else {
          throw new Error("Book contains neither blob nor url data");
        }

        const doc = await loadingTask.promise;
        if (isCancelled) {
          try { await doc.destroy(); } catch {}
          return;
        }
        loadedDoc = doc;

        setPdfDoc((prevDoc: any) => {
          if (prevDoc && prevDoc !== doc) {
            try { prevDoc.destroy(); } catch {}
          }
          return doc;
        });
        setTotalPages(doc.numPages);
      } catch (err: any) {
        if (!isCancelled) {
          console.error("Failed to load PDF doc:", err);
          setErrorMessage(err?.message || "Failed to load document");
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      isCancelled = true;
      lastRenderSignatureRef.current = "";
      if (loadedDoc) {
        try { loadedDoc.destroy(); } catch {}
      }
    };
  }, [tabState.bookId]);

  const lastRenderSignatureRef = useRef<string>("");
  const renderingPageRef = useRef<number | null>(null);
  const currentRenderScaleRef = useRef<number>(tabState.scale || 1.0);

  const renderPage = useCallback(
    async (doc: any, pageNumber: number) => {
      if (!doc || !canvasRefA.current || !containerRef.current) return;

      const container = containerRef.current;
      const cW = Math.round(container.clientWidth);
      const cH = Math.round(container.clientHeight);
      if (cW < 50 || cH < 50) return;

      const signature = `${tabState.bookId}_${pageNumber}_${tabState.scale}_${tabState.autoFit}_${cW}_${cH}`;
      // Drop duplicate triggers for identical state or if this exact page is currently rendering
      if (lastRenderSignatureRef.current === signature || renderingPageRef.current === pageNumber) {
        return;
      }

      renderingPageRef.current = pageNumber;

      if (activeTaskRef.current) {
        try {
          const oldTask = activeTaskRef.current;
          activeTaskRef.current = null;
          oldTask.cancel();
          await oldTask.promise.catch(() => {});
        } catch {}
      }

      try {
        const page = await doc.getPage(pageNumber);
        if (!containerRef.current || !canvasRefA.current) {
          renderingPageRef.current = null;
          return;
        }

        const defaultViewport = page.getViewport({ scale: 1.0 });
        let targetScale = tabState.scale || 1.0;

        if (tabState.autoFit) {
          const padX = 16;
          const padY = 16;
          const availableWidth = Math.max(cW - padX, 100);
          const availableHeight = Math.max(cH - padY, 100);
          const scaleX = availableWidth / defaultViewport.width;
          const scaleY = availableHeight / defaultViewport.height;
          targetScale = Math.min(scaleX, scaleY);
          if (isNaN(targetScale) || targetScale <= 0.05) targetScale = 1.0;
        }

        currentRenderScaleRef.current = targetScale;
        const viewport = page.getViewport({ scale: targetScale });
        const nextW = `${Math.floor(viewport.width)}px`;
        const nextH = `${Math.floor(viewport.height)}px`;
        if (canvasRefA.current) {
          canvasRefA.current.style.width = nextW;
          canvasRefA.current.style.height = nextH;
        }
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        const renderW = Math.floor(viewport.width * dpr);
        const renderH = Math.floor(viewport.height * dpr);

        const offscreen = document.createElement("canvas");
        offscreen.width = renderW;
        offscreen.height = renderH;
        const offCtx = offscreen.getContext("2d", { alpha: false });
        if (!offCtx) {
          renderingPageRef.current = null;
          return;
        }

        const renderContext = {
          canvasContext: offCtx,
          viewport: viewport,
          transform: [dpr, 0, 0, dpr, 0, 0],
        };

        const task = page.render(renderContext);
        activeTaskRef.current = task;
        await task.promise;

        const onScreen = canvasRefA.current;
        if (!onScreen) {
          renderingPageRef.current = null;
          return;
        }

        // Prepare bitmap and update size atomically
        const onCtx = onScreen.getContext("2d", { alpha: false });
        if (onScreen.width !== renderW || onScreen.height !== renderH) {
          onScreen.width = renderW;
          onScreen.height = renderH;
        }
        onScreen.style.width = `${Math.floor(viewport.width)}px`;
        onScreen.style.height = `${Math.floor(viewport.height)}px`;
        if (onCtx) {
          onCtx.drawImage(offscreen, 0, 0);
        }

        lastRenderSignatureRef.current = signature;
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.error("PDF render error:", err);
          lastRenderSignatureRef.current = "";
        }
      } finally {
        activeTaskRef.current = null;
        renderingPageRef.current = null;
      }
    },
    [tabState.bookId, tabState.scale, tabState.autoFit]
  );

  // Auto-fit when switching into Slides (book-only) view
  useEffect(() => {
    const handleAutoFit = () => {
      lastRenderSignatureRef.current = "";
      renderingPageRef.current = null;
      onUpdateTab({ autoFit: true, scale: 1.0 });
    };
    window.addEventListener("pdf-auto-fit", handleAutoFit);
    return () => window.removeEventListener("pdf-auto-fit", handleAutoFit);
  }, [onUpdateTab]);

  // Dedicated effect for page turns
  useEffect(() => {
    if (!pdfDoc) return;
    renderPage(pdfDoc, tabState.pageNum);
  }, [pdfDoc, tabState.pageNum, renderPage]);

  // Dedicated effect for container resize only
  useEffect(() => {
    if (!containerRef.current || !pdfDoc) return;

    let resizeTimer: any = null;
    let prevW = Math.round(containerRef.current.clientWidth);
    let prevH = Math.round(containerRef.current.clientHeight);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const curW = Math.round(entry.contentRect.width);
      const curH = Math.round(entry.contentRect.height);

      if (Math.abs(curW - prevW) < 3 && Math.abs(curH - prevH) < 3) return;
      prevW = curW;
      prevH = curH;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        lastRenderSignatureRef.current = "";
        if (pdfDoc) renderPage(pdfDoc, tabState.pageNum);
      }, 50);
    });

    ro.observe(containerRef.current);
    return () => {
      clearTimeout(resizeTimer);
      ro.disconnect();
    };
  }, [pdfDoc, tabState.pageNum, renderPage]);

  const jumpToPage = (newPage: number) => {
    const bounded = Math.max(1, Math.min(totalPages || 1, newPage));
    onUpdateTab({ pageNum: bounded });
    setInputPage(String(bounded));
    if (pdfDoc) {
      lastRenderSignatureRef.current = "";
      renderingPageRef.current = null;
      renderPage(pdfDoc, bounded);
    }
  };

  const handleInputSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = parseInt(inputPage, 10);
    if (!isNaN(val)) jumpToPage(val);
  };

  const handlePinSlide = () => {
    // Dispatch pin event directly to editor at active cursor position
    window.dispatchEvent(
      new CustomEvent("insert-slide-pin", {
        detail: { page: tabState.pageNum },
      })
    );
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1200);
  };

  // Keyboard navigation and zoom controls
  const latestStateRef = useRef({ tabState, totalPages, onUpdateTab, isActive });
  useEffect(() => {
    latestStateRef.current = { tabState, totalPages, onUpdateTab, isActive };
  }, [tabState, totalPages, onUpdateTab, isActive]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { tabState: curTab, totalPages: maxPages, onUpdateTab: updateFn, isActive: paneActive } = latestStateRef.current;
      if (!paneActive) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.isContentEditable ||
          Boolean(activeEl.closest('[contenteditable="true"]')))
      ) {
        return;
      }

      
      // Page Navigation: Arrow Right / Down -> Next, Arrow Left / Up -> Prev
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = Math.min(maxPages || 1, (curTab.pageNum || 1) + 1);
        updateFn({ pageNum: next });
        setInputPage(String(next));
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        const prev = Math.max(1, (curTab.pageNum || 1) - 1);
        updateFn({ pageNum: prev });
        setInputPage(String(prev));
        return;
      }

      // Zoom In: "+" or "="
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        const curScale = curTab.scale || 1.0;
        const nextScale = Math.min(3.0, Number((curScale + 0.15).toFixed(2)));
        updateFn({ scale: nextScale, autoFit: false });
        return;
      }

      // Zoom Out: "-" or "_"
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        const curScale = curTab.scale || 1.0;
        const nextScale = Math.max(0.4, Number((curScale - 0.15).toFixed(2)));
        updateFn({ scale: nextScale, autoFit: false });
        return;
      }

      // Reset Zoom to 100%: "0"
      if (e.key === "0") {
        e.preventDefault();
        updateFn({ scale: 1.0, autoFit: true });
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, []);

  return (
    <div
      onClickCapture={onFocusPane}
      className={`flex flex-col h-full w-full min-h-0 bg-[var(--bg-card)] border rounded-xl overflow-hidden shadow-xs transition-colors duration-150 ${
        isActive ? "border-white/[0.10] ring-1 ring-white/20" : "border-white/10 opacity-95"
      }`}
    >
      {/* Pane Toolbar */}
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10 bg-white/[0.03] backdrop-blur-md relative z-20">
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[11px] border transition-[transform,border-color,background-color,box-shadow,color] duration-150 active:scale-[0.98] cursor-pointer max-w-[220px] ${
              dropdownOpen || tabState.bookId
                ? "apple-liquid-glass-active border-sky-400/40 text-white"
                : "apple-liquid-pill text-zinc-300 hover:text-white"
            }`}
          >
            <BookOpen
              className={`w-3.5 h-3.5 shrink-0 ${
                dropdownOpen || tabState.bookId ? "text-sky-400" : "text-zinc-400"
              }`}
            />
            <span className="truncate">{tabState.bookName || "Select Document"}</span>
            <ChevronDown
              className={`w-3 h-3 shrink-0 ml-0.5 transition-transform duration-200 ${
                dropdownOpen ? "rotate-180 text-sky-300" : "text-zinc-400"
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              style={{ transformOrigin: "top left" }}
              className="absolute top-full left-0 mt-2 w-72 p-1.5 rounded-2xl apple-liquid-panel motion-pop-origin border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-white/10 mb-1">
                Course Documents & Sheets
              </div>
              {storedBooks.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-zinc-500">
                  No documents in your Course Library yet.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-0.5">
                  {storedBooks.map((b) => {
                    const isSelected = tabState.bookId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          onSelectBook(b);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? "bg-sky-500/20 text-sky-200 border border-sky-400/35 font-semibold"
                            : "text-zinc-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {pdfDoc && (
          <div className="flex items-center gap-1 text-xs text-stone-400 select-none">
            {/* Forrige side knap */}
            <button
              type="button"
              onClick={() => jumpToPage(tabState.pageNum - 1)}
              disabled={tabState.pageNum <= 1}
              className="p-1 text-stone-400 hover:text-stone-100 disabled:opacity-25 transition cursor-pointer"
              title="Forrige side"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Pille-felt til sidetal */}
            <form onSubmit={handleInputSubmit} className="flex items-center gap-1.5">
              <div className="px-2.5 py-0.5 rounded-lg bg-stone-800/80 hover:bg-stone-800 border border-stone-700/60 flex items-center justify-center transition">
                <input
                  type="text"
                  value={inputPage}
                  onChange={(e) => setInputPage(e.target.value)}
                  onBlur={handleInputSubmit}
                  className="w-5 text-center text-xs font-medium bg-transparent focus:outline-none text-stone-100 p-0 m-0"
                />
              </div>
              <span className="text-xs text-stone-400 font-normal">/ {totalPages}</span>
            </form>

            {/* Næste side knap */}
            <button
              type="button"
              onClick={() => jumpToPage(tabState.pageNum + 1)}
              disabled={tabState.pageNum >= totalPages}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
              title="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handlePinSlide}
              className="apple-liquid-pill flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-white/[0.06] hover:bg-white/[0.10] -white/[0.08] text-zinc-200 hover:text-white rounded-md transition cursor-pointer"
              title="Insert Slide Pin into Editor"
            >
              {copiedRef ? <Check className="w-3 h-3 text-emerald-500" /> : <Bookmark className="w-3 h-3" />}
              <span>{copiedRef ? "Pinned!" : "Pin"}</span>
            </button>

            <div className="h-3 w-px bg-[var(--border-color)] mx-0.5" />

            <button
              title="Fit to Width"
              onClick={() => onUpdateTab({ autoFit: true })}
              className={`p-1 rounded-md transition cursor-pointer ${tabState.autoFit ? "bg-sky-500/20 text-sky-300 border border-sky-400/30" : "text-zinc-400 hover:text-white hover:bg-white/10"}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => { const base = tabState.autoFit ? currentRenderScaleRef.current : (tabState.scale || 1.0); onUpdateTab({ autoFit: false, scale: Math.max(0.5, Number((base - 0.15).toFixed(2))) }); }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => { const base = tabState.autoFit ? currentRenderScaleRef.current : (tabState.scale || 1.0); onUpdateTab({ autoFit: false, scale: Math.min(3.0, Number((base + 0.15).toFixed(2))) }); }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 min-w-0 p-2 overflow-auto overscroll-auto bg-stone-100 dark:bg-zinc-950 text-center"
        style={{ scrollbarGutter: "stable", overscrollBehavior: "auto", WebkitOverflowScrolling: "touch" }}
      >
        {errorMessage ? (
          <div className="flex items-center justify-center h-full text-red-500 text-xs">{errorMessage}</div>
        ) : !tabState.bookId ? (
          <div className="flex items-center justify-center h-full text-stone-400 text-xs">No document selected.</div>
        ) : (
          <div className="relative inline-block align-top text-left">
            <canvas 
              ref={canvasRefA} 
              className="block pointer-events-none bg-white border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden shrink-0 transition-opacity duration-75" 
              style={{ zIndex: 2, opacity: 1 }}
            />
            <canvas 
              ref={canvasRefB} 
              className="absolute inset-0 block pointer-events-none bg-white border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden shrink-0 transition-opacity duration-75" 
              style={{ zIndex: 1, opacity: 0 }}
            />
            {loading && (
              <div className="absolute inset-0 bg-stone-900/10 dark:bg-black/20 backdrop-blur-[1px] flex items-center justify-center rounded-xl pointer-events-none transition-opacity duration-150">
                <span className="text-xs px-2.5 py-1 bg-white/90 dark:bg-zinc-800/90 rounded-md shadow border border-zinc-200 dark:border-zinc-700 font-medium">Loading...</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function generateTabId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return "tab-" + crypto.randomUUID();
  }
  return "tab-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

export default function PdfViewer({ onClose, noteId }: { onClose?: () => void; noteId?: string }) {
  const { activeWorkspace } = useWorkspace();
  const workspaceId = activeWorkspace?.id || "ws_default";
  const [storedBooks, setStoredBooks] = useState<StoredBook[]>([]);
  const [tabs, setTabs] = useState<TabState[]>(() => {
    if (typeof window !== "undefined" && noteId) {
      try {
        const saved = localStorage.getItem("note_pdf_tabs_" + noteId);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const seenIds = new Set<string>();
            return parsed.map((t: TabState) => {
              if (!t.id || seenIds.has(t.id)) {
                const uniqueId = generateTabId();
                seenIds.add(uniqueId);
                return { ...t, id: uniqueId };
              }
              seenIds.add(t.id);
              return t;
            });
          }
        }
      } catch {}
    }
    return [
      {
        id: "tab-1",
        bookId: "",
        bookName: "",
        pageNum: 1,
        scale: 1.0,
        autoFit: true,
      },
    ];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || "tab-1");
  const [secondaryTabId, setSecondaryTabId] = useState<string | null>(null);
  const [focusedPane, setFocusedPane] = useState<"primary" | "secondary">("primary");
  const [splitOrientation, setSplitOrientation] = useState<"columns" | "rows">("columns");

  // Save tabs state on update
  useEffect(() => {
    if (noteId && typeof window !== "undefined") {
      try {
        localStorage.setItem("note_pdf_tabs_" + noteId, JSON.stringify(tabs));
      } catch {}
    }
  }, [tabs, noteId]);

  // Load books catalog scoped to active workspace
  useEffect(() => {
    (async () => {
      try {
        const books = await getAllBooksFromDB(workspaceId);
        const validPdfBooks = (books || []).filter(
          (b) => !b.trashed && (b.fileType === "pdf" || !b.fileType || b.name.toLowerCase().endsWith(".pdf"))
        );
        setStoredBooks(validPdfBooks);

        // Fallback migration from legacy single-book state if tabs have no book selected
        if (validPdfBooks.length > 0) {
          setTabs((prev) => {
            if (prev[0] && !prev[0].bookId && noteId) {
              const legacy = localStorage.getItem("note_pdf_state_" + noteId);
              if (legacy) {
                const parsed = JSON.parse(legacy);
                const matched = validPdfBooks.find((b) => b.id === parsed.bookId);
                if (matched) {
                  return [
                    {
                      ...prev[0],
                      bookId: matched.id,
                      bookName: matched.name,
                      pageNum: Number(parsed.pageNum) || 1,
                    },
                  ];
                }
              }
            }
            return prev;
          });
        }
      } catch (err) {
        console.error("Failed to load stored course books:", err);
      }
    })();
  }, [noteId, workspaceId]);

  const updateTab = (tabId: string, updated: Partial<TabState>) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, ...updated } : t))
    );
  };

  const handleSelectBook = (tabId: string, book: StoredBook) => {
    updateTab(tabId, {
      bookId: book.id,
      bookName: book.name,
      pageNum: 1,
      autoFit: true,
      scale: 1.0,
    });
  };

  const handleAddTab = () => {
    const newId = generateTabId();
    const newTab: TabState = {
      id: newId,
      bookId: "",
      bookName: "New Document",
      pageNum: 1,
      scale: 1.0,
      autoFit: true,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newId);
  };

  const handleCloseTab = (e: React.MouseEvent, tabIdToClose: string) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      // If closing the only tab, clear its document and reset to empty
      setTabs([{
        id: "tab-1",
        bookId: "",
        bookName: "Select Document",
        pageNum: 1,
        scale: 1.0,
        autoFit: true,
      }]);
      setActiveTabId("tab-1");
      if (secondaryTabId) setSecondaryTabId(null);
      if (noteId && typeof window !== "undefined") {
        try {
          localStorage.removeItem("note_pdf_state_" + noteId);
          localStorage.removeItem("note_pdf_tabs_" + noteId);
        } catch {}
      }
      return;
    }
    const nextTabs = tabs.filter((t) => t.id !== tabIdToClose);
    setTabs(nextTabs);
    if (activeTabId === tabIdToClose) {
      setActiveTabId(nextTabs[0]?.id || "");
    }
    if (secondaryTabId === tabIdToClose) {
      setSecondaryTabId(null);
    }
  };

  const toggleSplitView = () => {
    if (secondaryTabId) {
      // Turn off split
      setSecondaryTabId(null);
    } else {
      // Pick another tab or create one if only 1 exists
      const other = tabs.find((t) => t.id !== activeTabId);
      if (other) {
        setSecondaryTabId(other.id);
        setFocusedPane("secondary");
      } else {
        const newId = generateTabId();
        const newTab: TabState = {
          id: newId,
          bookId: "",
          bookName: "Exercise Sheet",
          pageNum: 1,
          scale: 1.0,
          autoFit: true,
        };
        setTabs((prev) => [...prev, newTab]);
        setSecondaryTabId(newId);
      }
    }
  };

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const secondaryTab = secondaryTabId ? tabs.find((t) => t.id === secondaryTabId) : null;

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
      {/* Top Document Tab Bar */}
      <div className="flex items-center justify-between px-2 pt-2 pb-1 border-b border-[var(--border-color)] bg-stone-100/70 dark:bg-black/30">
        {/* Scrollable Tab Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-[calc(100%-140px)] py-0.5">
          {tabs.map((tab) => {
            const isPrimary = tab.id === activeTabId;
            const isSecondary = tab.id === secondaryTabId;
            return (
              <div
                key={tab.id}
                onClick={() => {
                  if (isPrimary) {
                    setFocusedPane("primary");
                    return;
                  }
                  if (isSecondary) {
                    setFocusedPane("secondary");
                    return;
                  }

                  // If split view is active, update whichever pane is currently focused
                  if (secondaryTabId && focusedPane === "secondary") {
                    setSecondaryTabId(tab.id);
                  } else {
                    setActiveTabId(tab.id);
                  }
                }}
                className={`group flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg cursor-pointer border transition max-w-[170px] select-none ${
                  isPrimary
                    ? "apple-liquid-glass-active text-white font-semibold shadow-md border-white/[0.10]"
                    : isSecondary
                    ? "bg-white/[0.08] border-white/[0.10] text-amber-300 font-medium shadow-sm"
                    : "bg-white/[0.03] hover:bg-white/[0.08] border-white/5 text-zinc-400 hover:text-white"
                }`}
                title={tab.bookName || "Untitled"}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.bookName || "Select Book"}</span>
                {(Boolean(tab.bookId) || tabs.length > 1) && (
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(e, tab.id)}
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-rose-400 hover:bg-rose-500/10 rounded transition ml-0.5 shrink-0"
                    title="Close document tab"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddTab}
            className="p-1 text-zinc-400 hover:text-sky-300 hover:bg-sky-500/15 rounded-lg transition cursor-pointer"
            title="Open Another Document Tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Global Toolbar Controls: Dual Split Toggle + Orientation + Close */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleSplitView}
            className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition ${
              secondaryTabId
                ? "apple-liquid-glass-active text-white shadow-md border-white/[0.10]"
                : "apple-liquid-pill text-zinc-400 hover:text-white border-white/10"
            }`}
            title="Toggle Dual Document Split (View 2 PDFs simultaneously)"
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{secondaryTabId ? "Dual View" : "Split Docs"}</span>
          </button>

          {secondaryTabId && (
            <button
              type="button"
              onClick={() => setSplitOrientation((o) => (o === "columns" ? "rows" : "columns"))}
              className="p-1 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-black/5 dark:hover:bg-white/5 transition"
              title={splitOrientation === "columns" ? "Switch to Stacked (Top/Bottom)" : "Switch to Side-by-Side"}
            >
              {splitOrientation === "columns" ? <Columns className="w-3.5 h-3.5" /> : <Rows className="w-3.5 h-3.5" />}
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 ml-1"
              title="Close PDF Panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Pane Content Layout */}
      <div
        className={`flex-1 min-h-0 overflow-hidden p-1 gap-1 flex ${
          secondaryTab ? (splitOrientation === "columns" ? "flex-row" : "flex-col") : "flex-col"
        }`}
      >
        {activeTab && (
          <div key={activeTab.id} className="flex-1 min-h-0 min-w-0 h-full">
            <SinglePdfPane
              key={activeTab.id}
              tabState={activeTab}
              storedBooks={storedBooks}
              onUpdateTab={(upd) => updateTab(activeTab.id, upd)}
              onSelectBook={(book) => handleSelectBook(activeTab.id, book)}
              noteId={noteId}
              isActive={!secondaryTabId || focusedPane === "primary"}
              onFocusPane={() => setFocusedPane("primary")}
            />
          </div>
        )}

        {secondaryTab && secondaryTab.id !== activeTab?.id && (
          <div key={secondaryTab.id} className="flex-1 min-h-0 min-w-0 h-full">
            <SinglePdfPane
              key={secondaryTab.id}
              tabState={secondaryTab}
              storedBooks={storedBooks}
              onUpdateTab={(upd) => updateTab(secondaryTab.id, upd)}
              onSelectBook={(book) => handleSelectBook(secondaryTab.id, book)}
              noteId={noteId}
              isActive={focusedPane === "secondary"}
              onFocusPane={() => setFocusedPane("secondary")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
