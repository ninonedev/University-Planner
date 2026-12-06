"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Keyboard,
  Layers,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from "lucide-react";

export const TUTORIAL_STORAGE_KEY = "uni_planner_tutorial_completed";

interface TutorialStep {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: { label: string; detail: string }[];
  shortcut?: string;
  targetTab?: string;
  ctaLabel?: string;
  accent: string;
  icon: React.ReactNode;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "command-center",
    badge: "01 / 08 • Architecture",
    title: "Your Local-First Academic Command Center",
    subtitle: "Private, offline-capable, and organized by semester.",
    description:
      "UniPlanner stores every note, PDF, schedule, and study log directly on your Mac inside ~/Documents/UniPlanner—with zero cloud accounts or tracking.",
    highlights: [
      {
        label: "Multi-Semester Workspaces",
        detail: "Switch or create isolated workspaces from the top-left switcher.",
      },
      {
        label: "Subject Focus Filter",
        detail: "Filter notes, tasks, and decks to a single course with one click.",
      },
      {
        label: "Quick Command Search",
        detail: "Jump to any note, task, or tool instantly using Cmd/Ctrl + K.",
      },
    ],
    shortcut: "⌘K",
    accent: "from-indigo-500 to-blue-400",
    icon: <Compass className="w-5 h-5 text-indigo-300" />,
  },
  {
    id: "timetable",
    badge: "02 / 08 • Schedule",
    title: "Smart Timetable & .ics University Sync",
    subtitle: "Import your university calendar once—everything else connects.",
    description:
      "Upload your .ics feed (KUSSS, Moodle, or Apple/Google Calendar) to populate weekly lectures, labs, rooms, and instructors automatically.",
    highlights: [
      {
        label: "Automatic Course Detection",
        detail: "Course names extracted from your timetable automatically tag notes, timers, and shelves.",
      },
      {
        label: "One-Click Exam Extraction",
        detail: "Sync exam dates straight from your calendar into Exam Readiness.",
      },
      {
        label: "Live Daily Briefing",
        detail: "See your next lecture and room at a glance whenever you open the app.",
      },
    ],
    targetTab: "timetable",
    ctaLabel: "Open Timetable",
    accent: "from-sky-500 to-cyan-400",
    icon: <Calendar className="w-5 h-5 text-sky-300" />,
  },
  {
    id: "notes",
    badge: "03 / 08 • Knowledge Base",
    title: "Block-Based Notes & Slash Commands",
    subtitle: "Structured lecture notes saved natively as Markdown & JSON.",
    description:
      "Organize lectures inside color-coded folders and write cleanly with a distraction-free block editor supporting headings, checklists, tables, callouts, and code blocks.",
    highlights: [
      {
        label: "Slash Menu (/)",
        detail: "Type / inside any note to insert headings, bullet lists, quotes, or code blocks.",
      },
      {
        label: "Task & Exam Linking",
        detail: "Link lecture pages directly to upcoming assignments and exam topics.",
      },
      {
        label: "Automatic Version Snapshots",
        detail: "Every edit is debounced and backed up to your local vault.",
      },
    ],
    targetTab: "notes",
    ctaLabel: "Open Notes",
    accent: "from-violet-500 to-purple-400",
    icon: <FileText className="w-5 h-5 text-violet-300" />,
  },
  {
    id: "course-library",
    badge: "04 / 08 • Slides & PDFs",
    title: "Course Library & Slide-to-Note Reader",
    subtitle: "Keep all lecture slides grouped by course with exact page memory.",
    description:
      "Drop PDFs into subject shelves. UniPlanner remembers the exact slide you left off on per document and lets you extract slide content straight into your notes.",
    highlights: [
      {
        label: "Auto-Resume Slide Position",
        detail: "Reopen any deck right where you stopped reading—even across restarts.",
      },
      {
        label: "Fullscreen Distraction-Free Mode",
        detail: "Read slides full-bleed with smooth continuous zoom and keyboard navigation.",
      },
      {
        label: "Instant Slide Capture",
        detail: "Turn key slides into structured Markdown notes or flashcards.",
      },
    ],
    targetTab: "coursebooks",
    ctaLabel: "Open Course Library",
    accent: "from-amber-500 to-orange-400",
    icon: <BookOpen className="w-5 h-5 text-amber-300" />,
  },
  {
    id: "tasks-exams",
    badge: "05 / 08 • Execution",
    title: "Deadlines, Quick Todos & Exam Readiness",
    subtitle: "Break big exams into syllabus topics and track confidence.",
    description:
      "Manage coursework across List, Kanban Board, or Month views, while tracking exam countdowns, syllabus completion percentages, and target grades.",
    highlights: [
      {
        label: "Exam Topic Checklists",
        detail: "Add syllabus chapters per exam and rate your confidence from 1 to 5.",
      },
      {
        label: "Quick Todos & Priority Deadlines",
        detail: "Capture fast daily tasks alongside weighted course assignments.",
      },
      {
        label: "Grade Calculator",
        detail: "Model assignment weights and track progress toward your target grade.",
      },
    ],
    targetTab: "planner",
    ctaLabel: "Open Planner",
    accent: "from-emerald-500 to-teal-400",
    icon: <CheckSquare className="w-5 h-5 text-emerald-300" />,
  },
  {
    id: "focus-timer",
    badge: "06 / 08 • Deep Work",
    title: "Calibrated Focus Timer & Session Chaining",
    subtitle: "Timed study blocks tuned to your personal calibration.",
    description:
      "Run deep-work sessions tagged to any course. Completed blocks automatically log to your study telemetry and can auto-queue your next unfinished exam topic.",
    highlights: [
      {
        label: "Custom Focus & Break Intervals",
        detail: "Pre-configured from your onboarding calibration (adjustable anytime).",
      },
      {
        label: "Course-Tagged Time Logs",
        detail: "Every completed session updates your subject hours and daily ring.",
      },
      {
        label: "Zero-Friction Chaining",
        detail: "Automatically advances to your next priority syllabus topic after a block.",
      },
    ],
    accent: "from-rose-500 to-pink-400",
    icon: <Timer className="w-5 h-5 text-rose-300" />,
  },
  {
    id: "flashcards",
    badge: "07 / 08 • Active Recall",
    title: "Spaced-Repetition Flashcards",
    subtitle: "Build decks manually or generate cards from your notes and PDFs.",
    description:
      "Review cards with keyboard shortcuts (Space to flip, 1–4 to rate Again / Hard / Good / Easy) to hit your daily active recall target.",
    highlights: [
      {
        label: "1-Click Generation",
        detail: "Turn any lecture note or PDF chapter into a study deck in seconds.",
      },
      {
        label: "Fast Keyboard Review",
        detail: "Flip with Space/Enter and rate recall confidence with keys 1–4.",
      },
      {
        label: "Daily Recall Telemetry",
        detail: "Reviewed cards automatically count toward your Daily Execution Ring.",
      },
    ],
    targetTab: "flashcards",
    ctaLabel: "Open Flashcards",
    accent: "from-fuchsia-500 to-indigo-400",
    icon: <Layers className="w-5 h-5 text-fuchsia-300" />,
  },
  {
    id: "analytics-backups",
    badge: "08 / 08 • Telemetry & Safety",
    title: "Study Analytics & Automated .zip Backups",
    subtitle: "Track consistency without burnout—and keep your vault portable.",
    description:
      "Monitor your Daily Execution Ring, 12-week Consistency Matrix, and banked Recovery Reserve rest days, while UniPlanner creates automatic weekly .zip snapshots.",
    highlights: [
      {
        label: "Recovery Reserve Streaks",
        detail: "Bank streak-protecting rest days by hitting consecutive study targets.",
      },
      {
        label: "Weekly Automatic Backups",
        detail: "Silent .zip backups are saved to ~/Documents/UniPlanner/backups.",
      },
      {
        label: "Portable Full Export / Import",
        detail: "Move your entire workspace between devices anytime in Settings.",
      },
    ],
    targetTab: "analytics",
    ctaLabel: "Open Analytics",
    accent: "from-emerald-400 to-cyan-400",
    icon: <BarChart3 className="w-5 h-5 text-emerald-300" />,
  },
];

