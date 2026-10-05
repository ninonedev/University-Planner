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
    bg: "bg-emerald-950/40 hover:bg-emerald-950/60",
    text: "text-emerald-300",
    border: "border-emerald-700/60 hover:border-emerald-500",
    badgeBg: "bg-emerald-950/90 text-emerald-300 border-emerald-700/50"
  },
  indigo: {
    name: "Indigo",
    bg: "bg-indigo-950/40 hover:bg-indigo-950/60",
    text: "text-indigo-300",
    border: "border-indigo-700/60 hover:border-indigo-500",
    badgeBg: "bg-indigo-950/90 text-indigo-300 border-indigo-700/50"
  },
  blue: {
    name: "Blue",
    bg: "bg-blue-950/40 hover:bg-blue-950/60",
    text: "text-blue-300",
    border: "border-blue-700/60 hover:border-blue-500",
    badgeBg: "bg-blue-950/90 text-blue-300 border-blue-700/50"
  },
  purple: {
    name: "Purple",
    bg: "bg-purple-950/40 hover:bg-purple-950/60",
    text: "text-purple-300",
    border: "border-purple-700/60 hover:border-purple-500",
    badgeBg: "bg-purple-950/90 text-purple-300 border-purple-700/50"
  },
  amber: {
    name: "Amber",
    bg: "bg-amber-950/40 hover:bg-amber-950/60",
    text: "text-amber-300",
    border: "border-amber-700/60 hover:border-amber-500",
    badgeBg: "bg-amber-950/90 text-amber-300 border-amber-700/50"
  },
  rose: {
    name: "Rose",
    bg: "bg-rose-950/40 hover:bg-rose-950/60",
    text: "text-rose-300",
    border: "border-rose-700/60 hover:border-rose-500",
    badgeBg: "bg-rose-950/90 text-rose-300 border-rose-700/50"
  },
  cyan: {
    name: "Cyan",
    bg: "bg-cyan-950/40 hover:bg-cyan-950/60",
    text: "text-cyan-300",
    border: "border-cyan-700/60 hover:border-cyan-500",
    badgeBg: "bg-cyan-950/90 text-cyan-300 border-cyan-700/50"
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

  // Deterministic color assignment based on name hash if not manually set
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
  }
  const colorIndex = Math.abs(hash) % COLOR_KEYS.length;
  return COURSE_PALETTES[COLOR_KEYS[colorIndex]];
}
