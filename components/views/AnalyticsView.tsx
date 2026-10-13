import React from "react";

export interface AnalyticsData {
  courseBreakdown: {
    course: string;
    hours: string;
    minutes: number;
  }[];
  totalHours: string;
  totalBlocks: number;
  streakDays: number;
}

interface AnalyticsViewProps {
  analyticsData: AnalyticsData;
}

export default function AnalyticsView({ analyticsData }: AnalyticsViewProps) {
  return (
    <div className="space-y-6 w-full [contain:layout_paint]">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-main)]">Study Session & Focus Analytics</h1>
        <p className="text-xs text-[#888]">Visual tracking of focused study hours per course logged via Pomodoro.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
          <span className="text-xs text-[#888] uppercase font-mono">Total Study Time</span>
          <div className="text-2xl font-bold text-indigo-400 font-mono">{analyticsData.totalHours} hrs</div>
          <span className="text-[11px] text-[#666]">Across all recorded sessions</span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
          <span className="text-xs text-[#888] uppercase font-mono">Focus Blocks Completed</span>
          <div className="text-2xl font-bold text-emerald-400 font-mono">{analyticsData.totalBlocks} blocks</div>
          <span className="text-[11px] text-[#666]">25-minute Pomodoro sprints</span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
          <span className="text-xs text-[#888] uppercase font-mono">Study Consistency</span>
          <div className="text-2xl font-bold text-amber-400 font-mono">🔥 {analyticsData.streakDays} Days</div>
          <span className="text-[11px] text-[#666]">Active learning days logged</span>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4 shadow-sm">
        <h3 className="text-sm font-semibold text-[var(--text-main)]">Hours Dedicated Per Course</h3>
        {analyticsData.courseBreakdown.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#666]">
            No focus blocks logged yet. Select a course in the left sidebar and complete a 25m sprint!
          </div>
        ) : (
          <div className="space-y-3">
            {analyticsData.courseBreakdown.map((item) => (
              <div key={item.course} className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono font-bold text-purple-300">{item.course}</span>
                  <span className="font-mono text-[var(--text-main)]">
                    {item.hours} hrs ({item.minutes}m)
                  </span>
                </div>
                <div className="w-full bg-[var(--bg-card)] h-2 rounded-full overflow-hidden border border-[var(--border-color)]">
                  <div
                    className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        (item.minutes / Math.max(1, Number(analyticsData.totalHours) * 60)) * 100
                      )}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
