const fs = require("fs");

// 1. Create components/DailyExecutionRing.tsx
const ringComponent = `"use client";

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
        title={\`Daily Target: \${clamped}% · Focus \${snapshot.focusMinutes}/\${snapshot.focusTarget}m · Output \${snapshot.outputCount}/\${snapshot.outputTarget}\`}
        className={\`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition cursor-pointer backdrop-blur-md active:scale-95 \${
          snapshot.isComplete
            ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.22)]"
            : "bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-200"
        }\`}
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
`;

fs.writeFileSync("components/DailyExecutionRing.tsx", ringComponent, "utf8");
console.log("1/4 Created components/DailyExecutionRing.tsx");

// 2. Create components/ProfileCalibrationPanel.tsx
const profilePanel = `"use client";

import React, { useRef, useState } from "react";
import { Camera, Check, Lock, RotateCcw, Sliders, Trash2 } from "lucide-react";
import {
  CalibrationAnswers,
  DEFAULT_CALIBRATION,
  StudyProfile,
  compressAvatarFile,
  getInitials,
  saveStudyProfile,
} from "@/lib/studyTelemetry";

interface ProfileCalibrationPanelProps {
  profile: StudyProfile | null;
  onSaveProfile: (profile: StudyProfile) => void;
  onOpenWizard: () => void;
}

export default function ProfileCalibrationPanel({
  profile,
  onSaveProfile,
  onOpenWizard,
}: ProfileCalibrationPanelProps) {
  const [name, setName] = useState(profile?.name || "");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(
    profile?.avatarDataUrl || null
  );
  const [cal, setCal] = useState<CalibrationAnswers>(
    profile?.calibration || DEFAULT_CALIBRATION
  );
  const [savedToast, setSavedToast] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarDataUrl(compressed);
    } catch {
      setUploadError("Unsupported image format. Use PNG, JPG, or WebP.");
    }
  };

  const handleSave = () => {
    const now = Date.now();
    const updated: StudyProfile = {
      name: name.trim() || "Student",
      avatarDataUrl,
      calibration: cal,
      createdAt: profile?.createdAt || now,
      updatedAt: now,
    };
    saveStudyProfile(updated);
    onSaveProfile(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const weeklyHours = ((cal.dailyFocusMinutes * cal.weeklyStudyDays) / 60).toFixed(1);

  const pillBtn = (active: boolean) =>
    \`px-2.5 py-1.5 rounded-xl text-[11px] font-mono tabular-nums transition cursor-pointer border \${
      active
        ? "apple-liquid-glass-active text-white border-indigo-400/50 shadow-sm"
        : "bg-white/[0.03] hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-200 border-white/10"
    }\`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white tracking-tight">
            Profile &amp; Study Calibration
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>Stored 100% locally on this device and included in .zip backups.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWizard}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-200 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-indigo-400" />
          <span>Re-run 12-Question Wizard</span>
        </button>
      </div>

      {/* Local Identity Card */}
      <div className="apple-liquid-glass p-4 rounded-2xl border border-white/10 flex flex-wrap items-center gap-4">
        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-indigo-500/15 border border-white/15 flex items-center justify-center shrink-0">
          {avatarDataUrl ? (
            <img src={avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <span className="text-base font-bold font-mono text-indigo-200">
              {getInitials(name || "UP")}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-[200px] space-y-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display Name"
            className="w-full apple-liquid-pill rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-indigo-400/50"
          />
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-zinc-200 transition cursor-pointer"
            >
              <Camera className="w-3 h-3" />
              <span>{avatarDataUrl ? "Replace Photo" : "Upload Photo"}</span>
            </button>
            {avatarDataUrl && (
              <button
                type="button"
                onClick={() => setAvatarDataUrl(null)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Remove</span>
              </button>
            )}
          </div>
          {uploadError && <p className="text-[11px] text-rose-400">{uploadError}</p>}
        </div>

        <div className="px-3.5 py-2.5 rounded-2xl bg-black/30 border border-white/10 text-right shrink-0">
          <div className="text-[10px] uppercase tracking-wider font-mono text-zinc-400">
            Weekly Target
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-300">
            {weeklyHours}h
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            {cal.dailyFocusMinutes}m × {cal.weeklyStudyDays}d
          </div>
        </div>
      </div>

      {/* Algorithm Calibration Controls */}
      <div className="apple-liquid-glass p-4 rounded-2xl border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Sliders className="w-3.5 h-3.5 text-indigo-400" />
          <span>Telemetry &amp; Target Parameters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Daily Focus Volume</div>
            <div className="flex flex-wrap gap-1.5">
              {[25, 50, 75, 100, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, dailyFocusMinutes: m }))}
                  className={pillBtn(cal.dailyFocusMinutes === m)}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Focus Block / Break</div>
            <div className="flex flex-wrap gap-1.5">
              {[25, 45, 50, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, focusBlockMinutes: m }))}
                  className={pillBtn(cal.focusBlockMinutes === m)}
                >
                  {m}m
                </button>
              ))}
              <span className="text-zinc-600 self-center">/</span>
              {[5, 10, 15].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, breakMinutes: b }))}
                  className={pillBtn(cal.breakMinutes === b)}
                >
                  {b}m
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Daily Active Recall &amp; Output</div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 10, 20, 35].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, dailyRecallCards: n }))}
                  className={pillBtn(cal.dailyRecallCards === n)}
                >
                  {n === 0 ? "Off" : \`\${n}c\`}
                </button>
              ))}
              <span className="text-zinc-600 self-center">·</span>
              {[1, 2, 3].map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, dailyOutputItems: o }))}
                  className={pillBtn(cal.dailyOutputItems === o)}
                >
                  {o} item{o > 1 ? "s" : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Recovery Reserve &amp; Cutoff</div>
            <div className="flex flex-wrap gap-1.5">
              {[3, 4, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, reserveCadenceDays: r }))}
                  className={pillBtn(cal.reserveCadenceDays === r)}
                >
                  1/{r}d
                </button>
              ))}
              <span className="text-zinc-600 self-center">·</span>
              {[17, 19, 21].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setCal((c) => ({ ...c, cutoffHour: h }))}
                  className={pillBtn(cal.cutoffHour === h)}
                >
                  {h}:00
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-zinc-200">Zero-Friction Session Chaining</div>
            <div className="text-[11px] text-zinc-400">
              Suggest the next uncompleted exam topic when a focus block finishes.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCal((c) => ({ ...c, sessionChaining: !c.sessionChaining }))}
            className={pillBtn(cal.sessionChaining)}
          >
            {cal.sessionChaining ? "Enabled" : "Disabled"}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        {savedToast && (
          <span className="text-xs font-mono text-emerald-300 flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            Calibration saved
          </span>
        )}
        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Profile &amp; Targets</span>
        </button>
      </div>
    </div>
  );
}
`;