interface AppTutorialModalProps {
  isOpen: boolean;
  onClose: (navigateToTab?: string) => void;
}

export default function AppTutorialModal({ isOpen, onClose }: AppTutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIndex((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const step = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;
  const progressPct = ((stepIndex + 1) / TUTORIAL_STEPS.length) * 100;

  const finishTutorial = (tab?: string) => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
      localStorage.setItem("uni_planner_initialized", "true");
    } catch {}
    onClose(tab);
  };

  return (
    <div className="fixed inset-0 z-[1050] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="apple-liquid-panel rounded-3xl w-full max-w-2xl border border-white/15 shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-white/[0.06] border border-white/15 shrink-0">
              {step.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-300">
                  {step.badge}
                </span>
                {step.shortcut && (
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-300">
                    Shortcut: {step.shortcut}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-white tracking-tight mt-0.5 truncate">
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => finishTutorial()}
            title="Skip walkthrough (Esc)"
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Strip */}
        <div className="px-6 pt-3">
          <div className="w-full h-1 rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${step.accent} transition-all duration-300 ease-out`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2.5">
            {TUTORIAL_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                title={s.title}
                className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? "bg-white scale-y-125"
                    : idx < stepIndex
                    ? "bg-indigo-400/60"
                    : "bg-white/10 hover:bg-white/25"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Content Body */}
        <div key={step.id} className="p-6 space-y-4 animate-in fade-in duration-200">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-indigo-300">{step.subtitle}</p>
            <p className="text-sm text-zinc-300 leading-relaxed">{step.description}</p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-1">
            {step.highlights.map((item) => (
              <div
                key={item.label}
                className="apple-liquid-glass p-3.5 rounded-2xl border border-white/10 flex items-start gap-3"
              >
                <div className="w-5 h-5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{item.label}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                    {item.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-white/10 bg-black/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="hidden sm:inline-flex items-center gap-1 font-mono">
              <Keyboard className="w-3.5 h-3.5 text-zinc-500" />
              <span>← / → to navigate</span>
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400/90">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Clean workspace ready</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
            )}

            {step.targetTab && !isLast && (
              <button
                type="button"
                onClick={() => finishTutorial(step.targetTab)}
                className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-zinc-300 transition cursor-pointer"
              >
                {step.ctaLabel || "Jump There"}
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1))}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/40 text-xs font-semibold text-indigo-100 transition cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finishTutorial("timetable")}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/45 text-xs font-semibold text-emerald-100 transition cursor-pointer shadow-lg shadow-emerald-500/10"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Start Using UniPlanner</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
