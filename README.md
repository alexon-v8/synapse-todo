# Synapse — Reactive Local-First Task & Workflow OS

**Live Web App (GitHub Pages):** [https://alexon-v8.github.io/synapse-todo/](https://alexon-v8.github.io/synapse-todo/)

Synapse is a serverless, local-first To-Do & Workflow OS powered by **Yjs CRDTs**, **IndexedDB**, and **end-to-end encrypted WebRTC P2P sync** (AES-GCM 256-bit).

## Key Features
- **Zero-Server P2P Sync:** Connect devices via QR code or Room ID + Password; all sync traffic is encrypted client-side.
- **5-Tier Hierarchy & Microtask Zoom:** Profiles → Projects → Sections → Task Groups → Tasks → Zoomed-in Microtasks with dynamic percentage completion.
- **Always-On Voice Companion ("Alex"):** Hands-free `"Hey Alex, ..."` speech trigger and verbal feedback.
- **Code-Based Tasks & Visual Flow Canvas:** In-browser sandboxed code runner with assertion scoring and interactive node-wiring workflows.
- **On-Demand Font Store & Dark/Light Mode:** Default cursive script typography (*Dancing Script*) with live Google Fonts loading.
- **Cross-Platform:** Web PWA, Windows Desktop Setup Wizard (Electron + NSIS), and Android Release APK (Capacitor).

## Development & Packaging
```bash
npm install
npm run dev          # Start web PWA dev server
npm run build        # Production web build
npm run dist:win     # Build Windows Setup Wizard (.exe)
npm run build:apk    # Build & sign Android release APK
```
