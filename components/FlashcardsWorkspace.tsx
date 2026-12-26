"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Plus,
  Play,
  Sparkles,
  BookOpen,
  X,
  Trash2,
  ChevronDown,
  Check,
  Search,
  Layers,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { FlashcardDeck } from "@/lib/storage";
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

type DeckFilter = "all" | "due" | "mastered";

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
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() =>
    getSavedCourseColors()
  );

  // Filter & search
  const [filter, setFilter] = useState<DeckFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Card Management Modal State
  const [managingDeckId, setManagingDeckId] = useState<string | null>(null);
  const [cardQuestion, setCardQuestion] = useState("");
  const [cardAnswer, setCardAnswer] = useState("");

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
    if (
      courses.length > 0 &&
      (!selectedCourse || selectedCourse === "General" || !courses.includes(selectedCourse))
    ) {
      setSelectedCourse(courses[0]);
    }
  }, [courses, selectedCourse]);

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

  const {
    totalCards,
    totalDue,
    totalMastered,
    masteryPct,
    enrichedDecks,
    dueDeckCount,
    masteredDeckCount,
    courseBreakdown,
    nextDueDeck,
  } = useMemo(() => {
    const nowMs = Date.now();
    let cardsSum = 0;
    let dueSum = 0;
    let masteredSum = 0;
    let dueDecks = 0;
    let masteredDecks = 0;
    let bestDueDeck: (FlashcardDeck & { dueCount: number }) | null = null;

    const byCourse = new Map<string, { cards: number; mastered: number; due: number; decks: number }>();

    const enriched = decks.map((deck) => {
      const cards = deck.cards || [];
      const cardCount = cards.length;
      const dueCount = cards.filter(
        (c) => !c.nextReviewDate || new Date(c.nextReviewDate).getTime() <= nowMs
      ).length;
      const masteredCount = cards.filter(
        (c) => (c.intervalDays || 0) >= 3 || (c.easeFactor || 2.5) >= 2.6
      ).length;

      cardsSum += cardCount;
      dueSum += dueCount;
      masteredSum += masteredCount;
      if (dueCount > 0) {
        dueDecks++;
        if (!bestDueDeck || dueCount > bestDueDeck.dueCount) {
          bestDueDeck = { ...deck, dueCount };
        }
      }
      if (cardCount > 0 && dueCount === 0) {
        masteredDecks++;
      }

      const rawCourse = deck.course?.trim();
      const courseKey = !rawCourse || rawCourse.toLowerCase() === "general" ? "General" : rawCourse;
      const prev = byCourse.get(courseKey) || { cards: 0, mastered: 0, due: 0, decks: 0 };
      byCourse.set(courseKey, {
        cards: prev.cards + cardCount,
        mastered: prev.mastered + masteredCount,
        due: prev.due + dueCount,
        decks: prev.decks + 1,
      });

      return { deck, cardCount, dueCount, masteredCount };
    });

    const breakdown = Array.from(byCourse.entries())
      .map(([course, data]) => ({ course, ...data }))
      .sort((a, b) => b.cards - a.cards || b.decks - a.decks);

    return {
      totalCards: cardsSum,
      totalDue: dueSum,
      totalMastered: masteredSum,
      masteryPct: cardsSum > 0 ? Math.round((masteredSum / cardsSum) * 100) : 0,
      enrichedDecks: enriched,
      dueDeckCount: dueDecks,
      masteredDeckCount: masteredDecks,
      courseBreakdown: breakdown,
      nextDueDeck: bestDueDeck as (FlashcardDeck & { dueCount: number }) | null,
    };
  }, [decks]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedDecks.filter(({ deck, cardCount, dueCount }) => {
      if (filter === "due" && dueCount === 0) return false;
      if (filter === "mastered" && !(cardCount > 0 && dueCount === 0)) return false;
      if (q) {
        const hay = `${deck.title || ""} ${deck.course || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedDecks, filter, searchQuery]);

  const animatedDecksCount = useAnimatedNumber(decks.length, 240);
  const animatedTotalCards = useAnimatedNumber(totalCards, 280);
  const animatedDueCount = useAnimatedNumber(totalDue, 240);

  const filterIndex = filter === "all" ? 0 : filter === "due" ? 1 : 2;

  return (
    <div className="w-full pb-12 lg:pb-2 lg:h-[calc(100dvh-84px)] lg:flex lg:flex-col lg:overflow-hidden space-y-5 select-none motion-view-enter">
      {/* Header Bar */}
      <div className="shrink-0 pb-3.5 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl apple-liquid-pill-sky inline-flex items-center justify-center shrink-0">
            <svg
              className="w-4 h-4 text-sky-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
              <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
              <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
            </svg>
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

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenDeckConfig}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-liquid-pill text-zinc-200 text-xs font-semibold hover:text-white transition-all duration-150 cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            <span>Generate with AI</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddingDeck((prev) => !prev)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-liquid-pill-sky text-sky-200 hover:text-white text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Deck</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar lg:pr-1.5 lg:pb-4">
          {/* Inline Create Deck Form */}
          {isAddingDeck && (
            <form
              onSubmit={handleCreateDeck}
              style={{ transformOrigin: "top right" }}
              className={`relative z-20 p-5 rounded-2xl apple-liquid-panel space-y-3.5 motion-pop-origin ${
                deckFormShake ? "motion-shake border-rose-400/40" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">Create New Deck</h3>
                <button
                  type="button"
                  onClick={() => setIsAddingDeck(false)}
                  className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="e.g. Inorganic Chemistry Reactions"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition select-text"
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
                          style={{
                            backgroundColor: getThemeForCourse(selectedCourse, courseColors).dotHex,
                          }}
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
                                  style={{
                                    backgroundColor: getThemeForCourse(courseName, courseColors)
                                      .dotHex,
                                  }}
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
                  className="px-3.5 py-1.5 rounded-xl apple-liquid-pill text-xs text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newDeckTitle.trim()}
                  className="apple-liquid-pill-sky px-4 py-1.5 rounded-xl text-sky-100 hover:text-white text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-40 active:scale-95"
                >
                  Save Deck
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Sliding Segmented Filter */}
            <div className="apple-liquid-glass relative grid grid-cols-3 p-1 rounded-xl w-full sm:w-[300px] shrink-0">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] transition-transform duration-200 ease-out"
                style={{ transform: `translateX(${filterIndex * 100}%)` }}
              >
                <div className="apple-liquid-pill w-full h-full rounded-lg" />
              </div>
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`relative z-10 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer tabular-nums ${
                  filter === "all"
                    ? "text-white font-semibold"
                    : "font-medium text-zinc-400 hover:text-white"
                }`}
              >
                All <span className="text-zinc-500 ml-0.5">({decks.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilter("due")}
                className={`relative z-10 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer tabular-nums ${
                  filter === "due"
                    ? "text-white font-semibold"
                    : "font-medium text-zinc-400 hover:text-white"
                }`}
              >
                Due <span className="text-zinc-500 ml-0.5">({dueDeckCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilter("mastered")}
                className={`relative z-10 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer tabular-nums ${
                  filter === "mastered"
                    ? "text-white font-semibold"
                    : "font-medium text-zinc-400 hover:text-white"
                }`}
              >
                Done <span className="text-zinc-500 ml-0.5">({masteredDeckCount})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:max-w-[260px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search decks or courses..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl apple-liquid-glass focus:border-sky-400/40 text-xs text-white placeholder-zinc-500 outline-none transition-colors select-text"
              />
            </div>
          </div>

          {/* Decks Grid */}
          {decks.length === 0 ? (
            <div className="p-12 text-center rounded-2xl apple-liquid-panel space-y-3">
              <Layers className="w-8 h-8 text-zinc-500 mx-auto" />
              <h3 className="text-sm font-semibold text-white">No Flashcard Decks Yet</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                Create your first deck above or generate one with AI from your lecture notes.
              </p>
            </div>
          ) : filteredDecks.length === 0 ? (
            <div className="p-10 text-center rounded-2xl apple-liquid-panel space-y-2">
              <p className="text-xs font-medium text-zinc-300">No decks match this filter.</p>
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setSearchQuery("");
                }}
                className="text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDecks.map(({ deck, cardCount, dueCount, masteredCount }) => {
                const theme =
                  deck.course && deck.course.trim().toLowerCase() !== "general"
                    ? getThemeForCourse(deck.course, courseColors)
                    : null;
                const deckMasteryPct =
                  cardCount > 0 ? Math.round((masteredCount / cardCount) * 100) : 0;

                return (
                  <div
                    key={deck.id}
                    className="p-5 rounded-2xl apple-liquid-panel hover:border-white/[0.14] transition-colors duration-150 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        {theme ? (
                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] font-semibold border px-2.5 py-0.5 rounded-full max-w-[calc(100%-32px)] ${theme.badgeBg}`}
                            title={deck.course}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: theme.dotHex }}
                            />
                            <span className="truncate">{deck.course}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-zinc-300 apple-liquid-pill px-2.5 py-0.5 rounded-full">
                            General
                          </span>
                        )}

                        {onDeleteDeck && (
                          <button
                            type="button"
                            onClick={() => onDeleteDeck(deck.id)}
                            className="text-zinc-500 hover:text-rose-400 p-1 rounded-lg hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                            title="Delete deck"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-white leading-snug truncate" title={deck.title}>
                          {deck.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className="text-[11px] text-zinc-400 tabular-nums">
                            {cardCount} {cardCount === 1 ? "card" : "cards"}
                          </span>
                          {cardCount > 0 &&
                            (dueCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/30">
                                <Clock className="w-2.5 h-2.5" />
                                {dueCount} due
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Caught up
                              </span>
                            ))}
                        </div>
                      </div>

                      {/* Mastery Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-zinc-500 tabular-nums">
                          <span>Mastery</span>
                          <span>{cardCount > 0 ? `${deckMasteryPct}%` : "Empty"}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              theme ? "" : "bg-sky-400/75"
                            }`}
                            style={{
                              width: `${deckMasteryPct}%`,
                              ...(theme ? { backgroundColor: theme.dotHex, opacity: 0.85 } : {}),
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => onStartReview(deck)}
                        disabled={cardCount === 0}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 ${
                          cardCount > 0 && dueCount > 0
                            ? "apple-liquid-pill-sky text-sky-100 hover:text-white"
                            : "apple-liquid-pill text-zinc-200 hover:text-white"
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Review</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setManagingDeckId(deck.id)}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl apple-liquid-pill text-xs font-medium text-zinc-300 hover:text-white transition-all duration-150 cursor-pointer active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Cards</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Pinned Overview Rail */}
        <aside className="min-w-0 space-y-4 lg:flex lg:flex-col lg:h-full lg:min-h-0">
          {/* Overview Card */}
          <div className="shrink-0 apple-liquid-panel rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Overview
              </span>
              <span className="text-xs font-semibold text-sky-300 tabular-nums">
                {masteryPct}% mastered
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Decks</span>
                <span className="text-lg font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {animatedDecksCount}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Cards</span>
                <span className="text-lg font-bold text-white tabular-nums leading-tight mt-0.5 block">
                  {animatedTotalCards}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
                <span className="text-[10px] text-zinc-500 block">Due</span>
                <span
                  className={`text-lg font-bold tabular-nums leading-tight mt-0.5 block ${
                    totalDue > 0 ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {animatedDueCount}
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-400/75 transition-all duration-500"
                style={{ width: `${masteryPct}%` }}
              />
            </div>

            {nextDueDeck && (
              <button
                type="button"
                onClick={() => onStartReview(nextDueDeck)}
                className="w-full py-2 px-3 rounded-xl apple-liquid-pill-sky text-sky-100 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer active:scale-[0.98]"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>
                  {nextDueDeck.dueCount !== totalDue
                    ? `Review Next (${nextDueDeck.dueCount} of ${totalDue})`
                    : `Review Due (${nextDueDeck.dueCount})`}
                </span>
              </button>
            )}
          </div>

          {/* Course Breakdown Card (hugs content, scrolls when tall) */}
          <div className="apple-liquid-panel rounded-2xl overflow-hidden flex flex-col lg:max-h-full lg:min-h-0">
            <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                By Course
              </span>
              <span className="text-[10px] text-zinc-500 tabular-nums">
                {courseBreakdown.length} {courseBreakdown.length === 1 ? "course" : "courses"}
              </span>
            </div>

            <div className="p-4 space-y-3 max-h-72 lg:max-h-[calc(100dvh-330px)] overflow-y-auto custom-scrollbar">
              {courseBreakdown.length === 0 ? (
                <div className="text-[11px] text-zinc-500 py-6 text-center">
                  No decks created yet.
                </div>
              ) : (
                courseBreakdown.map((item) => {
                  const isGeneral = item.course.toLowerCase() === "general";
                  const theme = !isGeneral ? getThemeForCourse(item.course, courseColors) : null;
                  const sharePct =
                    totalCards > 0 ? Math.round((item.cards / totalCards) * 100) : 0;

                  return (
                    <div key={item.course} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              theme ? "" : "bg-sky-400/75"
                            }`}
                            style={theme ? { backgroundColor: theme.dotHex } : undefined}
                          />
                          <span className="text-zinc-200 truncate" title={item.course}>
                            {item.course}
                          </span>
                        </span>
                        <span className="text-zinc-400 tabular-nums shrink-0 text-[11px]">
                          {item.cards} {item.cards === 1 ? "card" : "cards"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            theme ? "" : "bg-sky-400/75"
                          }`}
                          style={{
                            width: `${item.cards > 0 ? Math.max(5, sharePct) : 0}%`,
                            ...(theme ? { backgroundColor: theme.dotHex, opacity: 0.85 } : {}),
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Manage Cards Modal */}
      {activeDeck && (
        <div
          onClick={() => setManagingDeckId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="apple-liquid-panel rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden motion-pop-origin border border-white/[0.08] select-none"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <div>
                <h3 className="text-sm font-bold text-white">Manage Cards: {activeDeck.title}</h3>
                <p className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                  {activeDeck.cards?.length || 0} total cards in this deck
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingDeckId(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
              {/* Add Card Form */}
              <form onSubmit={handleAddCard} className="p-3.5 rounded-2xl apple-liquid-glass space-y-3">
                <span className="text-xs font-semibold text-white block">Add New Card</span>
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    placeholder="Question, prompt, or term..."
                    value={cardQuestion}
                    onChange={(e) => setCardQuestion(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition resize-none select-text"
                    autoFocus
                  />
                  <textarea
                    rows={2}
                    placeholder="Answer, definition, or explanation..."
                    value={cardAnswer}
                    onChange={(e) => setCardAnswer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/50 transition resize-none select-text"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!cardQuestion.trim() || !cardAnswer.trim()}
                    className="apple-liquid-pill-sky flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sky-100 hover:text-white disabled:opacity-40 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-95"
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
                    No cards added yet. Write a question and answer above to add the first card.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                    {activeDeck.cards.map((card, idx) => (
                      <div
                        key={card.id || idx}
                        className="p-3.5 rounded-2xl apple-liquid-glass flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1 min-w-0 select-text">
                          <p className="font-medium text-white leading-snug">
                            <span className="text-[10px] tabular-nums text-sky-300 mr-1.5">Q:</span>
                            {card.question}
                          </p>
                          <p className="text-zinc-400 text-[11px] leading-snug">
                            <span className="text-[10px] tabular-nums text-emerald-400 mr-1.5">
                              A:
                            </span>
                            {card.answer}
                          </p>
                        </div>
                        <button
                          type="button"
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
                type="button"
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
