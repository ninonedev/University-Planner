import React, { useEffect, useState, useCallback } from "react";
import { GraduationCap, Calendar, CheckSquare, Sparkles } from "lucide-react";
import type { ParsedClassSession } from "@/lib/icsParser";

interface WelcomeOverlayProps {
  loaded: boolean;
  classes?: ParsedClassSession[];
  tasksCount?: number;
  userName?: string;
  onFinished?: () => void;
}

export function WelcomeOverlay({
  loaded,
  classes = [],
  tasksCount = 0,
  userName,
  onFinished,
}: WelcomeOverlayProps) {
  const [shouldRender, setShouldRender] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  // Time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  // Calculate current calendar week (KW)
  const getCalendarWeek = () => {
    const now = new Date();
    const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  };

  // Compute Today's classes & next class
  const getTodayBriefing = () => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const todayClasses = classes.filter((c) => c.dateStr === todayStr);

    if (todayClasses.length === 0) {
      if (tasksCount > 0) {
        return `No classes today • ${tasksCount} task${tasksCount === 1 ? "" : "s"} due`;
      }
      return "No classes scheduled today • Enjoy your day!";
    }

    // Check if there is an upcoming class today
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const upcoming = todayClasses
      .filter((c) => c.startMinutes >= currentMins)
      .sort((a, b) => a.startMinutes - b.startMinutes)[0];

    const countPart = `${todayClasses.length} class${todayClasses.length === 1 ? "" : "es"} today`;
    if (upcoming) {
      const courseName = upcoming.course || upcoming.title;
      const cleanName = courseName.length > 22 ? courseName.slice(0, 20) + "…" : courseName;
      return `${countPart} • Next: ${cleanName} at ${upcoming.startTime}`;
    }

    return `${countPart} • All completed for today`;
  };

  // Instant dismiss function (via Esc or clicking anywhere)
  const dismiss = useCallback(() => {
    if (isFadingOut) return;
    setIsFadingOut(true);
    setTimeout(() => {
      setShouldRender(false);
      onFinished?.();
    }, 400);
  }, [isFadingOut, onFinished]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dismiss]);

  useEffect(() => {
    if (loaded) {
      const timer = setTimeout(() => {
        dismiss();
      }, 4000); // comfortable window to glance at schedule briefing
      return () => clearTimeout(timer);
    }
  }, [loaded, dismiss]);

  if (!shouldRender) return null;

  return (
    <div
      onClick={dismiss}
      title="Click or press Esc to dismiss"
      className={`fixed inset-0 z-100 flex flex-col items-center justify-between py-12 px-6 bg-[var(--bg-main,#0E0E10)] select-none cursor-pointer transition-opacity duration-700 ease-in-out ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle ambient radial glow */}
      <div className="absolute top-1/3 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none -translate-y-1/2" />

      {/* Top Bar: KW Badge & Date */}
      <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-[11px] font-mono text-[var(--text-muted,#A1A1AA)] animate-in fade-in duration-500">
        <span className="font-bold text-blue-400">KW {getCalendarWeek()}</span>
        <span>•</span>
        <span suppressHydrationWarning>{new Date().toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>

      {/* Center Hero: Icon, Personalized Greeting, and Today's Schedule Snapshot */}
      <div className="relative flex flex-col items-center text-center space-y-4 max-w-sm animate-in fade-in zoom-in-95 duration-500">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] flex items-center justify-center shadow-xl shadow-black/20">
          <GraduationCap className="w-7 h-7 text-blue-400 stroke-[1.75]" />
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest font-mono text-[var(--text-muted,#71717A)]">
            {getGreeting()}
            {userName ? `, ${userName}` : ""}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main,#FAFAFA)]">
            UniPlanner
          </h1>
        </div>

        {/* Quick Briefing Pill */}
        <div className="px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface,#141416)] border border-[var(--border-color,#27272A)] text-xs text-[var(--text-muted,#A1A1AA)] text-center shadow-sm">
          {getTodayBriefing()}
        </div>

        {/* Minimal loading bar */}
        <div className="w-28 h-0.5 bg-[var(--border-color,#27272A)] rounded-full overflow-hidden mt-2">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse w-full" />
        </div>
      </div>

      {/* Subtle Skip Hint at Bottom */}
      <div className="relative text-[10px] font-mono text-[var(--text-muted,#71717A)] opacity-60 tracking-wider">
        Press <kbd className="px-1 py-0.5 rounded bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-[9px]">Esc</kbd> or click anywhere to skip
      </div>
    </div>
  );
}
