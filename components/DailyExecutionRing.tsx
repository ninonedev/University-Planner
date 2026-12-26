"use client";

import React, { useEffect, useState } from "react";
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
  collapsed?: boolean;
}

export default function DailyExecutionRing({
  snapshot,
  profile,
  onOpenAnalytics,
  onOpenProfile,
  collapsed = false,
}: DailyExecutionRingProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const effectiveScore = mounted ? snapshot.score : 0;
  const effectiveFocus = mounted ? snapshot.focusMinutes : 0;
  const effectiveOutput = mounted ? snapshot.outputCount : 0;
  const effectiveComplete = mounted ? snapshot.isComplete : false;
  const clamped = Math.max(0, Math.min(100, effectiveScore));
  const dashOffset = circumference - (clamped / 100) * circumference;

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1.5 mb-1.5">
        {profile && (
          <button
            type="button"
            onClick={onOpenProfile}
            title={`${profile.name} · Profile & Calibration`}
            className="apple-liquid-pill w-8 h-8 rounded-xl overflow-hidden bg-white/[0.08] -white/[0.08] flex items-center justify-center hover:-white/30 transition cursor-pointer"
          >
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-[10px] tabular-nums font-bold text-zinc-100">
                {getInitials(profile.name)}
              </span>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAnalytics}
          title={`Daily Target: ${clamped}%`}
          className="p-1.5 rounded-xl apple-liquid-pill transition cursor-pointer"
        >
          <svg className="w-[18px] h-[18px] -rotate-90" viewBox="0 0 18 18">
            <circle cx="9" cy="9" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.2" />
            <circle
              cx="9"
              cy="9"
              r={radius}
              fill="none"
              stroke={effectiveComplete ? "#34d399" : "#818cf8"}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 duration-500"
            />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-1.5 w-full mb-1.5">
      {profile ? (
        <button
          type="button"
          onClick={onOpenProfile}
          title="Profile & Calibration Settings"
          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 rounded-xl apple-liquid-pill transition cursor-pointer active:scale-[0.98]"
        >
          <div className="w-6 h-6 rounded-lg overflow-hidden bg-white/[0.08] border border-white/[0.08] flex items-center justify-center shrink-0">
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[10px] tabular-nums font-bold text-zinc-100">
                {getInitials(profile.name)}
              </span>
            )}
          </div>
          <span className="text-xs font-medium text-zinc-200 truncate">
            {profile.name}
          </span>
        </button>
      ) : (
        <div className="flex-1" />
      )}

      <button
        type="button"
        onClick={onOpenAnalytics}
        title={`Daily Target: ${clamped}% · Focus ${effectiveFocus}/${snapshot.focusTarget}m · Output ${effectiveOutput}/${snapshot.outputTarget}`}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl  transition cursor-pointer shrink-0 active:scale-95 ${
          effectiveComplete
            ? "bg-white/[0.06] -white/[0.08] text-zinc-200 shadow-[0_0_12px_rgba(52,211,153,0.2)]"
            : "bg-white/[0.04] hover:bg-white/[0.08]  text-zinc-200"
        }`}
      >
        <svg className="w-[16px] h-[16px] -rotate-90 shrink-0" viewBox="0 0 18 18">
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
            stroke={effectiveComplete ? "#34d399" : "#818cf8"}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 duration-500"
          />
        </svg>
        <span className="text-[11px] font-semibold tabular-nums">
          {clamped}%
        </span>
      </button>
    </div>
  );
}
