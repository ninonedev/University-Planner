"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Upload, X } from "lucide-react";

// Point PDF.js worker to standard unpkg build matching version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  onClose?: () => void;
}

export default function PdfViewer({ onClose }: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.1);
  const [fileName, setFileName] = useState<string>("");

  const renderPage = useCallback(
    async (doc: any, num: number, currentScale: number) => {
      if (!doc || !canvasRef.current) return;
      try {
        const page = await doc.getPage(num);
        const viewport = page.getViewport({ scale: currentScale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
      } catch (err) {
        console.error("Failed to render PDF page:", err);
      }
    },
    []
  );

  useEffect(() => {
    if (pdfDoc) {
      renderPage(pdfDoc, pageNum, scale);
    }
  }, [pdfDoc, pageNum, scale, renderPage]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const arrayBuffer = await file.arrayBuffer();
    try {
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const doc = await loadingTask.promise;
      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      setPageNum(1);
    } catch (err) {
      console.error("Error loading PDF:", err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-black/5 dark:bg-white/5">
        <div className="flex items-center gap-2 truncate max-w-[200px]">
          <label className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>Open Book</span>
            <input type="file" accept="application/pdf" className="hidden" onChange={handleFileUpload} />
          </label>
          {fileName && <span className="text-xs truncate text-stone-500">{fileName}</span>}
        </div>

        {pdfDoc && (
          <div className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300">
            <button
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              disabled={pageNum <= 1}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              {pageNum} / {totalPages}
            </span>
            <button
              onClick={() => setPageNum((p) => Math.min(totalPages, p + 1))}
              disabled={pageNum >= totalPages}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="h-3.5 w-px bg-[var(--border-color)] mx-1" />

            <button
              onClick={() => setScale((s) => Math.max(0.6, s - 0.15))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScale((s) => Math.min(2.5, s + 0.15))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        )}

        {onClose && (
          <button onClick={onClose} className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* PDF Viewport */}
      <div className="flex-1 overflow-auto p-4 flex justify-center items-start bg-stone-100/50 dark:bg-black/30">
        {pdfDoc ? (
          <canvas ref={canvasRef} className="shadow-md rounded-md bg-white" />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-stone-400 text-sm gap-2">
            <p>No textbook or lecture slide loaded.</p>
            <p className="text-xs">Click "Open Book" above to load a course PDF.</p>
          </div>
        )}
      </div>
    </div>
  );
}
