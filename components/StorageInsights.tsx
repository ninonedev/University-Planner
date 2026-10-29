'use client';

import React, { useEffect, useState, useTransition } from "react";
import { HardDrive, RefreshCw, Bell, Download, Check } from "lucide-react";
import { getStorageEstimate, StorageBreakdown } from "@/lib/storage";

const BACKUP_REMINDER_KEY = "uni_planner_auto_backup_enabled";
const LAST_BACKUP_PROMPT_KEY = "uni_planner_last_backup_prompt";

interface StorageInsightsProps {
  onTriggerBackup?: () => void;
  className?: string;
}

export const StorageInsights: React.FC<StorageInsightsProps> = ({
  onTriggerBackup,
  className = "",
}) => {
  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [needsWeeklyBackup, setNeedsWeeklyBackup] = useState(false);
  const [isPending, startTransition] = useTransition();

  const refreshStorage = () => {
    startTransition(async () => {
      const estimate = await getStorageEstimate();
      setStorage(estimate);
    });
  };

  useEffect(() => {
    refreshStorage();

    if (typeof window !== "undefined") {
      const isEnabled = localStorage.getItem(BACKUP_REMINDER_KEY) === "true";
      setAutoBackupEnabled(isEnabled);

      if (isEnabled) {
        const lastPrompt = parseInt(localStorage.getItem(LAST_BACKUP_PROMPT_KEY) || "0", 10);
        const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
        if (Date.now() - lastPrompt > oneWeekMs) {
          setNeedsWeeklyBackup(true);
        }
      }
    }
  }, []);

  const toggleAutoBackup = (enabled: boolean) => {
    setAutoBackupEnabled(enabled);
    if (typeof window !== "undefined") {
      localStorage.setItem(BACKUP_REMINDER_KEY, String(enabled));
      if (enabled && !localStorage.getItem(LAST_BACKUP_PROMPT_KEY)) {
        localStorage.setItem(LAST_BACKUP_PROMPT_KEY, String(Date.now()));
      }
    }
  };

  const handleExportBackup = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem(LAST_BACKUP_PROMPT_KEY, String(Date.now()));
    }
    setNeedsWeeklyBackup(false);
    if (onTriggerBackup) {
      onTriggerBackup();
    }
  };

  return (
    <div className={`flex flex-col gap-3 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] ${className}`}>
      {/* Storage Indicator */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-zinc-400" />
            <span className="text-xs font-medium">Local Storage Usage</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {storage ? `${storage.usedFormatted} / ${storage.quotaFormatted}` : "Calculating..."}
            </span>
            <button
              onClick={refreshStorage}
              disabled={isPending}
              title="Recalculate storage usage"
              className="p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/50 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin text-indigo-400" : ""}`} />
            </button>
          </div>
        </div>

        <div className="w-full h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              (storage?.percentage || 0) > 85 ? "bg-amber-500" : "bg-indigo-500"
            }`}
            style={{ width: `${Math.max(storage?.percentage || 0, 1.5)}%` }}
          />
        </div>

        <div className="flex justify-between items-center mt-1.5 text-[10px] text-[var(--text-muted)]">
          <span>Notes, attachments & cached decks</span>
          <span>{storage ? `${storage.percentage.toFixed(1)}%` : "0%"}</span>
        </div>
      </div>

      <hr className="border-[var(--border-color)] my-0.5" />

      {/* Auto Backup Reminder */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs font-medium flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-zinc-400" />
            Weekly Backup Reminder
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            Prompts you to export a complete vault backup every 7 days.
          </span>
        </div>

        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={autoBackupEnabled}
            onChange={(e) => toggleAutoBackup(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
        </label>
      </div>

      {/* Overdue Backup Banner */}
      {needsWeeklyBackup && (
        <div className="mt-1 flex items-center justify-between p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-800/50">
          <div className="flex flex-col text-[11px]">
            <span className="font-semibold text-indigo-300">Weekly Backup Due</span>
            <span className="text-zinc-400">It has been over 7 days since your last export.</span>
          </div>
          <button
            onClick={handleExportBackup}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-md shadow transition"
          >
            <Download className="w-3 h-3" />
            Export Now
          </button>
        </div>
      )}
    </div>
  );
};

export default StorageInsights;
