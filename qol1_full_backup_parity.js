const fs = require("fs");

// 1. Update lib/storage.ts to use uni_planner_profile_v1 + bookmarks + classes
let storage = fs.readFileSync("lib/storage.ts", "utf8");
storage = storage.replace(
  /localStorage\.getItem\("uni_planner_study_profile"\)/g,
  'localStorage.getItem("uni_planner_profile_v1")'
);
storage = storage.replace(
  /localStorage\.setItem\("uni_planner_study_profile", profileText\)/g,
  'localStorage.setItem("uni_planner_profile_v1", profileText)'
);
fs.writeFileSync("lib/storage.ts", storage, "utf8");

// 2. Update handleExportWorkspaceBackup & handleImportWorkspaceBackup in app/page.tsx
let page = fs.readFileSync("app/page.tsx", "utf8");

const exportAnchor = `      zip.file("quick_todos.json", JSON.stringify(quickTodos, null, 2));
      if (studyProfile) {
        zip.file("profile_calibration.json", JSON.stringify(studyProfile, null, 2));
      }`;

const exportExpanded = `      zip.file("quick_todos.json", JSON.stringify(quickTodos, null, 2));
      zip.file("schedule_classes.json", JSON.stringify(scheduleClasses, null, 2));
      zip.file("exam_readiness.json", JSON.stringify(examReadiness, null, 2));
      if (studyProfile) {
        zip.file("profile_calibration.json", JSON.stringify(studyProfile, null, 2));
      }
      try {
        const bookmarksRaw = localStorage.getItem("uni_planner_book_bookmarks");
        if (bookmarksRaw) zip.file("book_bookmarks.json", bookmarksRaw);
        const pomoRaw = localStorage.getItem("uni_planner_pomodoro_settings");
        if (pomoRaw) zip.file("pomodoro_settings.json", pomoRaw);
        const wsRaw = localStorage.getItem("uni_planner_workspaces");
        if (wsRaw) zip.file("workspaces.json", wsRaw);
      } catch {}`;

if (!page.includes(exportAnchor)) {
  throw new Error("Could not match handleExportWorkspaceBackup anchor in app/page.tsx");
}
page = page.replace(exportAnchor, exportExpanded);

page = page.replace(
  'localStorage.setItem("uni_planner_study_profile", JSON.stringify(parsedProfile));',
  'localStorage.setItem("uni_planner_profile_v1", JSON.stringify(parsedProfile));'
);

const importAnchor = `      const todosFile = zip.file("quick_todos.json");
      if (todosFile) {
        const parsed = JSON.parse(await todosFile.async("text"));
        if (Array.isArray(parsed)) { setQuickTodos(parsed); restoredCount++; }
      }`;

const importExpanded = `${importAnchor}

      const classesFile = zip.file("schedule_classes.json");
      if (classesFile) {
        const parsed = JSON.parse(await classesFile.async("text"));
        if (Array.isArray(parsed)) {
          setScheduleClasses(parsed);
          try { localStorage.setItem("uni_planner_classes", JSON.stringify(parsed)); } catch {}
          restoredCount++;
        }
      }

      const examsFile = zip.file("exam_readiness.json");
      if (examsFile) {
        const parsed = JSON.parse(await examsFile.async("text"));
        if (Array.isArray(parsed)) { setExamReadiness(parsed); restoredCount++; }
      }

      const bookmarksFile = zip.file("book_bookmarks.json");
      if (bookmarksFile) {
        const rawBm = await bookmarksFile.async("text");
        try {
          JSON.parse(rawBm);
          localStorage.setItem("uni_planner_book_bookmarks", rawBm);
          restoredCount++;
        } catch {}
      }

      const pomoFile = zip.file("pomodoro_settings.json");
      if (pomoFile) {
        const rawPomo = await pomoFile.async("text");
        try {
          JSON.parse(rawPomo);
          localStorage.setItem("uni_planner_pomodoro_settings", rawPomo);
          restoredCount++;
        } catch {}
      }`;

if (!page.includes(importAnchor)) {
  throw new Error("Could not match handleImportWorkspaceBackup anchor in app/page.tsx");
}
page = page.replace(importAnchor, importExpanded);

fs.writeFileSync("app/page.tsx", page, "utf8");
console.log("QoL #1 applied: Full .zip backup parity wired.");
