"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, BookOpen, ChevronDown, Maximize2, Bookmark, Check, X } from "lucide-react";
import { getAllBooksFromDB, restoreBookFromDB, StoredBook } from "@/lib/pdfStorage";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function PdfViewer({ onClose, noteId }: { onClose?: () => void; noteId?: string }) {
  const getSavedNoteState = (id?: string) => {
    if (!id || typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem("note_pdf_state_" + id);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        bookId: String(parsed.bookId || ""),
        pageNum: Math.max(1, Number(parsed.pageNum) || 1)
      };
    } catch {
      return null;
    }
  };

  const saveNoteState = (id?: string, bId?: string, page?: number) => {
    if (!id || !bId || !page || typeof window === "undefined") return;
    try {
      localStorage.setItem(
        "note_pdf_state_" + id,
        JSON.stringify({ bookId: bId, pageNum: page })
      );
    } catch {}
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeTaskRef = useRef<any>(null);
  const resizeDebounceRef = useRef<any>(null);

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNumState] = useState<number>(1);
  const setPageNum = (val: number | ((prev: number) => number)) => {
    setPageNumState((prev) => {
      const next = typeof val === "function" ? val(prev) : val;
      currentPageRef.current = next;
      if (noteId && activeBookRef.current) {
        saveNoteState(noteId, activeBookRef.current.id, next);
      }
      return next;
    });
  };
  const [inputPage, setInputPage] = useState<string>("1");
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.0);
  const [autoFit, setAutoFit] = useState<boolean>(true);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);

  const standardPageDimRef = useRef<{ width: number; height: number } | null>(null);
  const isRestoringRef = useRef(false);
  const currentPageRef = useRef<number>(1);
  const activeBookRef = useRef<StoredBook | null>(null);

  const [storedBooks, setStoredBooks] = useState<StoredBook[]>([]);
  const [activeBook, setActiveBook] = useState<StoredBook | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const books = await getAllBooksFromDB();
        const validPdfBooks = (books || []).filter(
          (b) => !b.trashed && (b.fileType === "pdf" || !b.fileType || b.name.toLowerCase().endsWith(".pdf"))
        );
        setStoredBooks(validPdfBooks);

        if (validPdfBooks.length > 0) {
          const saved = getSavedNoteState(noteId);
          if (saved && saved.bookId) {
            const matchedBook = validPdfBooks.find((b) => b.id === saved.bookId);
            if (matchedBook) {
              selectBook(matchedBook, saved.pageNum);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load stored course books:", err);
      }
    })();
  }, [noteId]);

  const selectBook = async (book: StoredBook, targetPage?: number) => {
    if (noteId && !targetPage) {
      try {
        localStorage.setItem("note_pdf_state_" + noteId, JSON.stringify({ bookId: book.id, pageNum: 1 }));
      } catch {}
    }
    setActiveBook(book); activeBookRef.current = book;
    setDropdownOpen(false);
    setLoading(true);
    setErrorMessage(null);
    standardPageDimRef.current = null;

    try {
      const fullBookRecord: any = await restoreBookFromDB(book.id);
      const target = fullBookRecord || book;
      let docTask: any = null;

      if (target.blob instanceof Blob) {
        const buffer = await target.blob.arrayBuffer();
        docTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
      } else if (target instanceof Blob) {
        const buffer = await target.arrayBuffer();
        docTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
      } else if (target.blob instanceof Uint8Array || target.blob instanceof ArrayBuffer) {
        docTask = pdfjsLib.getDocument({ data: target.blob });
      } else if (target.url && typeof target.url === "string") {
        docTask = pdfjsLib.getDocument(target.url);
      } else if (typeof target === "string") {
        docTask = pdfjsLib.getDocument(target);
      } else {
        throw new Error("No readable PDF Blob or URL found.");
      }

      const doc = await docTask.promise;
      const firstPage = await doc.getPage(1);
      const vp = firstPage.getViewport({ scale: 1.0 });
      standardPageDimRef.current = { width: vp.width, height: vp.height };

      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      const pageToOpen = (typeof targetPage === "number" && targetPage >= 1 && targetPage <= doc.numPages)
        ? targetPage
        : 1;
      currentPageRef.current = pageToOpen;
      setPageNumState(pageToOpen);
      setInputPage(String(pageToOpen));
      saveNoteState(noteId, book.id, pageToOpen);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to parse PDF");
      setPdfDoc(null);
    } finally {
      setLoading(false);
    }
  };

  const jumpToPage = useCallback((newPage: number) => {
    setTotalPages((total) => {
      if (!total) return total;
      const bounded = Math.max(1, Math.min(total, newPage));
      setPageNum(bounded);
      setInputPage(String(bounded));
      return total;
    });
  }, []);

  // Listen for custom jump events dispatched from notes
  useEffect(() => {
    const handleJumpEvent = (e: any) => {
      if (e.detail && typeof e.detail.page === "number") {
        jumpToPage(e.detail.page);
      }
    };
    window.addEventListener("jump-to-slide", handleJumpEvent);
    return () => window.removeEventListener("jump-to-slide", handleJumpEvent);
  }, [jumpToPage]);

  // Arrow Key navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInputFocused =
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.getAttribute("contenteditable") === "true");

      // Use Option+Arrow if typing in notes, or plain Arrow if focus is outside the note editor
      const isNext = e.key === "ArrowRight" && (!isInputFocused || e.altKey);
      const isPrev = e.key === "ArrowLeft" && (!isInputFocused || e.altKey);

      if (isNext) {
        e.preventDefault();
        setPageNum((prev) => {
          const next = Math.min(totalPages || prev, prev + 1);
          setInputPage(String(next));
          return next;
        });
      } else if (isPrev) {
        e.preventDefault();
        setPageNum((prev) => {
          const next = Math.max(1, prev - 1);
          setInputPage(String(next));
          return next;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [totalPages]);

  const handlePinSlide = () => {
    window.dispatchEvent(new CustomEvent("insert-slide-pin", { detail: { page: pageNum } }));
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1200);
  };

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputPage, 10);
    if (!isNaN(parsed)) {
      jumpToPage(parsed);
    } else {
      setInputPage(String(pageNum));
    }
  };

  const renderPage = useCallback(
    async (doc: any, num: number) => {
      if (!doc || !canvasRef.current || !containerRef.current) return;

      if (activeTaskRef.current) {
        try {
          activeTaskRef.current.cancel();
        } catch {}
        activeTaskRef.current = null;
      }

      try {
        const page = await doc.getPage(num);

        let targetScale = scale;
        if (autoFit && containerRef.current) {
          const baseWidth = standardPageDimRef.current?.width || page.getViewport({ scale: 1.0 }).width;
          const containerWidth = containerRef.current.clientWidth - 28;
          targetScale = Math.max(0.6, containerWidth / baseWidth);
        }

        const viewport = page.getViewport({ scale: targetScale });

        const offscreenCanvas = document.createElement("canvas");
        offscreenCanvas.height = viewport.height;
        offscreenCanvas.width = viewport.width;
        const offCtx = offscreenCanvas.getContext("2d");
        if (!offCtx) return;

        const renderTask = page.render({ canvasContext: offCtx, viewport });
        activeTaskRef.current = renderTask;

        await renderTask.promise;

        const mainCanvas = canvasRef.current;
        if (mainCanvas) {
          mainCanvas.height = viewport.height;
          mainCanvas.width = viewport.width;
          const mainCtx = mainCanvas.getContext("2d");
          if (mainCtx) {
            mainCtx.drawImage(offscreenCanvas, 0, 0);
          }
        }
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.error("PDF render error:", err);
        }
      } finally {
        activeTaskRef.current = null;
      }
    },
    [scale, autoFit]
  );

  useEffect(() => {
    if (pdfDoc) {
      renderPage(pdfDoc, pageNum);
    }
    return () => {
      if (activeTaskRef.current) {
        try {
          activeTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [pdfDoc, pageNum, renderPage]);

  useEffect(() => {
    if (!containerRef.current) return;

    const ro = new ResizeObserver(() => {
      if (!autoFit || !pdfDoc) return;
      if (resizeDebounceRef.current) clearTimeout(resizeDebounceRef.current);

      resizeDebounceRef.current = setTimeout(() => {
        renderPage(pdfDoc, pageNum);
      }, 30);
    });

    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [autoFit, pdfDoc, pageNum, renderPage]);

  
  // Flush state on unmount or note switch
  useEffect(() => {
    return () => {
      if (noteId && activeBookRef.current && !isRestoringRef.current) {
        try {
          saveNoteState(noteId, activeBookRef.current.id, currentPageRef.current);
        } catch {}
      }
    };
  }, [noteId]);

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-black/5 dark:bg-white/5 relative z-20">
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition shadow-xs max-w-[220px]"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{activeBook ? activeBook.name : "Select Course Book"}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 ml-1" />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 mt-1 w-64 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl py-1 z-50 max-h-64 overflow-y-auto">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 border-b border-[var(--border-color)]">
                Course Books & Slides
              </div>
              {storedBooks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBook(b)}
                  className={
                    "w-full text-left px-3 py-2 text-xs hover:bg-amber-500/10 hover:text-amber-500 transition flex items-center justify-between " +
                    (activeBook?.id === b.id ? "font-bold text-amber-500 bg-amber-500/5" : "text-[var(--text-main)]")
                  }
                >
                  <span className="truncate mr-2">{b.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Page navigation + Pin reference */}
        {pdfDoc && (
          <div className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300">
            <button
              onClick={() => jumpToPage(pageNum - 1)}
              disabled={pageNum <= 1}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
              title="Previous Slide (Alt + ←)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form onSubmit={handleInputSubmit} className="flex items-center gap-1">
              <input
                type="text"
                value={inputPage}
                onChange={(e) => setInputPage(e.target.value)}
                onBlur={handleInputSubmit}
                className="w-12 text-center text-xs font-mono py-0.5 px-1 bg-black/5 dark:bg-white/10 border border-[var(--border-color)] rounded-md focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition text-[var(--text-main)]"
                title="Type page and press Enter"
              />
              <span className="font-mono text-xs text-stone-400">/ {totalPages}</span>
            </form>

            <button
              onClick={() => jumpToPage(pageNum + 1)}
              disabled={pageNum >= totalPages}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
              title="Next Slide (Alt + →)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Quick Slide Pin/Copy Reference Button */}
            <button
              type="button"
              onClick={handlePinSlide}
              className="flex items-center gap-1 px-2 py-0.5 ml-1 text-[11px] font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-md transition"
              title="Copy [Slide X] reference tag into your notes"
            >
              {copiedRef ? <Check className="w-3 h-3 text-emerald-500" /> : <Bookmark className="w-3 h-3" />}
              <span>{copiedRef ? "Copied!" : "Pin"}</span>
            </button>

            <div className="h-3.5 w-px bg-[var(--border-color)] mx-1" />

            <button
              title="Fit to Width"
              onClick={() => {
                setAutoFit(true);
                if (pdfDoc) renderPage(pdfDoc, pageNum);
              }}
              className={"p-1 rounded transition " + (autoFit ? "bg-amber-500/20 text-amber-500" : "hover:bg-black/10 dark:hover:bg-white/10")}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => {
                setAutoFit(false);
                setScale((s) => Math.max(0.6, s - 0.15));
              }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setAutoFit(false);
                setScale((s) => Math.min(3.0, s + 0.15));
              }}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {onClose && (
          <button onClick={onClose} className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div 
        ref={containerRef} 
        className="flex-1 overflow-y-scroll overflow-x-hidden p-3 flex justify-center items-start bg-stone-100/40 dark:bg-black/40"
      >
        {loading ? (
          <div className="flex items-center justify-center h-full text-stone-400 text-xs">Loading presentation...</div>
        ) : errorMessage ? (
          <div className="flex items-center justify-center h-full text-red-500 text-xs">{errorMessage}</div>
        ) : pdfDoc ? (
          <canvas ref={canvasRef} className="shadow-lg rounded-lg bg-white" />
        ) : (
          <div className="flex items-center justify-center h-full text-stone-400 text-xs">No presentation loaded.</div>
        )}
      </div>
    </div>
  );
}
