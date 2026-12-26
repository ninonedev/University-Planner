import React, { useState, useEffect, useMemo } from "react";
import { useGlidingIndicator } from "@/lib/motion";
import {
  GraduationCap,
  RotateCw,
  Plus,
  Hourglass,
  Star,
  Compass,
  Trash2,
  Check,
  Folder,
  Award,
  ChevronDown,
  Search,
  Filter,
  CheckCircle2,
  TrendingUp,
  Flame,
  ArrowRight,
  CalendarPlus,
  BookOpen,
} from "lucide-react";
import type { ExamReadinessCourse } from "@/app/page";
import type { ParsedClassSession } from "@/lib/icsParser";
import type { FlashcardDeck } from "@/lib/storage";

interface NoteFolder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

interface PageDoc {
  id: string;
  folderId?: string;
  title: string;
  content?: string;
  markdown?: string;
  jsonContent?: any;
}

interface GradesViewProps {
  scheduleClasses?: ParsedClassSession[];
  examReadiness: ExamReadinessCourse[];
  setExamReadiness: React.Dispatch<React.SetStateAction<ExamReadinessCourse[]>>;
  setTrashedExams: React.Dispatch<React.SetStateAction<ExamReadinessCourse[]>>;
  decks?: FlashcardDeck[];
  folders: NoteFolder[];
  pages: PageDoc[];
  setActivePageId: (id: string) => void;
  setActiveTab: (tab: any) => void;
  setLinkingExam: (exam: ExamReadinessCourse) => void;
  newTopicText: Record<string, string>;
  setNewTopicText: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  syncExamsFromCalendar: () => number;
  triggerInAppNotification: (title: string, body: string, type?: "timer" | "task" | "exam" | "info") => void;
  onOpenCourseHub?: (courseName: string) => void;
  onGenerateStudyPlan?: (examId: string) => void;
}

export type GradingScale = "eu_ects" | "austrian" | "gpa4" | "percent";

const EU_GRADE_POINTS: Record<string, number> = {
  A: 4.0,
  B: 3.5,
  C: 3.0,
  D: 2.5,
  E: 2.0,
  FX: 0.0,
  F: 0.0,
};

