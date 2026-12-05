const fs = require("fs");

// ==========================================
// 1. Update components/CourseBooksView.tsx
// ==========================================
let cb = fs.readFileSync("components/CourseBooksView.tsx", "utf8");

// Ensure FilePlus and Layers are imported from lucide-react
const cbLucideRegex = /(import\s*\{[\s\S]*?)(\}\s*from\s*["']lucide-react["'];)/;
const cbLucideMatch = cb.match(cbLucideRegex);
if (!cbLucideMatch) throw new Error("Could not find lucide-react import in CourseBooksView.tsx");
let cbIcons = cbLucideMatch[1];
if (!/\bFilePlus\b/.test(cbIcons)) cbIcons += "  FilePlus,\n";
if (!/\bLayers\b/.test(cbIcons)) cbIcons += "  Layers,\n";
cb = cb.replace(cbLucideRegex, `${cbIcons}$2`);

// Extend CourseBooksViewProps
const oldCbProps = /interface CourseBooksViewProps \{[\s\S]*?\n\}/;
const newCbProps = `export interface SlideLinkPayload {
  course: string;
  bookTitle: string;
  pageNumber: number;
  slideText: string;
}

interface CourseBooksViewProps {
  courses: string[];
  initialSubject?: string | null;
  workspaceId?: string;
  onCreateSlideNote?: (payload: SlideLinkPayload) => void;
  onCreateSlideFlashcard?: (payload: SlideLinkPayload) => void;
}`;
if (!oldCbProps.test(cb)) throw new Error("Could not match CourseBooksViewProps");
cb = cb.replace(oldCbProps, newCbProps);

// Resiliently destructure new props in CourseBooksView function signature
const cbFnRegex = /(export default function CourseBooksView\(\s*\{[\s\S]*?)(\}\s*:\s*CourseBooksViewProps\s*\))/;
if (!cbFnRegex.test(cb)) throw new Error("Could not match CourseBooksView signature");
cb = cb.replace(cbFnRegex, (full, head, tail) => {
  if (head.includes("onCreateSlideNote")) return full;
  const trimmedHead = head.replace(/\s*$/, "");
  const needsComma = !trimmedHead.endsWith(",") && !trimmedHead.endsWith("{");
  return `${trimmedHead}${needsComma ? "," : ""}\n  onCreateSlideNote,\n  onCreateSlideFlashcard,\n${tail}`;
});

// Add slide text extraction helper right after activeBook useMemo
const extractHelper = `
  const [isExtractingSlide, setIsExtractingSlide] = useState(false);

  const extractCurrentSlideText = useCallback(async (): Promise<string> => {
    if (!activeBook?.blob) return "";
    try {
      const buf = await activeBook.blob.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      const pdf = await loadingTask.promise;
      const safePage = Math.max(1, Math.min(pdf.numPages, currentPage));
      const pageObj = await pdf.getPage(safePage);
      const textContent = await pageObj.getTextContent();
      const joined = (textContent.items || [])
        .map((it: any) => (typeof it.str === "string" ? it.str : ""))
        .join(" ")
        .replace(/\\s+/g, " ")
        .trim();
      try { await pdf.destroy(); } catch {}
      return joined;
    } catch (err) {
      console.error("Failed to extract slide text:", err);
      return "";
    }
  }, [activeBook, currentPage]);

  const handleSlideAction = useCallback(
    async (mode: "note" | "flashcard") => {
      if (!activeBook || isExtractingSlide) return;
      setIsExtractingSlide(true);
      try {
        const slideText = await extractCurrentSlideText();
        const payload: SlideLinkPayload = {
          course: (activeBook.course || activeBook.folderId || "General").trim(),
          bookTitle: activeBook.title || "Untitled Deck",
          pageNumber: currentPage,
          slideText,
        };
        if (mode === "note" && onCreateSlideNote) {
          onCreateSlideNote(payload);
        } else if (mode === "flashcard" && onCreateSlideFlashcard) {
          onCreateSlideFlashcard(payload);
        }
      } finally {
        setIsExtractingSlide(false);
      }
    },
    [activeBook, currentPage, extractCurrentSlideText, isExtractingSlide, onCreateSlideFlashcard, onCreateSlideNote]
  );
`;

const activeBookMemoAnchor = `  const activeBook = useMemo(() => {
    return books.find((b) => b.id === activeBookId) || null;
  }, [books, activeBookId]);`;
if (!cb.includes(activeBookMemoAnchor)) throw new Error("Could not find activeBook useMemo in CourseBooksView.tsx");
if (!cb.includes("extractCurrentSlideText")) {
  cb = cb.replace(activeBookMemoAnchor, `${activeBookMemoAnchor}\n${extractHelper}`);
}

// Inject Slide -> Note & Slide -> Card buttons right before Fullscreen button in reader toolbar
const fullscreenBtnAnchor = `                  <button
                    type="button"
                    onClick={() => setIsFullScreen(!isFullScreen)}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                    title={isFullScreen ? "Exit Fullscreen" : "Fullscreen"}
                  >`;

const slideLinkButtons = `                  {(onCreateSlideNote || onCreateSlideFlashcard) && (
                    <div className="flex items-center gap-1 bg-black/40 px-1.5 py-1 rounded-xl border border-white/10 mr-1">
                      {onCreateSlideNote && (
                        <button
                          type="button"
                          disabled={isExtractingSlide}
                          onClick={() => handleSlideAction("note")}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-indigo-500/20 text-[11px] font-medium text-indigo-200 hover:text-white disabled:opacity-40 transition cursor-pointer"
                          title="Create linked lecture note stamped with current slide"
                        >
                          <FilePlus className="w-3.5 h-3.5 text-indigo-400" />
                          <span className="hidden sm:inline">Slide → Note</span>
                        </button>
                      )}
                      {onCreateSlideFlashcard && (
                        <button
                          type="button"
                          disabled={isExtractingSlide}
                          onClick={() => handleSlideAction("flashcard")}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-emerald-500/20 text-[11px] font-medium text-emerald-200 hover:text-white disabled:opacity-40 transition cursor-pointer"
                          title="Create active-recall flashcard from current slide"
                        >
                          <Layers className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="hidden sm:inline">Slide → Card</span>
                        </button>
                      )}
                    </div>
                  )}

${fullscreenBtnAnchor}`;

if (!cb.includes(fullscreenBtnAnchor)) throw new Error("Could not find fullscreen button in CourseBooksView.tsx");
if (!cb.includes("Slide → Note")) {
  cb = cb.replace(fullscreenBtnAnchor, slideLinkButtons);
}

fs.writeFileSync("components/CourseBooksView.tsx", cb, "utf8");
console.log("Updated CourseBooksView.tsx with Slide-to-Note & Slide-to-Card.");

// ==========================================
// 2. Update components/TimetableView.tsx
// ==========================================
let tt = fs.readFileSync("components/TimetableView.tsx", "utf8");

// Import Sparkles & StudyProfile
const ttLucideRegex = /(import\s*\{[\s\S]*?)(\}\s*from\s*["']lucide-react["'];)/;
const ttLucideMatch = tt.match(ttLucideRegex);
if (!ttLucideMatch) throw new Error("Could not find lucide-react import in TimetableView.tsx");
if (!/\bSparkles\b/.test(ttLucideMatch[1])) {
  tt = tt.replace(ttLucideRegex, "$1  Sparkles,\n$2");
}
if (!tt.includes("StudyProfile")) {
  tt = tt.replace(
    'import { ParsedClassSession } from "@/lib/icsParser";',
    'import { ParsedClassSession } from "@/lib/icsParser";\nimport { StudyProfile, DEFAULT_CALIBRATION } from "@/lib/studyTelemetry";'
  );
}

// Extend TimetableViewProps with resilient examReadiness typing
const oldTtProps = `  workWeekOnly?: boolean;
  timeFormat?: "24h" | "12h";
  autoScroll?: boolean;
  dimPastClasses?: boolean;
}`;
const newTtProps = `  workWeekOnly?: boolean;
  timeFormat?: "24h" | "12h";
  autoScroll?: boolean;
  dimPastClasses?: boolean;
  studyProfile?: StudyProfile | null;
  examReadiness?: Array<{ course: string; examDate?: string; date?: string; progress?: number; [key: string]: any }>;
}`;
if (!tt.includes(oldTtProps)) throw new Error("Could not match TimetableViewProps");
tt = tt.replace(oldTtProps, newTtProps);

if (!tt.includes("studyProfile,")) {
  tt = tt.replace(
    /dimPastClasses = true,/,
    `dimPastClasses = true,
  studyProfile,
  examReadiness = [],`
  );
}

// Add Smart Gap Finder state & computation right after isCalendarMenuOpen state
const calMenuStateAnchor = `  const [isCalendarMenuOpen, setIsCalendarMenuOpen] = useState(false);`;
const gapFinderLogic = `${calMenuStateAnchor}
  const [isGapFinderOpen, setIsGapFinderOpen] = useState(false);

  const smartStudyGaps = useMemo(() => {
    const cal = studyProfile?.calibration || DEFAULT_CALIBRATION;
    const blockDuration = Math.max(30, Math.min(90, cal.focusBlockMinutes || 50));
    const allowedDays = new Set<number>(
      Array.isArray(cal.weeklyStudyDays) && cal.weeklyStudyDays.length > 0
        ? cal.weeklyStudyDays
        : [1, 2, 3, 4, 5]
    );

    const windowRange: [number, number] =
      cal.peakWindow === "morning"
        ? [8 * 60, 12 * 60]
        : cal.peakWindow === "afternoon"
        ? [12 * 60, 17 * 60]
        : cal.peakWindow === "evening"
        ? [17 * 60, 21 * 60]
        : [19 * 60, 23 * 60];

    const nowMs = Date.now();
    const leadDays = cal.examLeadDays || 14;
    const urgentExam = (examReadiness || [])
      .map((ex) => {
        const rawDate = ex.examDate || ex.date || "";
        const ms = Date.parse(rawDate);
        const daysAway = isNaN(ms) ? 999 : Math.ceil((ms - nowMs) / 86400000);
        return { ...ex, daysAway };
      })
      .filter((ex) => ex.daysAway >= 0 && ex.daysAway <= leadDays)
      .sort((a, b) => a.daysAway - b.daysAway)[0];

    const fallbackCourse =
      urgentExam?.course ||
      classes.find((c) => c.courseType !== "STUDY_BLOCK")?.course ||
      "Focused Study";

    const suggestions: {
      id: string;
      dayName: string;
      dateStr: string;
      startTime: string;
      endTime: string;
      startMinutes: number;
      endMinutes: number;
      course: string;
      reason: string;
    }[] = [];

    const fmtMin = (m: number) =>
      \`\${String(Math.floor(m / 60)).padStart(2, "0")}:\${String(m % 60).padStart(2, "0")}\`;

    for (let offset = 0; offset < 7; offset++) {
      const d = new Date(currentMonday);
      d.setDate(currentMonday.getDate() + offset);
      const jsDay = d.getDay();
      if (!allowedDays.has(jsDay)) continue;
      const dStr = formatDateStr(d);
      const dayClasses = classes
        .filter((c) => c.dateStr === dStr)
        .sort((a, b) => a.startMinutes - b.startMinutes);

      const [winStart, winEnd] = windowRange;
      let foundForDay = false;
      for (let cursor = winStart; cursor + blockDuration <= winEnd; cursor += 30) {
        const endCursor = cursor + blockDuration;
        const overlaps = dayClasses.some(
          (c) => cursor < c.endMinutes + 15 && endCursor > c.startMinutes - 15
        );
        if (!overlaps) {
          suggestions.push({
            id: \`gap_\${dStr}_\${cursor}\`,
            dayName: DAY_NAMES[offset],
            dateStr: dStr,
            startTime: fmtMin(cursor),
            endTime: fmtMin(endCursor),
            startMinutes: cursor,
            endMinutes: endCursor,
            course: fallbackCourse,
            reason: urgentExam
              ? \`Exam in \${urgentExam.daysAway}d • \${cal.peakWindow} peak\`
              : \`Open \${cal.peakWindow} peak slot\`,
          });
          foundForDay = true;
          break;
        }
      }

      if (!foundForDay) {
        for (let cursor = 9 * 60; cursor + blockDuration <= 20 * 60; cursor += 60) {
          const endCursor = cursor + blockDuration;
          const overlaps = dayClasses.some(
            (c) => cursor < c.endMinutes + 15 && endCursor > c.startMinutes - 15
          );
          if (!overlaps) {
            suggestions.push({
              id: \`gap_\${dStr}_\${cursor}\`,
              dayName: DAY_NAMES[offset],
              dateStr: dStr,
              startTime: fmtMin(cursor),
              endTime: fmtMin(endCursor),
              startMinutes: cursor,
              endMinutes: endCursor,
              course: fallbackCourse,
              reason: urgentExam ? \`Exam in \${urgentExam.daysAway}d\` : "Open gap between classes",
            });
            break;
          }
        }
      }
    }

    return suggestions.slice(0, 5);
  }, [classes, currentMonday, examReadiness, studyProfile]);`;

if (!tt.includes(calMenuStateAnchor)) throw new Error("Could not find isCalendarMenuOpen in TimetableView.tsx");
if (!tt.includes("smartStudyGaps")) {
  tt = tt.replace(calMenuStateAnchor, gapFinderLogic);
}

// Inject Smart Gaps button & dropdown right before Add Session Button
const addSessionBtnAnchor = `          {/* Add Session Button */}`;
const smartGapsToolbarUI = `          {/* Smart Timetable Gap Finder */}
          {onAddSession && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsGapFinderOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition cursor-pointer backdrop-blur-md active:scale-95 shadow-sm"
                title="Find open study gaps based on your calibrated peak window and exam deadlines"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>Smart Gaps</span>
                {smartStudyGaps.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-400/20 text-[10px] font-mono text-emerald-200">
                    {smartStudyGaps.length}
                  </span>
                )}
              </button>

              {isGapFinderOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[90]"
                    onClick={() => setIsGapFinderOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl apple-liquid-panel p-3 z-[100] shadow-2xl backdrop-blur-2xl border border-white/15 animate-in fade-in zoom-in-95 duration-100">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Auto-Plan Study Blocks</span>
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Calibrated to your study days &amp; peak focus window
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsGapFinderOpen(false)}
                        className="p-1 rounded-lg text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {smartStudyGaps.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-3 text-center">
                        No open study gaps found on your calibrated study days this week.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto">
                        {smartStudyGaps.map((gap) => (
                          <div
                            key={gap.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {gap.dayName} • {formatTimeString(gap.startTime, timeFormat)}–{formatTimeString(gap.endTime, timeFormat)}
                              </div>
                              <div className="text-[10px] text-zinc-400 truncate">
                                {gap.course} ({gap.reason})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAddSession({
                                  id: \`study_\${Date.now()}_\${Math.random().toString(36).slice(2, 6)}\`,
                                  course: gap.course,
                                  courseType: "STUDY_BLOCK",
                                  courseCodeId: "STUDY",
                                  title: \`Focus: \${gap.course}\`,
                                  instructor: "Self-Study",
                                  dayOfWeek: new Date(gap.dateStr + "T12:00:00").getDay(),
                                  dateStr: gap.dateStr,
                                  startTime: gap.startTime,
                                  endTime: gap.endTime,
                                  startMinutes: gap.startMinutes,
                                  endMinutes: gap.endMinutes,
                                  room: "Deep Focus",
                                });
                                setIsGapFinderOpen(false);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 transition cursor-pointer shrink-0"
                            >
                              + Insert
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

${addSessionBtnAnchor}`;

if (!tt.includes(addSessionBtnAnchor)) throw new Error("Could not find Add Session Button in TimetableView.tsx");
if (!tt.includes("Smart Gaps")) {
  tt = tt.replace(addSessionBtnAnchor, smartGapsToolbarUI);
}

fs.writeFileSync("components/TimetableView.tsx", tt, "utf8");
console.log("Updated TimetableView.tsx with Smart Timetable Gap Finder.");

// ==========================================
// 3. Wire callbacks & props in app/page.tsx
// ==========================================
let page = fs.readFileSync("app/page.tsx", "utf8");

if (!page.includes("studyProfile={studyProfile}")) {
  page = page.replace(
    `            dimPastClasses={timetableDimPastClasses}`,
    `            dimPastClasses={timetableDimPastClasses}
            studyProfile={studyProfile}
            examReadiness={examReadiness}`
  );
}

const oldCbTag = `              <CourseBooksView
                courses={Array.from(
                  new Set(
                    scheduleClasses
                      .map((c) => {
                        const candidate = (c.title || c.course || "").trim();
                        return candidate;
                      })
                      .filter(Boolean)
                  )
                )}
                initialSubject={selectedBookSubject}
                workspaceId={activeWorkspace?.id}
              />`;

const newCbTag = `              <CourseBooksView
                courses={Array.from(
                  new Set(
                    scheduleClasses
                      .map((c) => {
                        const candidate = (c.title || c.course || "").trim();
                        return candidate;
                      })
                      .filter(Boolean)
                  )
                )}
                initialSubject={selectedBookSubject}
                workspaceId={activeWorkspace?.id}
                onCreateSlideNote={({ course, bookTitle, pageNumber, slideText }) => {
                  const matchingFolder = folders.find(
                    (f) => f.name.toLowerCase().includes(course.toLowerCase()) || course.toLowerCase().includes(f.name.toLowerCase())
                  );
                  const noteTitle = \`\${bookTitle} — Slide \${pageNumber}\`;
                  const excerpt = slideText
                    ? slideText.slice(0, 900) + (slideText.length > 900 ? "..." : "")
                    : "_No selectable text detected on this slide._";
                  const md = \`# \${noteTitle}\\n\\n> **Source:** \${bookTitle} (Slide \${pageNumber}) • **Course:** \${course}\\n\\n## Slide Extract\\n\${excerpt}\\n\\n## Key Takeaways\\n- \`;
                  const newPage: PageDoc = {
                    id: "page-" + Date.now(),
                    title: noteTitle,
                    jsonContent: "",
                    markdown: md,
                    folderId: matchingFolder?.id,
                    color: matchingFolder?.color || "indigo",
                    workspaceId: activeWorkspace?.id || "ws_default",
                  };
                  setPages((prev) => [...prev, newPage]);
                  setActivePageId(newPage.id);
                  setActiveTab("notes");
                  saveNoteFile(newPage.id, newPage.title, "", md, {
                    folderId: newPage.folderId,
                    color: newPage.color,
                    workspaceId: activeWorkspace?.id || "ws_default",
                  });
                  triggerInAppNotification(
                    "Slide Linked to Note",
                    \`Created "\${noteTitle}" in Notes.\`,
                    "info"
                  );
                }}
                onCreateSlideFlashcard={({ course, bookTitle, pageNumber, slideText }) => {
                  const question = \`[\${bookTitle} • Slide \${pageNumber}] Explain the key concept on this slide:\`;
                  const answer = slideText
                    ? slideText.slice(0, 600) + (slideText.length > 600 ? "..." : "")
                    : \`Review \${bookTitle}, Slide \${pageNumber}.\`;
                  const newCard = {
                    id: "card-" + Date.now(),
                    question,
                    answer,
                    easeFactor: 2.5,
                    intervalDays: 1,
                    nextReviewDate: toLocalDateKey(new Date()),
                  };
                  setDecks((prev) => {
                    const existingIdx = prev.findIndex(
                      (d) =>
                        (d.course || d.subject || d.title || "").toLowerCase().includes(course.toLowerCase()) ||
                        course.toLowerCase().includes((d.course || d.subject || d.title || "").toLowerCase())
                    );
                    if (existingIdx !== -1) {
                      return prev.map((d, idx) =>
                        idx === existingIdx ? { ...d, cards: [...d.cards, newCard] } : d
                      );
                    }
                    return [
                      ...prev,
                      {
                        id: "deck-" + Date.now(),
                        title: \`\${course} — Slide Deck\`,
                        course,
                        subject: course,
                        cards: [newCard],
                      },
                    ];
                  });
                  triggerInAppNotification(
                    "Slide Flashcard Created",
                    \`Added Slide \${pageNumber} card to \${course} deck.\`,
                    "info"
                  );
                }}
              />`;

if (!page.includes(oldCbTag)) throw new Error("Could not match <CourseBooksView in app/page.tsx");
page = page.replace(oldCbTag, newCbTag);

fs.writeFileSync("app/page.tsx", page, "utf8");
console.log("Wired Slide-to-Note, Slide-to-Card, and Smart Gaps in app/page.tsx.");