fs.writeFileSync("components/ProfileCalibrationPanel.tsx", profilePanel, "utf8");
console.log("2/4 Created components/ProfileCalibrationPanel.tsx");

// 3. Upgrade components/PomodoroEngine.tsx with calibration sync & Session Chaining banner
const pomoPath = "components/PomodoroEngine.tsx";
let pomo = fs.readFileSync(pomoPath, "utf8");

if (!pomo.includes("CalibrationAnswers")) {
  pomo = pomo.replace(
    'import type { StudySessionLog } from "@/lib/storage";',
    `import type { StudySessionLog } from "@/lib/storage";
import type { CalibrationAnswers } from "@/lib/studyTelemetry";`
  );
}

if (!pomo.includes("calibration?: CalibrationAnswers;")) {
  pomo = pomo.replace(
    "  triggerInAppNotification: (",
    `  calibration?: CalibrationAnswers;
  nextExamTopic?: { course: string; examTitle: string; topicTitle: string } | null;
  triggerInAppNotification: (`
  );
  pomo = pomo.replace(
    "  triggerInAppNotification,\n}: PomodoroEngineProps) {",
    `  calibration,
  nextExamTopic = null,
  triggerInAppNotification,
}: PomodoroEngineProps) {`
  );
}

if (!pomo.includes("chainPrompt")) {
  pomo = pomo.replace(
    "  const [breakMins, setBreakMins] = useState<number>(5);",
    `  const [breakMins, setBreakMins] = useState<number>(5);
  const [chainPrompt, setChainPrompt] = useState<{ course: string; examTitle: string; topicTitle: string } | null>(null);

  useEffect(() => {
    if (!calibration || timerRunning) return;
    setFocusMins(calibration.focusBlockMinutes);
    setBreakMins(calibration.breakMinutes);
    if (timerMode === "focus") {
      setTimerSeconds(calibration.focusBlockMinutes * 60);
    } else {
      setTimerSeconds(calibration.breakMinutes * 60);
    }
  }, [calibration?.focusBlockMinutes, calibration?.breakMinutes]);`
  );

  pomo = pomo.replace(
    '          setTimerMode("break");\n          setTimerSeconds(breakMins * 60);\n          savePomodoroState(false, breakMins * 60, "break", timerCourse);',
    `          if (calibration?.sessionChaining && nextExamTopic) {
            setChainPrompt(nextExamTopic);
          }
          setTimerMode("break");
          setTimerSeconds(breakMins * 60);
          savePomodoroState(false, breakMins * 60, "break", timerCourse);`
  );

  pomo = pomo.replace(
    "  return (\n    <>\n      {activeTab === \"pomodoro\" && (",
    `  return (
    <>
      {chainPrompt && (
        <div className="fixed bottom-6 right-6 z-[950] max-w-sm apple-liquid-panel rounded-2xl p-4 border border-white/15 shadow-2xl space-y-3 animate-in fade-in duration-150">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                Session Continuity
              </div>
              <div className="text-xs font-semibold text-white mt-0.5">
                {chainPrompt.examTitle}
              </div>
              <div className="text-[11px] text-zinc-400 truncate max-w-[260px]">
                Next: {chainPrompt.topicTitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChainPrompt(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetCourse = courses.includes(chainPrompt.course) ? chainPrompt.course : timerCourse;
              setTimerCourse(targetCourse);
              setTimerMode("focus");
              setTimerSeconds(focusMins * 60);
              timerTargetEndRef.current = Date.now() + focusMins * 60 * 1000;
              setTimerRunning(true);
              setChainPrompt(null);
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="truncate">
              Continue · {chainPrompt.topicTitle} ({focusMins}m)
            </span>
          </button>
        </div>
      )}

      {activeTab === "pomodoro" && (`
  );
}

