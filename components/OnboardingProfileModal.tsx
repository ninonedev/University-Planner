"use client";

import React, { useRef, useState } from "react";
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

export default function OnboardingProfileModal({
  mode,
  initialProfile,
  onComplete,
  onClose,
  onRestoreBackup,
}: OnboardingProfileModalProps) {
  const [step, setStep] = useState<number>(mode === "recalibrate" ? 1 : 0);
  const [name, setName] = useState<string>(initialProfile?.name || "");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(
    initialProfile?.avatarDataUrl || null
  );
  const [calibration, setCalibration] = useState<CalibrationAnswers>(
    initialProfile?.calibration || DEFAULT_CALIBRATION
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);

  const totalSteps = 4; // 0: Identity, 1: Rhythm (Q1-Q4), 2: Output (Q5-Q8), 3: Continuity (Q9-Q12)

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

  const optionBtn = (active: boolean) =>
    `px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer border text-left ${
      active
        ? "apple-liquid-glass-active text-white border-indigo-400/50 shadow-md"
        : "bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 border-white/10"
    }`;

  return (
    <div className="fixed inset-0 z-[1000] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="apple-liquid-panel rounded-3xl w-full max-w-xl border border-white/10 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              {step === 0 ? <User className="w-4 h-4" /> : <Sliders className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                {step === 0
                  ? "Local Workspace Profile"
                  : step === 1
                  ? "Study Rhythm Calibration (1 / 3)"
                  : step === 2
                  ? "Output & Workflow Calibration (2 / 3)"
                  : "Continuity & Exam Pacing (3 / 3)"}
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>100% local on this device — zero accounts, zero cloud telemetry.</span>
              </p>
            </div>
          </div>
          {mode === "recalibrate" && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="px-6 pt-3">
          <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[68vh] overflow-y-auto">
          {step === 0 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4 apple-liquid-glass p-4 rounded-2xl border border-white/10">
                <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-indigo-500/15 border border-white/15 flex items-center justify-center shrink-0">
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg font-bold font-mono text-indigo-200">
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
                  placeholder="Enter your name"
                  autoFocus
                  className="w-full apple-liquid-pill rounded-2xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-400/50"
                />
                <p className="text-[11px] text-zinc-400">
                  Used locally in your workspace header and telemetry summaries. No email or password required.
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

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  1. Target daily deep-work volume
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[25, 50, 75, 100, 120].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, dailyFocusMinutes: m }))}
                      className={`${optionBtn(calibration.dailyFocusMinutes === m)} font-mono tabular-nums text-center`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  2. Preferred focus block duration
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[25, 45, 50, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, focusBlockMinutes: m }))}
                      className={`${optionBtn(calibration.focusBlockMinutes === m)} font-mono tabular-nums text-center`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  3. Recovery break between blocks
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, breakMinutes: m }))}
                      className={`${optionBtn(calibration.breakMinutes === m)} font-mono tabular-nums text-center`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  4. Weekly study cadence
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[3, 4, 5, 6, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, weeklyStudyDays: d }))}
                      className={`${optionBtn(calibration.weeklyStudyDays === d)} font-mono tabular-nums text-center`}
                    >
                      {d}d/wk
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  5. Peak cognitive window
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ["morning", "Morning"],
                      ["midday", "Midday"],
                      ["evening", "Evening"],
                      ["late_night", "Late Night"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, peakWindow: val }))}
                      className={`${optionBtn(calibration.peakWindow === val)} text-center`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  6. Daily active recall target (flashcards)
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 10, 20, 35].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, dailyRecallCards: n }))}
                      className={`${optionBtn(calibration.dailyRecallCards === n)} font-mono tabular-nums text-center`}
                    >
                      {n === 0 ? "Off" : `${n} cards`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  7. Daily syllabus / priority task target
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, dailyOutputItems: n }))}
                      className={`${optionBtn(calibration.dailyOutputItems === n)} font-mono tabular-nums text-center`}
                    >
                      {n} {n === 1 ? "item" : "items"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  8. Primary study workflow
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["deep_reading", "Deep Reading & Notes"],
                      ["active_recall", "Active Recall & Decks"],
                      ["problem_solving", "Problem Sets & Labs"],
                      ["balanced", "Balanced Mix"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, primaryWorkflow: val }))}
                      className={optionBtn(calibration.primaryWorkflow === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  9. Exam readiness ramp-up window
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[7, 14, 21, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, examLeadDays: d }))}
                      className={`${optionBtn(calibration.examLeadDays === d)} font-mono tabular-nums text-center`}
                    >
                      {d} days
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  10. Recovery Reserve cadence (max 2 banked days)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 4, 5].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, reserveCadenceDays: d }))}
                      className={`${optionBtn(calibration.reserveCadenceDays === d)} font-mono tabular-nums text-center`}
                    >
                      1 per {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  11. End-of-day continuity reminder cutoff
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[17, 19, 21].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setCalibration((c) => ({ ...c, cutoffHour: h }))}
                      className={`${optionBtn(calibration.cutoffHour === h)} font-mono tabular-nums text-center`}
                    >
                      {h}:00
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-200 mb-2">
                  12. Auto-suggest next exam topic when a focus block ends
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCalibration((c) => ({ ...c, sessionChaining: true }))}
                    className={optionBtn(calibration.sessionChaining)}
                  >
                    Enabled (Session Chaining)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalibration((c) => ({ ...c, sessionChaining: false }))}
                    className={optionBtn(!calibration.sessionChaining)}
                  >
                    Manual Selection
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-white/10 bg-black/20 flex items-center justify-between gap-3">
          <div>
            {step > (mode === "recalibrate" ? 1 : 0) ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 transition cursor-pointer"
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
            {step < totalSteps - 1 ? (
              <button
                type="button"
                disabled={step === 0 && !name.trim()}
                onClick={() => setStep((s) => s + 1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
              >
                <span>Continue</span>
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
    </div>
  );
}
