export interface CalibrationAnswers {
  dailyFocusMinutes: number; // 25 | 50 | 75 | 100 | 120
  focusBlockMinutes: number; // 25 | 45 | 50 | 60
  breakMinutes: number; // 5 | 10 | 15
  weeklyStudyDays: number; // 3 | 4 | 5 | 6 | 7
  peakWindow: "morning" | "midday" | "evening" | "late_night";
  dailyRecallCards: number; // 0 | 10 | 20 | 35
  dailyOutputItems: number; // 0 | 1 | 2 | 3
  primaryWorkflow: "deep_reading" | "active_recall" | "problem_solving" | "balanced";
  examLeadDays: number; // 7 | 14 | 21 | 30
  reserveCadenceDays: number; // 3 | 4 | 5
  cutoffHour: number; // 0 | 17 | 19 | 21 (0 = Off)
  sessionChaining: boolean;
  timeFormat: "24h" | "12h";
  dateFormat: "dd.mm.yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";
  defaultNoteLayout: "notes-only" | "split" | "book-only";
  weekStart: "monday" | "sunday";
}

export interface StudyProfile {
  name: string;
  avatarDataUrl: string | null;
  calibration: CalibrationAnswers;
  createdAt: number;
  updatedAt: number;
}

export interface TelemetrySessionLike {
  course: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
}

export interface TelemetryExamLike {
  id: string;
  title: string;
  course?: string;
  date: string;
  topics?: Array<{ id: string; title: string; completed: boolean }>;
}

export interface DailyExecutionSnapshot {
  score: number; // 0..100
  focusMinutes: number;
  focusTarget: number;
  recallCount: number;
  recallTarget: number;
  outputCount: number;
  outputTarget: number;
  isComplete: boolean;
}

export interface ContinuityStreakResult {
  currentStreak: number;
  bestStreak: number;
  reserveBanked: number; // 0..2
  reserveMax: number;
  studiedToday: boolean;
  needsEveningNudge: boolean;
}

export interface ConsistencyCell {
  date: string;
  minutes: number;
  blocks: number;
  tier: 0 | 1 | 2 | 3 | 4;
}

export interface ExamReadinessItem {
  id: string;
  title: string;
  course: string;
  date: string;
  daysRemaining: number;
  readinessPct: number;
  completedTopics: number;
  totalTopics: number;
  linkedHours: number;
  status: "On Track" | "Building" | "Priority";
}

export const PROFILE_STORAGE_KEY = "uni_planner_profile_v1";
export const TELEMETRY_STORAGE_KEY = "uni_planner_telemetry_v1";

export const DEFAULT_CALIBRATION: CalibrationAnswers = {
  dailyFocusMinutes: 50,
  focusBlockMinutes: 25,
  breakMinutes: 5,
  weeklyStudyDays: 5,
  peakWindow: "morning",
  dailyRecallCards: 15,
  dailyOutputItems: 1,
  primaryWorkflow: "balanced",
  examLeadDays: 14,
  reserveCadenceDays: 4,
  cutoffHour: 19,
  sessionChaining: true,
  timeFormat: "24h",
  dateFormat: "dd.mm.yyyy",
  defaultNoteLayout: "split",
  weekStart: "monday",
};

export function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadStudyProfile(): StudyProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudyProfile>;
    if (!parsed || typeof parsed.name !== "string" || !parsed.name.trim()) return null;
    return {
      name: parsed.name.trim(),
      avatarDataUrl: typeof parsed.avatarDataUrl === "string" ? parsed.avatarDataUrl : null,
      calibration: { ...DEFAULT_CALIBRATION, ...(parsed.calibration || {}) },
      createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : Date.now(),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveStudyProfile(profile: StudyProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new Event("uni_planner_profile_updated"));
  } catch {}
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "UP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable."));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const webp = canvas.toDataURL("image/webp", 0.82);
        resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function computeDailyExecution(
  focusMinutes: number,
  recallCount: number,
  outputCount: number,
  calibration: CalibrationAnswers
): DailyExecutionSnapshot {
  const focusTarget = Math.max(15, calibration.dailyFocusMinutes);
  const recallTarget = Math.max(0, calibration.dailyRecallCards);
  const outputTarget = Math.max(0, calibration.dailyOutputItems);

  const focusRatio = Math.min(1, focusMinutes / focusTarget);
  const recallRatio = recallTarget > 0 ? Math.min(1, recallCount / recallTarget) : 1;
  const outputRatio = outputTarget > 0 ? Math.min(1, outputCount / outputTarget) : 1;

  // Dynamically allocate weights only across enabled targets so disabling recall or tasks never caps score below 100%
  const rawFocusW = 0.55;
  const rawRecallW = recallTarget > 0 ? 0.225 : 0;
  const rawOutputW = outputTarget > 0 ? 0.225 : 0;
  const totalW = rawFocusW + rawRecallW + rawOutputW;

  const wFocus = rawFocusW / totalW;
  const wRecall = rawRecallW / totalW;
  const wOutput = rawOutputW / totalW;

  const score = Math.min(
    100,
    Math.round((focusRatio * wFocus + recallRatio * wRecall + outputRatio * wOutput) * 100)
  );
  return {
    score,
    focusMinutes,
    focusTarget,
    recallCount,
    recallTarget,
    outputCount,
    outputTarget,
    isComplete: score >= 100,
  };
}

