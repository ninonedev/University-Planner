"use client";

import React, { useEffect, useState } from "react";

interface ReleaseInfo {
  version: string;
  url: string;
  notes: string;
}

const CACHE_KEY = "uni_planner_latest_release_cache";
const CACHE_TTL_MS = 15 * 60 * 1000;

function isNewerVersion(remote: string, current: string): boolean {
  const r = remote.replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const c = current.replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(r.length, c.length);
  for (let i = 0; i < len; i++) {
    const rv = r[i] ?? 0;
    const cv = c[i] ?? 0;
    if (rv > cv) return true;
    if (rv < cv) return false;
  }
  return false;
}

export default function UpdateBadge() {
  const currentVersion = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";
  const [update, setUpdate] = useState<ReleaseInfo | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<"brew" | "curl" | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function checkRelease() {
      try {
        const rawCache = localStorage.getItem(CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (
            Date.now() - parsed.checkedAt < CACHE_TTL_MS &&
            parsed.release &&
            isNewerVersion(parsed.release.version, currentVersion)
          ) {
            if (!cancelled) setUpdate(parsed.release);
            return;
          }
        }
        const res = await fetch(
          "https://api.github.com/repos/ninonedev/University-Planner/releases/latest",
          { headers: { Accept: "application/vnd.github+json" } }
        );
        if (!res.ok) return;
        const data = await res.json();
        const tag = (data.tag_name || "").replace(/^v/i, "");
        if (!tag) return;
        const release: ReleaseInfo = {
          version: tag,
          url: data.html_url || "https://github.com/ninonedev/University-Planner/releases/latest",
          notes: (data.body || "").trim(),
        };
        localStorage.setItem(CACHE_KEY, JSON.stringify({ checkedAt: Date.now(), release }));
        if (!cancelled && isNewerVersion(release.version, currentVersion)) {
          setUpdate(release);
        }
      } catch {}
    }
    checkRelease();
    const onFocus = () => {
      if (document.visibilityState === "visible") checkRelease();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [currentVersion]);

  if (!update) return null;

  const copyCommand = async (type: "brew" | "curl") => {
    const cmd =
      type === "brew"
        ? "brew upgrade --cask uni-planner"
        : "curl -fsSL https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh | bash";
    await navigator.clipboard.writeText(cmd);
    setCopiedCmd(type);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        title={"Uni Planner v" + update.version + " is available (current: v" + currentVersion + ")"}
        className="apple-liquid-glass px-3 py-1.5 rounded-2xl text-xs font-medium text-emerald-300 border border-emerald-400/30 hover:border-emerald-300/60 hover:scale-[1.02] active:scale-[0.98] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 flex items-center gap-2 shadow-lg"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="font-mono tabular-nums">Update v{update.version}</span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl apple-liquid-panel p-6 shadow-2xl border border-white/15 text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Uni Planner v{update.version} Available</h3>
                <p className="text-xs text-zinc-400 font-mono tabular-nums">
                  Installed: v{currentVersion} → Latest: v{update.version}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="apple-liquid-pill text-zinc-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            {update.notes && (
              <div className="apple-liquid-glass rounded-2xl bg-white/5 border border-white/10 p-3 text-xs text-zinc-300 max-h-36 overflow-y-auto whitespace-pre-wrap">
                {update.notes}
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                  Update via Homebrew
                </div>
                <div className="flex items-center gap-2">
                  <code className="apple-liquid-pill flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-mono text-emerald-300 truncate">
                    brew upgrade --cask uni-planner
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand("brew")}
                    className="apple-liquid-glass px-3 py-2 rounded-xl text-xs font-medium text-white shrink-0"
                  >
                    {copiedCmd === "brew" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                  Or One-Line Terminal Installer
                </div>
                <div className="flex items-center gap-2">
                  <code className="apple-liquid-pill flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-mono text-zinc-200 truncate">
                    curl -fsSL https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh | bash
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand("curl")}
                    className="apple-liquid-glass px-3 py-2 rounded-xl text-xs font-medium text-white shrink-0"
                  >
                    {copiedCmd === "curl" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <a
                href={update.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-zinc-400 hover:text-white underline"
              >
                View Release on GitHub
              </a>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="apple-liquid-glass-active px-4 py-1.5 rounded-2xl text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
