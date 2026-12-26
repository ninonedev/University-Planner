"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Sliders,
  Trash2,
  UploadCloud,
  User,
  X,
} from "lucide-react";
import {
  CalibrationAnswers,
  DEFAULT_CALIBRATION,
  StudyProfile,
  compressAvatarFile,
  getInitials,
  saveStudyProfile,
} from "@/lib/studyTelemetry";

interface OnboardingProfileModalProps {
  mode: "onboarding" | "recalibrate";
  initialProfile?: StudyProfile | null;
  onComplete: (profile: StudyProfile) => void;
  onClose?: () => void;
  onRestoreBackup?: (file: File) => Promise<void> | void;
}

interface QuestionSpec<K extends keyof CalibrationAnswers = keyof CalibrationAnswers> {
  key: K;
  category: string;
  prompt: string;
  hint: string;
  columns: string;
  options: { value: CalibrationAnswers[K]; label: string; sub?: string }[];
}

const CALIBRATION_QUESTIONS: QuestionSpec[] = [
  {
    key: "dailyFocusMinutes",
    category: "Study Rhythm",
    prompt: "Target daily deep-work volume",
    hint: "Sets the 100% completion baseline for your Daily Execution Ring.",
    columns: "grid-cols-5",
    options: [
      { value: 25, label: "25m" },
      { value: 50, label: "50m" },
      { value: 75, label: "75m" },
      { value: 100, label: "100m" },
      { value: 120, label: "120m" },
    ],
  },
  {
    key: "focusBlockMinutes",
    category: "Study Rhythm",
    prompt: "Preferred focus block duration",
    hint: "Configures your default Pomodoro timer session length.",
    columns: "grid-cols-2 sm:grid-cols-4",
    options: [
      { value: 25, label: "25 min" },
      { value: 45, label: "45 min" },
      { value: 50, label: "50 min" },
      { value: 60, label: "60 min" },
    ],
  },
  {
    key: "breakMinutes",
    category: "Study Rhythm",
    prompt: "Recovery break between blocks",
    hint: "Sets the rest interval after completing a deep-work block.",
    columns: "grid-cols-3",
    options: [
      { value: 5, label: "5 min" },
      { value: 10, label: "10 min" },
      { value: 15, label: "15 min" },
    ],
  },
  {
    key: "weeklyStudyDays",
    category: "Study Rhythm",
    prompt: "Weekly study cadence",
    hint: "Calibrates your 12-week Consistency Matrix weekly pacing.",
    columns: "grid-cols-5",
    options: [
      { value: 3, label: "3d/wk" },
      { value: 4, label: "4d/wk" },
      { value: 5, label: "5d/wk" },
      { value: 6, label: "6d/wk" },
      { value: 7, label: "7d/wk" },
    ],
  },
  {
    key: "peakWindow",
    category: "Output & Workflow",
    prompt: "Peak cognitive window",
    hint: "Highlights your highest-energy block for demanding coursework.",
    columns: "grid-cols-2",
    options: [
      { value: "morning", label: "Morning", sub: "06:00 – 11:30" },
      { value: "midday", label: "Midday", sub: "11:30 – 16:30" },
      { value: "evening", label: "Evening", sub: "16:30 – 21:30" },
      { value: "late_night", label: "Late Night", sub: "21:30 – 02:00" },
    ],
  },
  {
    key: "dailyRecallCards",
    category: "Output & Workflow",
    prompt: "Daily active recall target",
    hint: "Daily flashcard review benchmark factored into your study telemetry.",
    columns: "grid-cols-2 sm:grid-cols-4",
    options: [
      { value: 0, label: "Off" },
      { value: 10, label: "10 cards" },
      { value: 20, label: "20 cards" },
      { value: 35, label: "35 cards" },
    ],
  },
  {
    key: "dailyOutputItems",
    category: "Output & Workflow",
    prompt: "Daily syllabus / priority task target",
    hint: "Number of completed exam topics or priority todos to close daily output (or Off to score 100% purely from focus/recall).",
    columns: "grid-cols-2 sm:grid-cols-4",
    options: [
      { value: 0, label: "Off" },
      { value: 1, label: "1 item" },
      { value: 2, label: "2 items" },
      { value: 3, label: "3 items" },
    ],
  },
  {
    key: "primaryWorkflow",
    category: "Output & Workflow",
    prompt: "Primary study workflow",
    hint: "Weights how your study actions contribute to readiness insights.",
    columns: "grid-cols-2",
    options: [
      { value: "deep_reading", label: "Deep Reading & Notes" },
      { value: "active_recall", label: "Active Recall & Decks" },
      { value: "problem_solving", label: "Problem Sets & Labs" },
      { value: "balanced", label: "Balanced Mix" },
    ],
  },
  {
    key: "examLeadDays",
    category: "Continuity & Pacing",
    prompt: "Exam readiness ramp-up window",
    hint: "How early upcoming exams activate readiness tracking before test day.",
    columns: "grid-cols-2 sm:grid-cols-4",
    options: [
      { value: 7, label: "7 days" },
      { value: 14, label: "14 days" },
      { value: 21, label: "21 days" },
      { value: 30, label: "30 days" },
    ],
  },
  {
    key: "reserveCadenceDays",
    category: "Continuity & Pacing",
    prompt: "Recovery Reserve cadence",
    hint: "Consecutive target days needed to bank 1 streak-protecting rest day (max 2).",
    columns: "grid-cols-3",
    options: [
      { value: 3, label: "1 per 3d" },
      { value: 4, label: "1 per 4d" },
      { value: 5, label: "1 per 5d" },
    ],
  },
  {
    key: "cutoffHour",
    category: "Continuity & Pacing",
    prompt: "End-of-day continuity cutoff",
    hint: "Evening threshold for wrapping up your daily execution target, or Off for zero evening reminders.",
    columns: "grid-cols-2 sm:grid-cols-4",
    options: [
      { value: 0, label: "Off" },
      { value: 17, label: "17:00" },
      { value: 19, label: "19:00" },
      { value: 21, label: "21:00" },
    ],
  },
  {
    key: "sessionChaining",
    category: "Continuity & Pacing",
    prompt: "Auto-suggest next exam topic when a focus block ends",
    hint: "Enables zero-friction session chaining inside the Focus Timer.",
    columns: "grid-cols-2",
    options: [
      { value: true, label: "Enabled", sub: "Auto-queue next exam topic" },
      { value: false, label: "Manual", sub: "Choose topic manually" },
    ],
  },
  {
    key: "timeFormat",
    category: "Display & Notes",
    prompt: "Preferred clock & time format",
    hint: "Used across timetables, focus logs, notifications, and note timestamps.",
    columns: "grid-cols-2",
    options: [
      { value: "24h", label: "24-hour (00:00 – 23:59)", sub: "e.g. 14:30, 19:00" },
      { value: "12h", label: "12-hour (AM / PM)", sub: "e.g. 2:30 PM, 7:00 PM" },
    ],
  },
  {
    key: "dateFormat",
    category: "Display & Notes",
    prompt: "Preferred date format",
    hint: "Controls how lecture dates, deadlines, and exam countdowns are displayed.",
    columns: "grid-cols-3",
    options: [
      { value: "dd.mm.yyyy", label: "DD.MM.YYYY", sub: "26.12.2026" },
      { value: "mm/dd/yyyy", label: "MM/DD/YYYY", sub: "12/26/2026" },
      { value: "yyyy-mm-dd", label: "YYYY-MM-DD", sub: "2026-12-26" },
    ],
  },
  {
    key: "defaultNoteLayout",
    category: "Display & Notes",
    prompt: "Default Lecture Notes workspace layout",
    hint: "Choose how a lecture page opens by default when switching to Notes.",
    columns: "grid-cols-3",
    options: [
      { value: "notes-only", label: "Notes Only", sub: "Full-width editor" },
      { value: "split", label: "Split View", sub: "Slides + Notes side by side" },
      { value: "book-only", label: "Slides Only", sub: "Full-width PDF viewer" },
    ],
  },
  {
    key: "weekStart",
    category: "Display & Notes",
    prompt: "First day of the week",
    hint: "Aligns your weekly timetable, calendar grid, and study cadence tracking.",
    columns: "grid-cols-2",
    options: [
      { value: "monday", label: "Monday", sub: "Standard EU / ISO week" },
      { value: "sunday", label: "Sunday", sub: "Traditional calendar week" },
    ],
  },
];

