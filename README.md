<div align="center">
  <img src="src-tauri/icons/128x128@2x.png" alt="Uni Planner Icon" width="96" height="96" />
  <h1>Uni Planner</h1>
  <p><strong>A local-first desktop academic workspace, timetable, and PDF reader for university students.</strong></p>

  <p>
    <a href="https://github.com/ninonedev/University-Planner/releases/latest">
      <img src="./.github/badges/release.svg" alt="Release v1.0.4" />
    </a>
    <img src="./.github/badges/platform.svg" alt="Platform: macOS | Windows" />
    <img src="./.github/badges/stack.svg" alt="Built with Tauri v2 + Next.js" />
    <img src="./.github/badges/privacy.svg" alt="100% Local-First" />
  </p>

  <p>
    <a href="#installation">Install</a> •
    <a href="#features">Features</a> •
    <a href="#keyboard-shortcuts">Shortcuts</a> •
    <a href="#privacy--storage">Privacy</a> •
    <a href="#development">Development</a>
  </p>
</div>

---

<!-- Uncomment once you upload screenshots to docs/screenshots/
<div align="center">
  <img src="docs/screenshots/overview.png" alt="Uni Planner Workspace" width="100%" />
</div>
-->

## Why Uni Planner?

University workflows are usually scattered across clunky web portals, separate PDF viewers, note apps, and calendar feeds. **Uni Planner** unifies your entire semester into a fast, native desktop workspace styled with an **Obsidian Liquid Glass** dark interface—with **zero accounts, zero cloud lock-in, and full offline support**.

---

## Installation

### macOS

**Option 1: Homebrew (Recommended)**
```bash
brew install --cask ninonedev/tap/uni-planner
```
Upgrade anytime with:
```bash
brew upgrade --cask uni-planner
```

**Option 2: One-Line Terminal Installer**
```bash
curl -fsSL [https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh](https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh) | bash
```

---

### Windows (10 / 11)

**Option 1: Direct Installer (Recommended)**
1. Download **`Uni-Planner-Windows-Setup.exe`** (or `Uni-Planner-Windows.msi`) from the [Latest Release](https://github.com/ninonedev/University-Planner/releases/latest).
2. Run the installer. *(If Windows SmartScreen shows "Windows protected your PC" because the binary is unsigned, click **More info → Run anyway**.)*

**Option 2: One-Line PowerShell Installer**
```powershell
irm [https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.ps1](https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.ps1) | iex
```

---

## Features

| Module | What It Does |
| :--- | :--- |
| **Course Hub & Academic Planner** | Organize courses, semester milestones, and upcoming deliverables in one unified dashboard. |
| **Live University Timetable (`.ics`)** | Import your university `.ics` calendar feed with automatic canonical course title cleanup and conflict-free vertical time grids. |
| **Continuous PDF Course Library** | Store textbooks and lecture slides locally in IndexedDB with high-DPI rendering, zoom controls, instant in-document search, and automatic per-book page resume. |
| **BlockNote Lecture Notes** | Rich block-based markdown and structured note editor linked directly to your courses. |
| **Grades & Exam Readiness** | Track exam dates, weighted grades, and study readiness across every subject. |
| **Focus Timer & Active Recall** | Built-in Pomodoro study timer linked to specific courses, paired with spaced-repetition flashcards and study analytics. |
| **Spotlight Command Hub** | Jump between any view, note, or action instantly from the keyboard (`⌘K` / `Ctrl+K`). |

---

## Keyboard Shortcuts

| Action | macOS | Windows |
| :--- | :--- | :--- |
| **Spotlight Command Hub** | `⌘ K` | `Ctrl + K` |
| **Switch Views (Hub → Analytics)** | `⌘ 1` – `⌘ 0` | `Ctrl + 1` – `Ctrl + 0` |
| **Create New Lecture Note** | `⌘ N` | `Ctrl + N` |
| **Toggle Left Sidebar** | `⌘ \` | `Ctrl + \` |
| **Toggle AI Study Tutor** | `⌘ J` | `Ctrl + J` |
| **Search Inside Open PDF** | `⌘ F` | `Ctrl + F` |
| **Open Settings** | `⌘ ,` | `Ctrl + ,` |
| **Shortcuts Cheat Sheet** | `⌘ /` | `Ctrl + /` |

---

## Privacy & Storage

* **100% Local-First:** All timetables, notes, flashcards, grades, and PDF files live exclusively on your machine (`IndexedDB` + `localStorage`).
* **No Telemetry or Sign-Ups:** Uni Planner works completely offline out of the box.
* **Built-In Backups:** Export and restore full workspace snapshots anytime from Settings.

---

## Development

### Tech Stack
* **Desktop Shell:** Tauri v2 (Rust)
* **Frontend:** Next.js, React 19, TypeScript, Tailwind CSS
* **Core Engines:** `pdfjs-dist`, `ical.js`, BlockNote, IndexedDB

### Run Locally
```bash
npm install
npm run tauri dev
```

### Build Production Bundles
```bash
# macOS (.app bundle)
npx tauri build --bundles app

# Windows (.exe NSIS & .msi installers)
npx tauri build --bundles nsis,msi
```

---

## License

Released under the [MIT License](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for open-source attributions.
