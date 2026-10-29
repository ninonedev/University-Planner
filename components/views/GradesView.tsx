import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  RotateCw,
  Plus,
  Hourglass,
  Star,
  Trash2,
  Check,
  X,
  Folder,
  Award
} from "lucide-react";
import type { ExamReadinessCourse } from "@/app/page";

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
  folders: NoteFolder[];
  pages: PageDoc[];
  setActivePageId: (id: string) => void;
  setActiveTab: (tab: any) => void;
  setLinkingExam: (exam: ExamReadinessCourse) => void;
  newTopicText: Record<string, string>;
  setNewTopicText: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  syncExamsFromCalendar: () => number;
  triggerInAppNotification: (title: string, body: string, type?: "timer" | "task" | "exam" | "info") => void;
}

export type GradingScale = "eu_ects" | "austrian" | "gpa4" | "percent";

// EU ECTS Grade standard point conversions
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
  folders,
  pages,
  setActivePageId,
  setActiveTab,
  setLinkingExam,
  newTopicText,
  setNewTopicText,
  syncExamsFromCalendar,
  triggerInAppNotification,
}: GradesViewProps) {
  const [scale, setScale] = useState<GradingScale>("eu_ects");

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

  // Compute ECTS-weighted Average based on active scale
  const computeWeightedAverage = () => {
    const graded = examReadiness.filter(
      (e) => typeof e.grade === "number" && !isNaN(e.grade) && (e.ects || 0) > 0
    );
    if (graded.length === 0) return { avg: null, totalEcts: 0, count: 0 };

    const totalWeighted = graded.reduce((sum, e) => sum + (e.grade! * (e.ects || 0)), 0);
    const totalEcts = graded.reduce((sum, e) => sum + (e.ects || 0), 0);
    const avg = totalEcts > 0 ? totalWeighted / totalEcts : null;

    return { avg, totalEcts, count: graded.length };
  };

  const { avg: weightedAvg, totalEcts } = computeWeightedAverage();

  // Scale-specific status verdicts
  const getScaleVerdict = (val: number) => {
    if (scale === "eu_ects") {
      if (val >= 3.75) return { grade: "Grade A", label: "Excellent (Hervorragend)", color: "text-emerald-400" };
      if (val >= 3.25) return { grade: "Grade B", label: "Very Good (Sehr gut)", color: "text-blue-400" };
      if (val >= 2.75) return { grade: "Grade C", label: "Good (Gut)", color: "text-cyan-400" };
      if (val >= 2.25) return { grade: "Grade D", label: "Satisfactory (Befriedigend)", color: "text-amber-400" };
      if (val >= 2.0) return { grade: "Grade E", label: "Sufficient (Genügend)", color: "text-orange-400" };
      return { grade: "Grade F", label: "Fail (Nicht bestanden)", color: "text-rose-400" };
    }
    if (scale === "austrian") {
      if (val <= 1.5) return { grade: val.toFixed(2), label: "Mit Auszeichnung bestanden", color: "text-amber-400" };
      if (val <= 2.0) return { grade: val.toFixed(2), label: "Sehr gut bestanden", color: "text-emerald-400" };
      if (val <= 3.0) return { grade: val.toFixed(2), label: "Gut bestanden", color: "text-blue-400" };
      if (val <= 4.0) return { grade: val.toFixed(2), label: "Bestanden", color: "text-zinc-400" };
      return { grade: val.toFixed(2), label: "Nicht genügend", color: "text-rose-400" };
    }
    if (scale === "gpa4") {
      if (val >= 3.8) return { grade: val.toFixed(2), label: "Summa Cum Laude", color: "text-amber-400" };
      if (val >= 3.5) return { grade: val.toFixed(2), label: "Magna Cum Laude", color: "text-emerald-400" };
      if (val >= 3.0) return { grade: val.toFixed(2), label: "Honors", color: "text-blue-400" };
      if (val >= 2.0) return { grade: val.toFixed(2), label: "Good Standing", color: "text-zinc-400" };
      return { grade: val.toFixed(2), label: "Academic Probation", color: "text-rose-400" };
    }
    return { grade: `${val.toFixed(1)}%`, label: val >= 60 ? "Passing" : "Failing", color: val >= 60 ? "text-emerald-400" : "text-rose-400" };
  };

  return (
    <div className="space-y-6 w-full pb-10 [contain:layout_paint]">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)] flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            Exam Preparation & Readiness Cockpit
          </h1>
          <p className="text-xs text-[#888] mt-1">
            Track upcoming countdowns, measure personal confidence levels, and manage ECTS-weighted performance across Europe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Universal Scale Switcher */}
          <div className="flex items-center bg-[var(--bg-card)] border border-[var(--border-color)] p-0.5 rounded-lg text-xs font-medium">
            <button
              onClick={() => changeScale("eu_ects")}
              className={`px-2.5 py-1.5 rounded-md transition ${
                scale === "eu_ects"
                  ? "bg-amber-500 text-black font-semibold shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
              title="European Credit Transfer System: A (Excellent) to F (Fail)"
            >
              🇪🇺 EU ECTS (A–F)
            </button>
            <button
              onClick={() => changeScale("austrian")}
              className={`px-2.5 py-1.5 rounded-md transition ${
                scale === "austrian"
                  ? "bg-amber-500 text-black font-semibold shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
              title="Austrian University Scale: 1.0 (Sehr gut) to 5.0 (Nicht genügend)"
            >
              🇦🇹 1.0–5.0
            </button>
            <button
              onClick={() => changeScale("gpa4")}
              className={`px-2.5 py-1.5 rounded-md transition ${
                scale === "gpa4"
                  ? "bg-amber-500 text-black font-semibold shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
              title="US Standard: 0.0 to 4.0 GPA"
            >
              US GPA
            </button>
            <button
              onClick={() => changeScale("percent")}
              className={`px-2.5 py-1.5 rounded-md transition ${
                scale === "percent"
                  ? "bg-amber-500 text-black font-semibold shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
              title="Percentage: 0% to 100%"
            >
              % Scale
            </button>
          </div>

          <button
            onClick={() => {
              const count = syncExamsFromCalendar();
              if (count > 0) {
                triggerInAppNotification("Exams Synced", `${count} exam(s) imported from calendar.`, "exam");
              } else {
                triggerInAppNotification("Calendar Up to Date", "No new exams found in timetable.", "info");
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-[var(--bg-card)] hover:bg-[#303030] text-[var(--text-main)] font-medium text-xs rounded-lg border border-[var(--border-color)] transition"
            title="Scan imported .ics timetable for exam sessions"
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-400" />
            <span>Sync Calendar</span>
          </button>

          <button
            onClick={() => {
              const newId = "exam-" + Date.now();
              const newExam: ExamReadinessCourse = {
                id: newId,
                courseCode: "NEW COURSE",
                title: "New Subject Exam",
                examDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
                confidence: 3,
                ects: 3.0,
                grade: scale === "eu_ects" ? 4.0 : scale === "austrian" ? 1.0 : scale === "gpa4" ? 4.0 : 90,
                topics: [
                  { id: "top-" + Date.now(), name: "First Review Chapter", completed: false }
                ]
              };
              setExamReadiness([...examReadiness, newExam]);
            }}
            className="flex items-center gap-2 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Exam Target</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Enrolled Targets</span>
                <div className="text-2xl font-bold text-amber-400 font-mono">{totalExams} Exams</div>
                <span className="text-[11px] text-[#666]">Active revision modules</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Topics Mastered</span>
                <div className="text-2xl font-bold text-emerald-400 font-mono">
                  {completedTopics} / {allTopics.length} ({overallPercent}%)
                </div>
                <span className="text-[11px] text-[#666]">Across all revision checklists</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Average Confidence</span>
                <div className="text-2xl font-bold text-indigo-400 font-mono">★ {avgConf} / 5.0</div>
                <span className="text-[11px] text-[#666]">Self-assessed preparedness</span>
              </div>

              {/* European / Austrian ECTS-Weighted Stat Card */}
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono flex items-center justify-between">
                  <span>
                    {scale === "eu_ects"
                      ? "EU ECTS Average"
                      : scale === "austrian"
                      ? "Notenschnitt (ECTS)"
                      : scale === "gpa4"
                      ? "Weighted GPA"
                      : "Average Grade"}
                  </span>
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                </span>

                <div className="text-2xl font-bold text-amber-400 font-mono flex items-baseline gap-2">
                  {weightedAvg !== null ? (
                    scale === "eu_ects" ? (
                      <>
                        <span>{verdict?.grade}</span>
                        <span className="text-xs text-[#777] font-normal font-sans">
                          ({weightedAvg.toFixed(2)} pts)
                        </span>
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

                <div className="text-[11px] text-[#666] flex items-center gap-1.5 truncate">
                  {verdict ? (
                    <span className={verdict.color}>
                      {verdict.label} ({totalEcts} ECTS)
                    </span>
                  ) : (
                    <span>{totalEcts > 0 ? `${totalEcts} ECTS recorded` : "Set ECTS & Grades"}</span>
                  )}
                </div>
              </div>
            </>
          );
        })()}
      </div>

      {/* Exam Cards List */}
      <div className="space-y-5">
        {examReadiness.map((exam) => {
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
              ? { label: "Exam Ready", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" }
              : exam.confidence === 3
              ? { label: "In Progress", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" }
              : { label: "Needs Urgent Work", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };

          return (
            <div
              key={exam.id}
              className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-5 space-y-5 shadow-sm transition hover:border-[var(--border-color)]"
            >
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <input
                      type="text"
                      value={exam.courseCode}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setExamReadiness(
                          examReadiness.map((x) => (x.id === exam.id ? { ...x, courseCode: val } : x))
                        );
                      }}
                      className="bg-[var(--bg-card)] border border-[#333] rounded px-2.5 py-1 text-sm font-bold text-amber-400 w-28 outline-none"
                    />
                    <input
                      type="text"
                      value={exam.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setExamReadiness(
                          examReadiness.map((x) => (x.id === exam.id ? { ...x, title: val } : x))
                        );
                      }}
                      className="bg-transparent hover:bg-[var(--bg-card)] focus:bg-[var(--bg-card)] border border-transparent focus:border-[#333] rounded px-2 py-1 text-sm font-semibold text-[var(--text-main)] outline-none"
                    />
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${readinessBadge.color}`}>
                      {readinessBadge.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#888] pt-1 flex-wrap">
                    <span className="flex items-center gap-1.5 font-mono">
                      <Hourglass className="w-3.5 h-3.5 text-amber-400" />
                      {daysRemaining > 0 ? (
                        <span className="text-amber-400 font-semibold">{daysRemaining} days left</span>
                      ) : daysRemaining === 0 ? (
                        <span className="text-rose-400 font-bold">Exam is TODAY!</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Passed ({Math.abs(daysRemaining)} days ago)</span>
                      )}
                    </span>
                    <span>•</span>
                    <input
                      type="date"
                      value={exam.examDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setExamReadiness(
                          examReadiness.map((x) => (x.id === exam.id ? { ...x, examDate: val } : x))
                        );
                      }}
                      className="bg-[var(--bg-card)] border border-[#333] rounded px-2 py-0.5 text-xs text-[var(--text-main)] outline-none"
                    />

                    {/* ECTS Credit Input */}
                    <span>•</span>
                    <div className="flex items-center gap-1 bg-[#141416] px-2 py-0.5 rounded border border-[#2e2e32]">
                      <span className="text-[10px] uppercase font-mono text-[#777]">ECTS:</span>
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
                        className="bg-transparent w-10 text-xs font-mono text-amber-400 outline-none text-right"
                      />
                    </div>

                    {/* Grade Selector / Input */}
                    <span>•</span>
                    <div className="flex items-center gap-1.5 bg-[#141416] px-2 py-0.5 rounded border border-[#2e2e32]">
                      <span className="text-[10px] uppercase font-mono text-[#777]">
                        {scale === "eu_ects" ? "ECTS:" : scale === "austrian" ? "Note:" : scale === "gpa4" ? "Grade:" : "%:"}
                      </span>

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
                          className="bg-transparent text-xs font-mono font-semibold text-amber-400 outline-none cursor-pointer"
                        >
                          <option value="" className="bg-[#18181b] text-zinc-400">—</option>
                          <option value="A" className="bg-[#18181b] text-emerald-400">A (Excellent • Hervorragend)</option>
                          <option value="B" className="bg-[#18181b] text-blue-400">B (Very Good • Sehr gut)</option>
                          <option value="C" className="bg-[#18181b] text-cyan-400">C (Good • Gut)</option>
                          <option value="D" className="bg-[#18181b] text-amber-400">D (Satisfactory • Befriedigend)</option>
                          <option value="E" className="bg-[#18181b] text-orange-400">E (Sufficient • Genügend)</option>
                          <option value="F" className="bg-[#18181b] text-rose-400">FX/F (Fail • Nicht bestanden)</option>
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
                          className="bg-transparent text-xs font-mono font-semibold text-amber-400 outline-none cursor-pointer"
                        >
                          <option value="" className="bg-[#18181b] text-zinc-400">—</option>
                          <option value="1.0" className="bg-[#18181b] text-emerald-400">1.0 (Sehr gut)</option>
                          <option value="2.0" className="bg-[#18181b] text-blue-400">2.0 (Gut)</option>
                          <option value="3.0" className="bg-[#18181b] text-amber-400">3.0 (Befriedigend)</option>
                          <option value="4.0" className="bg-[#18181b] text-zinc-300">4.0 (Genügend)</option>
                          <option value="5.0" className="bg-[#18181b] text-rose-400">5.0 (Nicht genügend)</option>
                        </select>
                      ) : (
                        <input
                          type="number"
                          step={scale === "gpa4" ? "0.1" : "1"}
                          min="0"
                          max={scale === "gpa4" ? "4.0" : "100"}
                          placeholder={scale === "gpa4" ? "4.0" : "85"}
                          value={exam.grade ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? undefined : parseFloat(e.target.value);
                            setExamReadiness(
                              examReadiness.map((x) => (x.id === exam.id ? { ...x, grade: val } : x))
                            );
                          }}
                          className="bg-transparent w-12 text-xs font-mono text-amber-400 outline-none text-right"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] text-[#777] uppercase font-mono">Readiness Rating</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          onClick={() => {
                            setExamReadiness(
                              examReadiness.map((x) =>
                                x.id === exam.id ? { ...x, confidence: starVal } : x
                              )
                            );
                          }}
                          className="p-0.5 hover:scale-110 transition"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              starVal <= exam.confidence
                                ? "text-amber-400 fill-amber-400"
                                : "text-[#444]"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setExamReadiness(examReadiness.filter((x) => x.id !== exam.id));
                      setTrashedExams((prev) => [...prev, exam]);
                      triggerInAppNotification(
                        "Moved to Trash",
                        `"${exam.title}" sent to trash bin.`,
                        "info"
                      );
                    }}
                    className="text-[#666] hover:text-rose-400 p-1.5 transition"
                    title="Move Exam to Trash"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#888] font-mono">
                  <span>
                    Checklist Coverage: {finishedCount}/{totalCount} Topics
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="w-full bg-[#1e1e20] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-emerald-400 h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Topic Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#888]">
                  <span className="uppercase font-mono text-[10px]">Key Review Chapters & Exam Topics</span>
                </div>

                <div className="space-y-1.5">
                  {exam.topics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#141416] border border-[#27272a] hover:border-[#38383c] transition group"
                    >
                      <button
                        onClick={() => {
                          const updated = exam.topics.map((t) =>
                            t.id === topic.id ? { ...t, completed: !t.completed } : t
                          );
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, topics: updated } : x))
                          );
                        }}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                      >
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                            topic.completed
                              ? "bg-emerald-500 border-emerald-500 text-black"
                              : "border-[#444] group-hover:border-[#666]"
                          }`}
                        >
                          {topic.completed && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span
                          className={`text-xs truncate ${
                            topic.completed ? "line-through text-[#666]" : "text-[var(--text-main)]"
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
                        className="opacity-0 group-hover:opacity-100 text-[#666] hover:text-rose-400 p-1 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Topic Input & Link Folder */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add chapter, theorem, or question to study..."
                    value={newTopicText[exam.id] || ""}
                    onChange={(e) =>
                      setNewTopicText({ ...newTopicText, [exam.id]: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newTopicText[exam.id]?.trim()) {
                        const newTop = {
                          id: "top-" + Date.now(),
                          name: newTopicText[exam.id].trim(),
                          completed: false,
                        };
                        setExamReadiness(
                          examReadiness.map((x) =>
                            x.id === exam.id ? { ...x, topics: [...x.topics, newTop] } : x
                          )
                        );
                        setNewTopicText({ ...newTopicText, [exam.id]: "" });
                      }
                    }}
                    className="flex-1 bg-[#141416] border border-[#27272a] focus:border-[#444] rounded-lg px-3 py-1.5 text-xs text-[var(--text-main)] outline-none"
                  />
                  <button
                    onClick={() => {
                      if (newTopicText[exam.id]?.trim()) {
                        const newTop = {
                          id: "top-" + Date.now(),
                          name: newTopicText[exam.id].trim(),
                          completed: false,
                        };
                        setExamReadiness(
                          examReadiness.map((x) =>
                            x.id === exam.id ? { ...x, topics: [...x.topics, newTop] } : x
                          )
                        );
                        setNewTopicText({ ...newTopicText, [exam.id]: "" });
                      }
                    }}
                    className="px-3 py-1.5 bg-[#222] hover:bg-[#2a2a2a] text-[var(--text-main)] text-xs font-medium rounded-lg border border-[#333] transition"
                  >
                    Add Topic
                  </button>

                  <button
                    onClick={() => setLinkingExam(exam)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#141416] hover:bg-[#1f1f23] text-[#aaa] hover:text-[var(--text-main)] text-xs font-medium rounded-lg border border-[#27272a] transition"
                    title="Link workspace folder"
                  >
                    <Folder className="w-3.5 h-3.5 text-amber-400" />
                    <span>{exam.linkedFolderId ? "Linked Folder" : "Link Folder"}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
