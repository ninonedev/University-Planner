import ICAL from "ical.js";

export interface ParsedClassSession {
  id: string;
  course: string;
  courseType: string;
  courseCodeId: string;
  title: string;
  instructor: string;
  dayOfWeek: number;
  dateStr: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  room: string;
  url?: string;
  description?: string;
}

export interface ParsedDeadlineTask {
  title: string;
  course: string;
  date: string;
  priority: "high" | "medium" | "low";
}

export interface ParsedUniversitySchedule {
  classes: ParsedClassSession[];
  deadlines: ParsedDeadlineTask[];
}

function resolveCourseType(prefix: string): { type: string; badge: string } {
  const p = prefix.trim().toUpperCase();
  if (p === "VL" || p === "VO" || p === "L" || p === "VORLESUNG") {
    return { type: "LECTURE", badge: "LE" };
  }
  if (p === "UE" || p === "KV" || p === "PS" || p === "SE" || p === "KURS") {
    return { type: "EXERCISE / CLASS", badge: "EX" };
  }
  if (p === "PR" || p === "LAB" || p === "PRAKTIKUM") {
    return { type: "LAB / PRACTICAL", badge: "PR" };
  }
  return { type: "COURSE", badge: "CO" };
}

export function parseIcsContent(icsData: string): ParsedUniversitySchedule {
  const result: ParsedUniversitySchedule = { classes: [], deadlines: [] };

  try {
    const jcalData = ICAL.parse(icsData);
    const comp = new ICAL.Component(jcalData);
    const vevents = comp.getAllSubcomponents("vevent");

    vevents.forEach((vevent: any, idx: number) => {
      const event = new ICAL.Event(vevent);
      const rawSummary = (event.summary || "Course Session").trim();
      const location = (event.location || "Room TBA").trim();
      const description = event.description || "";
      const url = vevent.getFirstPropertyValue("url") || "";

      const startDate = event.startDate ? event.startDate.toJSDate() : new Date();
      const endDate = event.endDate ? event.endDate.toJSDate() : new Date();

      const rrule = vevent.getFirstProperty("rrule");
      const isRecurring = Boolean(rrule);
      const isMilestone = /due|abgabe|deadline|prüf|exam|quiz|submission|test|projekt/i.test(rawSummary);

      const y = startDate.getFullYear();
      const m = String(startDate.getMonth() + 1).padStart(2, "0");
      const d = String(startDate.getDate()).padStart(2, "0");
      const dateStr = `${y}-${m}-${d}`;

      // Typical Austrian format: "VL Inorganic Chemistry I / Christoph Topf / (348407/2026W)"
      const slashParts = rawSummary.split("/").map((s: string) => s.trim());

      let courseType = "LECTURE";
      let cleanTitle = slashParts[0] || rawSummary;
      let instructor = "Not specified";
      let courseCodeId = "";

      // 1. Instructor is the second part
      if (slashParts.length >= 2 && !slashParts[1].startsWith("(")) {
        instructor = slashParts[1];
      }

      // 2. Extract Course Code ID like (348407/2026W)
      const bracketMatch = rawSummary.match(/\(([^)]+)\)/);
      if (bracketMatch) {
        const inner = bracketMatch[1];
        if (inner.includes("/")) {
          const [num, term] = inner.split("/");
          courseCodeId = `${num} (${term})`;
        } else {
          courseCodeId = inner;
        }
      }

      // 3. Strip course type prefix (VL, KV, UE, VO) from title
      const prefixMatch = cleanTitle.match(/^([A-Za-z]{2,3})\s+(.*)$/);
      if (prefixMatch) {
        const resolved = resolveCourseType(prefixMatch[1]);
        courseType = resolved.type;
        cleanTitle = prefixMatch[2].trim();
      }

      // 4. Fallback check for instructor inside description if missing
      if (instructor === "Not specified" && description) {
        const profMatch = description.match(/(?:Vortragende[r]?|Leiter|Instructor|Professor|Prof\.)[:\s]+([^\n\r]+)/i);
        if (profMatch) instructor = profMatch[1].trim();
      }

      // Course name is standardized to the full, human-readable cleanTitle
      const standardizedCourse = cleanTitle;

      if (isMilestone && !isRecurring) {
        result.deadlines.push({
          title: cleanTitle,
          course: standardizedCourse,
          date: dateStr,
          priority: /exam|prüf|klausur|test|midterm|final/i.test(rawSummary) ? "high" : "medium",
        });
      } else {
        const day = startDate.getDay() === 0 ? 7 : startDate.getDay();
        const startH = startDate.getHours();
        const startM = startDate.getMinutes();
        const endH = endDate.getHours();
        const endM = endDate.getMinutes();

        if (startH === 0 && endH === 0 && startM === 0 && endM === 0) return;

        result.classes.push({
          id: `class-${Date.now()}-${idx}`,
          course: standardizedCourse,
          courseType,
          courseCodeId: courseCodeId || standardizedCourse,
          title: cleanTitle,
          instructor,
          dayOfWeek: day,
          dateStr,
          startTime: `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`,
          endTime: `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`,
          startMinutes: startH * 60 + startM,
          endMinutes: endH * 60 + endM,
          room: location,
          url,
          description,
        });
      }
    });
  } catch (err) {
    console.error("Failed parsing ICS calendar:", err);
  }

  return result;
}
