"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen,
  Upload,
  Trash2,
  FileText,
  Search,
  Link2,
  ExternalLink,
  Presentation, Download,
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
      try {
        const saved = localStorage.getItem("uni_planner_hidden_book_subjects");
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [showHiddenSubjects, setShowHiddenSubjects] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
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
    try {
      const all = await getAllBooksFromDB();
      // backward compatibility migration
      const migrated = all.map((b: any) => ({
        ...b,
        folderId: b.folderId || b.course || "general"
      }));
      setBooks(migrated);
    } catch (err) {
      console.error("Failed to load books from IndexedDB", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Combine timetable courses with custom user folders
  const allFolders = useMemo(() => {
    const list: CustomBookFolder[] = [];

    // 1. Timetable subjects
    courses.forEach((c) => {
      const clean = c?.trim();
      if (!clean) return;
      const id = "course-" + clean.toLowerCase().replace(/\s+/g, "-");
      list.push({
        id,
        name: clean,
        color: "Indigo",
        icon: "🎓",
        isTimetableSubject: true
      });
    });

    // 2. Custom folders created by the user
    customFolders.forEach((cf) => {
      if (!list.some((existing) => existing.id === cf.id)) {
        list.push(cf);
      }
    });

    return list;
  }, [courses, customFolders]);

  useEffect(() => {
    if (initialSubject && allFolders && allFolders.length > 0) {
      const match = allFolders.find(
        (f) => f.name.toLowerCase() === initialSubject.toLowerCase() ||
               f.id.toLowerCase().includes(initialSubject.toLowerCase().replace(/\s+/g, "-"))
      );
      if (match) {
        setSelectedFolderId(match.id);
      } else {
        setSelectedFolderId(initialSubject);
      }
    }
  }, [initialSubject, allFolders]);

  const activeFolder = useMemo(() => {
    if (selectedFolderId === "all") return null;
    return allFolders.find((f) => f.id === selectedFolderId) || null;
  }, [allFolders, selectedFolderId]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const matchQuery =
        !searchQuery || b.name.toLowerCase().includes(searchQuery.toLowerCase());

      if (selectedFolderId === "trash") {
        return Boolean(b.trashed) && matchQuery;
      }

      if (b.trashed) return false;

      const matchFolder =
        selectedFolderId === "all" ||
        b.folderId === selectedFolderId ||
        (activeFolder && b.folderId === activeFolder.name);

      return matchFolder && matchQuery;
    });
  }, [books, selectedFolderId, activeFolder, searchQuery]);

  const trashedCount = useMemo(() => books.filter((b) => b.trashed).length, [books]);

  const activeBook = useMemo(() => {
    return books.find((b) => b.id === activeBookId) || null;
  }, [books, activeBookId]);

  const activePdfUrl = useMemo(() => {
    if (!activeBook) return null;
    if (activeBook.url) return activeBook.url;
    if (activeBook.blob) return URL.createObjectURL(activeBook.blob);
    return null;
  }, [activeBook]);

  useEffect(() => {
    return () => {
      if (activePdfUrl) {
        URL.revokeObjectURL(activePdfUrl);
      }
    };
  }, [activePdfUrl]);

  // Reader keyboard shortcuts: +, -, 0, f, Escape
  useEffect(() => {
    if (!activeBookId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keystrokes if typing inside text inputs or textareas
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setPdfZoom((prev) => Math.min(220, prev + 15));
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setPdfZoom((prev) => Math.max(70, prev - 15));
      } else if (e.key === "0") {
        e.preventDefault();
        setPdfZoom(100);
      } else if (e.key === "f" || e.key === "F") {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          setIsFullScreen((prev) => !prev);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (isFullScreen) {
          setIsFullScreen(false);
        } else {
          setActiveBookId(null);
          setPdfZoom(100);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeBookId, isFullScreen]);

  const determineFileType = (fileName: string): "pdf" | "pptx" | "link" => {
    const ext = fileName.toLowerCase().split(".").pop();
    if (ext === "pptx" || ext === "ppt") return "pptx";
    return "pdf";
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetFolderId =
      selectedFolderId !== "all"
        ? selectedFolderId
        : allFolders[0]?.id || "general";

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type !== "application/pdf" && (!file.name.toLowerCase().endsWith(".pdf") && !file.name.toLowerCase().endsWith(".pptx") && !file.name.toLowerCase().endsWith(".ppt"))) {
        alert(`${file.name} is not a PDF.`);
        continue;
      }

      const isPptx = file.name.toLowerCase().endsWith(".pptx") || file.name.toLowerCase().endsWith(".ppt");
      const newBook: StoredBook = {
        id: "book-" + Date.now() + "-" + i,
        name: file.name.replace(/\.(pdf|pptx|ppt)$/i, ""),
        folderId: targetFolderId,
        sizeBytes: file.size,
        uploadedAt: new Date().toLocaleDateString(),
        blob: file,
        fileType: isPptx ? "pptx" : "pdf"
      };

      await saveBookToDB(newBook);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
    await loadBooks();
  };

  const handleDeleteBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) {
      if (activePdfUrl) {
        URL.revokeObjectURL(activePdfUrl);
        setActivePdfUrl(null);
      }
      setActiveBookId(null);
    }
    await softDeleteBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleRestoreBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await restoreBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handlePermanentDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBookId === id) {
      if (activePdfUrl) {
        URL.revokeObjectURL(activePdfUrl);
        setActivePdfUrl(null);
      }
      setActiveBookId(null);
    }
    await deleteBookFromDB(id);
    await loadBooks();
    window.dispatchEvent(new CustomEvent("uni_planner_books_updated"));
  };

  const handleSaveCustomFolder = () => {
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    if (editingFolderId) {
      const updated = customFolders.map((f) =>
        f.id === editingFolderId
          ? { ...f, name: trimmed, color: folderColorInput, icon: folderEmojiInput }
          : f
      );
      setCustomFolders(updated);
      saveCustomFolders(updated);
    } else {
      const newFolder: CustomBookFolder = {
        id: "cf-" + Date.now(),
        name: trimmed,
        color: folderColorInput,
        icon: folderEmojiInput || "📁",
        isTimetableSubject: false
      };
      const updated = [...customFolders, newFolder];
      setCustomFolders(updated);
      saveCustomFolders(updated);
      setSelectedFolderId(newFolder.id);
    }

    setIsFolderModalOpen(false);
    setEditingFolderId(null);
    setFolderNameInput("");
  };

  const handleDeleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Delete this custom folder? Books inside will stay in your library.")) {
      const updated = customFolders.filter((f) => f.id !== id);
      setCustomFolders(updated);
      saveCustomFolders(updated);
      if (selectedFolderId === id) setSelectedFolderId("all");
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div className="flex flex-col h-full w-full space-y-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            Course Books & PDF Library
          </h1>
          <p className="text-xs text-[#888] pt-1">
            Dedicated workspace for your timetable subjects, lecture slides, and custom folders.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
                          setActiveBookId(book.id);
                        }}}
                        className="group flex flex-col justify-between p-4 bg-[#1F1F24] hover:bg-[#25252B] border border-[#2D2D33] hover:border-indigo-500/50 rounded-xl transition cursor-pointer space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`p-2.5 rounded-xl shrink-0 border ${
                              book.fileType === "pptx"
                                ? "bg-amber-950/40 border-amber-700/40 text-amber-400 group-hover:bg-amber-900/50"
                                : "bg-indigo-950/40 border-indigo-700/40 text-indigo-400 group-hover:bg-indigo-900/50"
                            }`}
                          >
                            {(book.fileType === "pptx" || book.name.toLowerCase().endsWith(".pptx") || book.name.toLowerCase().endsWith(".ppt")) ? (
                              <Presentation className="w-5 h-5" />
                            ) : (
                              <FileText className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-bold text-neutral-200 group-hover:text-white truncate">
                              {book.name}
                            </h4>
                            <span className="text-[10px] text-neutral-400 font-mono flex items-center gap-1 mt-0.5">
                              <span>{folder?.icon || "📁"}</span>
                              <span className="truncate">{folder?.name || "General"}</span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#29292F] text-[10px] text-neutral-500 font-mono">
                          <span>{formatSize(book.sizeBytes)} • {book.uploadedAt}</span>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {selectedFolderId === "trash" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => handleRestoreBook(book.id, e)}
                                  className="p-1 hover:text-emerald-400 transition text-neutral-400"
                                  title="Restore document"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handlePermanentDelete(book.id, e)}
                                  className="p-1 hover:text-rose-400 transition text-neutral-400"
                                  title="Delete permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleDeleteBook(book.id, e)}
                                className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition"
                                title="Move to Recycle Bin"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create / Edit Custom Folder */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#1C1C20] border border-[#2F2F36] rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2A2A30] pb-3">
              <h3 className="text-sm font-bold text-white">
                {editingFolderId ? "Edit Folder" : "Create Custom Folder"}
              </h3>
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="text-neutral-500 hover:text-white transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-400 font-medium mb-1">Folder Name</label>
                <input
                  type="text"
                  placeholder="e.g. Past Midterms, Lab Work, Formula Sheets"
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  className="w-full bg-[#242429] border border-[#35353C] rounded-lg px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-neutral-400 font-medium mb-1">Emoji Icon</label>
                <div className="flex items-center gap-2">
                  {["📁", "🧪", "📐", "💻", "📝", "📊", "🎯"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setFolderEmojiInput(emoji)}
                      className={`text-base p-1.5 rounded-lg border transition ${
                        folderEmojiInput === emoji
                          ? "bg-indigo-600/30 border-indigo-500"
                          : "bg-[#242429] border-transparent hover:border-[#444]"
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-neutral-400 font-medium mb-1">Theme Color</label>
                <div className="flex items-center gap-2">
                  {PRESET_COLORS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setFolderColorInput(p.name)}
                      className={`w-6 h-6 rounded-full ${p.bg} transition ${
                        folderColorInput === p.name ? "ring-2 ring-white scale-110" : "opacity-70 hover:opacity-100"
                      }`}
                      title={p.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#2A2A30]">
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="px-3 py-1.5 text-xs text-neutral-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCustomFolder}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition"
              >
                {editingFolderId ? "Save Changes" : "Create Folder"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
