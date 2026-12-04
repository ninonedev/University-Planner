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
  0: "bg-white/[0.03] border-white/[0.06]",
  1: "bg-indigo-500/20 border-indigo-400/25",
  2: "bg-indigo-500/45 border-indigo-400/40",
  3: "bg-emerald-500/45 border-emerald-400/40",
  4: "bg-emerald-400/75 border-emerald-300/60 shadow-[0_0_8px_rgba(52,211,153,0.3)]",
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
    <div className="apple-liquid-panel p-6 rounded-3xl shadow-xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            12-Week Consistency Matrix
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Scaled to your calibrated daily target ({calibration.dailyFocusMinutes}m / day)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-[11px] font-mono tabular-nums text-zinc-300 px-3 py-1 rounded-xl bg-white/[0.03] border border-white/10 min-w-[190px] text-right">
            {hovered ? (
              <span>
                {hovered.date} · {hovered.minutes}m · {hovered.blocks}{" "}
                {hovered.blocks === 1 ? "block" : "blocks"}
              </span>
            ) : (
              <span className="text-zinc-400">
                {activeDaysCount} / 84 active days
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-grid grid-flow-col gap-1.5 min-w-full justify-between">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1.5">
              {week.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHovered(cell)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(cell)}
                  aria-label={`${cell.date}: ${cell.minutes} minutes`}
                  className={`w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-[5px] border transition-transform duration-150 hover:scale-125 cursor-pointer ${TIER_CLASSES[cell.tier]}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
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
