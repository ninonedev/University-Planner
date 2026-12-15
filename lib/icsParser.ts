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
  color?: string;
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

function formatLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseIcsContent(icsData: string): ParsedUniversitySchedule {
  const result: ParsedUniversitySchedule = { classes: [], deadlines: [] };
  const seenSessionKeys = new Set<string>();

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
      const uid = (event.uid || `ev-${idx}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);

      const baseStartDate = event.startDate ? event.startDate.toJSDate() : new Date();
      const baseEndDate = event.endDate ? event.endDate.toJSDate() : new Date();
      const durationMs = Math.max(0, baseEndDate.getTime() - baseStartDate.getTime());

      const rrule = vevent.getFirstProperty("rrule");
      const isRecurring = Boolean(rrule) || event.isRecurring();
      const isExam = /exam|prüf|pruef|klausur|midterm|final|abschlussprüfung|teilklausur/i.test(rawSummary);
      const isMilestone = isExam || /due|abgabe|deadline|quiz|submission|test|projekt/i.test(rawSummary);

      // Collect EXDATE exclusions (YYYY-MM-DD)
      const excludedDates = new Set<string>();
      const exdateProps = vevent.getAllProperties("exdate") || [];
      exdateProps.forEach((prop: any) => {
        const vals = typeof prop.getValues === "function" ? prop.getValues() : [prop.getFirstValue()];
        vals.forEach((v: any) => {
          if (v && typeof v.toJSDate === "function") {
            excludedDates.add(formatLocalYMD(v.toJSDate()));
          }
        });
      });

      // Typical Austrian format: "VL Inorganic Chemistry I / Christoph Topf / (348407/2026W)"
      const slashParts = rawSummary.split("/").map((s: string) => s.trim());

      let courseType = isExam ? "EXAM" : "LECTURE";
      let cleanTitle = slashParts[0] || rawSummary;
      let instructor = "Not specified";
      let courseCodeId = "";

      if (slashParts.length >= 2 && !slashParts[1].startsWith("(")) {
        instructor = slashParts[1];
      }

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

      const prefixMatch = cleanTitle.match(/^([A-Za-z]{2,3})\s+(.*)$/);
      if (prefixMatch) {
        const resolved = resolveCourseType(prefixMatch[1]);
        if (!isExam) courseType = resolved.type;
        cleanTitle = prefixMatch[2].trim();
      }

      if (instructor === "Not specified" && description) {
        const profMatch = description.match(/(?:Vortragende[r]?|Leiter|Instructor|Professor|Prof\.)[:\s]+([^\n\r]+)/i);
        if (profMatch) instructor = profMatch[1].trim();
      }

      const standardizedCourse = cleanTitle;

      // Expand occurrences (up to 250 instances or 18 months for unbounded RRULEs)
      const occurrences: Array<{ start: Date; end: Date }> = [];
      if (isRecurring && typeof event.iterator === "function") {
        try {
          const iter = event.iterator();
          const maxHorizon = new Date(baseStartDate.getTime() + 548 * 86400000);
          let nextTime: any;
          let count = 0;
          while ((nextTime = iter.next()) && count < 250) {
            const occStart = nextTime.toJSDate();
            if (occStart > maxHorizon) break;
            const occEnd = new Date(occStart.getTime() + durationMs);
            occurrences.push({ start: occStart, end: occEnd });
            count++;
          }
        } catch {
          occurrences.push({ start: baseStartDate, end: baseEndDate });
        }
      }
      if (occurrences.length === 0) {
        occurrences.push({ start: baseStartDate, end: baseEndDate });
      }

      occurrences.forEach((occ, occIdx) => {
        const dateStr = formatLocalYMD(occ.start);
        if (excludedDates.has(dateStr)) return;

        if (isMilestone && !isRecurring) {
          result.deadlines.push({
            title: cleanTitle,
            course: standardizedCourse,
            date: dateStr,
            priority: isExam ? "high" : "medium",
          });
        }

        // Keep non-exam milestones strictly in deadlines, but allow exams & regular classes onto timetable/exam sync
        if (isMilestone && !isRecurring && !isExam) return;

        const day = occ.start.getDay() === 0 ? 7 : occ.start.getDay();
        const startH = occ.start.getHours();
        const startM = occ.start.getMinutes();
        const endH = occ.end.getHours();
        const endM = occ.end.getMinutes();

        if (startH === 0 && endH === 0 && startM === 0 && endM === 0) return;

        const startTime = `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;
        const endTime = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;
        const dedupeKey = `${standardizedCourse.toLowerCase()}|${dateStr}|${startTime}|${endTime}`;
        if (seenSessionKeys.has(dedupeKey)) return;
        seenSessionKeys.add(dedupeKey);

        result.classes.push({
          id: `class-${uid}-${dateStr}-${occIdx}`,
          course: standardizedCourse,
          courseType,
          courseCodeId: courseCodeId || standardizedCourse,
          title: cleanTitle,
          instructor,
          dayOfWeek: day,
          dateStr,
          startTime,
          endTime,
          startMinutes: startH * 60 + startM,
          endMinutes: endH * 60 + endM,
          room: location,
          url,
          description,
        });
      });
    });
  } catch (err) {
    console.error("Failed parsing ICS calendar:", err);
  }

  return result;
}