export default function OnboardingProfileModal({
  mode,
  initialProfile,
  onComplete,
  onClose,
  onRestoreBackup,
}: OnboardingProfileModalProps) {
  const minStep = mode === "recalibrate" ? 1 : 0;
  const maxStep = CALIBRATION_QUESTIONS.length; // {String(maxStep).padStart(2, "0")} (step 0 = profile, steps 1..12 = Q1..Q12)

  const [step, setStep] = useState<number>(minStep);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [name, setName] = useState<string>(initialProfile?.name || "");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(
    initialProfile?.avatarDataUrl || null
  );
  const [calibration, setCalibration] = useState<CalibrationAnswers>(
    initialProfile?.calibration || DEFAULT_CALIBRATION
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  const goToStep = (next: number) => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    const clamped = Math.max(minStep, Math.min(maxStep, next));
    setDirection(clamped >= step ? "forward" : "backward");
    setStep(clamped);
  };

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarDataUrl(compressed);
    } catch {
      setUploadError("Could not process image. Please select a PNG, JPG, or WebP file.");
    }
  };

  const handleFinish = (useDefaults = false) => {
    const finalName = name.trim() || initialProfile?.name || "Student";
    const now = Date.now();
    const profile: StudyProfile = {
      name: finalName,
      avatarDataUrl,
      calibration: useDefaults ? DEFAULT_CALIBRATION : calibration,
      createdAt: initialProfile?.createdAt || now,
      updatedAt: now,
    };
    saveStudyProfile(profile);
    onComplete(profile);
  };

  const selectAnswer = <K extends keyof CalibrationAnswers>(
    key: K,
    value: CalibrationAnswers[K],
    autoAdvance = true
  ) => {
    setCalibration((prev) => ({ ...prev, [key]: value }));
    if (autoAdvance && step < maxStep) {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
      advanceTimerRef.current = window.setTimeout(() => {
        setDirection("forward");
        setStep((s) => Math.min(maxStep, s + 1));
        advanceTimerRef.current = null;
      }, 190);
    }
  };

  const currentQuestion = step >= 1 ? CALIBRATION_QUESTIONS[step - 1] : null;
  const progressPercent =
    mode === "recalibrate"
      ? (step / maxStep) * 100
      : ((step + 1) / (maxStep + 1)) * 100;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150">
      <style>{`
        @keyframes stepSlideForward {
          from { opacity: 0; transform: translateX(18px) scale(0.99); }
          to { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes stepSlideBackward {
          from { opacity: 0; transform: translateX(-18px) scale(0.99); }
          to { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes optionPopIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .step-enter-forward {
          animation: stepSlideForward 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .step-enter-backward {
          animation: stepSlideBackward 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .option-stagger {
          animation: optionPopIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div
        style={{ width: "min(680px, calc(100vw - 32px))", maxWidth: "680px" }}
        className="apple-liquid-panel rounded-3xl max-h-[88vh] min-h-[380px] border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div style={{ padding: "22px 28px 18px 28px" }} className="px-7 sm:px-8 pt-7 pb-5 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="apple-liquid-glass p-2.5 rounded-2xl bg-white/[0.08] text-zinc-300 border border-white/[0.10] shrink-0">
              {step === 0 ? <User className="w-4 h-4" /> : <Sliders className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight truncate">
                  {step === 0
                    ? "Local Workspace Profile"
                    : currentQuestion?.category || "Telemetry Calibration"}
                </h2>
                {step >= 1 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums bg-white/[0.08] text-amber-300 border border-white/[0.10] shrink-0">
                    {String(step).padStart(2, "0")} / {maxStep}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate">
                  100% local on this device — zero accounts, zero cloud telemetry.
                </span>
              </p>
            </div>
          </div>

          {mode === "recalibrate" && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Smooth Progress Bar */}
        <div className="px-6 pt-3">
          <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.5)] transition-[width,transform,border-color,background-color,box-shadow,color,opacity] duration-200 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Animated Single-Step Body */}
        <div className="p-6 min-h-[250px] flex flex-col justify-center overflow-hidden">
          <div
            key={step}
            className={
              direction === "forward" ? "step-enter-forward" : "step-enter-backward"
            }
          >
            {step === 0 && (
              <div className="space-y-5">
                <div className="flex items-center gap-4 apple-liquid-glass p-4 rounded-2xl border border-white/10">
                  <div className="apple-liquid-glass relative w-16 h-16 rounded-2xl overflow-hidden bg-white/[0.08] border border-white/[0.08] flex items-center justify-center shrink-0">
                    {avatarDataUrl ? (
            <SafeAvatarImage src={avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-lg font-bold tabular-nums text-zinc-100">
                        {getInitials(name || "UP")}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="text-xs font-semibold text-white">Profile Photo (Optional)</div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 transition cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{avatarDataUrl ? "Change Photo" : "Choose Photo"}</span>
                      </button>
                      {avatarDataUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarDataUrl(null)}
                          className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {uploadError && <p className="text-[11px] text-rose-400">{uploadError}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-200 block">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && name.trim()) {
                        e.preventDefault();
                        goToStep(1);
                      }
                    }}
                    placeholder="Enter your name"
                    autoFocus
                    className="w-full apple-liquid-pill rounded-2xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/20"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Used locally in your workspace sidebar and telemetry summaries.
                  </p>
                </div>

                {mode === "onboarding" && onRestoreBackup && (
                  <div className="pt-3 border-t border-white/10">
                    <div className="apple-liquid-glass p-3.5 rounded-2xl border border-white/10 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">Switching PCs?</div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Restore your local profile, calibration, notes, and tasks from a saved .zip backup.
                        </p>
                      </div>
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept=".zip"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setIsRestoringBackup(true);
                          try {
                            await onRestoreBackup(f);
                          } finally {
                            setIsRestoringBackup(false);
                            e.target.value = "";
                          }
                        }}
                      />
                      <button
                        type="button"
                        disabled={isRestoringBackup}
                        onClick={() => backupInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition cursor-pointer shrink-0"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{isRestoringBackup ? "Restoring..." : "Restore from .zip"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentQuestion && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-white tracking-tight">
                    {currentQuestion.prompt}
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {currentQuestion.hint}
                  </p>
                </div>

                <div className={`grid ${currentQuestion.columns} gap-2.5`}>
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = calibration[currentQuestion.key] === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        style={{ animationDelay: `${idx * 35}ms` }}
                        onClick={() =>
                          selectAnswer(
                            currentQuestion.key,
                            opt.value as CalibrationAnswers[typeof currentQuestion.key],
                            false
                          )
                        }
                        className={`option-stagger group relative px-3.5 py-3 rounded-2xl text-xs font-medium transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer border active:scale-[0.97] ${
                          opt.sub ? "text-left" : "text-center tabular-nums"
                        } ${
                          isSelected
                            ? "apple-liquid-glass-active text-white border-white/[0.10] scale-[1.01]"
                            : "bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 border-white/10 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={opt.sub ? "font-semibold" : "w-full text-center"}>
                            {opt.label}
                          </span>
                          {opt.sub && isSelected && (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        {opt.sub && (
                          <div className="text-[10px] text-zinc-400 mt-0.5 tabular-nums">
                            {opt.sub}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-white/10 bg-black/20 flex items-center justify-between gap-3">
          <div>
            {step > minStep ? (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : mode === "onboarding" && step === 0 ? (
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => handleFinish(true)}
                className="text-xs text-zinc-400 hover:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
              >
                Skip calibration (use defaults)
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {step < maxStep ? (
              <button
                type="button"
                disabled={step === 0 && !name.trim()}
                onClick={() => goToStep(step + 1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.08] disabled:opacity-40 text-zinc-100 border border-white/[0.10] text-xs font-semibold transition cursor-pointer"
              >
                <span>{step === 0 ? "Start Calibration" : "Next"}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-semibold transition cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Calibration</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function SafeAvatarImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [safeSrc, setSafeSrc] = React.useState<string>("");

  React.useEffect(() => {
    let revokedUrl: string | null = null;
    const trimmed = (src || "").trim();
    const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([a-zA-Z0-9+/=]+)$/i.exec(trimmed);
    if (match) {
      try {
        const mime = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
        const binary = atob(match[2]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: `image/${mime}` });
        revokedUrl = URL.createObjectURL(blob);
        setSafeSrc(revokedUrl);
      } catch {
        setSafeSrc("");
      }
    } else if (/^https:\/\/[a-zA-Z0-9.-]+\/[a-zA-Z0-9/._-]*$/.test(trimmed)) {
      setSafeSrc(trimmed);
    } else {
      setSafeSrc("");
    }
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [src]);

  if (!safeSrc) return null;
  return <img src={safeSrc} alt={alt} className={className} />;
}
