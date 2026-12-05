import { ParsedClassSession } from "./icsParser";

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function escapeICSText(val: string): string {
  return val
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatICSDate(dateStr: string, timeStr: string): string {
  // dateStr: YYYY-MM-DD, timeStr: HH:mm
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  const d = new Date(year, month - 1, day, hour, minute);

  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

export function generateICSContent(sessions: ParsedClassSession[]): string {
  const now = new Date();
  const dtstamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;

  const events = sessions.map((s) => {
    const dtstart = formatICSDate(s.dateStr, s.startTime);
    const dtend = formatICSDate(s.dateStr, s.endTime);
    const summary = s.course ? `${s.course} (${s.courseType || "Class"})` : s.title;
    const location = s.room ? escapeICSText(s.room) : "";
    const description = [
      s.title !== s.course ? s.title : "",
      s.instructor ? `Instructor: ${s.instructor}` : "",
      s.description ? escapeICSText(s.description) : ""
    ].filter(Boolean).join("\\n");

    return [
      "BEGIN:VEVENT",
      `UID:${s.id || Math.random().toString(36).substring(2)}@uniplanner.app`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${dtstart}`,
      `DTEND:${dtend}`,
      `SUMMARY:${escapeICSText(summary)}`,
      location ? `LOCATION:${location}` : "",
      description ? `DESCRIPTION:${description}` : "",
      "STATUS:CONFIRMED",
      "END:VEVENT"
    ].filter(Boolean).join("\r\n");
  }).join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Uni Planner//Academic Timetable//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    events,
    "END:VCALENDAR"
  ].join("\r\n");
}

export async function downloadICSFile(
  sessions: ParsedClassSession[],
  suggestedName = "university-timetable.ics"
): Promise<{ success: boolean; filename: string; path?: string }> {
  const icsData = generateICSContent(sessions);
  const blob = new Blob([icsData], { type: "text/calendar;charset=utf-8" });

  // 1. Try modern File System Access API (Native file save dialog: pick folder & name)
  if (typeof window !== "undefined" && "showSaveFilePicker" in window) {
    try {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: "iCalendar File (.ics)",
            accept: { "text/calendar": [".ics"] },
          },
        ],
      });

      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();

      const chosenName = handle.name || suggestedName;
      return { success: true, filename: chosenName, path: `Local Storage / ${chosenName}` };
    } catch (err: any) {
      // User cancelled save dialog
      if (err.name === "AbortError") {
        return { success: false, filename: suggestedName };
      }
    }
  }

  // 2. Fallback: Prompt user for filename
  let chosenName = suggestedName;
  if (typeof window !== "undefined") {
    const input = window.prompt("Enter a name for your calendar export:", suggestedName);
    if (input === null) return { success: false, filename: suggestedName };
    if (input.trim()) {
      chosenName = input.trim().endsWith(".ics") ? input.trim() : `${input.trim()}.ics`;
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", chosenName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { success: true, filename: chosenName, path: `Downloads / ${chosenName}` };
}
