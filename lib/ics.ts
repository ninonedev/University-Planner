import ICAL from "ical.js";

export interface ParsedTimetableClass {
  id: string;
  course: string;
  title: string;
  dayOfWeek: number; // 1 = Mon, 2 = Tue, ..., 5 = Fri
  startTime: string; // "10:00"
  endTime: string;   // "11:30"
  room: string;
  color?: string;
}

export interface ParsedIcsResult {
  timetable: ParsedTimetableClass[];
  tasks: Array<{
    title: string;
    course: string;
    date: string;
    priority: "high" | "medium" | "low";
  }>;
}

export function parseUniversityIcs(icsText: string): ParsedIcsResult {
  const result: ParsedIcsResult = { timetable: [], tasks: [] };
  
  try {
    const jcalData = ICAL.parse(icsText);
    const comp = new ICAL.Component(jcalData);
    const vevents = comp.getAllSubcomponents("vevent");

    vevents.forEach((vevent: any, index: any) => {
      const event = new ICAL.Event(vevent);
      const summary = event.summary || "Lecture / Class";
      const location = event.location || "Room TBA";
      const startDate = event.startDate ? event.startDate.toJSDate() : new Date();
      const endDate = event.endDate ? event.endDate.toJSDate() : new Date();

      // Extract Course Code (e.g. CS 201, MATH 150)
      const courseMatch = summary.match(/([A-Z]{2,4}\s?\d{3})/i);
      const course = courseMatch ? courseMatch[1].toUpperCase() : "GEN";

      const rrule = vevent.getFirstProperty("rrule");
      const isRecurring = Boolean(rrule);
      const isAssignment = /due|assignment|exam|quiz|submission|deadline|test/i.test(summary);

      if (isAssignment && !isRecurring) {
        // Map to Academic Planner Task
        const year = startDate.getFullYear();
        const month = String(startDate.getMonth() + 1).padStart(2, "0");
        const day = String(startDate.getDate()).padStart(2, "0");
        result.tasks.push({
          title: summary,
          course,
          date: `${year}-${month}-${day}`,
          priority: /exam|quiz|test|midterm|final/i.test(summary) ? "high" : "medium"
        });
      } else {
        // Map to Weekly Timetable Class
        const dayOfWeek = startDate.getDay() === 0 ? 7 : startDate.getDay(); // 1 = Mon
        const startH = String(startDate.getHours()).padStart(2, "0");
        const startM = String(startDate.getMinutes()).padStart(2, "0");
        const endH = String(endDate.getHours()).padStart(2, "0");
        const endM = String(endDate.getMinutes()).padStart(2, "0");

        result.timetable.push({
          id: `class-${Date.now()}-${index}`,
          course,
          title: summary,
          dayOfWeek,
          startTime: `${startH}:${startM}`,
          endTime: `${endH}:${endM}`,
          room: location
        });
      }
    });
  } catch (err) {
    console.error("Failed to parse ICS string:", err);
  }

  return result;
}
