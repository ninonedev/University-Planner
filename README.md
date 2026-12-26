<div align="center">
  <img src="src-tauri/icons/128x128@2x.png" alt="Uni Planner Icon" width="104" height="104" />
  <h1>Uni Planner</h1>
  <p><strong>Your entire semester in one fast, offline, Obsidian Liquid Glass desktop app.</strong></p>
  <p>Timetable • Course Library &amp; PDF Reader • Split-View Lecture Notes • Focus Timer • Flashcards • Exam Readiness</p>

  <p>
    <a href="https://github.com/ninonedev/University-Planner/releases/latest">
      <img src="./.github/badges/release.svg" alt="Release v1.0.7" />
    </a>
    <img src="./.github/badges/platform.svg" alt="Platform: macOS | Windows" />
    <img src="./.github/badges/stack.svg" alt="Built with Tauri v2 + Next.js" />
    <img src="./.github/badges/privacy.svg" alt="100% Local-First" />
  </p>

  <p>
    <a href="#-installation">Install</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-what-you-can-do">Features</a> •
    <a href="#%EF%B8%8F-keyboard-shortcuts">Shortcuts</a> •
    <a href="#-privacy--backups">Privacy &amp; Backups</a> •
    <a href="#-faq">FAQ</a> •
    <a href="#%EF%B8%8F-development">Development</a>
  </p>
</div>

---

<!-- Uncomment once you upload screenshots to docs/screenshots/
<div align="center">
  <img src="docs/screenshots/overview.png" alt="Uni Planner Workspace" width="100%" />
</div>
-->

## Why Uni Planner?

University life usually ends up split across five different apps: a clunky university portal for your schedule, a PDF viewer for lecture slides, a separate note app, a Pomodoro timer on your phone, and a spreadsheet for grades.

**Uni Planner brings everything into one native desktop workspace** designed specifically for students who want speed, clarity, and total control over their data:

* **Zero accounts, zero subscriptions, zero cloud lock-in.** Open the app and start studying immediately.
* **100% offline-first.** Every timetable, note, PDF textbook, flashcard deck, and focus log stays directly on your computer.
* **Built for long study sessions.** A calm, dark **Obsidian Liquid Glass** interface with crisp typography, independent scroll panes, and fast keyboard navigation.

---

## 📦 Installation

### macOS (Apple Silicon & Intel)

**Option 1: Homebrew (Recommended)**
```bash
brew install --cask ninonedev/tap/uni-planner
```
Whenever a new version ships, update with one command:
```bash
brew upgrade --cask uni-planner
```

**Option 2: One-Line Terminal Installer**
```bash
curl -fsSL [https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh](https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.sh) | bash
```

