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
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [linkTitleInput, setLinkTitleInput] = useState("");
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

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrlInput.trim()) return;

    let title = linkTitleInput.trim();
    if (!title) {
      try {
        const parsed = new URL(linkUrlInput.trim());
        const pathname = decodeURIComponent(parsed.pathname);
        const segments = pathname.split("/").filter(Boolean);
        title = segments[segments.length - 1] || parsed.hostname;
      } catch {
        title = "Web Resource";
      }
    }

    const targetFolderId =
      selectedFolderId !== "all" && selectedFolderId !== "trash"
        ? selectedFolderId
        : allFolders[0]?.id || "general";

    const newBook: StoredBook = {
      id: "link_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      name: title,
      folderId: targetFolderId,
      sizeBytes: 0,
      uploadedAt: new Date().toLocaleDateString(),
      url: linkUrlInput.trim(),
      fileType: "link"
    };

    await saveBookToDB(newBook);
    setBooks((prev) => [newBook, ...prev]);
    setLinkUrlInput("");
    setLinkTitleInput("");
    setIsLinkModalOpen(false);
  };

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
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        alert(`${file.name} is not a PDF.`);
        continue;
      }

      const newBook: StoredBook = {
        id: "book-" + Date.now() + "-" + i,
        name: file.name.replace(/\.pdf$/i, ""),
        folderId: targetFolderId,
        sizeBytes: file.size,
        uploadedAt: new Date().toLocaleDateString(),
        blob: file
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
              setEditingFolderId(null);
              setFolderNameInput("");
              setFolderColorInput("Indigo");
              setFolderEmojiInput("📁");
              setIsFolderModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#25252A] hover:bg-[#303036] border border-[#3A3A42] text-neutral-200 text-xs font-medium rounded-lg transition cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-neutral-400" />
            + New Folder
          </button>

          <input
            type="file"
            accept=".pdf,application/pdf,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,.ppt,application/vnd.ms-powerpoint"
            multiple
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => {
              if (selectedFolderId !== "all" && selectedFolderId !== "trash") {
                const folder = allFolders.find(f => f.id === selectedFolderId || f.name === selectedFolderId);
                if (folder) setLinkTitleInput("");
              }
              setIsLinkModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#25252A] hover:bg-[#2F2F36] text-neutral-200 text-xs font-semibold rounded-lg border border-[#3A3A42] transition cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-indigo-400" />
            Add Link
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload File
          </button>
        </div>
      </div>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex gap-4 min-h-[620px] border border-[#2D2D32] bg-[#17171A] rounded-2xl overflow-hidden p-4">
        {/* Left Side: Folder Tree & Subject Shelves */}
        <div className="w-72 border-r border-[#27272B] pr-4 flex flex-col space-y-4 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-neutral-500" />
            <input
              type="text"
              placeholder="Search books..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#202024] border border-[#2E2E34] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-500 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* All Books Root Item */}
            <div>
              <button
                onClick={() => setSelectedFolderId("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  selectedFolderId === "all"
                    ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/40"
                    : "text-neutral-400 hover:bg-[#202024] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  <span>All Documents</span>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#25252A] text-neutral-400">
                  {books.filter((b) => !b.trashed).length}
                </span>
              </button>
            </div>

            {/* Timetable Subjects */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 font-semibold">
                  Timetable Subjects
                </span>
                <span className="text-[10px] text-neutral-600 font-mono">Auto-Synced</span>
              </div>

              {allFolders.filter((f) => f.isTimetableSubject).length === 0 ? (
                <p className="text-[11px] text-neutral-500 px-2 py-1">No timetable subjects detected yet.</p>
              ) : (
                allFolders
                  .filter((f) => f.isTimetableSubject)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;

                    return (
                      <button
                        key={folder.id}
                        onClick={() => setSelectedFolderId(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer group ${
                          isSelected
                            ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 font-semibold"
                            : "text-neutral-300 hover:bg-[#202024] hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <span className="text-sm">{folder.icon || "🎓"}</span>
                          <span className="truncate">{folder.name}</span>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#25252A] text-neutral-400">
                          {count}
                        </span>
                      </button>
                    );
                  })
              )}
            </div>

            {/* Custom Folders */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 font-semibold">
                  Custom Folders
                </span>
                <button
                  onClick={() => {
                    setEditingFolderId(null);
                    setFolderNameInput("");
                    setFolderColorInput("Indigo");
                    setFolderEmojiInput("📁");
                    setIsFolderModalOpen(true);
                  }}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                >
                  + Add
                </button>
              </div>

              {allFolders.filter((f) => !f.isTimetableSubject).length === 0 ? (
                <div className="px-2 py-2 text-center border border-dashed border-[#2C2C32] rounded-xl">
                  <p className="text-[11px] text-neutral-500">Create your own custom folders (e.g. Past Exams, Research, Cheatsheets)</p>
                </div>
              ) : (
                allFolders
                  .filter((f) => !f.isTimetableSubject)
                  .map((folder) => {
                    const count = books.filter(
                      (b) => !b.trashed && (b.folderId === folder.id || b.folderId === folder.name)
                    ).length;
                    const isSelected = selectedFolderId === folder.id;
                    const palette = PRESET_COLORS.find((p) => p.name === folder.color) || PRESET_COLORS[0];

                    return (
                      <div
                        key={folder.id}
                        onClick={() => setSelectedFolderId(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer group ${
                          isSelected
                            ? "bg-indigo-600/20 text-white border border-indigo-500/40 font-semibold"
                            : "text-neutral-300 hover:bg-[#202024] hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <span className="text-sm">{folder.icon || "📁"}</span>
                          <span className="truncate">{folder.name}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#25252A] text-neutral-400">
                            {count}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingFolderId(folder.id);
                              setFolderNameInput(folder.name);
                              setFolderColorInput(folder.color || "Indigo");
                              setFolderEmojiInput(folder.icon || "📁");
                              setIsFolderModalOpen(true);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-indigo-400 transition"
                            title="Edit Folder"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteFolder(folder.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition"
                            title="Delete Folder"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          {/* Recycle Bin Navigation Item */}
          <div className="pt-2 border-t border-[#27272B] mt-auto">
            <button
              onClick={() => setSelectedFolderId("trash")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition ${
                selectedFolderId === "trash"
                  ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                  : "text-neutral-400 hover:text-rose-300 hover:bg-[#202025]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Recycle Bin</span>
              </div>
              {trashedCount > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                  {trashedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Center / Right Content: Bookshelf or Embedded PDF Reader */}
        <div className="flex-1 flex flex-col min-w-0">
          {activeBook && activePdfUrl ? (
            /* PDF In-App Reader */
            <div
              className={`flex flex-col h-full bg-[#121214] rounded-xl border border-[#27272B] overflow-hidden ${
                isFullScreen ? "fixed inset-4 z-50 shadow-2xl" : ""
              }`}
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#242428] bg-[#19191D]">
                <div className="flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="text-xs font-bold text-white truncate">{activeBook.name}</span>
                  <span className="text-[10px] px-2 py-0.5 bg-[#25252B] text-neutral-400 rounded-md font-mono">
                    {allFolders.find((f) => f.id === activeBook.folderId)?.name || activeBook.folderId}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Zoom Controls */}
                  <div className="flex items-center gap-1 bg-[#121215] px-2 py-1 rounded-lg border border-[#27272D] mr-2">
                    <button
                      onClick={() => setPdfZoom((prev) => Math.max(50, prev - 15))}
                      className="p-1 rounded hover:bg-[#25252C] text-neutral-400 hover:text-white transition cursor-pointer"
                      title="Zoom Out (-)"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPdfZoom(100)}
                      className="text-[11px] font-mono font-medium text-neutral-300 hover:text-white px-1.5 py-0.5 rounded hover:bg-[#25252C] transition cursor-pointer"
                      title="Reset Zoom to 100%"
                    >
                      {pdfZoom}%
                    </button>
                    <button
                      onClick={() => setPdfZoom((prev) => Math.min(250, prev + 15))}
                      className="p-1 rounded hover:bg-[#25252C] text-neutral-400 hover:text-white transition cursor-pointer"
                      title="Zoom In (+)"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => setIsFullScreen(!isFullScreen)}
                    className="p-1.5 rounded-md hover:bg-[#26262C] text-neutral-400 hover:text-white transition cursor-pointer"
                    title={isFullScreen ? "Exit Fullscreen" : "Fullscreen"}
                  >
                    {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => {
                      setActiveBookId(null);
                      setIsFullScreen(false);
                      setPdfZoom(100);
                    }}
                    className="p-1.5 rounded-md hover:bg-[#26262C] text-neutral-400 hover:text-white transition cursor-pointer"
                    title="Close Reader"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                className="flex-1 w-full h-full bg-[#141417] overflow-auto flex justify-center items-start p-6"
                onWheel={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    setPdfZoom((prev) => (e.deltaY < 0 ? Math.min(220, prev + 10) : Math.max(70, prev - 10)));
                  }
                }}
              >
                <div
                  className="transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] will-change-transform flex justify-center"
                  style={{
                    transform: `scale(${pdfZoom / 100})`,
                    transformOrigin: "top center",
                    width: "100%",
                    maxWidth: "960px",
                    height: "100%",
                    minHeight: "88vh"
                  }}
                >
                  <iframe
                    src={activePdfUrl}
                    key={activeBook.id}
                    style={{ colorScheme: "dark", backgroundColor: "#121215" }}
                    className="w-full h-full min-h-[88vh] rounded-xl border border-[#27272F] shadow-2xl"
                    title={activeBook.name}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Books Grid View */
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-[#242428]">
                <div className="flex items-center gap-2">
                  <span className="text-base">{activeFolder ? activeFolder.icon : "📚"}</span>
                  <span className="text-xs font-bold text-neutral-200">
                    {activeFolder ? activeFolder.name : "All Documents"}
                  </span>
                  <span className="text-[11px] font-mono text-neutral-500">
                    ({filteredBooks.length} {filteredBooks.length === 1 ? "item" : "items"})
                  </span>
                </div>

                {activeFolder && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload to {activeFolder.name}
                  </button>
                )}
              </div>

              {filteredBooks.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                  {selectedFolderId === "trash" ? (
                    <>
                      <div className="p-4 rounded-2xl bg-[#202025] border border-[#2D2D35] mb-3">
                        <Trash2 className="w-10 h-10 text-neutral-500" />
                      </div>
                      <h3 className="text-sm font-semibold text-neutral-300">
                        Recycle Bin is empty
                      </h3>
                      <p className="text-xs text-neutral-500 max-w-sm mt-1">
                        Deleted documents will appear here. You can restore or permanently delete them at any time.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="p-4 rounded-2xl bg-[#202025] border border-[#2D2D35] mb-3">
                        <BookOpen className="w-10 h-10 text-neutral-500" />
                      </div>
                      <h3 className="text-sm font-semibold text-neutral-300">
                        No books in {activeFolder ? activeFolder.name : "library"}
                      </h3>
                      <p className="text-xs text-neutral-500 max-w-sm mt-1 mb-4">
                        Upload syllabus PDFs, slides, or chapter scans. They stay saved locally in your browser.
                      </p>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2 px-3.5 py-1.5 bg-[#25252A] hover:bg-[#303035] text-xs font-medium text-white rounded-lg border border-[#3A3A40] transition cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Select PDF to Upload
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-4 overflow-y-auto">
                  {filteredBooks.map((book) => {
                    const folder = allFolders.find(
                      (f) => f.id === book.folderId || f.name === book.folderId
                    );

                    return (
                      <div
                        key={book.id}
                        onClick={() => {
                          if (book.fileType === "pptx" && book.blob) {
                            const url = URL.createObjectURL(book.blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = book.name;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            return;
                          }
                          if (book.url || book.fileType === "link") {
                            const targetUrl = book.url || "";
                            if (targetUrl) {
                              const a = document.createElement("a");
                              a.href = targetUrl;
                              a.target = "_blank";
                              a.rel = "noopener noreferrer";
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                            }
                            return;
                          }
                          setActiveBookId(book.id);
                        }}
                        className="group flex flex-col justify-between p-4 bg-[#1F1F24] hover:bg-[#25252B] border border-[#2D2D33] hover:border-indigo-500/50 rounded-xl transition cursor-pointer space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`p-2.5 rounded-xl shrink-0 border ${
                            book.fileType === "pptx"
                              ? "bg-amber-950/40 border-amber-700/40 text-amber-400 group-hover:bg-amber-900/50"
                              : book.fileType === "link"
                              ? "bg-emerald-950/40 border-emerald-700/40 text-emerald-400 group-hover:bg-emerald-900/50"
                              : "bg-indigo-950/40 border-indigo-700/40 text-indigo-400 group-hover:bg-indigo-900/50"
                          }`}>
                            {book.fileType === "pptx" ? (
                              <Presentation className="w-5 h-5" />
                            ) : book.fileType === "link" ? (
                              <ExternalLink className="w-5 h-5" />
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
                          <span>{book.url ? "Web Link" : formatSize(book.sizeBytes)} • {book.uploadedAt}</span>
                          <div className="flex items-center gap-1.5">
                            {book.url && (
                              <a
                                href={book.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-1.5 py-0.5 rounded bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-400 border border-emerald-700/50 flex items-center gap-1 text-[10px] transition cursor-pointer"
                                title="Open resource in new tab"
                              >
                                <ExternalLink className="w-2.5 h-2.5" />
                                <span>Open</span>
                              </a>
                            )}
                            {book.fileType === "pptx" && book.blob && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const url = URL.createObjectURL(book.blob!);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = book.name;
                                  document.body.appendChild(a);
                                  a.click();
                                  document.body.removeChild(a);
                                  URL.revokeObjectURL(url);
                                }}
                                className="px-1.5 py-0.5 rounded bg-amber-950/60 hover:bg-amber-900/80 text-amber-400 border border-amber-700/50 flex items-center gap-1 text-[10px] transition cursor-pointer"
                                title="Download PPTX file"
                              >
                                <span>Download</span>
                              </button>
                            )}
                            {selectedFolderId === "trash" ? (
                              <>
                                <button
                                  onClick={(e) => handleRestoreBook(book.id, e)}
                                  className="p-1 hover:text-emerald-400 transition text-neutral-400"
                                  title="Restore document"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => handlePermanentDelete(book.id, e)}
                                  className="p-1 hover:text-rose-400 transition text-neutral-400"
                                  title="Delete permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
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

            {/* Modal: Add Web Link / Moodle Link */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddLink} className="bg-[#1C1C20] border border-[#2F2F36] rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2A2A30] pb-3">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-white">Add Web Resource / Moodle Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="text-neutral-500 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-medium text-neutral-400 block mb-1">Resource URL</label>
                <input
                  type="url"
                  required
                  placeholder="https://moodle.jku.at/... or https://..."
                  value={linkUrlInput}
                  onChange={(e) => setLinkUrlInput(e.target.value)}
                  className="w-full bg-[#141416] border border-[#2F2F36] rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-neutral-400 block mb-1">Title (Optional - Auto-detected if empty)</label>
                <input
                  type="text"
                  placeholder="e.g. General Chemistry Lecture 1"
                  value={linkTitleInput}
                  onChange={(e) => setLinkTitleInput(e.target.value)}
                  className="w-full bg-[#141416] border border-[#2F2F36] rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="text-[11px] text-neutral-400 bg-[#222227] px-3 py-2 rounded-lg border border-[#2D2D33]">
                Target Folder: <span className="text-indigo-300 font-semibold">
                  {allFolders.find((f) => f.id === selectedFolderId || f.name === selectedFolderId)?.name || "General (All Documents)"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="px-3.5 py-1.5 text-xs text-neutral-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition"
              >
                Add Link
              </button>
            </div>
          </form>
        </div>
      )}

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
