"use client";

import React, { useEffect, useRef, useState } from "react";
import {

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
  return <SafeAvatarImage src={avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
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
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && name.trim()) {
                        e.preventDefault();
                        goToStep(1);
                      }
                    }}
                    placeholder="Enter your name"
                    autoFocus
                    className="w-full apple-liquid-pill rounded-2xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-400/50"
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
                            step < maxStep
                          )
                        }
                        className={`option-stagger group relative px-3.5 py-3 rounded-2xl text-xs font-medium transition-all duration-150 cursor-pointer border active:scale-[0.97] ${
                          opt.sub ? "text-left" : "text-center font-mono tabular-nums"
                        } ${
                          isSelected
                            ? "apple-liquid-glass-active text-white border-indigo-400/60 shadow-[0_0_20px_rgba(99,102,241,0.22)] scale-[1.01]"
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
                          <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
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
            {step < maxStep ? (
              <button
                type="button"
                disabled={step === 0 && !name.trim()}
                onClick={() => goToStep(step + 1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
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
    </div>
  );
}
