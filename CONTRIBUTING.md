# Contributing to Uni Planner

Thank you for your interest in improving **Uni Planner**!

## Development Setup
1. Install Node.js 20+ and Rust (`rustup`).
2. Clone the repository and run `npm install`.
3. Launch the desktop app locally with `npm run tauri dev`.

## Guidelines
* **Local-First Architecture:** All user data (`IndexedDB` and `localStorage`) must remain strictly local without mandatory cloud accounts or telemetry.
* **Cross-Platform Parity:** Ensure keyboard shortcuts (`⌘` on macOS, `Ctrl` on Windows) work cleanly on both platforms.
* **Build Check:** Confirm `npm run build` passes before opening a pull request.