fs.writeFileSync(pomoPath, pomo, "utf8");
console.log("3/4 Upgraded components/PomodoroEngine.tsx with calibration sync & Session Chaining");

// 4. Wire Phase 3 into app/page.tsx
const pagePath = "app/page.tsx";
let page = fs.readFileSync(pagePath, "utf8");

// 4a. Imports
if (!page.includes("DailyExecutionRing")) {
  page = page.replace(
    'import { StudyProfile, loadStudyProfile } from "@/lib/studyTelemetry";',
    `import DailyExecutionRing from "@/components/DailyExecutionRing";
import ProfileCalibrationPanel from "@/components/ProfileCalibrationPanel";
import {
  DEFAULT_CALIBRATION,
  StudyProfile,
  computeDailyExecution,
  loadStudyProfile,
  toLocalDateKey,
} from "@/lib/studyTelemetry";`
  );
}

// 4b. Add "profile" to settingsTab union
if (!page.includes('"profile" | "overview"')) {
  page = page.replace(
    'useState<"overview" | "editor" | "schedule" | "notifications" | "ai" | "data" | "shortcuts" | "trash" | "about">("overview")',
    'useState<"profile" | "overview" | "editor" | "schedule" | "notifications" | "ai" | "data" | "shortcuts" | "trash" | "about">("overview")'
  );
}

