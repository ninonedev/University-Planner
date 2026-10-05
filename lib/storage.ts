import { writeTextFile, readTextFile, mkdir, exists, writeFile } from "@tauri-apps/plugin-fs";
import { documentDir, join } from "@tauri-apps/api/path";

const FOLDER_NAME = "UniPlanner";

export interface StudySessionLog {
  id: string;
  course: string;
  durationMinutes: number;
  date: string;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  easeFactor: number;
  intervalDays: number;
  nextReviewDate: string;
}

export interface FlashcardDeck {
  id: string;
  course: string;
  title: string;
  cards: Flashcard[];
}

export interface NoteFolder {
  id: string;
  name: string;
  color: string;
  collapsed?: boolean;
}

export interface TimetableClass {
  id: string;
  course: string;
  title: string;
  dayOfWeek: number; // 1 = Mon, ..., 5 = Fri, 6 = Sat, 7 = Sun
  startTime: string; // "09:00"
  endTime: string;   // "10:30"
  room: string;
  color?: string;
}

async function getWorkspacePath(): Promise<string> {
  const docs = await documentDir();
  return await join(docs, FOLDER_NAME);
}

export async function initFilesystem(): Promise<boolean> {
  try {
    const root = await getWorkspacePath();
    const notesDir = await join(root, "Notes");
    const attachmentsDir = await join(root, "Attachments");
    
    if (!(await exists(root))) {
      await mkdir(root, { recursive: true });
    }
    if (!(await exists(notesDir))) {
      await mkdir(notesDir, { recursive: true });
    }
    if (!(await exists(attachmentsDir))) {
      await mkdir(attachmentsDir, { recursive: true });
    }
    return true;
  } catch (err) {
    console.warn("Native filesystem fallback to localStorage:", err);
    return false;
  }
}

export async function saveLocalTasks(tasks: any[]): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "tasks.json");
    await writeTextFile(filePath, JSON.stringify(tasks, null, 2));
  } catch {
    localStorage.setItem("uni_planner_tasks_v2", JSON.stringify(tasks));
  }
}

export async function loadLocalTasks(): Promise<any[] | null> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "tasks.json");
    if (await exists(filePath)) {
      const data = await readTextFile(filePath);
      return JSON.parse(data);
    }
  } catch {}
  
  const saved = localStorage.getItem("uni_planner_tasks_v2");
  return saved ? JSON.parse(saved) : null;
}

export async function saveTimetableClasses(classes: TimetableClass[]): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "timetable.json");
    await writeTextFile(filePath, JSON.stringify(classes, null, 2));
  } catch {
    localStorage.setItem("uni_planner_timetable", JSON.stringify(classes));
  }
}

export async function loadTimetableClasses(): Promise<TimetableClass[] | null> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "timetable.json");
    if (await exists(filePath)) {
      const data = await readTextFile(filePath);
      return JSON.parse(data);
    }
  } catch {}

  const saved = localStorage.getItem("uni_planner_timetable");
  return saved ? JSON.parse(saved) : null;
}

export async function saveLocalGrades(grades: any[]): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "grades.json");
    await writeTextFile(filePath, JSON.stringify(grades, null, 2));
  } catch {
    localStorage.setItem("uni_planner_grades", JSON.stringify(grades));
  }
}

export async function loadLocalGrades(): Promise<any[] | null> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "grades.json");
    if (await exists(filePath)) {
      const data = await readTextFile(filePath);
      return JSON.parse(data);
    }
  } catch {}

  const saved = localStorage.getItem("uni_planner_grades");
  return saved ? JSON.parse(saved) : null;
}

export async function saveStudySessions(sessions: StudySessionLog[]): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "study_analytics.json");
    await writeTextFile(filePath, JSON.stringify(sessions, null, 2));
  } catch {
    localStorage.setItem("uni_planner_study_sessions", JSON.stringify(sessions));
  }
}

export async function loadStudySessions(): Promise<StudySessionLog[] | null> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "study_analytics.json");
    if (await exists(filePath)) {
      const data = await readTextFile(filePath);
      return JSON.parse(data);
    }
  } catch {}

  const saved = localStorage.getItem("uni_planner_study_sessions");
  return saved ? JSON.parse(saved) : null;
}

export async function saveDecks(decks: FlashcardDeck[]): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "flashcards.json");
    await writeTextFile(filePath, JSON.stringify(decks, null, 2));
  } catch {
    localStorage.setItem("uni_planner_flashcards", JSON.stringify(decks));
  }
}

export async function loadDecks(): Promise<FlashcardDeck[] | null> {
  try {
    const root = await getWorkspacePath();
    const filePath = await join(root, "flashcards.json");
    if (await exists(filePath)) {
      const data = await readTextFile(filePath);
      return JSON.parse(data);
    }
  } catch {}

  const saved = localStorage.getItem("uni_planner_flashcards");
  return saved ? JSON.parse(saved) : null;
}

export async function saveAttachmentFile(file: globalThis.File): Promise<string> {
  const root = await getWorkspacePath();
  const attachmentsDir = await join(root, "Attachments");
  const safeName = `${Date.now()}_${file.name.replace(/[/\\?%*:|"<>]/g, "_")}`;
  const targetPath = await join(attachmentsDir, safeName);

  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    await writeFile(targetPath, buffer);
    return targetPath;
  } catch {
    return file.name;
  }
}

export async function saveNoteFile(pageId: string, title: string, markdown: string, jsonContent: string): Promise<void> {
  try {
    const root = await getWorkspacePath();
    const notesDir = await join(root, "Notes");
    const safeTitle = (title || "Untitled").replace(/[/\\?%*:|"<>]/g, "_");
    
    await writeTextFile(await join(notesDir, `${safeTitle}.md`), markdown);
    
    const metaPath = await join(notesDir, `${pageId}.json`);
    await writeTextFile(metaPath, JSON.stringify({ id: pageId, title, markdown, jsonContent }, null, 2));
  } catch {}
}
