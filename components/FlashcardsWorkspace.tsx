"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Layers,
  Plus,
  Play,
  Sparkles,
  BookOpen,
  CheckCircle,
  X,
  Trash2,
  ChevronDown,
  Check,
} from "lucide-react";
import { FlashcardDeck, Flashcard } from "@/lib/storage";
import { useAnimatedNumber } from "@/lib/motion";
import { getSavedCourseColors, getThemeForCourse } from "@/lib/courseColors";

interface FlashcardsWorkspaceProps {
  decks: FlashcardDeck[];
  courses: string[];
  onStartReview: (deck: FlashcardDeck) => void;
  onCreateDeck: (title: string, course: string) => void;
  onOpenDeckConfig: () => void;
  onAddCardToDeck: (deckId: string, question: string, answer: string) => void;
  onDeleteCardFromDeck: (deckId: string, cardId: string) => void;
  onDeleteDeck?: (deckId: string) => void;
}

export default function FlashcardsWorkspace({
  decks,
  courses,
  onStartReview,
  onCreateDeck,
  onOpenDeckConfig,
  onAddCardToDeck,
  onDeleteCardFromDeck,
  onDeleteDeck,
}: FlashcardsWorkspaceProps) {
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(courses[0] || "General");
  const [isAddingDeck, setIsAddingDeck] = useState(false);
  const [deckFormShake, setDeckFormShake] = useState(false);
  const [courseMenuOpen, setCourseMenuOpen] = useState(false);
  const courseMenuRef = useRef<HTMLDivElement | null>(null);
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() => getSavedCourseColors());

  useEffect(() => {
    const syncColors = (e?: any) => {
      if (e?.detail?.colors) {
        setCourseColors(e.detail.colors);
      } else {
        setCourseColors(getSavedCourseColors());
      }
    };
    window.addEventListener("focus", syncColors);
    window.addEventListener("storage", syncColors);
    window.addEventListener("uni_planner_color_change" as any, syncColors);
    return () => {
      window.removeEventListener("focus", syncColors);
      window.removeEventListener("storage", syncColors);
      window.removeEventListener("uni_planner_color_change" as any, syncColors);
    };
  }, []);

  useEffect(() => {
    if (courses.length > 0 && (!selectedCourse || selectedCourse === "General" || !courses.includes(selectedCourse))) {
      setSelectedCourse(courses[0]);
    }
  }, [courses, selectedCourse]);

  // Card Management Modal State
  const [managingDeckId, setManagingDeckId] = useState<string | null>(null);
  const [cardQuestion, setCardQuestion] = useState("");
  const [cardAnswer, setCardAnswer] = useState("");

  useEffect(() => {
    if (!courseMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (courseMenuRef.current && !courseMenuRef.current.contains(e.target as Node)) {
        setCourseMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [courseMenuOpen]);

  useEffect(() => {
    if (!managingDeckId && !isAddingDeck) return;
    const handleFlashcardsEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (courseMenuOpen) {
        setCourseMenuOpen(false);
        return;
      }
      if (managingDeckId) {
        setManagingDeckId(null);
        return;
      }
      if (isAddingDeck) {
        setIsAddingDeck(false);
      }
    };
    window.addEventListener("keydown", handleFlashcardsEscape, true);
    return () => window.removeEventListener("keydown", handleFlashcardsEscape, true);
  }, [managingDeckId, isAddingDeck, courseMenuOpen]);

  const activeDeck = decks.find((d) => d.id === managingDeckId);

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckTitle.trim()) {
      setDeckFormShake(true);
      window.setTimeout(() => setDeckFormShake(false), 300);
      return;
    }
    onCreateDeck(newDeckTitle.trim(), selectedCourse);
    setNewDeckTitle("");
    setIsAddingDeck(false);
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingDeckId || !cardQuestion.trim() || !cardAnswer.trim()) return;
    onAddCardToDeck(managingDeckId, cardQuestion.trim(), cardAnswer.trim());
    setCardQuestion("");
    setCardAnswer("");
  };

  const totalCards = decks.reduce((acc, d) => acc + (d.cards?.length || 0), 0);
  const animatedDecksCount = useAnimatedNumber(decks.length, 240);
  const animatedTotalCards = useAnimatedNumber(totalCards, 280);

  return (
    <div className="space-y-6 w-full py-2 select-none motion-view-enter">
      {/* Header Bar */}
      <div className="pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="16" height="12" x="2" y="7" rx="2"/><path d="M6 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"/></svg>
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight bg-gradient-to-b from-white to-zinc-300 bg-clip-text text-transparent leading-tight">
              Flashcards
            </h2>
            <p className="text-[11px] text-zinc-500 leading-tight mt-0.5">
              Active recall decks, due cards, and spaced repetition
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenDeckConfig}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-liquid-pill text-zinc-200 text-xs font-semibold hover:border-white/25 hover:text-white transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            <span>Generate with AI</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddingDeck((prev) => !prev)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 hover:text-white border border-sky-400/40 text-xs font-semibold shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Deck</span>
          </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className=" p-4 rounded-2xl apple-liquid-glass"
        >
          <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 block font-semibold">
            Decks
          </span>
          <span className="text-2xl font-bold tabular-nums text-white mt-1.5 block tracking-tight">
            {animatedDecksCount}
          </span>
        </div>
        <div
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className=" p-4 rounded-2xl apple-liquid-glass"
        >
          <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 block font-semibold">
            Total Flashcards
          </span>
          <span className="text-2xl font-bold tabular-nums text-white mt-1.5 block tracking-tight">
            {animatedTotalCards}
          </span>
        </div>
        <div
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className=" p-4 rounded-2xl apple-liquid-glass"
        >
          <span className="text-[10px] tabular-nums uppercase tracking-wider text-zinc-400 block font-semibold">
            Due Today
          </span>
          <span className="text-2xl font-bold tabular-nums text-amber-300 mt-1.5 block tracking-tight">
            {decks.reduce((acc, d) => acc + (d.cards || []).filter((c) => !c.nextReviewDate || new Date(c.nextReviewDate).getTime() <= Date.now()).length, 0)}
          </span>
        </div>
      </div>

      {/* Inline Create Deck Form */}
      {isAddingDeck && (
        <form
          onSubmit={handleCreateDeck}
          style={{ transformOrigin: "top right" }}
          className={`relative z-20 p-5 rounded-2xl apple-liquid-panel space-y-3.5 motion-pop-origin ${deckFormShake ? "motion-shake border-rose-400/40" : ""}`}
        >
          <h3 className="text-xs font-semibold text-white">Create New Deck</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="e.g. Inorganic Chemistry Reactions"
              value={newDeckTitle}
              onChange={(e) => setNewDeckTitle(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition select-text"
              autoFocus
            />
            <div ref={courseMenuRef} className="relative w-full">
              <button
                type="button"
                onClick={() => setCourseMenuOpen((prev) => !prev)}
                aria-expanded={courseMenuOpen}
                aria-haspopup="listbox"
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors duration-150 cursor-pointer active:scale-[0.99] ${
                  courseMenuOpen
                    ? "apple-liquid-glass-active text-white border-white/[0.10]"
                    : "apple-liquid-glass text-zinc-200 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {!selectedCourse || selectedCourse.trim().toLowerCase() === "general" ? (
                    <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  ) : (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getThemeForCourse(selectedCourse, courseColors).dotHex }}
                    />
                  )}
                  <span className="truncate">{selectedCourse || "General"}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                    courseMenuOpen ? "rotate-180 text-white" : ""
                  }`}
                />
              </button>

              {courseMenuOpen && (
                <div
                  role="listbox"
                  style={{ transformOrigin: "top center" }}
                  className="apple-liquid-panel motion-pop-origin absolute left-0 right-0 top-full mt-2 p-1.5 rounded-2xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50 max-h-56 overflow-y-auto custom-scrollbar space-y-1"
                >
                  {(courses.length > 0 ? courses : ["General"]).map((courseName) => {
                    const isSelected = courseName === selectedCourse;
                    return (
                      <button
                        key={courseName}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedCourse(courseName);
                          setCourseMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[11px] text-xs text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? "apple-liquid-glass-active text-white font-semibold"
                            : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {courseName.trim().toLowerCase() === "general" ? (
                            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          ) : (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: getThemeForCourse(courseName, courseColors).dotHex }}
                            />
                          )}
                          <span className="truncate">{courseName}</span>
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddingDeck(false)}
              className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newDeckTitle.trim()}
              className="apple-liquid-pill px-4 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] text-sky-100 hover:text-white -white/[0.08] text-xs font-semibold shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer disabled:opacity-40 active:scale-95"
            >
              Save Deck
            </button>
          </div>
        </form>
      )}

      {/* Decks Grid */}
      {decks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl apple-liquid-panel space-y-3">
          <BookOpen className="w-8 h-8 text-zinc-500 mx-auto" />
          <h3 className="text-sm font-semibold text-white">No Flashcard Decks Yet</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            Create your first deck above or generate one with AI from your lecture notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {decks.map((deck) => {
            const cardCount = deck.cards?.length || 0;
            const nowMs = Date.now();
            const dueCount = (deck.cards || []).filter(
              (c) => !c.nextReviewDate || new Date(c.nextReviewDate).getTime() <= nowMs
            ).length;
            const masteredCount = (deck.cards || []).filter(
              (c) => (c.intervalDays || 0) >= 3 || (c.easeFactor || 2.5) >= 2.6
            ).length;
            return (
              <div
                key={deck.id}
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
                  e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
                }}
                className=" p-5 rounded-2xl apple-liquid-glass hover:border-white/20 transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 flex flex-col justify-between space-y-4 cursor-default"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    {deck.course && deck.course.trim().toLowerCase() !== "general" ? (() => {
                      const theme = getThemeForCourse(deck.course, courseColors);
                      return (
                        <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold border px-2.5 py-0.5 rounded-full truncate max-w-[200px] ${theme.badgeBg}`}>
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: theme.dotHex }}
                          />
                          <span className="truncate">{deck.course}</span>
                        </span>
                      );
                    })() : (
                      <span className="text-[10px] font-medium text-zinc-300 apple-liquid-pill px-2.5 py-0.5 rounded-full">
                        General
                      </span>
                    )}

                    {onDeleteDeck && (
                      <button
                        onClick={() => onDeleteDeck(deck.id)}
                        className="text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/15 transition cursor-pointer"
                        title="Delete deck"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <h4 className="text-sm font-semibold text-white leading-snug">
                    {deck.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      {cardCount} {cardCount === 1 ? "card" : "cards"}
                    </span>
                    {cardCount > 0 && (
                      dueCount > 0 ? (
                        <span className="text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-white border border-amber-400/30">
                          {dueCount} due today
                        </span>
                      ) : (
                        <span className="text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          All caught up ({masteredCount}/{cardCount} mastered)
                        </span>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-white/[0.08]">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onStartReview(deck)}
                      disabled={cardCount === 0}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl apple-liquid-glass-active text-white text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shadow-md"
                    >
                      <Play className="w-3 h-3 fill-current text-white" />
                      <span>Review</span>
                    </button>

                    <button
                      onClick={() => setManagingDeckId(deck.id)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl apple-liquid-pill hover:border-white/20 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Cards</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manage Cards Modal */}
      {activeDeck && (
        <div onClick={() => setManagingDeckId(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
          <div onClick={(e) => e.stopPropagation()} className="apple-liquid-panel rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden motion-pop-origin border border-white/[0.08] select-none">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Manage Cards: {activeDeck.title}
                </h3>
                <p className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                  {activeDeck.cards?.length || 0} total cards in this deck
                </p>
              </div>
              <button
                onClick={() => setManagingDeckId(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
              {/* Add Card Form */}
              <form
                onSubmit={handleAddCard}
                className=" p-3.5 rounded-2xl apple-liquid-glass space-y-3"
              >
                <span className="text-xs font-semibold text-white block">
                  Add New Card
                </span>
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    placeholder="Question, prompt, or term..."
                    value={cardQuestion}
                    onChange={(e) => setCardQuestion(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition resize-none select-text"
                    autoFocus
                  />
                  <textarea
                    rows={2}
                    placeholder="Answer, definition, or explanation..."
                    value={cardAnswer}
                    onChange={(e) => setCardAnswer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition resize-none select-text"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!cardQuestion.trim() || !cardAnswer.trim()}
                    className="apple-liquid-pill flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] text-sky-100 hover:text-white -white/[0.08] disabled:opacity-40 text-xs font-semibold shadow-[0_8px_24px_-4px_rgba(56,189,248,0.28)] transition-[transform,-color,background-color,box-shadow,color,opacity] duration-150 cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Deck</span>
                  </button>
                </div>
              </form>

              {/* Existing Cards List */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block tabular-nums">
                  Current Cards ({activeDeck.cards?.length || 0})
                </span>

                {!activeDeck.cards || activeDeck.cards.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-4">
                    No cards added yet. Write a question and answer above to add the first card!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                    {activeDeck.cards.map((card, idx) => (
                      <div
                        key={card.id || idx}
                        className=" p-3.5 rounded-2xl apple-liquid-glass flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1 min-w-0 select-text">
                          <p className="font-medium text-white leading-snug">
                            <span className="text-[10px] tabular-nums text-white mr-1.5">Q:</span>
                            {card.question}
                          </p>
                          <p className="text-zinc-400 text-[11px] leading-snug">
                            <span className="text-[10px] tabular-nums text-emerald-400 mr-1.5">A:</span>
                            {card.answer}
                          </p>
                        </div>
                        <button
                          onClick={() => onDeleteCardFromDeck(activeDeck.id, card.id)}
                          className="text-zinc-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                          title="Delete card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 apple-liquid-panel border-t border-white/10 flex justify-end">
              <button
                onClick={() => setManagingDeckId(null)}
                className="px-4 py-1.5 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer active:scale-95"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
