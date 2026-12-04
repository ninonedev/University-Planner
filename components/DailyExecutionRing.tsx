"use client";

import React from "react";
import {
  DailyExecutionSnapshot,
  StudyProfile,
  getInitials,
} from "@/lib/studyTelemetry";

interface DailyExecutionRingProps {
  snapshot: DailyExecutionSnapshot;
  profile: StudyProfile | null;
  onOpenAnalytics: () => void;
  onOpenProfile: () => void;
}

export default function DailyExecutionRing({
  snapshot,
  profile,
  onOpenAnalytics,
  onOpenProfile,
}: DailyExecutionRingProps) {
  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, snapshot.score));
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onOpenAnalytics}
        title={`Daily Target: ${clamped}% · Focus ${snapshot.focusMinutes}/${snapshot.focusTarget}m · Output ${snapshot.outputCount}/${snapshot.outputTarget}`}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition cursor-pointer backdrop-blur-md active:scale-95 ${
          snapshot.isComplete
            ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.22)]"
            : "bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-200"
        }`}
      >
        <svg className="w-[18px] h-[18px] -rotate-90 shrink-0" viewBox="0 0 18 18">
          <circle
            cx="9"
            cy="9"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="2.2"
          />
          <circle
            cx="9"
            cy="9"
            r={radius}
            fill="none"
            stroke={snapshot.isComplete ? "#34d399" : "#818cf8"}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="text-[11px] font-mono font-semibold tabular-nums">
          {clamped}%
        </span>
      </button>

      {profile && (
        <button
          type="button"
          onClick={onOpenProfile}
          title="Profile & Calibration Settings"
          className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition cursor-pointer backdrop-blur-md active:scale-95"
        >
          <div className="w-5 h-5 rounded-lg overflow-hidden bg-indigo-500/20 border border-white/15 flex items-center justify-center shrink-0">
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[9px] font-mono font-bold text-indigo-200">
                {getInitials(profile.name)}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-zinc-200 max-w-[96px] truncate hidden sm:inline">
            {profile.name}
          </span>
        </button>
      )}
    </div>
  );
}
