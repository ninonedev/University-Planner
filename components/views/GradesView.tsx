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
} from "lucide-react";
import type { ExamReadinessCourse } from "@/app/page";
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
    const graded = examReadiness.filter(
      (e) => typeof e.grade === "number" && !isNaN(e.grade) && isGradeValidForScale(e.grade) && (e.ects || 0) > 0
    );
    if (graded.length === 0) return { avg: null, totalEcts: 0, count: 0 };

    const totalWeighted = graded.reduce((sum, e) => sum + (e.grade! * (e.ects || 0)), 0);
    const totalEcts = graded.reduce((sum, e) => sum + (e.ects || 0), 0);
    const avg = totalEcts > 0 ? totalWeighted / totalEcts : null;

    return { avg, totalEcts, count: graded.length };
  };

  const { avg: weightedAvg, totalEcts } = computeWeightedAverage();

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

  return (
    <div className="space-y-5 w-full pb-16 [contain:layout_paint] motion-view-enter">
      {/* Top Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-3xl apple-liquid-panel shadow-xl">
        <div className="flex items-center gap-3">
          <div className="lg-tilt-card apple-liquid-glass p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
              Exam Readiness & Grade Cockpit
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Track revision milestones, countdowns, and academic performance.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Grading Scale Picker */}
          <div className="relative">
            <select
              value={scale}
              onChange={(e) => changeScale(e.target.value as GradingScale)}
              className="apple-liquid-glass appearance-none hover:bg-white/[0.05] text-zinc-300 hover:text-white border border-white/10 text-xs font-medium rounded-xl pl-3 pr-8 py-2 outline-none cursor-pointer backdrop-blur-md transition shadow-sm"
            >
              <option value="eu_ects" className="bg-zinc-950 text-white">🇪🇺 EU ECTS (A–F)</option>
              <option value="austrian" className="bg-zinc-950 text-white">🇦🇹 AT Noten (1–5)</option>
              <option value="gpa4" className="bg-zinc-950 text-white">🇺🇸 US GPA (4.0)</option>
              <option value="percent" className="bg-zinc-950 text-white">% Percentage</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Sync Button */}
          <button
            onClick={() => {
              const count = syncExamsFromCalendar();
              if (count > 0) {
                triggerInAppNotification("Exams Synced", `${count} exam(s) imported from calendar.`, "exam");
              } else {
                triggerInAppNotification("Calendar Up to Date", "No new exams found in timetable.", "info");
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 hover:text-white font-medium text-xs rounded-xl border border-white/10 backdrop-blur-md transition shadow-sm cursor-pointer"
            title="Scan imported calendar for exam sessions"
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-400" />
            <span>Sync</span>
          </button>

          {/* Add Target Button */}
          <button
            onClick={() => {
              const newId = "exam-" + Date.now();
              const newExam: ExamReadinessCourse = {
                id: newId,
                courseCode: "COURSE",
                title: "New Exam",
                examDate: (() => { const d = new Date(Date.now() + 14 * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })(),
                confidence: 3,
                ects: 3.0,
                grade: scale === "eu_ects" ? 4.0 : scale === "austrian" ? 1.0 : scale === "gpa4" ? 4.0 : 90,
                topics: [
                  { id: "top-" + Date.now(), name: "First Review Chapter", completed: false }
                ]
              };
              setExamReadiness([...examReadiness, newExam]);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-semibold text-xs rounded-xl transition shadow-lg shadow-amber-500/20 active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Target</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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

          return (
            <>
              {/* Card 1: Targets */}
              <div className="lg-tilt-card p-4 rounded-3xl apple-liquid-glass shadow-xl hover:border-amber-500/30 transition group flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 uppercase tabular-nums tracking-wider">Targets</span>
                  <Flame className="w-4 h-4 text-amber-400/70 group-hover:text-amber-400 transition" />
                </div>
                <div className="text-3xl font-extrabold text-white tabular-nums tracking-tight my-1">
                  {totalExams}
                </div>
                <span className="text-[11px] text-zinc-400">Active registered modules</span>
              </div>

              {/* Card 2: Mastery */}
              <div className="lg-tilt-card p-4 rounded-3xl apple-liquid-glass shadow-xl hover:border-emerald-500/30 transition group flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 uppercase tabular-nums tracking-wider">Mastery</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400/70 group-hover:text-emerald-400 transition" />
                </div>
                <div className="text-3xl font-extrabold text-emerald-400 tabular-nums tracking-tight my-1">
                  {completedTopics}<span className="text-lg text-zinc-500 font-normal">/{allTopics.length}</span>
                  <span className="text-xs text-zinc-400 font-sans ml-2 font-normal">({overallPercent}%)</span>
                </div>
                <span className="text-[11px] text-zinc-400">Preparation checklist items</span>
              </div>

              {/* Card 3: Confidence */}
              <div className="lg-tilt-card p-4 rounded-3xl apple-liquid-glass shadow-xl hover:border-white/20 transition group flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 uppercase tabular-nums tracking-wider">Readiness</span>
                  <TrendingUp className="w-4 h-4 text-zinc-300/70 group-hover:text-zinc-300 transition" />
                </div>
                <div className="text-3xl font-extrabold text-zinc-300 tabular-nums tracking-tight my-1">
                  {avgConf} <span className="text-xs text-zinc-500 font-sans font-normal">/ 5.0</span>
                </div>
                <span className="text-[11px] text-zinc-400">Self-assessed confidence avg</span>
              </div>

              {/* Card 4: Academic Performance */}
              <div className="lg-tilt-card p-4 rounded-3xl apple-liquid-glass shadow-xl hover:border-amber-500/30 transition group flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 uppercase tabular-nums tracking-wider">
                    {scale === "eu_ects"
                      ? "EU ECTS"
                      : scale === "austrian"
                      ? "Notenschnitt"
                      : scale === "gpa4"
                      ? "GPA"
                      : "Average"}
                  </span>
                  <Award className="w-4 h-4 text-amber-400/70 group-hover:text-amber-400 transition" />
                </div>

                <div className="text-3xl font-extrabold text-amber-400 tabular-nums tracking-tight my-1 flex items-baseline gap-1.5">
                  {weightedAvg !== null ? (
                    scale === "eu_ects" ? (
                      <>
                        <span>{verdict?.grade}</span>
                        <span className="text-xs text-zinc-400 font-sans">({weightedAvg.toFixed(2)})</span>
                      </>
                    ) : scale === "percent" ? (
                      `${weightedAvg.toFixed(1)}%`
                    ) : (
                      weightedAvg.toFixed(2)
                    )
                  ) : (
                    "—"
                  )}
                </div>

                <div className="text-[11px] truncate">
                  {verdict ? (
                    <span className={`${verdict.color} font-medium`}>
                      {verdict.label} • {totalEcts} ECTS
                    </span>
                  ) : (
                    <span className="text-zinc-500">{totalEcts > 0 ? `${totalEcts} ECTS` : "Add ECTS & grades"}</span>
                  )}
                </div>
              </div>
            </>
          );
        })()}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-2.5 rounded-2xl apple-liquid-panel">
        <div className="flex items-center gap-2 w-full sm:w-auto flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <input
            type="text"
            placeholder="Search exams, courses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent text-xs text-white placeholder:text-zinc-600 outline-none w-full"
          />
        </div>

        {/* Filter Pills */}
        <div
          ref={gradeFilterDockRef as React.RefObject<HTMLDivElement>}
          className="relative flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/10 self-start sm:self-auto overflow-x-auto"
        >
          {gradeFilterPillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${gradeFilterPillRect.left}px, ${gradeFilterPillRect.top}px, 0)`,
                width: `${gradeFilterPillRect.width}px`,
                height: `${gradeFilterPillRect.height}px`,
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-lg apple-liquid-glass-active shadow-sm z-0 will-change-transform"
            />
          )}
          <button
            ref={setGradeFilterItemRef("all")}
            onClick={() => setStatusFilter("all")}
            className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "all" ? "text-white font-semibold" : "text-zinc-400 hover:text-white"
            }`}
          >
            All ({examReadiness.length})
          </button>
          <button
            ref={setGradeFilterItemRef("ready")}
            onClick={() => setStatusFilter("ready")}
            className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
              statusFilter === "ready" ? "text-emerald-300 font-semibold" : "text-zinc-400 hover:text-emerald-300"
            }`}
          >
            Ready
          </button>
          <button
            ref={setGradeFilterItemRef("in_progress")} onClick={() => setStatusFilter("in_progress")}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              statusFilter === "in_progress" ? "bg-amber-500/20 text-amber-300" : "text-zinc-400 hover:text-amber-300"
            }`}
          >
            In Progress
          </button>
          <button
            ref={setGradeFilterItemRef("needs_focus")} onClick={() => setStatusFilter("needs_focus")}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              statusFilter === "needs_focus" ? "bg-rose-500/20 text-rose-300" : "text-zinc-400 hover:text-rose-300"
            }`}
          >
            Needs Focus
          </button>
        </div>
      </div>

      {/* Exam Cards Grid/List */}
      <div className="space-y-4">
        {filteredExams.length === 0 ? (
          <div className="lg-tilt-card apple-liquid-glass text-center py-12 rounded-3xl bg-white/[0.01] border border-white/5">
            <GraduationCap className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
            <div className="text-sm font-medium text-zinc-400">No exams match your current view</div>
            <p className="text-xs text-zinc-600 mt-1">Click "Add Target" or sync from your schedule</p>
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
                ? { label: "Exam Ready", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" }
                : exam.confidence === 3
                ? { label: "In Progress", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" }
                : { label: "Needs Focus", color: "text-rose-400 bg-rose-500/10 border-rose-500/20" };

            // Days Urgency Color
            const urgencyPill =
              daysRemaining > 14
                ? { text: `${daysRemaining} days left`, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" }
                : daysRemaining > 3
                ? { text: `${daysRemaining} days left`, color: "text-amber-400 bg-amber-500/10 border-amber-500/20" }
                : daysRemaining > 0
                ? { text: `⚠️ ${daysRemaining} days left!`, color: "text-rose-400 bg-rose-500/10 border-rose-500/30 animate-pulse" }
                : daysRemaining === 0
                ? { text: "🔥 Today!", color: "text-rose-400 bg-rose-500/20 border-rose-500/40 font-bold" }
                : { text: "Completed", color: "text-zinc-500 bg-white/[0.02] border-white/10" };

            return (
              <div
                key={exam.id}
                className="lg-tilt-card rounded-3xl apple-liquid-glass p-5 space-y-4 shadow-xl transition hover:border-white/20"
              >
                {/* Header Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        value={exam.courseCode}
                        placeholder="CODE"
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, courseCode: val } : x))
                          );
                        }}
                        className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-xs tabular-nums font-bold text-amber-400 w-auto min-w-[70px] max-w-[130px] outline-none backdrop-blur-md"
                      />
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
                        className="bg-transparent hover:bg-white/[0.03] focus:bg-white/[0.05] border border-transparent focus:border-white/10 rounded-lg px-2 py-1 text-base font-bold text-white outline-none flex-1 min-w-[180px] transition"
                      />
                      <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${readinessBadge.color}`}>
                        {readinessBadge.label}
                      </span>
                    </div>

                    {/* Metadata Line */}
                    <div className="flex items-center gap-2.5 text-xs text-zinc-400 flex-wrap">
                      <span className={`flex items-center gap-1 tabular-nums text-[11px] px-2 py-0.5 rounded-md border ${urgencyPill.color}`}>
                        <Hourglass className="w-3 h-3" />
                        {urgencyPill.text}
                      </span>

                      <span className="text-white/20">•</span>

                      <input
                        type="date"
                        value={exam.examDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, examDate: val } : x))
                          );
                        }}
                        className="bg-white/[0.03] hover:bg-white/[0.08] rounded-lg px-2 py-0.5 text-xs text-zinc-300 outline-none border border-white/10 cursor-pointer"
                      />

                      {/* Linked Note Folder Badge if attached */}
                      {exam.linkedFolderId && (
                        <>
                          <span className="text-white/20">•</span>
                          <span className="flex items-center gap-1 text-[11px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                            <Folder className="w-3 h-3" />
                            {folders.find((f) => f.id === exam.linkedFolderId)?.name || "Folder Linked"}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Header Controls: ECTS, Grade, Stars, Trash */}
                  <div className="flex items-center gap-2 self-end md:self-center flex-wrap">
                    {/* ECTS Input */}
                    <div className="apple-liquid-pill flex items-center gap-1.5 border border-white/10 rounded-xl px-2.5 py-1 text-xs backdrop-blur-md">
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
                        className="bg-transparent w-8 tabular-nums text-amber-400 outline-none text-right font-medium"
                      />
                    </div>

                    {/* Grade Selector */}
                    <div className="apple-liquid-pill flex items-center gap-1.5 border border-white/10 rounded-xl px-2.5 py-1 text-xs backdrop-blur-md">
                      <span className="text-[10px] text-zinc-500 tabular-nums">GRADE</span>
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
                          className="bg-transparent tabular-nums font-bold text-amber-400 outline-none cursor-pointer"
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
                          value={exam.grade ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, grade: val } : x))
                            );
                          }}
                          className="bg-transparent tabular-nums font-bold text-amber-400 outline-none cursor-pointer"
                        >
                          <option value="" className="bg-zinc-950 text-zinc-400">—</option>
                          <option value="1.0" className="bg-zinc-950 text-white">1 (Sehr gut)</option>
                          <option value="2.0" className="bg-zinc-950 text-white">2 (Gut)</option>
                          <option value="3.0" className="bg-zinc-950 text-white">3 (Befriedigend)</option>
                          <option value="4.0" className="bg-zinc-950 text-white">4 (Genügend)</option>
                          <option value="5.0" className="bg-zinc-950 text-white">5 (Nicht genügend)</option>
                        </select>
                      ) : (
                        <input
                          type="number"
                          step={scale === "gpa4" ? "0.1" : "1"}
                          min="0"
                          max={scale === "gpa4" ? "4.0" : "100"}
                          placeholder={scale === "gpa4" ? "4.0" : "90"}
                          value={exam.grade ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, grade: val } : x))
                            );
                          }}
                          className="bg-transparent w-10 tabular-nums text-amber-400 outline-none text-right font-medium"
                        />
                      )}
                    </div>

                    {/* Star Confidence Rating */}
                    <div className="apple-liquid-glass flex items-center gap-0.5 border border-white/10 rounded-xl px-2 py-1 backdrop-blur-md">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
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
                                ? "text-amber-400 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]"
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
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-semibold text-emerald-200 flex items-center gap-1 transition cursor-pointer active:scale-95"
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
                        className="px-2.5 py-1.5 rounded-xl apple-liquid-pill hover:border-white/25 text-[11px] font-semibold text-amber-300 hover:text-white flex items-center gap-1 transition cursor-pointer active:scale-95"
                        title="Open Unified Course Hub"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Hub</span>
                      </button>
                    )}

                    {/* Delete Note Target */}
                    <button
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

                {/* Progress Bar with Liquid Glow */}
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
                              className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.08] text-amber-300 border border-white/20 hover:bg-white/[0.08] transition cursor-pointer"
                              title="Open linked flashcard decks"
                            >
                              Flashcard Mastery: {flashcardMastery}% ({masteredLinked}/{totalLinked})
                            </button>
                          )}
                          <span className="text-white font-semibold">{pct}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden border border-white/5 p-[1px]">
                        <div
                          className="bg-gradient-to-r from-amber-500 via-emerald-400 to-indigo-500 h-full rounded-full transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Topics Checklist */}
                <div className="space-y-2 pt-1">
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {exam.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/15 transition group"
                      >
                        <button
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
                                : "border-white/20 group-hover:border-white/40"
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
                      className="apple-liquid-pill flex-1 border border-white/10 focus:border-white/20 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 outline-none backdrop-blur-md transition"
                    />
                    <button
                      onClick={() => handleAddTopics(exam.id)}
                      className="px-3 py-1.5 bg-white/[0.05] hover:bg-white/10 text-white text-xs font-medium rounded-xl border border-white/10 transition cursor-pointer active:scale-95"
                    >
                      Add
                    </button>

                    <button
                      onClick={() => setLinkingExam(exam)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 hover:text-white text-xs font-medium rounded-xl border border-white/10 transition cursor-pointer backdrop-blur-md active:scale-95"
                    >
                      <Folder className="w-3.5 h-3.5 text-amber-400" />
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
  );
}
