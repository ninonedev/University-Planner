export interface CourseColorTheme {
  name: string;
  dotHex: string;
  bg: string;
  text: string;
  border: string;
  badgeBg: string;
}

export const COURSE_PALETTES: Record<string, CourseColorTheme> = {
  indigo: {
    name: "Indigo",
    dotHex: "#6366f1",
    bg: "bg-indigo-500/15 hover:bg-indigo-500/25",
    text: "text-indigo-600 dark:text-indigo-400",
    border: "border-indigo-500/50 hover:border-indigo-500",
    badgeBg: "bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40"
  },
  violet: {
    name: "Violet",
    dotHex: "#a855f7",
    bg: "bg-purple-500/15 hover:bg-purple-500/25",
    text: "text-purple-600 dark:text-purple-400",
    border: "border-purple-500/50 hover:border-purple-500",
    badgeBg: "bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40"
  },
  rose: {
    name: "Rose",
    dotHex: "#f43f5e",
    bg: "bg-rose-500/15 hover:bg-rose-500/25",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-500/50 hover:border-rose-500",
    badgeBg: "bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40"
  },
  amber: {
    name: "Amber",
    dotHex: "#f59e0b",
    bg: "bg-amber-500/15 hover:bg-amber-500/25",
    text: "text-amber-700 dark:text-amber-400",
    border: "border-amber-500/50 hover:border-amber-500",
    badgeBg: "bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40"
  },
  emerald: {
    name: "Emerald",
    dotHex: "#10b981",
    bg: "bg-emerald-500/15 hover:bg-emerald-500/25",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500/50 hover:border-emerald-500",
    badgeBg: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40"
  },
  cyan: {
    name: "Cyan",
    dotHex: "#06b6d4",
    bg: "bg-cyan-500/15 hover:bg-cyan-500/25",
    text: "text-cyan-600 dark:text-cyan-400",
    border: "border-cyan-500/50 hover:border-cyan-500",
    badgeBg: "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40"
  },
  slate: {
    name: "Slate",
    dotHex: "#64748b",
    bg: "bg-slate-500/15 hover:bg-slate-500/25",
    text: "text-slate-600 dark:text-slate-400",
    border: "border-slate-500/50 hover:border-slate-500",
    badgeBg: "bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-500/40"
  }
};

const COLOR_KEYS = Object.keys(COURSE_PALETTES);

export function getSavedCourseColors(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("uni_planner_course_colors");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveCourseColor(courseKey: string, colorKey: string) {
  const current = getSavedCourseColors();
  current[courseKey] = colorKey;
  localStorage.setItem("uni_planner_course_colors", JSON.stringify(current));
}

export function getThemeForCourse(
  courseTitleOrCode?: string, 
  overrides?: Record<string, string>
): CourseColorTheme {
  const safeOverrides = overrides || getSavedCourseColors() || {};
  const key = (courseTitleOrCode || "").trim().toUpperCase();

  // Check manual override
  if (key && safeOverrides[key] && COURSE_PALETTES[safeOverrides[key]]) {
    return COURSE_PALETTES[safeOverrides[key]];
  }

  // Fallback map for previous purple/blue mappings
  if (key && safeOverrides[key] === "purple") return COURSE_PALETTES["violet"];
  if (key && safeOverrides[key] === "blue") return COURSE_PALETTES["indigo"];

  if (!key) {
    return COURSE_PALETTES["indigo"];
  }

  // Deterministic color assignment matching the 7 folder colors
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
  }
  const colorIndex = Math.abs(hash) % COLOR_KEYS.length;
  return COURSE_PALETTES[COLOR_KEYS[colorIndex]];
}
