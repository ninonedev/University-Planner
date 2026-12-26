"use client";

import React, { useMemo, useState } from "react";
import { Activity } from "lucide-react";
import {
  CalibrationAnswers,
  ConsistencyCell,
  TelemetrySessionLike,
  buildConsistencyMatrix,
} from "@/lib/studyTelemetry";

interface ConsistencyMatrixProps {
  studySessions: TelemetrySessionLike[];
  calibration: CalibrationAnswers;
}

const TIER_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-white/[0.03] border-white/[0.05]",
  1: "bg-sky-500/20 border-sky-400/20",
  2: "bg-sky-500/40 border-sky-400/35",
  3: "bg-emerald-500/45 border-emerald-400/35",
  4: "bg-emerald-400/80 border-emerald-300/60 shadow-[0_0_8px_rgba(52,211,153,0.28)]",
};

export default function ConsistencyMatrix({
  studySessions,
  calibration,
}: ConsistencyMatrixProps) {
  const [hovered, setHovered] = useState<ConsistencyCell | null>(null);

  const cells = useMemo(
    () => buildConsistencyMatrix(studySessions, calibration, 12),
    [studySessions, calibration]
  );

  const weeks = useMemo(() => {
    const cols: ConsistencyCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      cols.push(cells.slice(i, i + 7));
    }
    return cols;
  }, [cells]);

  const activeDaysCount = useMemo(
    () => cells.filter((c) => c.minutes > 0).length,
    [cells]
  );

  return (
    <div className="apple-liquid-panel p-4 rounded-2xl space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            12-Week Consistency
          </h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Scaled to your daily target ({calibration.dailyFocusMinutes}m / day)
          </p>
        </div>

        <div className="text-[11px] tabular-nums text-zinc-300 px-2.5 py-1 rounded-lg apple-liquid-glass whitespace-nowrap">
          {hovered ? (
            <span>
              {hovered.date} · {hovered.minutes}m · {hovered.blocks}{" "}
              {hovered.blocks === 1 ? "block" : "blocks"}
            </span>
          ) : (
            <span className="text-zinc-400">{activeDaysCount} / 84 active days</span>
          )}
        </div>
      </div>

      <div className="flex justify-center overflow-x-auto p-1.5">
        <div className="grid grid-cols-12 gap-1.5 w-full max-w-[360px]">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1.5">
              {week.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHovered(cell)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(cell)}
                  onBlur={() => setHovered(null)}
                  aria-label={`${cell.date}: ${cell.minutes} minutes`}
                  className={`w-full aspect-square rounded-[5px] border transition-transform duration-150 hover:scale-115 cursor-pointer ${TIER_CLASSES[cell.tier]}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] tabular-nums text-zinc-500 pt-0.5">
        <span>12 weeks ago</span>
        <div className="flex items-center gap-1.5">
          <span>Low</span>
          {([0, 1, 2, 3, 4] as const).map((tier) => (
            <span
              key={tier}
              className={`w-2.5 h-2.5 rounded-[3px] border ${TIER_CLASSES[tier]}`}
            />
          ))}
          <span>Target+</span>
        </div>
        <span>Today</span>
      </div>
    </div>
  );
}
