"use client";

import { useState, useEffect } from "react";
import { X, Globe, Download, Loader2, CheckCircle2 } from "lucide-react";
import { parseIcsContent, ParsedUniversitySchedule } from "@/lib/icsParser";

interface MoodleSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (data: ParsedUniversitySchedule) => void;
}

export default function MoodleSyncModal({ isOpen, onClose, onImportSuccess }: MoodleSyncModalProps) {
  const [urlInput, setUrlInput] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("uni_planner_last_webcal_url") || "";
    }
    return "";
  });
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleModalEscapeCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleModalEscapeCapture, true);
    return () => window.removeEventListener("keydown", handleModalEscapeCapture, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleProcessIcsText = (raw: string) => {
    setErrorMsg(null);
    if (!raw || !raw.includes("BEGIN:VCALENDAR")) {
      setErrorMsg("Invalid calendar file: missing VCALENDAR header. Ensure you exported a valid .ics file.");
      return;
    }
    const parsed = parseIcsContent(raw);
    if (parsed.classes.length === 0 && parsed.deadlines.length === 0) {
      setErrorMsg("No classes or deadlines were found inside this .ics file.");
      return;
    }
    onImportSuccess(parsed);
    onClose();
  };

  const handleSyncFromUrl = async () => {
    const rawUrl = urlInput.trim();
    if (!rawUrl) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const targetUrl = rawUrl.replace(/^webcals?:\/\//i, "https://");
      let text = "";

      const tauriInvoke =
        typeof window !== "undefined" ? (window as any).__TAURI_INTERNALS__?.invoke : null;

      if (typeof tauriInvoke === "function") {
        // Native macOS/desktop fetch via Rust (completely bypasses browser CORS)
        text = await tauriInvoke("fetch_webcal_ics", { url: targetUrl });
      } else {
        // Browser / localhost:3000: try direct fetch first, then CORS-safe fallbacks
        const candidateUrls = [
          targetUrl,
          `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
          `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
        ];
        let lastErr: unknown = null;
        for (const candidate of candidateUrls) {
          try {
            const res = await fetch(candidate);
            if (!res.ok) continue;
            const body = await res.text();
            if (body && body.includes("BEGIN:VCALENDAR")) {
              text = body;
              break;
            }
          } catch (err) {
            lastErr = err;
          }
        }
        if (!text) {
          throw lastErr || new Error("Could not fetch calendar feed");
        }
      }

      if (!text.includes("BEGIN:VCALENDAR")) {
        setErrorMsg("Feed URL returned a web page instead of an .ics calendar (login may be required). Download the .ics file and drop it above.");
        return;
      }

      try {
        localStorage.setItem("uni_planner_last_webcal_url", rawUrl);
      } catch {}

      handleProcessIcsText(text);
    } catch {
      setErrorMsg("Could not fetch calendar feed. Verify your KUSSS/Moodle link is valid or drop the downloaded .ics file above.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-100">
      <div className="apple-liquid-glass bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl max-w-lg w-full p-6 text-[var(--text-main)] space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2C2C30] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-400" />
            <h3 className="font-semibold text-sm text-[var(--text-main)]">Import University Calendar (.ics)</h3>
          </div>
          <button onClick={onClose} className="text-[#888] hover:text-[var(--text-main)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#888] leading-relaxed">
          Export your calendar from Moodle, Canvas, or Blackboard. Classes will automatically map to your <strong>Weekly Timetable</strong> with room locations, and assignments will populate your <strong>Academic Planner</strong>.
        </p>

        {/* Drag & Drop Area */}
        <div className="space-y-1.5">
          <label className="text-[10px] tabular-nums text-[var(--text-main)] uppercase">Drop .ics File Here</label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setIsDragging(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) {
                const reader = new FileReader();
                reader.onload = (evt) => {
                  if (evt.target?.result) handleProcessIcsText(evt.target.result as string);
                };
                reader.readAsText(file);
              }
            }}
            onClick={() => document.getElementById("moodle-file-input")?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
              isDragging
                ? "border-blue-500 bg-blue-950/30 scale-[0.99]"
                : "border-[var(--border-color)] hover:border-blue-500/60 bg-[var(--bg-surface)]"
            }`}
          >
            <input
              id="moodle-file-input"
              type="file"
              accept=".ics"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (evt) => {
                    if (evt.target?.result) handleProcessIcsText(evt.target.result as string);
                  };
                  reader.readAsText(file);
                }
              }}
            />
            <Download className={`w-8 h-8 ${isDragging ? "text-blue-400 animate-bounce" : "text-[#777]"}`} />
            <div>
              <span className="text-xs text-[var(--text-main)] font-medium block">Click or drag & drop your university .ics file</span>
              <span className="text-[10px] text-[#666]">Exports from Moodle, Canvas, or Blackboard supported</span>
            </div>
          </div>
        </div>

        {/* URL Sync Input */}
        <div className="space-y-1.5 pt-1 border-t border-[#2A2A2E]">
          <label className="text-[10px] tabular-nums text-[var(--text-main)] uppercase">Or Paste Webcal Feed Link</label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="https://www.kusss.jku.at/kusss/published-calendar.action?token=..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSyncFromUrl(); }}
              className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-blue-500 tabular-nums"
            />
            <button
              onClick={handleSyncFromUrl}
              disabled={loading || !urlInput.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Sync"}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs leading-relaxed">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-[#2C2C30]">
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-xs cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
