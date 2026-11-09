export interface CourseColorTheme {
  name: string;
  dotHex: string;
  bg: string;
  text: string;
  border: string;
  badgeBg: string;
  glow: string;
}

export const COURSE_PALETTES: Record<string, CourseColorTheme> = {
  indigo: {
    name: "Indigo",
    dotHex: "#6366f1",
    bg: "bg-gradient-to-br from-indigo-500/20 via-indigo-600/10 to-white/[0.03] hover:from-indigo-500/30 hover:via-indigo-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(99,102,241,0.18)]",
    text: "text-indigo-300",
    border: "border-indigo-400/40 hover:border-indigo-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-indigo-500/25 text-indigo-200 border-indigo-400/30 backdrop-blur-md",
    glow: "rgba(99,102,241,0.25)",
  },
  violet: {
    name: "Violet",
    dotHex: "#a855f7",
    bg: "bg-gradient-to-br from-purple-500/20 via-purple-600/10 to-white/[0.03] hover:from-purple-500/30 hover:via-purple-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(168,85,247,0.18)]",
    text: "text-purple-300",
    border: "border-purple-400/40 hover:border-purple-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-purple-500/25 text-purple-200 border-purple-400/30 backdrop-blur-md",
    glow: "rgba(168,85,247,0.25)",
  },
  rose: {
    name: "Rose",
    dotHex: "#f43f5e",
    bg: "bg-gradient-to-br from-rose-500/20 via-rose-600/10 to-white/[0.03] hover:from-rose-500/30 hover:via-rose-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(244,63,94,0.18)]",
    text: "text-rose-300",
    border: "border-rose-400/40 hover:border-rose-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-rose-500/25 text-rose-200 border-rose-400/30 backdrop-blur-md",
    glow: "rgba(244,63,94,0.25)",
  },
  amber: {
    name: "Amber",
    dotHex: "#f59e0b",
    bg: "bg-gradient-to-br from-amber-500/20 via-amber-600/10 to-white/[0.03] hover:from-amber-500/30 hover:via-amber-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(245,158,11,0.18)]",
    text: "text-amber-300",
    border: "border-amber-400/40 hover:border-amber-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-amber-500/25 text-amber-200 border-amber-400/30 backdrop-blur-md",
    glow: "rgba(245,158,11,0.25)",
  },
  emerald: {
    name: "Emerald",
    dotHex: "#10b981",
    bg: "bg-gradient-to-br from-emerald-500/20 via-emerald-600/10 to-white/[0.03] hover:from-emerald-500/30 hover:via-emerald-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(16,185,129,0.18)]",
    text: "text-emerald-300",
    border: "border-emerald-400/40 hover:border-emerald-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-emerald-500/25 text-emerald-200 border-emerald-400/30 backdrop-blur-md",
    glow: "rgba(16,185,129,0.25)",
  },
  cyan: {
    name: "Cyan",
    dotHex: "#06b6d4",
    bg: "bg-gradient-to-br from-cyan-500/20 via-cyan-600/10 to-white/[0.03] hover:from-cyan-500/30 hover:via-cyan-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(6,182,212,0.18)]",
    text: "text-cyan-300",
    border: "border-cyan-400/40 hover:border-cyan-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-cyan-500/25 text-cyan-200 border-cyan-400/30 backdrop-blur-md",
    glow: "rgba(6,182,212,0.25)",
  },
  sky: {
    name: "Sky",
    dotHex: "#0284c7",
    bg: "bg-gradient-to-br from-sky-500/20 via-sky-600/10 to-white/[0.03] hover:from-sky-500/30 hover:via-sky-600/20 backdrop-blur-xl shadow-[0_4px_20px_rgba(2,132,199,0.18)]",
    text: "text-sky-300",
    border: "border-sky-400/40 hover:border-sky-300/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]",
    badgeBg: "bg-sky-500/25 text-sky-200 border-sky-400/30 backdrop-blur-md",
    glow: "rgba(2,132,199,0.25)",
  },
};

export const PALETTE_KEYS = Object.keys(COURSE_PALETTES);

export function normalizeCourseKey(course: string): string {
  return (course || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

export function getSavedCourseColors(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("uni_planner_course_colors");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const normalized: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      normalized[normalizeCourseKey(key)] = String(val).toLowerCase();
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveCourseColor(courseKey: string, colorName: string, secondaryKeys: string[] = []): void {
  if (typeof window === "undefined" || !courseKey) return;
  try {
    const current = getSavedCourseColors();
    const cName = colorName.toLowerCase();
    const primary = normalizeCourseKey(courseKey);
    if (primary) current[primary] = cName;

    for (const sec of secondaryKeys) {
      if (sec) {
        const cleanSec = normalizeCourseKey(sec);
        if (cleanSec) current[cleanSec] = cName;
      }
    }

    localStorage.setItem("uni_planner_course_colors", JSON.stringify(current));
    window.dispatchEvent(new CustomEvent("uni_planner_color_change", { detail: { colors: current } }));
  } catch (err) {
    console.error("Failed to save course color:", err);
  }
}

export function getThemeForCourse(
  courseTitle: string,
  overrides?: Record<string, string>,
  alternateTitle?: string,
  explicitColor?: string
): CourseColorTheme {
  // 0. Explicit color on the session itself
  if (explicitColor && COURSE_PALETTES[explicitColor.toLowerCase()]) {
    return COURSE_PALETTES[explicitColor.toLowerCase()];
  }

  const clean = normalizeCourseKey(courseTitle);
  const cleanAlt = alternateTitle ? normalizeCourseKey(alternateTitle) : "";
  const colors = overrides || getSavedCourseColors();

  // 1. Direct exact matches
  if (clean && colors[clean] && COURSE_PALETTES[colors[clean]]) {
    return COURSE_PALETTES[colors[clean]];
  }
  if (cleanAlt && colors[cleanAlt] && COURSE_PALETTES[colors[cleanAlt]]) {
    return COURSE_PALETTES[colors[cleanAlt]];
  }

  // 2. Substring matching
  const storedKeys = Object.keys(colors);
  for (const key of storedKeys) {
    if (key.length >= 3) {
      const matchClean = clean.length >= 3 && (clean.includes(key) || key.includes(clean));
      const matchAlt = cleanAlt.length >= 3 && (cleanAlt.includes(key) || key.includes(cleanAlt));
      if (matchClean || matchAlt) {
        const val = colors[key];
        if (COURSE_PALETTES[val]) {
          return COURSE_PALETTES[val];
        }
      }
    }
  }

  // 3. Deterministic hash fallback
  let hash = 0;
  const hashSource = clean || cleanAlt || "GENERAL";
  for (let i = 0; i < hashSource.length; i++) {
    hash = (hash << 5) - hash + hashSource.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % PALETTE_KEYS.length;
  return COURSE_PALETTES[PALETTE_KEYS[index]];
}
