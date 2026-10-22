import React from "react";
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
  Link2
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
  return (
    <div className="space-y-6 w-full pb-10 [contain:layout_paint]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)] flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            Exam Preparation & Readiness Cockpit
          </h1>
          <p className="text-xs text-[#888] mt-1">
            Track upcoming countdowns, measure personal confidence levels, and master review topic checklists.
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(() => {
          const totalExams = examReadiness.length;
          const allTopics = examReadiness.flatMap(e => e.topics);
          const completedTopics = allTopics.filter(t => t.completed).length;
          const overallPercent = allTopics.length > 0 ? Math.round((completedTopics / allTopics.length) * 100) : 0;
          const avgConf = totalExams > 0 ? (examReadiness.reduce((sum, e) => sum + e.confidence, 0) / totalExams).toFixed(1) : "0";

          return (
            <>
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Enrolled Targets</span>
                <div className="text-2xl font-bold text-amber-400 font-mono">{totalExams} Exams</div>
                <span className="text-[11px] text-[#666]">Active revision modules</span>
              </div>
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Topics Mastered</span>
                <div className="text-2xl font-bold text-emerald-400 font-mono">{completedTopics} / {allTopics.length} ({overallPercent}%)</div>
                <span className="text-[11px] text-[#666]">Across all revision checklists</span>
              </div>
              <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1 shadow-sm">
                <span className="text-xs text-[#888] uppercase font-mono">Average Confidence</span>
                <div className="text-2xl font-bold text-indigo-400 font-mono">★ {avgConf} / 5.0</div>
                <span className="text-[11px] text-[#666]">Self-assessed preparedness</span>
              </div>
            </>
          );
        })()}
      </div>

      <div className="space-y-5">
        {examReadiness.map((exam) => {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const examDateObj = new Date(exam.examDate + "T00:00:00");
          const diffTime = examDateObj.getTime() - today.getTime();
          const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          const totalCount = exam.topics.length;
          const finishedCount = exam.topics.filter(t => t.completed).length;
          const pct = totalCount > 0 ? Math.round((finishedCount / totalCount) * 100) : 0;

          const readinessBadge =
            exam.confidence >= 4
              ? { label: "Exam Ready", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" }
              : exam.confidence === 3
              ? { label: "In Progress", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" }
              : { label: "Needs Urgent Work", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };

          return (
            <div key={exam.id} className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-5 space-y-5 shadow-sm transition hover:border-[var(--border-color)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <input
                      type="text"
                      value={exam.courseCode}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, courseCode: val } : x));
                      }}
                      className="bg-[var(--bg-card)] border border-[#333] rounded px-2.5 py-1 text-sm font-bold text-amber-400 w-28 outline-none"
                    />
                    <input
                      type="text"
                      value={exam.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, title: val } : x));
                      }}
                      className="bg-transparent hover:bg-[var(--bg-card)] focus:bg-[var(--bg-card)] border border-transparent focus:border-[#333] rounded px-2 py-1 text-sm font-semibold text-[var(--text-main)] outline-none"
                    />
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${readinessBadge.color}`}>
                      {readinessBadge.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#888] pt-1">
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
                        setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, examDate: val } : x));
                      }}
                      className="bg-[var(--bg-card)] border border-[#333] rounded px-2 py-0.5 text-xs text-[var(--text-main)] outline-none"
                    />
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
                            setExamReadiness(examReadiness.map(x => x.id === exam.id ? { ...x, confidence: starVal } : x));
                          }}
                          className="p-0.5 hover:scale-110 transition"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              starVal <= exam.confidence ? "text-amber-400 fill-amber-400" : "text-[#444]"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setExamReadiness(examReadiness.filter(x => x.id !== exam.id));
                      setTrashedExams(prev => [...prev, exam]);
                      triggerInAppNotification("Moved to Trash", `"${exam.title}" sent to trash bin.`, "info");
                    }}
                    className="text-[#666] hover:text-rose-400 p-1.5 transition"
                    title="Move Exam to Trash"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#888] font-mono">Checklist Coverage: {finishedCount}/{totalCount} Topics</span>
                  <span className="text-[var(--text-main)] font-mono font-bold">{pct}%</span>
                </div>
                <div className="w-full h-2 bg-[var(--bg-card)] rounded-full overflow-hidden border border-[var(--border-color)]">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Topics Checklist */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-[#888] uppercase tracking-wider block">
                  Key Review Chapters & Exam Topics
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {exam.topics.map((topic) => (
                    <div
                      key={topic.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition ${
                        topic.completed ? "bg-[#1B221B] border-emerald-900/40 text-[var(--text-main)]" : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-main)]"
                      }`}
                    >
                      <button
                        onClick={() => {
                          setExamReadiness(examReadiness.map(x => {
                            if (x.id !== exam.id) return x;
                            return {
                              ...x,
                              topics: x.topics.map(t => t.id === topic.id ? { ...t, completed: !t.completed } : t)
                            };
                          }));
                        }}
                        className="flex items-center gap-2.5 flex-1 text-left"
                      >
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                          topic.completed ? "bg-emerald-500 border-emerald-500 text-black" : "border-[#444] hover:border-[#666]"
                        }`}>
                          {topic.completed && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className={topic.completed ? "line-through text-[var(--text-muted)]" : ""}>
                          {topic.name}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setExamReadiness(examReadiness.map(x => {
                            if (x.id !== exam.id) return x;
                            return {
                              ...x,
                              topics: x.topics.filter(t => t.id !== topic.id)
                            };
                          }));
                        }}
                        className="text-[#555] hover:text-rose-400 p-1 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add New Topic Input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add chapter, theorem, or question to study..."
                    value={newTopicText[exam.id] || ""}
                    onChange={(e) => setNewTopicText({ ...newTopicText, [exam.id]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (newTopicText[exam.id] || "").trim()) {
                        const text = newTopicText[exam.id].trim();
                        setExamReadiness(examReadiness.map(x => {
                          if (x.id !== exam.id) return x;
                          return {
                            ...x,
                            topics: [...x.topics, { id: "top-" + Date.now(), name: text, completed: false }]
                          };
                        }));
                        setNewTopicText({ ...newTopicText, [exam.id]: "" });
                      }
                    }}
                    className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[#666] outline-none focus:border-amber-500/60"
                  />
                  <button
                    onClick={() => {
                      const text = (newTopicText[exam.id] || "").trim();
                      if (!text) return;
                      setExamReadiness(examReadiness.map(x => {
                        if (x.id !== exam.id) return x;
                        return {
                          ...x,
                          topics: [...x.topics, { id: "top-" + Date.now(), name: text, completed: false }]
                        };
                      }));
                      setNewTopicText({ ...newTopicText, [exam.id]: "" });
                    }}
                    className="px-3 py-1.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-[var(--text-main)] text-xs rounded-lg font-medium transition cursor-pointer shadow-sm"
                  >
                    Add Topic
                  </button>
                  {/* Exact Linked Folder Action */}
                  {exam.linkedFolderId && folders.some(f => f.id === exam.linkedFolderId) ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const folderId = exam.linkedFolderId!;
                          const firstPage = pages.find(p => p.folderId === folderId);
                          if (firstPage) {
                            setActivePageId(firstPage.id);
                          }
                          setActiveTab("notes");
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1B2234] hover:bg-[var(--bg-card)] text-indigo-300 border border-indigo-500/40 text-xs rounded-lg font-medium transition shadow-sm"
                        title="Open course folder in notes"
                      >
                        <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        <span className="truncate max-w-[140px] font-medium">
                          {folders.find(f => f.id === exam.linkedFolderId)?.name || "Course Folder"}
                        </span>
                      </button>
                      <button
                        onClick={() => setLinkingExam(exam)}
                        className="p-1.5 text-[#777] hover:text-[var(--text-main)] rounded hover:bg-[var(--bg-card)] transition"
                        title="Change linked folder"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setLinkingExam(exam)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-main)] border border-[var(--border-color)] text-xs rounded-lg font-medium transition"
                      title="Connect this exam to its subject notes folder"
                    >
                      <Folder className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Link Folder</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
