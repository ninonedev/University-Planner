export interface CourseColorTheme {
  name: string;
  bg: string;
  text: string;
  border: string;
  badgeBg: string;
}

export const COURSE_PALETTES: Record<string, CourseColorTheme> = {
  emerald: {
    name: "Emerald",
    bg: "bg-emerald-500/15 hover:bg-emerald-500/25",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/40 hover:border-emerald-500",
    badgeBg: "bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 border-emerald-500/40"
  },
  indigo: {
    name: "Indigo",
    bg: "bg-indigo-500/15 hover:bg-indigo-500/25",
    text: "text-indigo-700 dark:text-indigo-300",
    border: "border-indigo-500/40 hover:border-indigo-500",
    badgeBg: "bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 border-indigo-500/40"
  },
  blue: {
    name: "Blue",
    bg: "bg-sky-500/15 hover:bg-sky-500/25",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-500/40 hover:border-sky-500",
    badgeBg: "bg-sky-500/25 text-sky-800 dark:text-sky-200 border-sky-500/40"
  },
  purple: {
    name: "Purple",
    bg: "bg-purple-500/15 hover:bg-purple-500/25",
    text: "text-purple-700 dark:text-purple-300",
    border: "border-purple-500/40 hover:border-purple-500",
    badgeBg: "bg-purple-500/25 text-purple-800 dark:text-purple-200 border-purple-500/40"
  },
  amber: {
    name: "Amber",
    bg: "bg-amber-500/15 hover:bg-amber-500/25",
    text: "text-amber-800 dark:text-amber-300",
    border: "border-amber-500/40 hover:border-amber-500",
    badgeBg: "bg-amber-500/25 text-amber-900 dark:text-amber-200 border-amber-500/40"
  },
  rose: {
    name: "Rose",
    bg: "bg-rose-500/15 hover:bg-rose-500/25",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-500/40 hover:border-rose-500",
    badgeBg: "bg-rose-500/25 text-rose-800 dark:text-rose-200 border-rose-500/40"
  },
  cyan: {
    name: "Cyan",
    bg: "bg-cyan-500/15 hover:bg-cyan-500/25",
    text: "text-cyan-800 dark:text-cyan-300",
    border: "border-cyan-500/40 hover:border-cyan-500",
    badgeBg: "bg-cyan-500/25 text-cyan-900 dark:text-cyan-200 border-cyan-500/40"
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

  if (key && safeOverrides[key] && COURSE_PALETTES[safeOverrides[key]]) {
    return COURSE_PALETTES[safeOverrides[key]];
  }

  if (!key) {
    return COURSE_PALETTES["blue"];
  }

  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
  }
  const colorIndex = Math.abs(hash) % COLOR_KEYS.length;
  return COURSE_PALETTES[COLOR_KEYS[colorIndex]];
}