// 4c. Add dailyExecutionSnapshot and nextExamTopic memos right above <PomodoroEngine or after analyticsData
if (!page.includes("const dailyExecutionSnapshot = useMemo(")) {
  const streakAnchor = "  const currentWeekDays = useMemo(() => {";
  if (!page.includes(streakAnchor)) {
    throw new Error("Could not find currentWeekDays anchor in app/page.tsx");
  }
  const memos = `  const dailyExecutionSnapshot = useMemo(() => {
    const cal = studyProfile?.calibration || DEFAULT_CALIBRATION;
    const todayKey = toLocalDateKey(new Date());
    const todayFocusMins = studySessions
      .filter((s) => s.date === todayKey)
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const completedTodos = quickTodos.filter((t) => t.completed).length;
    const completedTopics = examReadiness.reduce(
      (acc, ex) => acc + (ex.topics || []).filter((tp) => tp.completed).length,
      0
    );
    return computeDailyExecution(todayFocusMins, 0, completedTodos + completedTopics, cal);
  }, [studySessions, quickTodos, examReadiness, studyProfile]);

  const nextExamTopic = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    const upcoming = [...examReadiness]
      .filter((e) => e.examDate >= todayKey)
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
    for (const ex of upcoming) {
      const next = (ex.topics || []).find((t) => !t.completed);
      if (next) {
        return {
          course: ex.courseCode || ex.title,
          examTitle: ex.title,
          topicTitle: next.name,
        };
      }
    }
    return null;
  }, [examReadiness]);

${streakAnchor}`;
  page = page.replace(streakAnchor, memos);
}

// 4d. Pass calibration and nextExamTopic to PomodoroEngine
if (!page.includes("nextExamTopic={nextExamTopic}")) {
  page = page.replace(
    "          triggerInAppNotification={triggerInAppNotification}\n        />",
    `          calibration={studyProfile?.calibration || DEFAULT_CALIBRATION}
          nextExamTopic={nextExamTopic}
          triggerInAppNotification={triggerInAppNotification}
        />`
  );
}

// 4e. Mount DailyExecutionRing in the top header bar right before closing </header>
if (!page.includes("<DailyExecutionRing")) {
  const headerCloseRegex = /([ \t]*)<\/header>/;
  const match = page.match(headerCloseRegex);
  if (!match) {
    throw new Error("Could not find </header> in app/page.tsx");
  }
  const indent = match[1];
  page = page.replace(
    headerCloseRegex,
    `${indent}  <DailyExecutionRing
${indent}    snapshot={dailyExecutionSnapshot}
${indent}    profile={studyProfile}
${indent}    onOpenAnalytics={() => setActiveTab("analytics")}
${indent}    onOpenProfile={() => {
${indent}      setSettingsTab("profile");
${indent}      setIsSettingsOpen(true);
${indent}    }}
${indent}  />
${match[0]}`
  );
}

// 4f. Add Profile & Calibration tab button to Settings sidebar
if (!page.includes('setSettingsTab("profile")')) {
  const overviewBtnAnchor = `                <button
                  onClick={() => setSettingsTab("overview")}`;
  if (!page.includes(overviewBtnAnchor)) {
    throw new Error("Could not find Overview settings button in app/page.tsx");
  }
  const profileBtn = `                <button
                  onClick={() => setSettingsTab("profile")}
                  className={\`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer text-left \${
                    settingsTab === "profile"
                      ? "apple-liquid-glass-active text-white font-semibold shadow-md"
                      : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                  }\`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Profile &amp; Calibration
                </button>
${overviewBtnAnchor}`;
  page = page.replace(overviewBtnAnchor, profileBtn);

  // Ensure SlidersHorizontal is imported from lucide-react
  if (!page.includes("SlidersHorizontal")) {
    page = page.replace(
      "  Compass,",
      "  Compass,\n  SlidersHorizontal,"
    );
  }
}

// 4g. Render ProfileCalibrationPanel when settingsTab === "profile"
if (!page.includes("<ProfileCalibrationPanel")) {
  const overviewPanelAnchor = '{settingsTab === "overview" && (';
  if (!page.includes(overviewPanelAnchor)) {
    throw new Error('Could not find {settingsTab === "overview" && ( in app/page.tsx');
  }
  page = page.replace(
    overviewPanelAnchor,
    `{settingsTab === "profile" && (
                  <ProfileCalibrationPanel
                    profile={studyProfile}
                    onSaveProfile={(updated) => setStudyProfile(updated)}
                    onOpenWizard={() => {
                      setOnboardingMode("recalibrate");
                      setIsOnboardingOpen(true);
                    }}
                  />
                )}

                ${overviewPanelAnchor}`
  );
}

fs.writeFileSync(pagePath, page, "utf8");
console.log("4/4 Wired DailyExecutionRing, Session Chaining, and Profile & Calibration Settings tab into app/page.tsx");
