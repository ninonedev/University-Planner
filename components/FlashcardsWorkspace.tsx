"use client";

import React, { useState } from "react";
import { Layers, Plus, Play, Sparkles, BookOpen, CheckCircle } from "lucide-react";
import { FlashcardDeck } from "@/lib/storage";

interface FlashcardsWorkspaceProps {
  decks: FlashcardDeck[];
  courses: string[];
  onStartReview: (deck: FlashcardDeck) => void;
  onCreateDeck: (title: string, course: string) => void;
  onOpenDeckConfig: () => void;
}

export default function FlashcardsWorkspace({
  decks,
  courses,
  onStartReview,
  onCreateDeck,
  onOpenDeckConfig,
}: FlashcardsWorkspaceProps) {
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(courses[0] || "General");
  const [isAdding, setIsAdding] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckTitle.trim()) return;
    onCreateDeck(newDeckTitle.trim(), selectedCourse);
    setNewDeckTitle("");
    setIsAdding(false);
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
            Review spaced repetition decks, test conceptual mastery, and retain key exam topics.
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
            onClick={() => setIsAdding((prev) => !prev)}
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

      {/* Inline Create Form */}
      {isAdding && (
        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] space-y-3">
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
              onClick={() => setIsAdding(false)}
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
            Create your first deck manually or generate one with AI from your lecture notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => (
            <div
              key={deck.id}
              className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-indigo-500/40 transition flex flex-col justify-between space-y-4 shadow-sm"
            >
              <div>
                {deck.course && (
                  <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full inline-block mb-2">
                    {deck.course}
                  </span>
                )}
                <h4 className="text-sm font-bold text-[var(--text-main)] leading-snug">{deck.title}</h4>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {deck.cards?.length || 0} {(deck.cards?.length || 0) === 1 ? "card" : "cards"}
                </p>
              </div>

              <button
                onClick={() => onStartReview(deck)}
                disabled={!deck.cards || deck.cards.length === 0}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[var(--bg-surface-hover)] hover:bg-indigo-600 hover:text-white border border-[var(--border-color)] text-xs font-semibold text-[var(--text-main)] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Review</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
