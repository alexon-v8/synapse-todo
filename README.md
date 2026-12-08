# Synapse — Reactive Local-First Task & Workflow OS

[![Deploy to GitHub Pages](https://github.com/alexon-v8/synapse-todo/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/alexon-v8/synapse-todo/actions/workflows/deploy-pages.yml)

**🌐 Live Web App (GitHub Pages):** [https://alexon-v8.github.io/synapse-todo/](https://alexon-v8.github.io/synapse-todo/)

**Synapse** is a serverless, local-first To-Do & Workflow OS designed to keep all your devices in sync without any central server or cloud account lock-in. Powered by **Yjs CRDTs**, **IndexedDB**, and **end-to-end encrypted WebRTC DataChannels**, your tasks stay private, offline-capable, and instantly synchronized across Desktop, Web, and Mobile.

---

## ✨ Key Features

- **Zero-Server Encrypted P2P Sync:**
  - Connect devices using a **Room ID + Encryption Passphrase** or by scanning a **QR Code** (`qrcode.react` & `html5-qrcode`).
  - Client-side **PBKDF2 (100k rounds) + AES-GCM 256-bit** encryption ensures signaling relays never see plaintext task data.
  - Zero-autofill **Startup Gate** prompts you on first launch to create a new workspace or connect to an existing one.
- **5-Tier Hierarchy & Microtask Zoom:**
  - Organize work across **Profiles / Workspaces → Projects → Sections → Task Groups → Tasks → Zoomed-In Microtasks**.
  - Task progress is computed dynamically from microtasks (`X of Y microtasks done`), with celebratory confetti at 100%.
- **Hands-Free Ambient Voice Companion ("Alex"):**
  - Always-on `"Hey Alex, ..."` speech trigger with zero keyboard shortcuts required.
  - Self-healing continuous speech recognition watchdog + background `MediaSession` audio keepalive.
  - Supports verbal task completion, task creation, agenda queries, and automatic microtask breakdown with spoken responses.
- **Code-Based Tasks & Visual Flow Canvas:**
  - **Code Editor & Sandboxed Runner:** Execute JavaScript/TypeScript in an isolated Web Worker with test assertion scoring that updates task progress automatically.
  - **Flow View:** Interactive node-wiring canvas to connect task dependencies and triggers.
- **Typography & Appearance:**
  - Defaults to an expressive cursive script (*Dancing Script*), with an on-demand **Online Font Store** powered by Google Fonts.
  - Full **Dark & Light Mode** across every view, sidebar, drawer, and modal.
- **Cross-Platform Delivery:**
  - **Web PWA:** Installable offline-first Progressive Web App.
  - **Windows Desktop:** Electron app with system tray, global hotkeys, and an interactive NSIS Setup Wizard (`Synapse-Setup-1.0.0.exe`).
  - **Android Mobile:** Capacitor 8 Android project with release keystore signing (`synapse-v1.0.0-release-signed.apk`).

---

## 🎙️ Voice Commands ("Alex")

Open the **Alex Voice** drawer (or trigger via `Ctrl+Shift+A` on Desktop) and speak naturally:

| Spoken Command | Action |
| :--- | :--- |
| *"Hey Alex, add task deploy release high priority today"* | Creates a high-priority task due today |
| *"Hey Alex, mark task deploy release as done"* | Completes the matching task |
| *"Hey Alex, complete microtask 2"* | Checks off the matching microtask |
| *"Hey Alex, what's next?"* | Reads out your upcoming high-priority tasks |
| *"Hey Alex, break down task prepare demo"* | Decomposes the task into actionable microtasks |

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 3
- **Local-First & P2P:** `yjs`, `y-indexeddb`, `y-webrtc`, Web Crypto API (PBKDF2 + AES-GCM)
- **Desktop:** Electron 45 + `electron-builder` (NSIS Setup Wizard)
- **Mobile:** Capacitor 8 (`@capacitor/android`) + Gradle + `apksigner`
- **QR & UX:** `qrcode.react`, `html5-qrcode`, `lucide-react`, `canvas-confetti`

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+ and npm
- *(Optional for Desktop installer)* Windows 10/11
- *(Optional for Android APK)* JDK 21 + Android SDK

### 1. Run Web App (PWA)
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.

### 2. Build Production Web Bundle
```bash
npm run build
```

### 3. Build Windows Desktop Setup Wizard (`.exe`)
```bash
npm run dist:win
```
Outputs the interactive NSIS installer to `release-win/Synapse-Setup-1.0.0.exe`.

### 4. Build & Sign Android Release APK
```powershell
npx cap add android   # first time only if android/ is not generated
npm run build:apk
```
Outputs the aligned and signed APK to `build/outputs/apk/release/synapse-v1.0.0-release-signed.apk`.

---

## 🔒 Security & Privacy

- All data is stored locally in your browser/device `IndexedDB` (`synapse-cyber-store`).
- No central backend database is used. Public WebRTC signaling servers are used solely for peer discovery, while room data is encrypted end-to-end with your passphrase.
- Keystores (`*.keystore`, `*.jks`) and local build outputs are excluded via `.gitignore`.