export default function GradesView({
  scheduleClasses = [],
  examReadiness,
  setExamReadiness,
  setTrashedExams,
  decks = [],
  folders,
  pages,
  setActivePageId,
  setActiveTab,
  setLinkingExam,
  newTopicText,
  setNewTopicText,
  syncExamsFromCalendar,
  triggerInAppNotification,
  onOpenCourseHub,
  onGenerateStudyPlan,
}: GradesViewProps) {
  const [scale, setScale] = useState<GradingScale>("eu_ects");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ready" | "in_progress" | "needs_focus">("all");
  const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
  const [openCodePickerId, setOpenCodePickerId] = useState<string | null>(null);

  const availableCourses = useMemo(() => {
    const map = new Map<string, { code: string; title: string; subtitle: string; folderId?: string }>();

    for (const s of scheduleClasses) {
      const code = (s.courseCodeId || "").trim().toUpperCase();
      const title = (s.course || s.title || "").trim();
      if (!code && !title) continue;
      const key = code || title.toLowerCase();
      if (!map.has(key)) {
        const matchedFolder = folders.find(
          (f) =>
            (code && f.name.toLowerCase().includes(code.toLowerCase())) ||
            (title && f.name.toLowerCase().includes(title.toLowerCase()))
        );
        map.set(key, {
          code: code || title.slice(0, 8).toUpperCase(),
          title: title || code,
          subtitle: [s.courseType, s.instructor].filter(Boolean).join(" • ") || "Imported timetable course",
          folderId: matchedFolder?.id,
        });
      }
    }

    for (const f of folders) {
      const codeMatch = f.name.match(/\b(\d{3}\.\d{3}|\d{6})\b/);
      const code = codeMatch ? codeMatch[1] : f.name.slice(0, 8).toUpperCase();
      const key = code || f.name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          code,
          title: f.name,
          subtitle: "Note folder subject",
          folderId: f.id,
        });
      }
    }

    return Array.from(map.values());
  }, [scheduleClasses, folders]);
  const {
    containerRef: gradeFilterDockRef,
    setItemRef: setGradeFilterItemRef,
    rect: gradeFilterPillRect,
  } = useGlidingIndicator<"all" | "ready" | "in_progress" | "needs_focus">(statusFilter, [examReadiness.length]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("uni_planner_grading_scale");
      if (saved === "eu_ects" || saved === "austrian" || saved === "gpa4" || saved === "percent") {
        setScale(saved as GradingScale);
      }
    } catch (e) {}
  }, []);

  const [dateFormat, setDateFormat] = useState<"eu" | "us">("eu");

  useEffect(() => {
    try {
      const df = localStorage.getItem("uni_planner_date_format");
      if (df === "us" || df === "eu") setDateFormat(df);
    } catch (e) {}

    const onDateFormatChange = (e: Event) => {
      const custom = e as CustomEvent<"eu" | "us">;
      if (custom.detail === "eu" || custom.detail === "us") {
        setDateFormat(custom.detail);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "uni_planner_date_format" && (e.newValue === "eu" || e.newValue === "us")) {
        setDateFormat(e.newValue);
      }
    };
    window.addEventListener("uni_planner_date_format_change", onDateFormatChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("uni_planner_date_format_change", onDateFormatChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // One-time cleanup of leftover dummy "First Review Chapter" topics
  useEffect(() => {
    const hasDummy = examReadiness.some((ex) =>
      ex.topics.some((t) => t.name === "First Review Chapter" && !t.completed)
    );
    if (hasDummy) {
      setExamReadiness(
        examReadiness.map((ex) => ({
          ...ex,
          topics: ex.topics.filter((t) => !(t.name === "First Review Chapter" && !t.completed)),
        }))
      );
    }
  }, [examReadiness.length]);

  const formatDisplayDate = (iso: string) => {
    if (!iso) return dateFormat === "eu" ? "DD / MM / YYYY" : "MM / DD / YYYY";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    const [y, m, d] = parts;
    return dateFormat === "eu" ? `${d} / ${m} / ${y}` : `${m} / ${d} / ${y}`;
  };

  const changeScale = (newScale: GradingScale) => {
    setScale(newScale);
    try {
      localStorage.setItem("uni_planner_grading_scale", newScale);
    } catch (e) {}
  };

  const isGradeValidForScale = (g: number) => {
    if (scale === "eu_ects" || scale === "gpa4") return g >= 0 && g <= 4.0;
    if (scale === "austrian") return g >= 1.0 && g <= 5.0;
    return g >= 0 && g <= 100;
  };

  const computeWeightedAverage = () => {
    const getScoreForScale = (e: ExamReadinessCourse) => {
      if (scale === "percent") return e.percentage;
      return e.grade;
    };

    const graded = examReadiness.filter((e) => {
      if (e.passStatus) return false;
      const val = getScoreForScale(e);
      return typeof val === "number" && !isNaN(val) && isGradeValidForScale(val) && (e.ects || 0) > 0;
    });

    const totalWeighted = graded.reduce((sum, e) => sum + (getScoreForScale(e)! * (e.ects || 0)), 0);
    const totalEcts = graded.reduce((sum, e) => sum + (e.ects || 0), 0);
    const avg = totalEcts > 0 ? totalWeighted / totalEcts : null;

    const withPercent = examReadiness.filter(
      (e) => typeof e.percentage === "number" && !isNaN(e.percentage) && e.percentage >= 0 && e.percentage <= 100 && (e.ects || 0) > 0
    );
    const pctEcts = withPercent.reduce((sum, e) => sum + (e.ects || 0), 0);
    const avgPercent = pctEcts > 0
      ? withPercent.reduce((sum, e) => sum + (e.percentage! * (e.ects || 0)), 0) / pctEcts
      : null;

    const passedCount = examReadiness.filter((e) => e.passStatus === "passed").length;
    const failedCount = examReadiness.filter((e) => e.passStatus === "failed").length;

    return { avg, totalEcts, count: graded.length, avgPercent, passedCount, failedCount };
  };

  const { avg: weightedAvg, totalEcts, avgPercent, passedCount, failedCount } = computeWeightedAverage();

  const getScaleVerdict = (val: number) => {
    if (scale === "eu_ects") {
      if (val >= 3.75) return { grade: "Grade A", label: "Excellent", color: "text-emerald-400" };
      if (val >= 3.25) return { grade: "Grade B", label: "Very Good", color: "text-blue-400" };
      if (val >= 2.75) return { grade: "Grade C", label: "Good", color: "text-cyan-400" };
      if (val >= 2.25) return { grade: "Grade D", label: "Satisfactory", color: "text-amber-400" };
      if (val >= 2.0) return { grade: "Grade E", label: "Sufficient", color: "text-orange-400" };
      return { grade: "Grade F", label: "Fail", color: "text-rose-400" };
    }
    if (scale === "austrian") {
      if (val <= 1.5) return { grade: val.toFixed(2), label: "Mit Auszeichnung", color: "text-amber-400" };
      if (val <= 2.0) return { grade: val.toFixed(2), label: "Sehr gut", color: "text-emerald-400" };
      if (val <= 3.0) return { grade: val.toFixed(2), label: "Gut", color: "text-blue-400" };
      if (val <= 4.0) return { grade: val.toFixed(2), label: "Bestanden", color: "text-zinc-400" };
      return { grade: val.toFixed(2), label: "Nicht genügend", color: "text-rose-400" };
    }
    if (scale === "gpa4") {
      if (val >= 3.8) return { grade: val.toFixed(2), label: "Summa Cum Laude", color: "text-amber-400" };
      if (val >= 3.5) return { grade: val.toFixed(2), label: "Magna Cum Laude", color: "text-emerald-400" };
      if (val >= 3.0) return { grade: val.toFixed(2), label: "Honors", color: "text-blue-400" };
      if (val >= 2.0) return { grade: val.toFixed(2), label: "Good Standing", color: "text-zinc-400" };
      return { grade: val.toFixed(2), label: "Probation", color: "text-rose-400" };
    }
    return {
      grade: `${val.toFixed(1)}%`,
      label: val >= 60 ? "Passing" : "Failing",
      color: val >= 60 ? "text-emerald-400" : "text-rose-400"
    };
  };

  // Helper to add one or multiple comma-separated topics
  const handleAddTopics = (examId: string) => {
    const raw = newTopicText[examId]?.trim();
    if (!raw) return;

    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;

    const newItems = parts.map((name, i) => ({
      id: "top-" + Date.now() + "-" + i,
      name,
      completed: false,
    }));

    setExamReadiness((prev) =>
      prev.map((x) => (x.id === examId ? { ...x, topics: [...x.topics, ...newItems] } : x))
    );
    setNewTopicText({ ...newTopicText, [examId]: "" });
  };

  // Filtered exams
  const filteredExams = useMemo(() => {
    return examReadiness.filter((exam) => {
      const matchesSearch =
        exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exam.courseCode.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (statusFilter === "ready") return exam.confidence >= 4;
      if (statusFilter === "in_progress") return exam.confidence === 3;
      if (statusFilter === "needs_focus") return exam.confidence < 3;
      return true;
    });
  }, [examReadiness, searchQuery, statusFilter]);

  const SCALE_OPTIONS: { id: GradingScale; title: string; shortLabel: string; desc: string }[] = [
    { id: "eu_ects", title: "EU ECTS (A–F)", shortLabel: "EU ECTS (A–F)", desc: "European credit transfer letter scale" },
    { id: "austrian", title: "AT Noten (1–5)", shortLabel: "AT Noten (1–5)", desc: "Austrian university grading (1 Sehr gut – 5)" },
    { id: "gpa4", title: "US GPA (4.0)", shortLabel: "US GPA (4.0)", desc: "Standard 4.0 cumulative grade point scale" },
    { id: "percent", title: "Percentage (%)", shortLabel: "Percentage (%)", desc: "0–100% raw weighted exam score" },
  ];

  const activeScaleMeta = SCALE_OPTIONS.find((s) => s.id === scale) || SCALE_OPTIONS[0];

  return (
    <div className="space-y-5 w-full pb-6 lg:pb-0 lg:h-[calc(100dvh-84px)] lg:flex lg:flex-col lg:overflow-hidden [contain:layout_paint] motion-view-enter">
      {/* Top Header Bar */}
      <div className="shrink-0 pb-3.5 border-b border-white/[0.07] flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Grades &amp; Exam Readiness
            </h1>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Track weighted GPA, ECTS credits, and exam prep checklists
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Grading Scale Popover (Templates-style Liquid Glass) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setScaleMenuOpen((prev) => !prev)}
              className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill text-xs font-medium transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer ${
                scaleMenuOpen ? "border-white/[0.12] text-white bg-white/[0.08]" : "text-zinc-300 hover:text-white"
              }`}
              title="Select Grading Scale"
            >
              <Award className={`w-3.5 h-3.5 shrink-0 transition-colors ${scaleMenuOpen ? "text-sky-300" : "text-zinc-300"}`} />
              <span className="leading-none">{activeScaleMeta.shortLabel}</span>
              <ChevronDown
                className={`w-3 h-3 shrink-0 transition-transform duration-200 ${
                  scaleMenuOpen ? "rotate-180 text-sky-300" : "text-zinc-400"
                }`}
              />
            </button>

            {scaleMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setScaleMenuOpen(false)} />
                <div
                  style={{ transformOrigin: "top right" }}
                  className="absolute right-0 top-full mt-2 w-72 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2 z-50 space-y-1 motion-pop-origin"
                >
                  {SCALE_OPTIONS.map((opt) => {
                    const selected = scale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          changeScale(opt.id);
                          setScaleMenuOpen(false);
                        }}
                        className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                          selected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                            <Award className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{opt.title}</div>
                            <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{opt.desc}</p>
                          </div>
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Sync Button */}
          <button
            type="button"
            onClick={() => {
              const count = syncExamsFromCalendar();
              if (count > 0) {
                triggerInAppNotification("Exams Synced", `${count} exam(s) imported from calendar.`, "exam");
              } else {
                triggerInAppNotification("Calendar Up to Date", "No new exams found in timetable.", "info");
              }
            }}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl apple-liquid-pill text-zinc-300 hover:text-white font-medium text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 active:scale-95 cursor-pointer"
            title="Scan imported calendar for exam sessions"
          >
            <RotateCw className="w-3.5 h-3.5 text-sky-300" />
            <span className="leading-none">Sync</span>
          </button>

          {/* Add Target Button (Cerulean Liquid Glass Primary CTA) */}
          <button
            type="button"
            onClick={() => {
              const newId = "exam-" + Date.now();
              const newExam: ExamReadinessCourse = {
                id: newId,
                courseCode: "COURSE",
                title: "New Exam",
                examDate: (() => {
                  const d = new Date(Date.now() + 14 * 86400000);
                  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                })(),
                confidence: 3,
                ects: 3.0,
                grade: scale === "eu_ects" ? 4.0 : scale === "austrian" ? 1.0 : scale === "gpa4" ? 4.0 : 90,
                topics: [],
              };
              setExamReadiness([...examReadiness, newExam]);
            }}
            className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 hover:text-white font-semibold text-xs transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] text-sky-300" />
            <span className="leading-none">Add Target</span>
          </button>
        </div>
      </div>
      {/* 2-Column Workspace Layout */}
      <div className={`grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start lg:items-stretch lg:min-h-0 ${filteredExams.length > 0 ? "lg:flex-1" : ""}`}>
        {/* Left Main Column */}
        <div className="min-w-0 space-y-4 flex flex-col lg:h-full lg:min-h-0">
          {/* Filter & Search Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-2.5 rounded-2xl apple-liquid-panel">
        <div className="flex items-center gap-2 w-full sm:w-auto flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <input
            type="text"
            placeholder="Search exams, courses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-full"
          />
        </div>

        {/* Filter Pills */}
        <div
          ref={gradeFilterDockRef as React.RefObject<HTMLDivElement>}
          className="relative flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10 self-start sm:self-auto overflow-x-auto"
        >
          {gradeFilterPillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${gradeFilterPillRect.left}px, ${gradeFilterPillRect.top}px, 0)`,
                width: `${gradeFilterPillRect.width}px`,
                height: `${gradeFilterPillRect.height}px`,
                transition:
                  "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), width 210ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-[7px] apple-liquid-glass-active shadow-sm z-0 will-change-transform"
            />
          )}
          <button
            type="button"
            ref={setGradeFilterItemRef("all")}
            onClick={() => setStatusFilter("all")}
            className={`relative z-10 px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "all" ? "text-white font-semibold" : "text-zinc-400 hover:text-white"
            }`}
          >
            All ({examReadiness.length})
          </button>
          <button
            type="button"
            ref={setGradeFilterItemRef("ready")}
            onClick={() => setStatusFilter("ready")}
            className={`relative z-10 px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "ready" ? "text-emerald-300 font-semibold" : "text-zinc-400 hover:text-white"
            }`}
          >
            Ready
          </button>
          <button
            type="button"
            ref={setGradeFilterItemRef("in_progress")}
            onClick={() => setStatusFilter("in_progress")}
            className={`relative z-10 px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "in_progress" ? "text-sky-300 font-semibold" : "text-zinc-400 hover:text-white"
            }`}
          >
            In Progress
          </button>
          <button
            type="button"
            ref={setGradeFilterItemRef("needs_focus")}
            onClick={() => setStatusFilter("needs_focus")}
            className={`relative z-10 px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "needs_focus" ? "text-rose-300 font-semibold" : "text-zinc-400 hover:text-white"
            }`}
          >
            Needs Focus
          </button>
        </div>
      </div>

      {/* Exam Cards Grid/List */}
      <div className="space-y-4 lg:flex lg:flex-col lg:flex-1 lg:min-h-0 lg:overflow-y-auto overscroll-y-none custom-scrollbar lg:pr-1.5 lg:pb-0">
        {filteredExams.length === 0 ? (
          <div className="apple-liquid-glass text-center py-12 rounded-2xl border border-white/10 flex-1 flex flex-col items-center justify-center">
            <GraduationCap className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
            <div className="text-sm font-medium text-zinc-400">No exams match your current view</div>
            <p className="text-xs text-zinc-500 mt-1">Click &ldquo;Add Target&rdquo; or sync from your schedule</p>
          </div>
        ) : (
          filteredExams.map((exam) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const examDateObj = new Date(exam.examDate + "T00:00:00");
            const diffTime = examDateObj.getTime() - today.getTime();
            const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            const totalCount = exam.topics.length;
            const finishedCount = exam.topics.filter((t) => t.completed).length;
            const pct = totalCount > 0 ? Math.round((finishedCount / totalCount) * 100) : 0;

            const readinessBadge =
              exam.confidence >= 4
                ? { label: "Exam Ready", color: "text-emerald-300 bg-emerald-500/10 border-emerald-400/25" }
                : exam.confidence === 3
                ? { label: "In Progress", color: "text-sky-300 bg-sky-500/10 border-sky-400/25" }
                : { label: "Needs Focus", color: "text-rose-300 bg-rose-500/10 border-rose-400/25" };

            const urgencyPill =
              daysRemaining > 14
                ? { text: `${daysRemaining} days left`, color: "text-emerald-300 bg-emerald-500/10 border-emerald-400/25" }
                : daysRemaining > 3
                ? { text: `${daysRemaining} days left`, color: "text-sky-300 bg-sky-500/10 border-sky-400/25" }
                : daysRemaining > 0
                ? { text: `${daysRemaining} days left!`, color: "text-rose-300 bg-rose-500/10 border-rose-400/30" }
                : daysRemaining === 0
                ? { text: "Today!", color: "text-rose-300 bg-rose-500/20 border-rose-400/40 font-bold" }
                : { text: "Completed", color: "text-zinc-400 bg-white/[0.04] border-white/10" };

            return (
              <div
                key={exam.id}
                className="rounded-2xl apple-liquid-panel p-5 space-y-4 transition hover:border-white/20"
              >
                {/* Header Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative">
                        <div className="h-7 apple-liquid-pill inline-flex items-center gap-1 rounded-xl px-2.5 border border-white/12 focus-within:border-sky-400/45 transition">
                          <div className="relative inline-flex items-center">
                            <span className="invisible whitespace-pre text-xs tabular-nums font-bold pr-0.5 pointer-events-none select-none">
                              {(exam.courseCode === "COURSE" ? "" : exam.courseCode) || "CODE"}
                            </span>
                            <input
                              type="text"
                              size={1}
                              value={exam.courseCode === "COURSE" ? "" : exam.courseCode}
                              placeholder="CODE"
                              onFocus={() => {
                                if (availableCourses.length > 0) setOpenCodePickerId(exam.id);
                              }}
                              onChange={(e) => {
                                const val = e.target.value.toUpperCase();
                                setExamReadiness(
                                  examReadiness.map((x) => (x.id === exam.id ? { ...x, courseCode: val } : x))
                                );
                              }}
                              className="absolute inset-0 w-full h-full bg-transparent text-xs tabular-nums font-bold text-sky-300 placeholder:text-zinc-500 outline-none"
                            />
                          </div>
                          {availableCourses.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenCodePickerId((prev) => (prev === exam.id ? null : exam.id))
                              }
                              className="text-zinc-400 hover:text-white transition cursor-pointer p-0.5"
                              title="Pick from existing subjects"
                            >
                              <ChevronDown
                                className={`w-3 h-3 transition-transform duration-200 ${
                                  openCodePickerId === exam.id ? "rotate-180 text-sky-300" : ""
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        {openCodePickerId === exam.id && availableCourses.length > 0 && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setOpenCodePickerId(null)} />
                            <div
                              style={{ transformOrigin: "top left" }}
                              className="absolute left-0 top-full mt-2 w-80 rounded-2xl apple-liquid-panel border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.88)] p-2 z-50 space-y-1 motion-pop-origin max-h-72 overflow-y-auto custom-scrollbar"
                            >
                              <div className="px-2 py-1 text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 font-semibold">
                                Existing Subjects
                              </div>
                              {availableCourses.map((subj) => {
                                const isSelected = exam.courseCode === subj.code;
                                return (
                                  <button
                                    key={`${subj.code}-${subj.title}`}
                                    type="button"
                                    onClick={() => {
                                      setExamReadiness(
                                        examReadiness.map((x) =>
                                          x.id === exam.id
                                            ? {
                                                ...x,
                                                courseCode: subj.code,
                                                title:
                                                  !x.title || x.title === "New Exam"
                                                    ? subj.title
                                                    : x.title,
                                                linkedFolderId: x.linkedFolderId || subj.folderId,
                                              }
                                            : x
                                        )
                                      );
                                      setOpenCodePickerId(null);
                                    }}
                                    className={`w-full text-left p-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2.5 group ${
                                      isSelected ? "bg-white/[0.09]" : "hover:bg-white/[0.08]"
                                    }`}
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300 group-hover:text-white group-hover:border-white/25 transition shrink-0 mt-0.5">
                                        <BookOpen className="w-3.5 h-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-white truncate">
                                          <span className="text-sky-300 tabular-nums mr-1.5">{subj.code}</span>
                                          {subj.title}
                                        </div>
                                        <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                                          {subj.subtitle}
                                        </p>
                                      </div>
                                    </div>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <input
                        type="text"
                        value={exam.title}
                        placeholder="Exam title"
                        onChange={(e) => {
                          const val = e.target.value;
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, title: val } : x))
                          );
                        }}
                        className="bg-transparent hover:bg-white/[0.04] focus:bg-white/[0.06] border border-transparent focus:border-white/15 rounded-lg px-2 py-0.5 text-[15px] font-semibold text-white outline-none w-auto min-w-[120px] max-w-[260px] transition"
                      />
                    </div>

                    {/* Metadata Line */}
                    <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap pt-0.5">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-lg border shrink-0 ${readinessBadge.color}`}>
                        {readinessBadge.label}
                      </span>
                      <span className={`flex items-center gap-1 tabular-nums text-[11px] px-2 py-0.5 rounded-lg border ${urgencyPill.color}`}>
                        <Hourglass className="w-3 h-3" />
                        {urgencyPill.text}
                      </span>

                      <span className="text-white/20">•</span>

                      <div className="relative apple-liquid-pill rounded-lg px-2.5 py-0.5 text-xs text-zinc-300 hover:text-white tabular-nums inline-flex items-center cursor-pointer transition">
                        <span>{formatDisplayDate(exam.examDate)}</span>
                        <input
                          type="date"
                          value={exam.examDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, examDate: val } : x))
                            );
                          }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          aria-label="Exam date"
                        />
                      </div>

                      {/* Linked Note Folder Badge if attached */}
                      {exam.linkedFolderId && (
                        <>
                          <span className="text-white/20">•</span>
                          <span className="flex items-center gap-1 text-[11px] text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded-lg border border-sky-400/25">
                            <Folder className="w-3 h-3" />
                            {folders.find((f) => f.id === exam.linkedFolderId)?.name || "Folder Linked"}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Header Controls: ECTS, Grade, Stars, Hub, Trash */}
                  <div className="flex items-center gap-2 self-end md:self-center flex-wrap">
                    {/* ECTS Input */}
                    <div className="h-7 apple-liquid-pill inline-flex items-center gap-1.5 rounded-xl px-2.5 text-xs">
                      <span className="text-[10px] text-zinc-500 tabular-nums">ECTS</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="30"
                        placeholder="3.0"
                        value={exam.ects ?? ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, ects: val } : x))
                          );
                        }}
                        className="bg-transparent w-8 tabular-nums text-sky-300 outline-none text-right font-semibold"
                      />
                    </div>

                    {/* Grade Selector */}
                    <div className="h-7 apple-liquid-pill inline-flex items-center gap-1 rounded-xl px-2.5 text-xs">
                      <span className="text-[10px] text-zinc-500 tabular-nums">{scale === "eu_ects" ? "LETTER" : scale === "austrian" ? "NOTE" : scale === "gpa4" ? "GPA" : "SCORE"}</span>
                      {scale === "eu_ects" ? (
                        <select
                          value={
                            exam.grade === 4.0
                              ? "A"
                              : exam.grade === 3.5
                              ? "B"
                              : exam.grade === 3.0
                              ? "C"
                              : exam.grade === 2.5
                              ? "D"
                              : exam.grade === 2.0
                              ? "E"
                              : exam.grade === 0.0
                              ? "F"
                              : ""
                          }
                          onChange={(e) => {
                            const letter = e.target.value;
                            const point = letter ? EU_GRADE_POINTS[letter] : undefined;
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, grade: point } : x))
                            );
                          }}
                          className="bg-transparent tabular-nums font-bold text-sky-300 outline-none cursor-pointer pr-1.5 min-w-[2.25rem]"
                        >
                          <option value="" className="bg-zinc-950 text-zinc-400">—</option>
                          <option value="A" className="bg-zinc-950 text-white">A</option>
                          <option value="B" className="bg-zinc-950 text-white">B</option>
                          <option value="C" className="bg-zinc-950 text-white">C</option>
                          <option value="D" className="bg-zinc-950 text-white">D</option>
                          <option value="E" className="bg-zinc-950 text-white">E</option>
                          <option value="F" className="bg-zinc-950 text-white">F</option>
                        </select>
                      ) : scale === "austrian" ? (
                        <select
                          value={exam.grade !== undefined && exam.grade !== null ? String(Math.round(exam.grade)) : ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseInt(e.target.value, 10);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, grade: val } : x))
                            );
                          }}
                          className="bg-transparent tabular-nums font-bold text-sky-300 outline-none cursor-pointer pr-1.5 min-w-[2.5rem]"
                        >
                          <option value="" className="bg-zinc-950 text-zinc-400">—</option>
                          <option value="1" className="bg-zinc-950 text-white">1 (Sehr gut)</option>
                          <option value="2" className="bg-zinc-950 text-white">2 (Gut)</option>
                          <option value="3" className="bg-zinc-950 text-white">3 (Befriedigend)</option>
                          <option value="4" className="bg-zinc-950 text-white">4 (Genügend)</option>
                          <option value="5" className="bg-zinc-950 text-white">5 (Nicht genügend)</option>
                        </select>
                      ) : (
                        <input
                          type="number"
                          step={scale === "gpa4" ? "0.1" : "1"}
                          min="0"
                          max={scale === "gpa4" ? "4.0" : "100"}
                          placeholder="—"
                          value={scale === "percent" ? (exam.percentage ?? "") : (exam.grade ?? "")}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                            setExamReadiness(
                              examReadiness.map((x) =>
                                x.id === exam.id
                                  ? scale === "percent"
                                    ? { ...x, percentage: val }
                                    : { ...x, grade: val }
                                  : x
                              )
                            );
                          }}
                          className={`bg-transparent ${scale === "gpa4" ? "w-7" : "w-9"} tabular-nums text-sky-300 placeholder:text-zinc-500 placeholder:font-normal focus:placeholder:opacity-0 outline-none text-center font-semibold`}
                        />
                      )}
                    </div>

                    {/* Simultaneous Percentage (%) Pill */}
                    {scale !== "percent" && (
                      <div className="h-7 apple-liquid-pill inline-flex items-center gap-1 rounded-xl px-2.5 text-xs">
                        <input
                          type="number"
                          step="1"
                          min="0"
                          max="100"
                          placeholder="—"
                          value={exam.percentage ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, percentage: val } : x))
                            );
                          }}
                          className="bg-transparent w-7 tabular-nums text-sky-300 placeholder:text-zinc-500 placeholder:font-normal focus:placeholder:opacity-0 outline-none text-center font-semibold"
                        />
                        <span className="text-[10px] text-zinc-500">%</span>
                      </div>
                    )}

                    {/* Pass / Not Passed Toggle Pill */}
                    <button
                      type="button"
                      onClick={() => {
                        const next =
                          !exam.passStatus
                            ? "passed"
                            : exam.passStatus === "passed"
                            ? "failed"
                            : undefined;
                        setExamReadiness(
                          examReadiness.map((x) => (x.id === exam.id ? { ...x, passStatus: next } : x))
                        );
                      }}
                      title="Click to cycle: Unmarked → Passed → Not Passed (excluded from grade avg)"
                      className={`h-7 inline-flex items-center px-2.5 rounded-xl border text-[11px] font-medium transition cursor-pointer active:scale-95 ${
                        exam.passStatus === "passed"
                          ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                          : exam.passStatus === "failed"
                          ? "bg-rose-500/15 border-rose-400/35 text-rose-300"
                          : "apple-liquid-pill text-zinc-400 hover:text-white"
                      }`}
                    >
                      {exam.passStatus === "passed"
                        ? "Passed"
                        : exam.passStatus === "failed"
                        ? "Not Passed"
                        : "P/F"}
                    </button>

                    {/* Star Confidence Rating */}
                    <div className="h-7 apple-liquid-pill inline-flex items-center gap-0.5 rounded-xl px-2">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => {
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, confidence: starVal } : x))
                            );
                          }}
                          className="p-0.5 hover:scale-125 transition cursor-pointer"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              starVal <= exam.confidence
                                ? "text-sky-400 fill-sky-400"
                                : "text-zinc-700"
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    {/* Generate Spaced Study Plan */}
                    {onGenerateStudyPlan && (
                      <button
                        type="button"
                        onClick={() => onGenerateStudyPlan(exam.id)}
                        className="h-7 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-semibold text-emerald-200 inline-flex items-center gap-1 transition cursor-pointer active:scale-95"
                        title="Distribute uncompleted syllabus topics across your Academic Planner up to exam day"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Study Plan</span>
                      </button>
                    )}

                    {/* Open in Course Hub */}
                    {onOpenCourseHub && (
                      <button
                        type="button"
                        onClick={() => onOpenCourseHub(exam.title || exam.courseCode)}
                        className="h-7 px-2.5 rounded-xl apple-liquid-pill hover:border-white/25 text-[11px] font-semibold text-sky-300 hover:text-white inline-flex items-center gap-1 transition cursor-pointer active:scale-95"
                        title="Open Unified Course Hub"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Hub</span>
                      </button>
                    )}

                    {/* Delete Exam Target */}
                    <button
                      type="button"
                      onClick={() => {
                        setExamReadiness(examReadiness.filter((x) => x.id !== exam.id));
                        setTrashedExams((prev) => [...prev, exam]);
                        triggerInAppNotification("Moved to Trash", `"${exam.title}" moved to trash.`, "info");
                      }}
                      className="p-1.5 rounded-xl hover:bg-rose-500/15 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                      title="Delete Target"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                {(() => {
                  const codeKey = (exam.courseCode || "").trim().toLowerCase();
                  const titleKey = (exam.title || "").trim().toLowerCase();
                  const matchedDecks = (decks || []).filter((d) => {
                    const hay = `${d.course || ""} ${d.subject || ""} ${d.title || ""}`.toLowerCase();
                    return (codeKey && hay.includes(codeKey)) || (titleKey && hay.includes(titleKey));
                  });
                  const allLinkedCards = matchedDecks.flatMap((d) => d.cards || []);
                  const totalLinked = allLinkedCards.length;
                  const masteredLinked = allLinkedCards.filter(
                    (c) => (c.intervalDays || 0) >= 3 || (c.easeFactor || 2.5) >= 2.6
                  ).length;
                  const flashcardMastery = totalLinked > 0 ? Math.round((masteredLinked / totalLinked) * 100) : null;
                  return (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 tabular-nums">
                        <span>Revision Progress ({finishedCount}/{totalCount} topics)</span>
                        <div className="flex items-center gap-2.5">
                          {flashcardMastery !== null && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("flashcards")}
                              className="text-[11px] px-2 py-0.5 rounded-full apple-liquid-pill text-sky-300 hover:text-white transition cursor-pointer"
                              title="Open linked flashcard decks"
                            >
                              Flashcard Mastery: {flashcardMastery}% ({masteredLinked}/{totalLinked})
                            </button>
                          )}
                          <span className="text-white font-semibold">{pct}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-sky-400/75 h-full rounded-full transition-[width] duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Topics Checklist */}
                <div className="space-y-2 pt-1">
                  <div className="divide-y divide-white/[0.05] max-h-60 overflow-y-auto custom-scrollbar pr-1">
                    {exam.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-center justify-between px-2 py-2 hover:bg-white/[0.03] rounded-lg transition-colors duration-150 group"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                            const updated = exam.topics.map((t) => {
                              if (t.id !== topic.id) return t;
                              const nextCompleted = !t.completed;
                              return { ...t, completed: nextCompleted, completedAt: nextCompleted ? todayStr : undefined };
                            });
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, topics: updated } : x))
                            );
                          }}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div
                            className={`w-4 h-4 rounded-md border flex items-center justify-center transition ${
                              topic.completed
                                ? "bg-emerald-500 border-emerald-500 text-black shadow-sm shadow-emerald-500/30"
                                : "border-white/[0.12] group-hover:border-white/45"
                            }`}
                          >
                            {topic.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span
                            className={`text-xs truncate transition ${
                              topic.completed ? "line-through text-zinc-500" : "text-zinc-200"
                            }`}
                          >
                            {topic.name}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = exam.topics.filter((t) => t.id !== topic.id);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, topics: updated } : x))
                            );
                          }}
                          className="text-zinc-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 p-1 transition cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Topics Input Strip */}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Add topic or chapter (separate multiple with commas)..."
                      value={newTopicText[exam.id] || ""}
                      onChange={(e) =>
                        setNewTopicText({ ...newTopicText, [exam.id]: e.target.value })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleAddTopics(exam.id);
                        }
                      }}
                      className="apple-liquid-pill flex-1 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-white/25 transition"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTopics(exam.id)}
                      className="h-8 px-3.5 apple-liquid-pill text-zinc-200 hover:text-white text-xs font-semibold rounded-xl transition cursor-pointer active:scale-95"
                    >
                      Add
                    </button>

                    <button
                      type="button"
                      onClick={() => setLinkingExam(exam)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 apple-liquid-pill text-zinc-300 hover:text-white text-xs font-medium rounded-xl transition cursor-pointer active:scale-95"
                    >
                      <Folder className="w-3.5 h-3.5 text-sky-300" />
                      <span>{exam.linkedFolderId ? "Change Folder" : "Link Folder"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
        </div>

        {/* Right Overview Rail */}
        <aside className="flex flex-col gap-4 lg:max-h-full lg:min-h-0">
          {(() => {
            const totalExams = examReadiness.length;
            const allTopics = examReadiness.flatMap((e) => e.topics);
            const completedTopics = allTopics.filter((t) => t.completed).length;
            const overallPercent =
              allTopics.length > 0 ? Math.round((completedTopics / allTopics.length) * 100) : 0;
            const avgConf =
              totalExams > 0
                ? (examReadiness.reduce((sum, e) => sum + e.confidence, 0) / totalExams).toFixed(1)
                : "0";
            const verdict = weightedAvg !== null ? getScaleVerdict(weightedAvg) : null;

            const upcoming = [...examReadiness]
              .filter((e) => e.examDate)
              .map((e) => {
                const target = new Date(e.examDate + "T00:00:00");
                const now = new Date();
                const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const diffDays = Math.ceil((target.getTime() - today.getTime()) / 86400000);
                return { exam: e, diffDays };
              })
              .sort((a, b) => a.diffDays - b.diffDays);

            return (
              <>
                {/* Overview Card */}
                <div className="shrink-0 p-4 rounded-2xl apple-liquid-panel space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Overview
                    </span>
                    <span className="text-xs font-bold text-white tabular-nums">
                      {overallPercent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400/75 transition-[width] duration-300"
                      style={{ width: `${overallPercent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                      <span className="text-[11px] text-zinc-500">Targets</span>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {totalExams}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                      <span className="text-[11px] text-zinc-500">Mastery</span>
                      <div className="text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                        {completedTopics}
                        <span className="text-xs text-zinc-500 font-normal">/{allTopics.length}</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                      <span className="text-[11px] text-zinc-500">Readiness</span>
                      <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                        {avgConf}
                        <span className="text-xs text-zinc-500 font-normal"> / 5</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] min-w-0">
                      <span className="text-[11px] text-zinc-500 truncate block">
                        {scale === "eu_ects"
                          ? "EU ECTS"
                          : scale === "austrian"
                          ? "Grade Avg"
                          : scale === "gpa4"
                          ? "GPA"
                          : "Average"}
                      </span>
                      <div className="text-xl font-bold text-sky-300 tabular-nums mt-0.5 truncate">
                        {weightedAvg !== null
                          ? scale === "eu_ects"
                            ? verdict?.grade ?? "—"
                            : scale === "percent"
                            ? `${weightedAvg.toFixed(1)}%`
                            : weightedAvg.toFixed(2)
                          : "—"}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-zinc-500 pt-0.5 truncate">
                    {verdict ? (
                      <div className="space-y-0.5">
                        <span className={`${verdict.color} font-medium block`}>
                          {verdict.label} • {totalEcts} ECTS
                          {scale !== "percent" && avgPercent !== null ? ` • ${avgPercent.toFixed(1)}%` : ""}
                        </span>
                        {(passedCount > 0 || failedCount > 0) && (
                          <span className="text-[10px] text-zinc-500 block">
                            {passedCount > 0 ? `${passedCount} Passed` : ""}
                            {passedCount > 0 && failedCount > 0 ? " • " : ""}
                            {failedCount > 0 ? `${failedCount} Not Passed` : ""}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span>{totalEcts > 0 ? `${totalEcts} ECTS registered` : "Add ECTS & grades to weight average"}</span>
                    )}
                  </div>
                </div>

                {/* Upcoming Exams Card */}
                <div className="rounded-2xl apple-liquid-panel overflow-hidden flex flex-col min-h-0">
                  <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Upcoming
                    </span>
                    <span className="text-[10px] text-zinc-500 tabular-nums">
                      {upcoming.length} scheduled
                    </span>
                  </div>
                  {upcoming.length === 0 ? (
                    <p className="text-xs text-zinc-500 px-4 py-4">
                      No exam dates added yet.
                    </p>
                  ) : (
                    <div className="p-2.5 space-y-1.5 overflow-y-auto overscroll-y-none custom-scrollbar min-h-0">
                      {upcoming.map(({ exam, diffDays }) => (
                        <div
                          key={exam.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-zinc-200 truncate">
                              {exam.title || "Untitled Exam"}
                            </div>
                            <div className="text-[10px] text-zinc-500 truncate">
                              {exam.courseCode || "COURSE"}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-lg border shrink-0 ${
                              diffDays < 0
                                ? "bg-white/[0.04] border-white/10 text-zinc-500"
                                : diffDays <= 7
                                ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                                : diffDays <= 21
                                ? "bg-sky-500/10 border-sky-400/25 text-sky-300"
                                : "bg-white/[0.04] border-white/10 text-zinc-300"
                            }`}
                          >
                            {diffDays < 0 ? "Past" : diffDays === 0 ? "Today" : `${diffDays}d`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </aside>
      </div>
    </div>
  );
}
