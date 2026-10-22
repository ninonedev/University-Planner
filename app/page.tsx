"use client";

import PomodoroTimer from "@/components/PomodoroTimer";
import LectureWorkspace from "@/components/LectureWorkspace";
import { getAllBooksFromDB, restoreBookFromDB, deleteBookFromDB, StoredBook } from "@/lib/pdfStorage";
import MoodleSyncModal from "@/components/MoodleSyncModal";
import { ParsedClassSession, ParsedUniversitySchedule } from "@/lib/icsParser";


import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { GoogleGenAI, Type } from "@google/genai";
import JSZip from "jszip";
import { Calendar, CheckSquare, Sparkles, BookOpen, Send, LayoutGrid, Clock, Plus, Trash2, MoreVertical, FileText, X, FilePlus, Trash, RotateCcw, Columns3, ListFilter, ChevronLeft, ChevronRight, CalendarDays, Download, Filter, HelpCircle, Lightbulb, ListChecks, Search, Play, Pause, RotateCw, GraduationCap, FileUp, GripVertical, Bot, User, PanelLeftClose, PanelLeft, PanelRightClose, PanelRight, Keyboard, Undo2, CheckCircle2, FileSpreadsheet, FlaskConical, Bookmark, AlertCircle, Flame, Bell, Hourglass, Loader2, HardDrive, UploadCloud, File, Settings, ChevronUp, CheckCheck, Terminal, ArrowRight, Command, BarChart2, Wifi, WifiOff, Archive, Paperclip, Layers, Check, Award, Link2, ExternalLink, Folder, FolderPlus, FolderOpen, Palette, ChevronDown, Edit2, ListTodo, Star, BookMarked } from "lucide-react";
import type { EditorHandle } from "@/components/Editor";
import { 
  initFilesystem, 
  saveLocalTasks, 
  loadLocalTasks, 
  saveLocalGrades, 
  loadLocalGrades, 
  saveNoteFile,
  saveStudySessions,
  loadStudySessions,
  saveDecks,
  loadDecks,
  saveAttachmentFile,
  StudySessionLog,
  FlashcardDeck,
  Flashcard,
  NoteFolder
} from "@/lib/storage";
import { extractTextFromPdf } from "@/lib/pdf";

function GeminiIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4E95FF" />
          <stop offset="50%" stopColor="#8F71FF" />
          <stop offset="100%" stopColor="#FF75C3" />
        </linearGradient>
      </defs>
      <path 
        d="M12 2C12 7.52285 7.52285 12 2 12C7.52285 12 12 16.4771 12 22C12 16.4771 16.4771 12 22 12C16.4771 12 12 7.52285 12 2Z" 
        fill="url(#gemini-grad)" 
      />
    </svg>
  );
}


  const COLOR_SWATCHES = [
  { name: "indigo", label: "Indigo", bg: "bg-indigo-500", text: "text-indigo-400", border: "border-indigo-500/50" },
  { name: "violet", label: "Violet", bg: "bg-purple-500", text: "text-purple-400", border: "border-purple-500/50" },
  { name: "rose", label: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/50" },
  { name: "amber", label: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/50" },
  { name: "emerald", label: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/50" },
  { name: "cyan", label: "Cyan", bg: "bg-cyan-500", text: "text-cyan-400", border: "border-cyan-500/50" },
  { name: "slate", label: "Slate", bg: "bg-zinc-500", text: "text-[var(--text-muted)]", border: "border-zinc-500/50" }
];

const BlockNoteEditor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    
  );
}
