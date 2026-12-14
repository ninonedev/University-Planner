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
    <div className="space-y-6 max-w-5xl mx-auto py-2 select-none animate-in fade-in duration-150">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl apple-liquid-panel shadow-2xl relative overflow-hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.25)]">
              <Layers className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">Flashcards & Active Recall</h2>
          </div>
          <p className="text-xs text-zinc-400 pl-10">
            Review spaced repetition decks, create cards manually, or generate decks from lecture notes.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onOpenDeckConfig}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-liquid-pill text-indigo-200 border-indigo-400/30 text-xs font-semibold hover:border-indigo-400/50 hover:text-white transition cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Generate with AI</span>
          </button>
          <button
            onClick={() => setIsAddingDeck((prev) => !prev)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 text-indigo-200 border border-indigo-400/40 text-xs font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3)] transition cursor-pointer active:scale-95"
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
          className="lg-tilt-card p-4 rounded-2xl apple-liquid-glass"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
            Decks
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5 block tracking-tight">
            {animatedDecksCount}
          </span>
        </div>
        <div
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--spot-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
          }}
          className="lg-tilt-card p-4 rounded-2xl apple-liquid-glass"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
            Total Flashcards
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5 block tracking-tight">
            {animatedTotalCards}
          </span>
        </div>
        <div className="lg-tilt-card p-4 rounded-2xl apple-liquid-glass">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
            Due Today
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1.5 block tracking-tight">
            {decks.reduce((acc, d) => acc + (d.cards || []).filter((c) => !c.nextReviewDate || new Date(c.nextReviewDate).getTime() <= Date.now()).length, 0)}
          </span>
        </div>
      </div>

      {/* Inline Create Deck Form */}
      {isAddingDeck && (
        <form
          onSubmit={handleCreateDeck}
          style={{ transformOrigin: "top right" }}
          className={`relative z-20 p-5 rounded-2xl apple-liquid-panel space-y-3.5 motion-pop-origin shadow-xl ${deckFormShake ? "motion-shake border-rose-400/40" : ""}`}
        >
          <h3 className="text-xs font-semibold text-white">Create New Deck</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="e.g. Inorganic Chemistry Reactions"
              value={newDeckTitle}
              onChange={(e) => setNewDeckTitle(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-400/50"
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
                    ? "apple-liquid-glass-active text-white border-indigo-400/40"
                    : "apple-liquid-glass text-zinc-200 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="truncate">{selectedCourse || "General"}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                    courseMenuOpen ? "rotate-180 text-indigo-300" : ""
                  }`}
                />
              </button>

              {courseMenuOpen && (
                <div
                  role="listbox"
                  style={{ transformOrigin: "top center" }}
                  className="apple-liquid-panel motion-pop-origin absolute left-0 right-0 top-full mt-2 p-1.5 rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50 max-h-56 overflow-y-auto custom-scrollbar space-y-1"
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
                        <span className="truncate">{courseName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-300 shrink-0" />}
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
              className="px-4 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 text-indigo-200 border border-indigo-400/40 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
            >
              Save Deck
            </button>
          </div>
        </form>
      )}

      {/* Decks Grid */}
      {decks.length === 0 ? (
        <div className="p-12 text-center rounded-3xl apple-liquid-panel space-y-3">
          <BookOpen className="w-8 h-8 text-zinc-500 mx-auto" />
          <h3 className="text-sm font-semibold text-white">No Flashcard Decks Yet</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            Create your first deck above or generate one with AI from your lecture notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                className="lg-tilt-card p-5 rounded-2xl apple-liquid-glass transition-[transform,border-color,background-color,box-shadow,color,opacity] duration-150 flex flex-col justify-between space-y-4 cursor-default"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    {deck.course ? (
                      <span className="text-[10px] font-semibold text-indigo-300 bg-indigo-500/15 border border-indigo-400/30 px-2.5 py-0.5 rounded-full truncate shadow-[0_0_8px_rgba(99,102,241,0.2)]">
                        {deck.course}
                      </span>
                    ) : (
                      <span className="text-[10px] text-zinc-400 font-mono">General</span>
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

                  <h4 className="text-sm font-semibold text-white leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    {deck.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      {cardCount} {cardCount === 1 ? "card" : "cards"}
                    </span>
                    {cardCount > 0 && (
                      dueCount > 0 ? (
                        <span className="text-[10px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30">
                          {dueCount} due today
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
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
                      <Play className="w-3 h-3 fill-current text-indigo-300" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="apple-liquid-panel rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 border border-white/10">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Manage Cards: {activeDeck.title}
                </h3>
                <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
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
                className="lg-tilt-card p-3.5 rounded-2xl apple-liquid-glass space-y-3"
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
                    className="w-full px-3 py-2 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-400/50 resize-none"
                    autoFocus
                  />
                  <textarea
                    rows={2}
                    placeholder="Answer, definition, or explanation..."
                    value={cardAnswer}
                    onChange={(e) => setCardAnswer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl apple-liquid-pill text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-400/50 resize-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!cardQuestion.trim() || !cardAnswer.trim()}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 text-indigo-200 border border-indigo-400/40 disabled:opacity-40 text-xs font-semibold transition cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Deck</span>
                  </button>
                </div>
              </form>

              {/* Existing Cards List */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block font-mono">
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
                        className="lg-tilt-card p-3.5 rounded-2xl apple-liquid-glass flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1 min-w-0">
                          <p className="font-medium text-white leading-snug">
                            <span className="text-[10px] font-mono text-indigo-300 mr-1.5">Q:</span>
                            {card.question}
                          </p>
                          <p className="text-zinc-400 text-[11px] leading-snug">
                            <span className="text-[10px] font-mono text-emerald-400 mr-1.5">A:</span>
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
