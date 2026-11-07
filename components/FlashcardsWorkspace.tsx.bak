"use client";

import React, { useState } from "react";
import {
  Layers,
  Plus,
  Play,
  Sparkles,
  BookOpen,
  CheckCircle,
  X,
  Trash2,
} from "lucide-react";
import { FlashcardDeck, Flashcard } from "@/lib/storage";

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

  // Card Management Modal State
  const [managingDeckId, setManagingDeckId] = useState<string | null>(null);
  const [cardQuestion, setCardQuestion] = useState("");
  const [cardAnswer, setCardAnswer] = useState("");

  const activeDeck = decks.find((d) => d.id === managingDeckId);

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckTitle.trim()) return;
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-2">
      {/* Header banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-[var(--text-main)]">Flashcards & Active Recall</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Review spaced repetition decks, create cards manually, or generate decks from lecture notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenDeckConfig}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-xs font-medium transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate with AI</span>
          </button>
          <button
            onClick={() => setIsAddingDeck((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Deck</span>
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
          <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider block">Decks</span>
          <span className="text-xl font-bold text-[var(--text-main)] mt-1 block">{decks.length}</span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
          <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider block">Total Flashcards</span>
          <span className="text-xl font-bold text-[var(--text-main)] mt-1 block">{totalCards}</span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
          <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider block">Spaced Recall Engine</span>
          <span className="text-xs font-semibold text-emerald-400 mt-2 flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" /> Active
          </span>
        </div>
      </div>

      {/* Inline Create Deck Form */}
      {isAddingDeck && (
        <form onSubmit={handleCreateDeck} className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] space-y-3">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">Create New Deck</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="e.g. Inorganic Chemistry Reactions"
              value={newDeckTitle}
              onChange={(e) => setNewDeckTitle(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              autoFocus
            />
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
            >
              {courses.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddingDeck(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newDeckTitle.trim()}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              Save Deck
            </button>
          </div>
        </form>
      )}

      {/* Decks Grid */}
      {decks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
          <BookOpen className="w-8 h-8 text-[var(--text-muted)] mx-auto opacity-50" />
          <h3 className="text-sm font-semibold text-[var(--text-main)]">No Flashcard Decks Yet</h3>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            Create your first deck above or generate one with AI from your lecture notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => {
            const cardCount = deck.cards?.length || 0;
            return (
              <div
                key={deck.id}
                className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-indigo-500/40 transition flex flex-col justify-between space-y-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {deck.course ? (
                      <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full truncate">
                        {deck.course}
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)]">General</span>
                    )}

                    {onDeleteDeck && (
                      <button
                        onClick={() => onDeleteDeck(deck.id)}
                        className="text-[var(--text-muted)] hover:text-rose-400 p-1 rounded transition cursor-pointer"
                        title="Delete deck"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-[var(--text-main)] leading-snug">{deck.title}</h4>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {cardCount} {cardCount === 1 ? "card" : "cards"}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/60">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onStartReview(deck)}
                      disabled={cardCount === 0}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Review</span>
                    </button>

                    <button
                      onClick={() => setManagingDeckId(deck.id)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-main)]">
                  Manage Cards: {activeDeck.title}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {activeDeck.cards?.length || 0} total cards in this deck
                </p>
              </div>
              <button
                onClick={() => setManagingDeckId(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
              {/* Add Card Form */}
              <form onSubmit={handleAddCard} className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] space-y-3">
                <span className="text-xs font-semibold text-[var(--text-main)] block">
                  Add New Card
                </span>
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    placeholder="Question, prompt, or term..."
                    value={cardQuestion}
                    onChange={(e) => setCardQuestion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500 resize-none"
                    autoFocus
                  />
                  <textarea
                    rows={2}
                    placeholder="Answer, definition, or explanation..."
                    value={cardAnswer}
                    onChange={(e) => setCardAnswer(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500 resize-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!cardQuestion.trim() || !cardAnswer.trim()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Deck</span>
                  </button>
                </div>
              </form>

              {/* Existing Cards List */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block">
                  Current Cards ({activeDeck.cards?.length || 0})
                </span>

                {!activeDeck.cards || activeDeck.cards.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-4">
                    No cards added yet. Write a question and answer above to add the first card!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                    {activeDeck.cards.map((card, idx) => (
                      <div
                        key={card.id || idx}
                        className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)]/70 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1 min-w-0">
                          <p className="font-medium text-[var(--text-main)] leading-snug">
                            <span className="text-[10px] font-mono text-indigo-400 mr-1.5">Q:</span>
                            {card.question}
                          </p>
                          <p className="text-[var(--text-muted)] text-[11px] leading-snug">
                            <span className="text-[10px] font-mono text-emerald-400 mr-1.5">A:</span>
                            {card.answer}
                          </p>
                        </div>
                        <button
                          onClick={() => onDeleteCardFromDeck(activeDeck.id, card.id)}
                          className="text-[var(--text-muted)] hover:text-rose-400 p-1 rounded transition cursor-pointer shrink-0"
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
            <div className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-color)] flex justify-end">
              <button
                onClick={() => setManagingDeckId(null)}
                className="px-4 py-1.5 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] transition cursor-pointer"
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
