"use client";
import * as pdfjsLib from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen,
  Upload,
  Trash2,
  FileText,
  Search,
  Link2,
  ExternalLink,
  Presentation,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FolderPlus,
  Folder,
  FolderOpen,
  MoreVertical,
  Edit2,
  EyeOff,
  Eye
} from "lucide-react";
import {
  StoredBook,
  CustomBookFolder,
  getAllBooksFromDB,
  saveBookToDB,
  deleteBookFromDB,
  softDeleteBookFromDB,
  restoreBookFromDB,
  getCustomFolders,
  saveCustomFolders
} from "@/lib/pdfStorage";

interface CourseBooksViewProps {
  courses: string[];
  initialSubject?: string | null;
}

const PRESET_COLORS = [
  { name: "Indigo", bg: "bg-indigo-500", text: "text-indigo-400", border: "border-indigo-500/40" },
  { name: "Emerald", bg: "bg-emerald-500", text: "text-emerald-400", border: "border-emerald-500/40" },
  { name: "Blue", bg: "bg-blue-500", text: "text-blue-400", border: "border-blue-500/40" },
  { name: "Purple", bg: "bg-purple-500", text: "text-purple-400", border: "border-purple-500/40" },
  { name: "Amber", bg: "bg-amber-500", text: "text-amber-400", border: "border-amber-500/40" },
  { name: "Rose", bg: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/40" }
];

export const CourseBooksView: React.FC<CourseBooksViewProps> = ({ courses, initialSubject }) => {
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [customFolders, setCustomFolders] = useState<CustomBookFolder[]>([]);
  const [hiddenSubjects, setHiddenSubjects] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
  const [isLoading, setIsLoading] = useState(true);

  // New/Edit folder modal state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState("Indigo");
  const [folderEmojiInput, setFolderEmojiInput] = useState("📚");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadBooks();
    setCustomFolders(getCustomFolders());
  }, []);

  
  const handleToggleHideSubject = (subjectName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = hiddenSubjects.includes(subjectName)
      ? hiddenSubjects.filter((s) => s !== subjectName)
      : [...hiddenSubjects, subjectName];
    setHiddenSubjects(updated);
    localStorage.setItem("uni_planner_hidden_book_subjects", JSON.stringify(updated));
    if (selectedFolderId === subjectName && updated.includes(subjectName)) {
      setSelectedFolderId("all");
    }
  };

  const loadBooks = async () => {
    setIsLoading(true);