**Option 3: Manual Download**
Download the latest macOS archive from the [Releases page](https://github.com/ninonedev/University-Planner/releases/latest) and drag **Uni Planner.app** into your `Applications` folder.

---

### Windows (10 / 11)

**Option 1: Direct Installer (Recommended)**
1. Download **`Uni-Planner-Windows-Setup.exe`** (or `Uni-Planner-Windows.msi`) from the [Latest Release](https://github.com/ninonedev/University-Planner/releases/latest).
2. Run the installer. *(If Windows SmartScreen shows "Windows protected your PC" because the binary is not code-signed yet, click **More info → Run anyway**.)*

**Option 2: One-Line PowerShell Installer**
```powershell
irm [https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.ps1](https://raw.githubusercontent.com/ninonedev/University-Planner/main/install.ps1) | iex
```

---

## 🚀 Getting Started

1. **Launch Uni Planner** and complete the quick **16-step Setup Wizard**. It takes under a minute and tailors the app to your study habits—including:
   * Daily deep-work focus target, block length, and break duration
   * Peak cognitive window & weekly study cadence
   * Flashcard recall & daily priority output targets
   * **24-hour vs. 12-hour clock**, **date format** (`DD.MM.YYYY`, `MM/DD/YYYY`, or `YYYY-MM-DD`), **first day of the week** (`Monday` or `Sunday`), and **default Lecture Notes layout** (`Notes Only`, `Split View`, or `Slides Only`)
   * Already have a backup? Restore your entire workspace directly from a `.zip` file on step 1.
2. **Import your university timetable (`.ics`).** Paste or import your calendar feed to automatically build a clean, color-coded weekly schedule.
3. **Drop in your PDFs & slides.** Store textbooks and lecture decks inside your Course Library—every document opens fast and remembers your exact last page.
4. **Open Split View and study.** Read slides on one side, write structured notes on the other, and run a course-linked Focus Timer in the background.

---

## ✨ What You Can Do

### 1. Live University Timetable (`.ics`)
* Import any standard `.ics` calendar feed from your university portal (including KUSSS and similar systems).
* Automatic cleanup of messy raw event titles into readable course names.
* Clear vertical time grid that adjusts cleanly to your preferred clock format (`24h` / `12h`) and week start (`Monday` / `Sunday`).

### 2. Course Library & Continuous PDF Reader
* Keep textbooks, lab scripts, and lecture slides organized by subject directly in your local **IndexedDB** vault.
* Smooth continuous scrolling with high-DPI rendering, zoom controls, fullscreen reading mode, and fast in-document search (`⌘F` / `Ctrl+F`).
* **Automatic Page Resume:** Reopening a PDF jumps straight back to the exact slide you left off on (toggleable anytime in Settings).

### 3. Split-View Lecture Notes Workspace
* Write rich, structured lecture notes right beside your course PDFs.
* Switch instantly between **Notes Only**, **Split View**, and **Slides Only**—each pane has a pinned header and independent scrolling so your tools stay visible while you read or type.
* Live word count & reading time HUD, auto-closing brackets/quotes, and configurable auto-save frequency (`Instant`, `5s`, or `30s`).

### 4. Focus Timer, Continuity Streaks & Smart Notifications
* Built-in Pomodoro timer linked directly to your courses, so every focus session counts toward your daily execution target and subject analytics.
* **In-App Notifications Bell:** Quietly collects reminders—including your optional **Evening Continuity Cutoff** nudge if you still have focus minutes left to protect your streak.
* **Recovery Reserve:** Bank streak-protecting rest days by hitting your target consistently.

### 5. Active Recall, Grades & Exam Readiness
* Built-in spaced-repetition flashcards to review key definitions and formulas.
* Track upcoming exam dates, syllabus/priority tasks, and weighted grades across every course.
* Analytics view with your daily execution ring, study streak, and 12-week consistency matrix.

### 6. Spotlight Command Hub (`⌘K` / `Ctrl+K`)
* Jump straight to any view, note, course, or action without taking your hands off the keyboard.

### 7. Optional AI Study Tutor (`⌘J` / `Ctrl+J`)
* Connect your own API key if you want an in-app study assistant for explanations and summaries. Completely optional—Uni Planner works 100% without it.

---

## ⌨️ Keyboard Shortcuts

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

## 🔒 Privacy & Backups

* **100% Local-First Storage:** All PDF binaries and large workspace data are stored in `IndexedDB`. Lightweight preferences, bookmarks, and schedules stay in `localStorage`.
* **No Accounts or Tracking:** There are no sign-ups, no background analytics, and no cloud servers storing your university files.
* **Portable `.zip` Backups:** Export a full snapshot of your workspace from **Settings** anytime, and restore it on a new device (or right from the onboarding screen).

---

## ❓ FAQ

**Do I need an internet connection to use Uni Planner?**  
No. Once installed, everything works offline (the only exception is optional features like fetching a live remote `.ics` feed or using the optional AI Tutor).

**Where are my notes and PDFs saved?**  
Everything lives locally on your machine inside the app's `IndexedDB` and `localStorage` vault.

**Can I change my onboarding answers later?**  
Yes. You can recalibrate your study rhythm, time/date formats, default note layout, and week start anytime from Settings.

**Why does macOS or Windows show a warning on first launch?**  
Because Uni Planner is an independent open-source app distributed without a paid Apple/Microsoft code-signing certificate. Installing via Homebrew (`macOS`) handles this cleanly, and on Windows you can click **More info → Run anyway**.

---

## 🛠️ Development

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

### Update Local macOS App In-Place
```bash
npm run update
```

### Publish a New Release
```bash
npm run release -- <version>
```

---

## 🤝 Contributing & License

Contributions, bug reports, and feature ideas are always welcome—check out [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

Released under the [MIT License](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for open-source attributions.
