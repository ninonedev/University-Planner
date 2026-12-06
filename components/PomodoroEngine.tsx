"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, FileText, Sparkles, X } from "lucide-react";
import FocusTimerWorkspace from "@/components/FocusTimerWorkspace";
import FloatingMiniTimer from "@/components/FloatingMiniTimer";
import type { StudySessionLog } from "@/lib/storage";
import type { CalibrationAnswers } from "@/lib/studyTelemetry";

interface PomodoroEngineProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  courses: string[];
  studySessions: StudySessionLog[];
  toLocalDateString: (d: Date) => string;
  onSessionComplete: (session: StudySessionLog) => void;
  onLogReflectionToNote?: (course: string, summary: string, durationMinutes: number) => void;
  uncompletedTopicsForCourse?: (course: string) => Array<{ examId: string; topicId: string; title: string }>;
  onCompleteExamTopic?: (examId: string, topicId: string) => void;
  calibration?: CalibrationAnswers;
  nextExamTopic?: { course: string; examTitle: string; topicTitle: string } | null;
  triggerInAppNotification: (
    title: string,
    body: string,
    type?: "timer" | "task" | "exam" | "info"
  ) => void;
}

export default function PomodoroEngine({
  activeTab,
  setActiveTab,
  courses,
  studySessions,
  toLocalDateString,
  onSessionComplete,
  onLogReflectionToNote,
  uncompletedTopicsForCourse,
  onCompleteExamTopic,
  calibration,
  nextExamTopic = null,
  triggerInAppNotification,
}: PomodoroEngineProps) {
  const [hasMounted, setHasMounted] = useState(false);
  const [timerCourse, setTimerCourse] = useState<string>("GENERAL");
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [showFloatingTimer, setShowFloatingTimer] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [focusMins, setFocusMins] = useState<number>(25);
  const [breakMins, setBreakMins] = useState<number>(5);
  const [chainPrompt, setChainPrompt] = useState<{ course: string; examTitle: string; topicTitle: string } | null>(null);

  useEffect(() => {
    if (!calibration || timerRunning) return;
    setFocusMins(calibration.focusBlockMinutes);
    setBreakMins(calibration.breakMinutes);
    if (timerMode === "focus") {
      setTimerSeconds(calibration.focusBlockMinutes * 60);
    } else {
      setTimerSeconds(calibration.breakMinutes * 60);
    }
  }, [calibration?.focusBlockMinutes, calibration?.breakMinutes]);

  const timerTargetEndRef = useRef<number | null>(null);
  const timerSecondsRef = useRef<number>(timerSeconds);
  timerSecondsRef.current = timerSeconds;
  const [reflectionPrompt, setReflectionPrompt] = useState<{
    course: string;
    durationMinutes: number;
  } | null>(null);
  const [reflectionText, setReflectionText] = useState("");

  useEffect(() => {
    setHasMounted(true);
    try {
      const savedFocus = localStorage.getItem("uni_planner_pomodoro_focus");
      let activeFocus = 25;
      if (savedFocus) {
        const parsed = parseInt(savedFocus, 10);
        if (parsed && !isNaN(parsed)) {
          activeFocus = parsed;
          setFocusMins(parsed);
        }
      }
      const savedBreak = localStorage.getItem("uni_planner_pomodoro_break");
      let activeBreak = 5;
      if (savedBreak) {
        const parsed = parseInt(savedBreak, 10);
        if (parsed && !isNaN(parsed)) {
          activeBreak = parsed;
          setBreakMins(parsed);
        }
      }

      const rawState = localStorage.getItem("uni_planner_pomodoro_state");
      if (rawState) {
        const parsedState = JSON.parse(rawState);
        if (parsedState && typeof parsedState.secondsLeft === "number") {
          if (parsedState.course) setTimerCourse(parsedState.course);
          if (parsedState.mode === "focus" || parsedState.mode === "break") {
            setTimerMode(parsedState.mode);
          }
          const restoredMode: "focus" | "break" = parsedState.mode === "break" ? "break" : "focus";
          const defaultSec = restoredMode === "focus" ? activeFocus * 60 : activeBreak * 60;
          if (!parsedState.running) {
            setTimerSeconds(defaultSec);
          } else if (typeof parsedState.endTime === "number" && parsedState.endTime > Date.now() + 1000) {
            const remainingSec = Math.max(1, Math.round((parsedState.endTime - Date.now()) / 1000));
            setTimerSeconds(remainingSec);
            setTimerRunning(true);
            timerTargetEndRef.current = parsedState.endTime;
          } else {
            // Timer expired while app/tab was closed — reset cleanly without false completion
            setTimerSeconds(defaultSec);
            setTimerRunning(false);
            timerTargetEndRef.current = null;
            try {
              localStorage.setItem(
                "uni_planner_pomodoro_state",
                JSON.stringify({
                  running: false,
                  mode: restoredMode,
                  secondsLeft: defaultSec,
                  endTime: null,
                  course: parsedState.course || "GENERAL",
                })
              );
            } catch {}
          }
        }
      } else {
        setTimerSeconds(activeFocus * 60);
      }
    } catch {}
  }, []);

  const savePomodoroState = (
    running: boolean,
    secs: number,
    mode: "focus" | "break",
    course: string
  ) => {
    try {
      localStorage.setItem(
        "uni_planner_pomodoro_state",
        JSON.stringify({
          running,
          mode,
          secondsLeft: secs,
          endTime: running ? Date.now() + secs * 1000 : null,
          course,
        })
      );
    } catch {}
  };

  const handleToggleTimerRunning = () => {
    setShowFloatingTimer(true);
    setTimerRunning((prev) => {
      const next = !prev;
      const currentSecs = timerSecondsRef.current;
      if (next) {
        timerTargetEndRef.current = Date.now() + currentSecs * 1000;
        savePomodoroState(true, currentSecs, timerMode, timerCourse);
      } else {
        timerTargetEndRef.current = null;
        savePomodoroState(false, currentSecs, timerMode, timerCourse);
      }
      return next;
    });
  };

  useEffect(() => {
    const onToggleEvent = () => handleToggleTimerRunning();
    const onStartCourseEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ course?: string }>).detail;
      const targetCourse = (detail?.course || "").trim() || "GENERAL";
      const secs = timerMode === "focus" ? timerSecondsRef.current : (focusMins || 25) * 60;
      setTimerCourse(targetCourse);
      setTimerMode("focus");
      setTimerSeconds(secs);
      setShowFloatingTimer(true);
      setTimerRunning(true);
      timerTargetEndRef.current = Date.now() + secs * 1000;
      savePomodoroState(true, secs, "focus", targetCourse);
    };
    window.addEventListener("toggle-pomodoro", onToggleEvent);
    window.addEventListener("start-pomodoro-course", onStartCourseEvent);
    return () => {
      window.removeEventListener("toggle-pomodoro", onToggleEvent);
      window.removeEventListener("start-pomodoro-course", onStartCourseEvent);
    };
  }, [timerMode, timerCourse, focusMins]);

  const handleResetTimer = () => {
    setTimerRunning(false);
    timerTargetEndRef.current = null;
    const targetMins = timerMode === "focus" ? focusMins || 25 : breakMins || 5;
    const initialSec = targetMins * 60;
    setTimerSeconds(initialSec);
    savePomodoroState(false, initialSec, timerMode, timerCourse);
  };

  const handleModeChange = (mode: "focus" | "break") => {
    setTimerRunning(false);
    timerTargetEndRef.current = null;
    setTimerMode(mode);
    const initialSec = mode === "focus" ? focusMins * 60 : breakMins * 60;
    setTimerSeconds(initialSec);
    savePomodoroState(false, initialSec, mode, timerCourse);
  };

  const handleDurationsChange = (newFocus: number, newBreak: number) => {
    setFocusMins(newFocus);
    setBreakMins(newBreak);
    try {
      localStorage.setItem("uni_planner_pomodoro_focus", String(newFocus));
      localStorage.setItem("uni_planner_pomodoro_break", String(newBreak));
    } catch {}
    if (!timerRunning) {
      const initialSec = timerMode === "focus" ? newFocus * 60 : newBreak * 60;
      setTimerSeconds(initialSec);
      savePomodoroState(false, initialSec, timerMode, timerCourse);
    }
  };

  useEffect(() => {
    if (!timerRunning) return;
    if (!timerTargetEndRef.current) {
      timerTargetEndRef.current = Date.now() + timerSeconds * 1000;
    }
    const interval = setInterval(() => {
      if (!timerTargetEndRef.current) return;
      const left = Math.max(
        0,
        Math.round((timerTargetEndRef.current - Date.now()) / 1000)
      );
      setTimerSeconds(left);

      if (left <= 0) {
        setTimerRunning(false);
        timerTargetEndRef.current = null;
        if (timerMode === "focus") {
          onSessionComplete({
            id: "session-" + Date.now(),
            course: timerCourse,
            durationMinutes: focusMins,
            date: toLocalDateString(new Date()),
          });
          triggerInAppNotification(
            "Focus Session Complete",
            "Logged " + focusMins + "m for " + timerCourse,
            "timer"
          );
          if (calibration?.sessionChaining && nextExamTopic) {
            setChainPrompt(nextExamTopic);
          }
          const matchingTopics = uncompletedTopicsForCourse ? uncompletedTopicsForCourse(timerCourse) : [];
          if (onLogReflectionToNote || (matchingTopics.length > 0 && onCompleteExamTopic)) {
            setReflectionPrompt({ course: timerCourse, durationMinutes: focusMins });
            setReflectionText("");
          }
          setTimerMode("break");
          setTimerSeconds(breakMins * 60);
          savePomodoroState(false, breakMins * 60, "break", timerCourse);
        } else {
          triggerInAppNotification(
            "Break Finished",
            "Ready to start your next study block.",
            "timer"
          );
          setTimerMode("focus");
          setTimerSeconds(focusMins * 60);
          savePomodoroState(false, focusMins * 60, "focus", timerCourse);
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    timerRunning,
    timerMode,
    timerCourse,
    focusMins,
    breakMins,
    toLocalDateString,
    onSessionComplete,
    onLogReflectionToNote,
    uncompletedTopicsForCourse,
    onCompleteExamTopic,
    calibration?.sessionChaining,
    nextExamTopic,
    triggerInAppNotification,
  ]);

  if (!hasMounted) return null;

  const isMiniVisible =
    activeTab !== "pomodoro" &&
    (activeTab === "coursebooks" ||
      showFloatingTimer ||
      timerRunning ||
      (timerMode === "focus"
        ? timerSeconds !== focusMins * 60
        : timerSeconds !== breakMins * 60));

  return (
    <>
      {chainPrompt && (
        <div className="fixed bottom-6 right-6 z-[950] max-w-sm apple-liquid-panel rounded-2xl p-4 border border-white/15 shadow-2xl space-y-3 animate-in fade-in duration-150">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                Session Continuity
              </div>
              <div className="text-xs font-semibold text-white mt-0.5">
                {chainPrompt.examTitle}
              </div>
              <div className="text-[11px] text-zinc-400 truncate max-w-[260px]">
                Next: {chainPrompt.topicTitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChainPrompt(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const targetCourse = courses.includes(chainPrompt.course) ? chainPrompt.course : timerCourse;
              setTimerCourse(targetCourse);
              setTimerMode("focus");
              setTimerSeconds(focusMins * 60);
              timerTargetEndRef.current = Date.now() + focusMins * 60 * 1000;
              setTimerRunning(true);
              savePomodoroState(true, focusMins * 60, "focus", targetCourse);
              setChainPrompt(null);
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="truncate">
              Continue · {chainPrompt.topicTitle} ({focusMins}m)
            </span>
          </button>
        </div>
      )}

      {reflectionPrompt && (
        <div
          className={`fixed ${chainPrompt ? "bottom-44" : "bottom-6"} right-6 z-[950] w-80 apple-liquid-panel rounded-2xl p-4 border border-white/15 shadow-2xl space-y-3 animate-in fade-in duration-150`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-300">
                Focus Block Wrap-Up · {reflectionPrompt.durationMinutes}m
              </div>
              <div className="text-xs font-semibold text-white mt-0.5 truncate max-w-[230px]">
                {reflectionPrompt.course}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReflectionPrompt(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {uncompletedTopicsForCourse &&
            onCompleteExamTopic &&
            uncompletedTopicsForCourse(reflectionPrompt.course).length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-zinc-400">
                  Mark Exam Topic Completed
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1 pr-0.5">
                  {uncompletedTopicsForCourse(reflectionPrompt.course)
                    .slice(0, 4)
                    .map((tp) => (
                      <button
                        key={`${tp.examId}-${tp.topicId}`}
                        type="button"
                        onClick={() => {
                          onCompleteExamTopic(tp.examId, tp.topicId);
                          triggerInAppNotification(
                            "Topic Mastered",
                            `Checked off "${tp.title}"`,
                            "exam"
                          );
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl apple-liquid-pill hover:border-emerald-400/40 text-left text-[11px] text-zinc-200 hover:text-white transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{tp.title}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

          {onLogReflectionToNote && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!reflectionText.trim()) return;
                onLogReflectionToNote(
                  reflectionPrompt.course,
                  reflectionText.trim(),
                  reflectionPrompt.durationMinutes
                );
                setReflectionText("");
                setReflectionPrompt(null);
              }}
              className="space-y-2"
            >
              <textarea
                rows={2}
                value={reflectionText}
                onChange={(e) => setReflectionText(e.target.value)}
                placeholder="Log key takeaway to Notes..."
                className="w-full px-3 py-2 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 resize-none focus:outline-none focus:border-indigo-400/50"
              />
              <button
                type="submit"
                disabled={!reflectionText.trim()}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Save Reflection Note</span>
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === "pomodoro" && (
        <FocusTimerWorkspace
          courses={courses}
          studySessions={studySessions}
          toLocalDateString={toLocalDateString}
          timerCourse={timerCourse}
          onCourseChange={setTimerCourse}
          timerMode={timerMode}
          onModeChange={handleModeChange}
          timerRunning={timerRunning}
          onToggleRunning={handleToggleTimerRunning}
          timerSeconds={timerSeconds}
          onReset={handleResetTimer}
          focusMins={focusMins}
          breakMins={breakMins}
          onDurationsChange={handleDurationsChange}
        />
      )}

      {isMiniVisible &&
        typeof document !== "undefined" &&
        createPortal(
          <FloatingMiniTimer
            timerMode={timerMode}
            timerSeconds={timerSeconds}
            timerRunning={timerRunning}
            timerCourse={timerCourse}
            onToggleRunning={handleToggleTimerRunning}
            onReset={handleResetTimer}
            onOpenWorkspace={() => setActiveTab("pomodoro")}
            onClose={() => setShowFloatingTimer(false)}
          />,
          document.body
        )}
    </>
  );
}
