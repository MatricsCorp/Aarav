# Project Audit — Aarav National Public School Operating System

## Executive Summary
Initial repository inspection confirmed a blank Vite 8 + React 19 + TypeScript + Tailwind CSS v4 starter template (`src/App.tsx` rendering an empty `<div></div>`) with no existing school ERP modules, database schema, authentication, or backend routes.

## Repository Baseline Inventory
| Layer | Baseline State | Classification |
| :--- | :--- | :--- |
| Frontend Shell | Vite 8 + React 19 + Tailwind CSS v4 (`src/App.tsx` empty) | Partially implemented (build tooling only) |
| Backend Server | `express` and `@google/genai` installed; no `server.ts` | Missing |
| Database & Persistence | None provisioned prior to audit | Missing -> Provisioned via Firebase Firestore |
| Authentication & RBAC | None | Missing -> Provisioned via Firebase Auth + 11-role RBAC |
| Bilingual Localization (Hindi/English) | None | Missing |
| Offline-First Sync Queue | None | Missing |
| Testing & Security Tooling | None | Missing -> Added `node:test` + `@firebase/eslint-plugin-security-rules` |

## Preservation & Migration Notes
- Zero pre-existing student/financial data existed in the repository; no destructive migration required.
- Existing Vite asset-copy plugin and Tailwind v4 setup in `vite.config.ts` and `src/index.css` are preserved intact.
- Institutional details (exact active classes beyond Nursery–Class 8, session dates, fee slabs, grading rules, signatory names, transport/library activation) are intentionally configurable and flagged as **Requires Institutional Confirmation** in School Settings.
