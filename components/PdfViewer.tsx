"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, BookOpen, ChevronDown, X } from "lucide-react";
import { getAllBooksFromDB, restoreBookFromDB, StoredBook } from "@/lib/pdfStorage";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function PdfViewer({ onClose }: { onClose?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null); // Track active render task

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.1);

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
          selectBook(validPdfBooks[0]);
        }
      } catch (err) {
        console.error("Failed to load stored course books:", err);
      }
    })();
  }, []);

  const selectBook = async (book: StoredBook) => {
    setActiveBook(book);
    setDropdownOpen(false);
    setLoading(true);
    setErrorMessage(null);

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
        throw new Error("No readable PDF Blob or URL found for this book.");
      }

      const doc = await docTask.promise;
      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      setPageNum(1);
    } catch (err: any) {
      console.error("[PdfViewer] Error loading PDF:", err);
      setErrorMessage(err?.message || "Failed to parse PDF data");
      setPdfDoc(null);
    } finally {
      setLoading(false);
    }
  };

  const renderPage = useCallback(
    async (doc: any, num: number, currentScale: number) => {
      if (!doc || !canvasRef.current) return;

      // 1. Cancel ongoing render task before starting a new one
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore cancellation warnings
        }
        renderTaskRef.current = null;
      }

      try {
        const page = await doc.getPage(num);
        const viewport = page.getViewport({ scale: currentScale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;

        await task.promise;
      } catch (err: any) {
        // PDF.js throws a RenderingCancelledException when task.cancel() is executed - ignore it safely
        if (err?.name !== "RenderingCancelledException") {
          console.error("Failed to render PDF page:", err);
        }
      } finally {
        renderTaskRef.current = null;
      }
    },
    []
  );

  useEffect(() => {
    if (pdfDoc) {
      renderPage(pdfDoc, pageNum, scale);
    }
    return () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [pdfDoc, pageNum, scale, renderPage]);

  return (
    <div className="flex flex-col h-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-black/5 dark:bg-white/5 relative z-20">
        
        {/* Book Selector Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition shadow-xs max-w-[240px]"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {activeBook ? activeBook.name : "Select Course Book"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 ml-1" />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 mt-1 w-64 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xl py-1 z-50 max-h-64 overflow-y-auto">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 border-b border-[var(--border-color)]">
                Course Books & Slides
              </div>
              {storedBooks.length === 0 ? (
                <div className="px-3 py-3 text-xs text-stone-400 text-center">
                  No PDF books found. Add one in Course Books!
                </div>
              ) : (
                storedBooks.map((b) => (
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
                    {b.folderId && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-stone-400 shrink-0">
                        {b.folderId}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Page & Zoom Navigation */}
        {pdfDoc && (
          <div className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300">
            <button
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              disabled={pageNum <= 1}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs">
              {pageNum} / {totalPages}
            </span>
            <button
              onClick={() => setPageNum((p) => Math.min(totalPages, p + 1))}
              disabled={pageNum >= totalPages}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="h-3.5 w-px bg-[var(--border-color)] mx-1" />

            <button
              onClick={() => setScale((s) => Math.max(0.6, s - 0.15))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScale((s) => Math.min(2.5, s + 0.15))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        )}

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* PDF Canvas Viewport */}
      <div className="flex-1 overflow-auto p-4 flex justify-center items-start bg-stone-100/50 dark:bg-black/30">
        {loading ? (
          <div className="flex items-center justify-center h-full text-stone-400 text-xs">
            Loading book...
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col items-center justify-center h-full text-red-500 text-xs text-center px-4 gap-1">
            <p className="font-semibold">Unable to load this book file:</p>
            <p className="text-stone-400 font-mono text-[10px]">{errorMessage}</p>
          </div>
        ) : pdfDoc ? (
          <canvas ref={canvasRef} className="shadow-md rounded-md bg-white" />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-stone-400 text-sm gap-1">
            <p>No book selected.</p>
            <p className="text-xs">Click the button above to pick one of your course books.</p>
          </div>
        )}
      </div>
    </div>
  );
}
