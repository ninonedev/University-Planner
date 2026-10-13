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

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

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
}

function SinglePdfPane({ tabState, storedBooks, onUpdateTab, onSelectBook }: SinglePaneProps) {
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

  useEffect(() => {
    setInputPage(String(tabState.pageNum || 1));
  }, [tabState.pageNum]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Load PDF when bookId changes
  const activeBookIdRef = useRef<string>("");
  useEffect(() => {
    if (activeBookIdRef.current !== tabState.bookId) {
      activeBookIdRef.current = tabState.bookId;
      lastRenderSignatureRef.current = "";
      if (canvasRefA.current || canvasRefB.current) {
        const ctx = canvasRefA.current.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvasRefA.current.width, canvasRefA.current.height);
      }
    }

    if (!tabState.bookId) {
      setPdfDoc(null);
      return;
    }

    let isCancelled = false;
    (async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const fullBookRecord: any = await getBookByIdFromDB(tabState.bookId);
        if (isCancelled) return;
        const target = fullBookRecord || storedBooks.find((b) => b.id === tabState.bookId);
        if (!target) throw new Error("Document not found");

        let docTask: any = null;
        const fontConfig = {
          cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/standard_fonts/`,
        };

        let rawBytes: Uint8Array | null = null;
        const sourceData = target.blob || target.data || target;

        if (sourceData instanceof Blob) {
          const buffer = await sourceData.arrayBuffer();
          rawBytes = new Uint8Array(buffer.slice(0));
        } else if (sourceData instanceof ArrayBuffer) {
          rawBytes = new Uint8Array(sourceData.slice(0));
        } else if (sourceData instanceof Uint8Array) {
          rawBytes = new Uint8Array(sourceData.buffer.slice(sourceData.byteOffset, sourceData.byteOffset + sourceData.byteLength));
        } else if (sourceData && typeof sourceData === "object" && sourceData.buffer instanceof ArrayBuffer) {
          rawBytes = new Uint8Array(sourceData.buffer.slice(0));
        } else if (target.url && typeof target.url === "string") {
          docTask = pdfjsLib.getDocument({ url: target.url, ...fontConfig, isEvalSupported: false });
        } else if (typeof target === "string") {
          docTask = pdfjsLib.getDocument({ url: target, ...fontConfig, isEvalSupported: false });
        }

        if (rawBytes) {
          docTask = pdfjsLib.getDocument({
            data: rawBytes,
            ...fontConfig,
            isEvalSupported: false,
            useSystemFonts: true,
          });
        }

        if (!docTask) {
          throw new Error("No readable PDF source found.");
        }

        const doc = await docTask.promise;
        if (isCancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        const safePage = Math.min(Math.max(1, tabState.pageNum || 1), doc.numPages);
        if (safePage !== tabState.pageNum) {
          onUpdateTab({ pageNum: safePage });
        }
      } catch (err: any) {
        if (!isCancelled) {
          setErrorMessage(err?.message || "Failed to parse PDF");
          setPdfDoc(null);
        }
      } finally {
        if (!isCancelled) setLoading(false);
      }
    })();

    return () => {
      isCancelled = true;
      lastRenderSignatureRef.current = "";
    };
  }, [tabState.bookId]);

  const lastRenderSignatureRef = useRef<string>("");
  const renderingPageRef = useRef<number | null>(null);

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
          const padX = 24;
          const padY = 48;
          const availableWidth = Math.max(cW - padX, 200);
          const availableHeight = Math.max(cH - padY, 200);
          const scaleX = availableWidth / defaultViewport.width;
          const scaleY = availableHeight / defaultViewport.height;
          targetScale = Math.min(scaleX, scaleY);
          if (isNaN(targetScale) || targetScale <= 0.1) targetScale = 1.0;
        }

        const viewport = page.getViewport({ scale: targetScale });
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

      if (Math.abs(curW - prevW) < 12 && Math.abs(curH - prevH) < 12) return;
      prevW = curW;
      prevH = curH;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        lastRenderSignatureRef.current = "";
        if (pdfDoc) renderPage(pdfDoc, tabState.pageNum);
      }, 150);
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
  };

  const handleInputSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = parseInt(inputPage, 10);
    if (!isNaN(val)) jumpToPage(val);
  };

  const handlePinSlide = () => {
    const text = `[Slide ${tabState.pageNum}]`;
    navigator.clipboard?.writeText(text);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1500);
  };

  // Keyboard navigation and zoom controls
  const latestStateRef = useRef({ tabState, totalPages, onUpdateTab });
  latestStateRef.current = { tabState, totalPages, onUpdateTab };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.isContentEditable ||
          activeEl.closest("[contenteditable=\"true\"]"))
      ) {
        return;
      }

      const { tabState: curTab, totalPages: maxPages, onUpdateTab: updateFn } = latestStateRef.current;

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

      // Zoom In: "+" or "=" (with or without Cmd/Ctrl)
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        const curScale = curTab.scale || 1.0;
        const nextScale = Math.min(3.0, Number((curScale + 0.15).toFixed(2)));
        updateFn({ scale: nextScale, autoFit: false });
        return;
      }

      // Zoom Out: "-" or "_" (with or without Cmd/Ctrl)
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        const curScale = curTab.scale || 1.0;
        const nextScale = Math.max(0.4, Number((curScale - 0.15).toFixed(2)));
        updateFn({ scale: nextScale, autoFit: false });
        return;
      }

      // Reset Zoom to 100% Autofit: "0"
      if (e.key === "0") {
        e.preventDefault();
        updateFn({ scale: 1.0, autoFit: true });
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, []);

  return () => {
      isCancelled = true;
      lastRenderSignatureRef.current = "";
    };
  }, [tabState.bookId]);

  const lastRenderSignatureRef = useRef<string>("");
  const renderingPageRef = useRef<number | null>(null);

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
          const padX = 24;
          const padY = 48;
          const availableWidth = Math.max(cW - padX, 200);
          const availableHeight = Math.max(cH - padY, 200);
          const scaleX = availableWidth / defaultViewport.width;
          const scaleY = availableHeight / defaultViewport.height;
          targetScale = Math.min(scaleX, scaleY);
          if (isNaN(targetScale) || targetScale <= 0.1) targetScale = 1.0;
        }

        const viewport = page.getViewport({ scale: targetScale });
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

      if (Math.abs(curW - prevW) < 12 && Math.abs(curH - prevH) < 12) return;
      prevW = curW;
      prevH = curH;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        lastRenderSignatureRef.current = "";
        if (pdfDoc) renderPage(pdfDoc, tabState.pageNum);
      }, 150);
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
  };

  const handleInputSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = parseInt(inputPage, 10);
    if (!isNaN(val)) jumpToPage(val);
  };

  const handlePinSlide = () => {
    const text = `[Slide ${tabState.pageNum}]`;
    navigator.clipboard?.writeText(text);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1500);
  };

  // Keyboard navigation and zoom controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing inside an input, textarea, or rich text editor
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"]'))
      ) {
        return;
      }

      // Page Navigation: Arrow Left / Up -> Prev, Arrow Right / Down -> Next
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        jumpToPage(tabState.pageNum + 1);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        jumpToPage(tabState.pageNum - 1);
        return;
      }

      // Zoom In: "+" or "="
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        const curScale = tabState.scale || 1.0;
        const nextScale = Math.min(3.0, Number((curScale + 0.15).toFixed(2)));
        onUpdateTab({ scale: nextScale, autoFit: false });
        return;
      }

      // Zoom Out: "-"
      if (e.key === "-") {
        e.preventDefault();
        const curScale = tabState.scale || 1.0;
        const nextScale = Math.max(0.4, Number((curScale - 0.15).toFixed(2)));
        onUpdateTab({ scale: nextScale, autoFit: false });
        return;
      }

      // Reset to 100%: "0"
      if (e.key === "0") {
        e.preventDefault();
        onUpdateTab({ scale: 1.0, autoFit: true });
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tabState.pageNum, tabState.scale, totalPages, onUpdateTab]);

  return (
    <div className="flex flex-col h-full w-full min-h-0 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl overflow-hidden shadow-xs">
      {/* Pane Toolbar */}
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[var(--border-color)] bg-black/5 dark:bg-white/5 relative z-20">
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition shadow-xs max-w-[200px]"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tabState.bookName || "Select Document"}</span>
            <ChevronDown className="w-3 h-3 shrink-0 ml-0.5" />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 mt-1 w-60 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl py-1 z-50 max-h-60 overflow-y-auto">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 border-b border-[var(--border-color)]">
                Course Documents & Sheets
              </div>
              {storedBooks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onSelectBook(b);
                    setDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-amber-500/10 hover:text-amber-500 transition flex items-center justify-between ${
                    tabState.bookId === b.id ? "font-bold text-amber-500 bg-amber-500/5" : "text-[var(--text-main)]"
                  }`}
                >
                  <span className="truncate mr-2">{b.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {pdfDoc && (
          <div className="flex items-center gap-1 text-xs text-stone-600 dark:text-stone-300">
            <button
              onClick={() => jumpToPage(tabState.pageNum - 1)}
              disabled={tabState.pageNum <= 1}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <form onSubmit={handleInputSubmit} className="flex items-center gap-1">
              <input
                type="text"
                value={inputPage}
                onChange={(e) => setInputPage(e.target.value)}
                onBlur={handleInputSubmit}
                className="w-10 text-center text-xs font-mono py-0.5 px-1 bg-black/5 dark:bg-white/10 border border-[var(--border-color)] rounded-md focus:outline-none focus:border-amber-500 text-[var(--text-main)]"
              />
              <span className="font-mono text-xs text-stone-400">/ {totalPages}</span>
            </form>

            <button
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
              className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded transition"
              title="Copy Page Reference"
            >
              {copiedRef ? <Check className="w-3 h-3 text-emerald-500" /> : <Bookmark className="w-3 h-3" />}
              <span>{copiedRef ? "Copied" : "Pin"}</span>
            </button>

            <div className="h-3 w-px bg-[var(--border-color)] mx-0.5" />

            <button
              title="Fit to Width"
              onClick={() => onUpdateTab({ autoFit: true })}
              className={`p-1 rounded transition ${tabState.autoFit ? "bg-amber-500/20 text-amber-500" : "hover:bg-black/10 dark:hover:bg-white/10"}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onUpdateTab({ autoFit: false, scale: Math.max(0.5, (tabState.scale || 1.0) - 0.15) })}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onUpdateTab({ autoFit: false, scale: Math.min(3.0, (tabState.scale || 1.0) + 0.15) })}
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
        className="flex-1 min-h-0 overflow-y-auto overflow-x-auto p-3 pb-6 flex justify-center items-start bg-stone-100 dark:bg-zinc-950"
        style={{ scrollbarGutter: "stable" }}
      >
        {errorMessage ? (
          <div className="flex items-center justify-center h-full text-red-500 text-xs">{errorMessage}</div>
        ) : !tabState.bookId ? (
          <div className="flex items-center justify-center h-full text-stone-400 text-xs">No document selected.</div>
        ) : (
          <div className="relative shrink-0 flex items-center justify-center">
            <canvas 
              ref={canvasRefA} 
              className="block bg-white border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden shrink-0 transition-opacity duration-75" 
              style={{ zIndex: 2, opacity: 1 }}
            />
            <canvas 
              ref={canvasRefB} 
              className="absolute inset-0 block bg-white border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden shrink-0 transition-opacity duration-75" 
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

export default function PdfViewer({ onClose, noteId }: { onClose?: () => void; noteId?: string }) {
  const [storedBooks, setStoredBooks] = useState<StoredBook[]>([]);
  const [tabs, setTabs] = useState<TabState[]>(() => {
    if (typeof window !== "undefined" && noteId) {
      try {
        const saved = localStorage.getItem("note_pdf_tabs_" + noteId);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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
  const [splitOrientation, setSplitOrientation] = useState<"columns" | "rows">("columns");

  // Save tabs state on update
  useEffect(() => {
    if (noteId && typeof window !== "undefined") {
      try {
        localStorage.setItem("note_pdf_tabs_" + noteId, JSON.stringify(tabs));
      } catch {}
    }
  }, [tabs, noteId]);

  // Load books catalog
  useEffect(() => {
    (async () => {
      try {
        const books = await getAllBooksFromDB();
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
  }, [noteId]);

  const updateTab = (tabId: string, updated: Partial<TabState>) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, ...updated } : t))
    );
  };

  const handleSelectBook = (tabId: string, book: StoredBook) => {
    updateTab(tabId, { bookId: book.id, bookName: book.name, pageNum: 1 });
  };

  const handleAddTab = () => {
    const newId = "tab-" + Date.now();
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
      } else {
        const newId = "tab-" + Date.now();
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
                  if (secondaryTabId && !isPrimary) {
                    // Clicking sets it as primary
                    setActiveTabId(tab.id);
                  } else {
                    setActiveTabId(tab.id);
                  }
                }}
                className={`group flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg cursor-pointer border transition max-w-[170px] select-none ${
                  isPrimary
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-500 font-semibold"
                    : isSecondary
                    ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-400 font-medium"
                    : "bg-black/5 dark:bg-white/5 border-transparent text-stone-500 hover:text-stone-300"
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
            className="p-1 text-stone-400 hover:text-amber-500 hover:bg-amber-500/10 rounded-lg transition"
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
                ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                : "text-stone-500 border-[var(--border-color)] hover:text-stone-200 hover:bg-black/5 dark:hover:bg-white/5"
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
            />
          </div>
        )}

        {secondaryTab && (
          <div key={secondaryTab.id} className="flex-1 min-h-0 min-w-0 h-full">
            <SinglePdfPane
              key={secondaryTab.id}
              tabState={secondaryTab}
              storedBooks={storedBooks}
              onUpdateTab={(upd) => updateTab(secondaryTab.id, upd)}
              onSelectBook={(book) => handleSelectBook(secondaryTab.id, book)}
              noteId={noteId}
            />
          </div>
        )}
      </div>
    </div>
  );
}
