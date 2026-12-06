"use client";

import React, { useEffect, useState } from "react";
import { History, RotateCcw, Check, AlertCircle, Loader2 } from "lucide-react";
import { listAvailableBackups, restoreFromBackupFile, type BackupEntry, isTauri } from "@/lib/storage";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function BackupRestoreManager() {
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [restoringFile, setRestoringFile] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fetchBackups = async () => {
    if (!isTauri()) return;
    setIsLoading(true);
    try {
      const items = await listAvailableBackups();
      setBackups(items);
    } catch (err) {
      console.error("Could not load backups:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const handleRestore = async (filename: string) => {
    const confirm = window.confirm(
      "Are you sure you want to restore from this backup snapshot? Current unsaved changes will be replaced."
    );
    if (!confirm) return;

    setRestoringFile(filename);
    setStatusMsg(null);
    try {
      window.dispatchEvent(new Event("uni_planner_before_restore"));
    } catch {}

    const success = await restoreFromBackupFile(filename);
    if (success) {
      setStatusMsg({ text: "Restore complete! Reloading workspace...", type: "success" });
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } else {
      setStatusMsg({ text: "Failed to restore backup snapshot.", type: "error" });
      setRestoringFile(null);
    }
  };

  if (!isTauri()) {
    return null;
  }

  return (
    <div className="p-4 bg-[var(--bg-surface)]/60 rounded-xl border border-[var(--border-color)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <span className="font-semibold text-[var(--text-main)]">Automated Backup Snapshots</span>
          </div>
          <p className="text-[var(--text-muted)] text-[11px]">
            Roll back your workspace to any recent silent weekly backup.
          </p>
        </div>
        <button
          onClick={fetchBackups}
          disabled={isLoading}
          className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
          title="Refresh list"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {statusMsg && (
        <div
          className={`px-3 py-2 rounded-lg text-xs flex items-center gap-2 ${
            statusMsg.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
              : "bg-red-500/15 border border-red-500/30 text-red-400"
          }`}
        >
          {statusMsg.type === "success" ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {backups.length === 0 ? (
        <div className="p-3 text-center text-[var(--text-muted)] text-[11px] bg-[var(--bg-card)] rounded-lg border border-[var(--border-color)]">
          {isLoading ? "Checking for snapshots..." : "No local backup archives found yet."}
        </div>
      ) : (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {backups.map((b) => (
            <div
              key={b.filename}
              className="flex items-center justify-between p-2.5 bg-[var(--bg-card)] rounded-lg border border-[var(--border-color)] text-xs"
            >
              <div className="space-y-0.5">
                <div className="font-medium text-[var(--text-main)]">{b.formattedDate}</div>
                <div className="text-[10px] text-[var(--text-muted)] font-mono">
                  {formatBytes(b.sizeBytes)} • {b.filename}
                </div>
              </div>

              <button
                onClick={() => handleRestore(b.filename)}
                disabled={restoringFile !== null}
                className="px-2.5 py-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-[11px] font-medium transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {restoringFile === b.filename ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Restoring...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
