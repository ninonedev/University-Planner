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
  Award,
  ChevronDown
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

  return (
    <div className="space-y-6 w-full pb-10 [contain:layout_paint]">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)] flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            Exam Preparation & Readiness Cockpit
          </h1>
          <p className="text-xs text-[#888] mt-1">
            Track countdowns, confidence levels, and academic performance.
          </p>
        </div>

        {/* Clean Single-Row Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <select
              value={scale}
              onChange={(e) => changeScale(e.target.value as GradingScale)}
              className="appearance-none bg-[var(--bg-card)] hover:bg-[#252528] text-[var(--text-main)] border border-[var(--border-color)] text-xs font-medium rounded-lg pl-3 pr-8 py-2 outline-none cursor-pointer transition shadow-sm"
            >
              <option value="eu_ects">🇪🇺 EU ECTS (A–F)</option>
              <option value="austrian">🇦🇹 AT Noten (1–5)</option>
              <option value="gpa4">🇺🇸 US GPA (4.0)</option>
              <option value="percent">% Percentage</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#888] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
            className="flex items-center gap-1.5 px-3 py-2 bg-[var(--bg-card)] hover:bg-[#252528] text-[var(--text-main)] font-medium text-xs rounded-lg border border-[var(--border-color)] transition shadow-sm"
            title="Scan imported calendar for exam sessions"
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-400" />
            <span>Sync</span>
          </button>

          <button
            onClick={() => {
              const newId = "exam-" + Date.now();
              const newExam: ExamReadinessCourse = {
                id: newId,
                courseCode: "COURSE",
                title: "New Exam",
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
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs rounded-lg transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Target</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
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
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] text-[#777] uppercase font-mono tracking-wider">Targets</span>
                <div className="text-2xl font-bold text-amber-400 font-mono">{totalExams}</div>
                <span className="text-[11px] text-[#666]">Active modules</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] text-[#777] uppercase font-mono tracking-wider">Mastery</span>
                <div className="text-2xl font-bold text-emerald-400 font-mono">
                  {completedTopics}/{allTopics.length} <span className="text-xs text-[#777]">({overallPercent}%)</span>
                </div>
                <span className="text-[11px] text-[#666]">Checklist items</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] text-[#777] uppercase font-mono tracking-wider">Confidence</span>
                <div className="text-2xl font-bold text-indigo-400 font-mono">{avgConf} <span className="text-xs text-zinc-500 font-sans font-normal">/ 5</span></div>
                <span className="text-[11px] text-[#666]">Readiness avg</span>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1">
                <span className="text-[11px] text-[#777] uppercase font-mono tracking-wider flex items-center justify-between">
                  <span>
                    {scale === "eu_ects"
                      ? "EU ECTS"
                      : scale === "austrian"
                      ? "Notenschnitt"
                      : scale === "gpa4"
                      ? "GPA"
                      : "Average"}
                  </span>
                  <Award className="w-3.5 h-3.5 text-amber-400/80" />
                </span>

                <div className="text-2xl font-bold text-amber-400 font-mono flex items-baseline gap-1.5">
                  {weightedAvg !== null ? (
                    scale === "eu_ects" ? (
                      <>
                        <span>{verdict?.grade}</span>
                        <span className="text-xs text-[#777] font-sans">({weightedAvg.toFixed(2)})</span>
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

                <div className="text-[11px] text-[#666] truncate">
                  {verdict ? (
                    <span className={verdict.color}>
                      {verdict.label} • {totalEcts} ECTS
                    </span>
                  ) : (
                    <span>{totalEcts > 0 ? `${totalEcts} ECTS` : "Add ECTS & grades"}</span>
                  )}
                </div>
              </div>
            </>
          );
        })()}
      </div>

      {/* Exam Cards */}
      <div className="space-y-4">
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
              ? { label: "Exam Ready", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" }
              : exam.confidence === 3
              ? { label: "In Progress", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" }
              : { label: "Needs Focus", color: "text-rose-400 bg-rose-500/10 border-rose-500/20" };

          return (
            <div
              key={exam.id}
              className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-5 space-y-4 shadow-sm transition hover:border-[#333]"
            >
              {/* Primary Header Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3.5">
                <div className="space-y-1.5 flex-1 min-w-0">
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
                      className="bg-[#141416] border border-[#2b2b2f] rounded px-2 py-0.5 text-xs font-mono font-bold text-amber-400 w-auto min-w-[70px] max-w-[130px] outline-none"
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
                      className="bg-transparent hover:bg-[#141416] focus:bg-[#141416] border border-transparent focus:border-[#2b2b2f] rounded px-2 py-0.5 text-sm font-semibold text-[var(--text-main)] outline-none flex-1 min-w-[180px]"
                    />
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${readinessBadge.color}`}>
                      {readinessBadge.label}
                    </span>
                  </div>

                  {/* Clean Metadata Line */}
                  <div className="flex items-center gap-3 text-xs text-[#777] flex-wrap">
                    <span className="flex items-center gap-1 font-mono">
                      <Hourglass className="w-3.5 h-3.5 text-amber-400" />
                      {daysRemaining > 0 ? (
                        <span className="text-amber-400 font-medium">{daysRemaining} days left</span>
                      ) : daysRemaining === 0 ? (
                        <span className="text-rose-400 font-bold">Today!</span>
                      ) : (
                        <span>Passed</span>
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
                      className="bg-transparent hover:bg-[#141416] rounded px-1.5 py-0.5 text-xs text-[var(--text-main)] outline-none border border-transparent hover:border-[#2b2b2f]"
                    />
                  </div>
                </div>

                {/* Right controls: Badges & Star rating */}
                <div className="flex items-center gap-3 self-end md:self-center">
                  <div className="flex items-center gap-1.5 bg-[#141416] border border-[#26262a] rounded-lg px-2.5 py-1 text-xs">
                    <span className="text-[10px] text-[#666] font-mono">ECTS</span>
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
                      className="bg-transparent w-8 font-mono text-amber-400 outline-none text-right font-medium"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-[#141416] border border-[#26262a] rounded-lg px-2.5 py-1 text-xs">
                    <span className="text-[10px] text-[#666] font-mono">GRADE</span>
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
                        className="bg-transparent font-mono font-bold text-amber-400 outline-none cursor-pointer"
                      >
                        <option value="" className="bg-[#18181b] text-zinc-400">—</option>
                        <option value="A" className="bg-[#18181b]">A</option>
                        <option value="B" className="bg-[#18181b]">B</option>
                        <option value="C" className="bg-[#18181b]">C</option>
                        <option value="D" className="bg-[#18181b]">D</option>
                        <option value="E" className="bg-[#18181b]">E</option>
                        <option value="F" className="bg-[#18181b]">F</option>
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
                        className="bg-transparent font-mono font-bold text-amber-400 outline-none cursor-pointer"
                      >
                        <option value="" className="bg-[#18181b] text-zinc-400">—</option>
                        <option value="1.0" className="bg-[#18181b]">1 (Sehr gut)</option>
                        <option value="2.0" className="bg-[#18181b]">2 (Gut)</option>
                        <option value="3.0" className="bg-[#18181b]">3 (Befriedigend)</option>
                        <option value="4.0" className="bg-[#18181b]">4 (Genügend)</option>
                        <option value="5.0" className="bg-[#18181b]">5 (Nicht genügend)</option>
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
                        className="bg-transparent w-10 font-mono text-amber-400 outline-none text-right font-medium"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 pl-1">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        onClick={() => {
                          setExamReadiness(
                            examReadiness.map((x) => (x.id === exam.id ? { ...x, confidence: starVal } : x))
                          );
                        }}
                        className="p-0.5 hover:scale-110 transition"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            starVal <= exam.confidence ? "text-amber-400 fill-amber-400" : "text-[#3a3a3e]"
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setExamReadiness(examReadiness.filter((x) => x.id !== exam.id));
                      setTrashedExams((prev) => [...prev, exam]);
                      triggerInAppNotification("Moved to Trash", `"${exam.title}" moved to trash.`, "info");
                    }}
                    className="text-[#555] hover:text-rose-400 p-1.5 transition ml-1"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#777] font-mono">
                  <span>Coverage: {finishedCount}/{totalCount} items</span>
                  <span>{pct}%</span>
                </div>
                <div className="w-full bg-[#161618] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-emerald-400 h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Review Topics Checklist */}
              <div className="space-y-2 pt-1">
                <div className="space-y-1.5">
                  {exam.topics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#141416] border border-[#232326] hover:border-[#323238] transition group"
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
                            topic.completed ? "line-through text-[#555]" : "text-[var(--text-main)]"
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
                        className="opacity-0 group-hover:opacity-100 text-[#555] hover:text-rose-400 p-1 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Input row */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add topic, chapter, or theorem..."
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
                    className="flex-1 bg-[#141416] border border-[#232326] focus:border-[#444] rounded-lg px-3 py-1.5 text-xs text-[var(--text-main)] outline-none"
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
                    className="px-3 py-1.5 bg-[#202024] hover:bg-[#28282d] text-[var(--text-main)] text-xs font-medium rounded-lg border border-[#2d2d32] transition"
                  >
                    Add
                  </button>

                  <button
                    onClick={() => setLinkingExam(exam)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#141416] hover:bg-[#1c1c20] text-[#888] hover:text-[var(--text-main)] text-xs font-medium rounded-lg border border-[#232326] transition"
                  >
                    <Folder className="w-3.5 h-3.5 text-amber-400" />
                    <span>{exam.linkedFolderId ? "Folder" : "Link"}</span>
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
