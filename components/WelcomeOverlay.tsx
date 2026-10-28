import React, { useEffect, useState, useCallback } from "react";
import { GraduationCap } from "lucide-react";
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
  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Time-of-day greeting (accounts for late night / early hours)
  const getGreeting = () => {
    if (!mounted) return "Welcome";
    const hour = new Date().getHours();
    if (hour >= 0 && hour < 5) return "Good night";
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

  // Compute schedule briefing (Full class names displayed)
  const getTodayBriefing = () => {
    if (!mounted) {
      return "Loading schedule…";
    }

    if (!classes || classes.length === 0) {
      if (tasksCount > 0) return `${tasksCount} task${tasksCount === 1 ? "" : "s"} due`;
      return "No classes scheduled • Enjoy your time!";
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;

    // Filter classes for today
    const todayClasses = classes
      .filter((c) => c.dateStr === todayStr)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    // Filter upcoming classes for today
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const upcomingToday = todayClasses.filter((c) => c.startMinutes >= currentMins);

    if (upcomingToday.length > 0) {
      const nextClass = upcomingToday[0];
      const fullName = (nextClass.course || nextClass.title || "Class").trim();
      return `Today: ${todayClasses.length} class${todayClasses.length === 1 ? "" : "es"} • Next: ${fullName} at ${nextClass.startTime}`;
    }

    if (todayClasses.length > 0) {
      return `All ${todayClasses.length} class${todayClasses.length === 1 ? "" : "es"} finished for today`;
    }

    // If no classes today, look ahead to tomorrow
    const tomorrowClasses = classes
      .filter((c) => c.dateStr === tomorrowStr)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    if (tomorrowClasses.length > 0) {
      const firstTomorrow = tomorrowClasses[0];
      const fullName = (firstTomorrow.course || firstTomorrow.title || "Class").trim();
      return `Tomorrow: ${tomorrowClasses.length} class${tomorrowClasses.length === 1 ? "" : "es"} • First at ${firstTomorrow.startTime} (${fullName})`;
    }

    if (tasksCount > 0) {
      return `No classes scheduled • ${tasksCount} task${tasksCount === 1 ? "" : "s"} due`;
    }

    return "No classes scheduled today • Enjoy your day!";
  };

  // Instant dismiss function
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
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [loaded, dismiss]);

  if (!shouldRender) return null;

  return (
    <div
      onClick={dismiss}
      title="Click or press Esc to dismiss"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between py-12 px-6 bg-[var(--bg-main,#09090B)]/95 backdrop-blur-md transition-opacity duration-300 ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Ambient radial glow */}
      <div className="absolute top-1/3 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none -translate-y-1/2" />

      {/* Top Bar: KW Badge & Date */}
      <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-xs text-[var(--text-muted,#71717A)]">
        <span className="font-bold text-blue-400">KW {getCalendarWeek()}</span>
        <span>•</span>
        <span suppressHydrationWarning>
          {new Date().toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>

      {/* Center Hero */}
      <div className="relative flex flex-col items-center text-center space-y-4 max-w-lg animate-in fade-in zoom-in-95 duration-500 z-10 px-4">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] flex items-center justify-center shadow-lg shadow-blue-500/5">
          <GraduationCap className="w-7 h-7 text-blue-400 stroke-[1.75]" />
        </div>

        <div className="space-y-1">
          <p
            suppressHydrationWarning
            className="text-xs uppercase tracking-widest font-mono text-[var(--text-muted,#71717A)]"
          >
            {getGreeting()}
            {userName ? `, ${userName}` : ""}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main,#FAFAFA)]">
            UniPlanner
          </h1>
        </div>

        {/* Quick Briefing Pill */}
        <div
          suppressHydrationWarning
          className="px-4 py-2 rounded-xl bg-[var(--bg-surface,#141416)] border border-[var(--border-color,#27272A)] text-xs text-[var(--text-muted,#A1A1AA)] font-medium shadow-sm min-h-[28px] text-center leading-relaxed"
        >
          {getTodayBriefing()}
        </div>

        {/* Minimal loading bar */}
        <div className="w-28 h-0.5 bg-[var(--border-color,#27272A)] rounded-full overflow-hidden mt-2">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse w-full" />
        </div>
      </div>

      {/* Subtle Skip Hint at Bottom */}
      <div className="relative text-[10px] font-mono text-[var(--text-muted,#71717A)] opacity-60 tracking-wider">
        Press <kbd className="px-1 py-0.5 rounded bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-[var(--text-main,#FAFAFA)] font-sans">Esc</kbd> or click anywhere to skip
      </div>
    </div>
  );
}