export function computeContinuityStreak(
  sessions: TelemetrySessionLike[],
  calibration: CalibrationAnswers
): ContinuityStreakResult {
  const activeDates = new Set<string>();
  sessions.forEach((s) => {
    if (typeof s.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && s.durationMinutes > 0) {
      activeDates.add(s.date);
    }
  });

  const sorted = Array.from(activeDates).sort();
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const studiedToday = activeDates.has(todayKey);
  const needsEveningNudge = calibration.cutoffHour > 0 && !studiedToday && today.getHours() >= calibration.cutoffHour;

  if (sorted.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      reserveBanked: 0,
      reserveMax: 2,
      studiedToday: false,
      needsEveningNudge,
    };
  }

  const parseNoon = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0).getTime();
  };

  const cadence = Math.max(3, calibration.reserveCadenceDays || 4);
  const maxReserve = 2;

  let run = 1;
  let best = 1;
  let earnedCounter = 1;
  let reserve = 0;

  for (let i = 1; i < sorted.length; i++) {
    const gap = Math.round((parseNoon(sorted[i]) - parseNoon(sorted[i - 1])) / 86400000);
    if (gap === 1) {
      run += 1;
      earnedCounter += 1;
      if (earnedCounter >= cadence) {
        reserve = Math.min(maxReserve, reserve + 1);
        earnedCounter = 0;
      }
    } else if (gap === 2 && reserve > 0) {
      // Automatically bridge a single missed day with 1 banked Recovery Day
      reserve -= 1;
      run += 1;
      earnedCounter = 1;
    } else if (gap > 1) {
      run = 1;
      earnedCounter = 1;
      reserve = 0;
    }
    if (run > best) best = run;
  }

  const lastDate = sorted[sorted.length - 1];
  const daysSinceLast = Math.round((parseNoon(todayKey) - parseNoon(lastDate)) / 86400000);

  let currentStreak = 0;
  if (daysSinceLast <= 1) {
    currentStreak = run;
  } else if (daysSinceLast === 2 && reserve > 0) {
    currentStreak = run;
    reserve -= 1;
  } else {
    currentStreak = 0;
    reserve = 0;
  }

  return {
    currentStreak,
    bestStreak: Math.max(best, currentStreak),
    reserveBanked: reserve,
    reserveMax: maxReserve,
    studiedToday,
    needsEveningNudge,
  };
}

export function buildConsistencyMatrix(
  sessions: TelemetrySessionLike[],
  calibration: CalibrationAnswers,
  weeks = 12
): ConsistencyCell[] {
  const minutesByDate: Record<string, { minutes: number; blocks: number }> = {};
  sessions.forEach((s) => {
    if (!s.date) return;
    if (!minutesByDate[s.date]) minutesByDate[s.date] = { minutes: 0, blocks: 0 };
    minutesByDate[s.date].minutes += s.durationMinutes || 0;
    minutesByDate[s.date].blocks += 1;
  });

  const target = Math.max(25, calibration.dailyFocusMinutes);
  const totalDays = weeks * 7;
  const today = new Date();
  const cells: ConsistencyCell[] = [];

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toLocalDateKey(d);
    const entry = minutesByDate[key] || { minutes: 0, blocks: 0 };
    const ratio = entry.minutes / target;
    let tier: 0 | 1 | 2 | 3 | 4 = 0;
    if (entry.minutes > 0) {
      if (ratio >= 1.25) tier = 4;
      else if (ratio >= 0.85) tier = 3;
      else if (ratio >= 0.4) tier = 2;
      else tier = 1;
    }
    cells.push({ date: key, minutes: entry.minutes, blocks: entry.blocks, tier });
  }

  return cells;
}

export function computeExamReadiness(
  exams: TelemetryExamLike[],
  sessions: TelemetrySessionLike[],
  calibration: CalibrationAnswers
): ExamReadinessItem[] {
  const now = new Date();
  const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0).getTime();

  return exams
    .map((exam) => {
      const parsed = new Date(exam.date);
      if (isNaN(parsed.getTime())) return null;
      const examNoon = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0).getTime();
      const daysRemaining = Math.round((examNoon - todayNoon) / 86400000);
      if (daysRemaining < 0) return null;

      const topics = Array.isArray(exam.topics) ? exam.topics : [];
      const totalTopics = topics.length;
      const completedTopics = topics.filter((t) => t.completed).length;
      const topicRatio = totalTopics > 0 ? completedTopics / totalTopics : 0;

      const courseKey = (exam.course || exam.title || "").toLowerCase();
      const linkedMinutes = sessions
        .filter((s) => {
          const sc = (s.course || "").toLowerCase();
          return sc && (courseKey.includes(sc) || sc.includes(courseKey));
        })
        .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

      const targetHours = Math.max(2, (calibration.examLeadDays * calibration.dailyFocusMinutes) / 60 * 0.35);
      const linkedHours = Number((linkedMinutes / 60).toFixed(1));
      const hoursRatio = Math.min(1, linkedHours / targetHours);

      const readinessPct = totalTopics > 0 ? Math.round((topicRatio * 0.65 + hoursRatio * 0.35) * 100) : Math.round(hoursRatio * 100);
      const status: "On Track" | "Building" | "Priority" =
        readinessPct >= 75 ? "On Track" : daysRemaining <= 7 && readinessPct < 55 ? "Priority" : "Building";

      return {
        id: exam.id,
        title: exam.title,
        course: exam.course || exam.title,
        date: exam.date,
        daysRemaining,
        readinessPct,
        completedTopics,
        totalTopics,
        linkedHours,
        status,
      };
    })
    .filter((item): item is ExamReadinessItem => item !== null)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}
