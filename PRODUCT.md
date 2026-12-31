# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Windows 11 power users, software engineers, and daily multitaskers working inside full-focus applications (editors, terminals, browsers, communication tools) who need ambient awareness and fast one-motion control over media, meetings, coding agents, quick utilities, and system state without leaving their active window.

## Product Purpose

Topglint is a compact, interactive ambient island anchored to the top edge of the Windows desktop (built with React, TypeScript, Tauri, and Motion). It replaces fragmented taskbar popups, alt-tabbing, and cluttered desktop widgets with a single predictable surface for music playback and synced lyrics, AI coding agent session oversight and tool approvals, calendar reminders and agenda, timers and Pomodoro, system performance monitoring, notifications, quick controls, connected peripheral batteries, weather, quick utilities (translate, math, unit/currency conversion), clipboard history, file Shelf with LAN QR phone sharing, webcam Mirror, build progress tracking, and a keyboard-first Launcher.

Success means a user working in an editor can glance up, recognize live status immediately, act on a waiting agent approval, media track, meeting, or file drop in one or two steady gestures without targets shifting underneath the cursor, and return straight to work.

## Positioning

A native Windows 11 edge-anchored utility that unifies OS-level desktop integrations (SMTC media, WASAPI per-app mixer, Windows notifications/DND, DDC/CI brightness, HID/Bluetooth battery, WMI/PDH performance telemetry, native drag-and-drop) with real-time coding agent supervision (Claude Code, Codex, Antigravity, OpenCode) in a strictly bounded 680 × 380 logical-pixel transparent shell.

## Operating Context

- Runs continuously at the top edge (left, center, or right anchor per display) on Windows 11 across 100%, 125%, 150%, and 200% DPI scaling and multi-monitor setups (including optional follow-active-window).
- Closed states pass clicks through to underlying windows (such as browser tabs) unless resting/hovering or interacting with an explicit closed-island approval card.
- Operated in **Operate** mode: users arrive in flow to complete a task quickly and return to work.
- Triggered by edge hover/rest, click, file drag-over, or global shortcuts (`Alt+Space` Launcher, `Ctrl+Alt+M` mic toggle, `Ctrl+Alt+Shift+A` agent review, configurable island visibility toggle).
- Automatically hides in fullscreen apps unless explicitly overridden, and respects Windows Do Not Disturb and per-app quiet notification lists.

## Capabilities and Constraints

- **Shell geometry ceiling:** Native Tauri window is 680 × 380 logical pixels with 13 px horizontal flares on each side (`MAX_ISLAND_HEIGHT = 372` px; safe body width ≤ 650 px). All expanded views, navigation, and dynamic panels must stay inside these bounds without clipping.
- **Preserved architecture:** React 19, TypeScript, Motion 14, Tauri 2 + Rust backend. Reuse existing IPC contracts (`src/ipc/*`), stores, state machine (`src/machine/*`), shell clipping/pass-through regions, drag-and-drop hooks, saved preferences schema (`Settings`), five built-in themes (`midnight`, `ocean`, `forest`, `ember`, `graphite`), custom accent hex, and opacity preferences.
- **14 supported modules/tabs:** Home (Music player with lyrics or Clock with previews), Timer, Calendar, Weather, Tools, AI Agents, Progress, Controls, Devices, Performance, Mirror, Notifications, Shelf, Clipboard — plus permanently accessible Settings window and standalone Launcher surface.
- **Privacy & safety invariants:**
  - Never obscure or truncate the only copy of a command or diff a user is asked to approve for an AI coding agent.
  - Dangerous agent commands require deliberate hold-to-allow confirmation.
  - Settings previews must use fictional sample data and never expose real notifications, calendar links, or clipboard entries.
  - Respect Do Not Disturb, muted/quiet apps, and opt-in lyrics/network behavior.
- **Scope boundary for desktop redesign:** Focus on the Windows desktop island and Settings window first; leave `site/` marketing website unchanged until the desktop redesign is complete.

## Brand Commitments

- **Product name:** Topglint (independent project based on Quiera, licensed under GPL-3.0-or-later).
- **Identity assets:** Vector mark at `src-tauri/icons/source.svg` and generated icons under `src-tauri/icons/`.
- **Creative direction:** "Quiet Intelligence" — an elegant, native-feeling extension of Windows 11 that feels calm, minimal, precise, fluid, compact, and purposeful.

## Evidence on Hand

- Production desktop application codebase (`src/`, `src-tauri/`) with 33 Vitest test suites (268 passing tests) covering state machine, geometry, shell paths, springs, tabs, formatting, search, and settings persistence.
- Redesign research and interaction plan in `docs/topglint-redesign-plan.md`.
- User-facing feature documentation in `README.md`, `docs/agents.md`, and `docs/privacy.md`.

## Product Principles

1. **Spatial stability over dynamic churn:** Controls and navigation targets must never jump or shift horizontally underneath the user's pointer when live activities arrive, clear, or update.
2. **One primary task per open view:** Every island state and expanded module prioritizes immediate scanability and one clear primary action over dashboard density.
3. **Glanceable precision, never spectacle:** Status, progress, and urgency are communicated through disciplined typography, tabular figures, and restrained semantic state signals rather than continuous decorative animation.
4. **Safe, truthful high-stakes actions:** Agent approvals, file drops, and destructive actions surface full context cleanly and prevent accidental triggers.
5. **Keyboard-first and pointer-effortless:** Full keyboard navigation and accelerators work seamlessly alongside single-gesture pointer and drag-and-drop interactions.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 for UI text, ≥ 3:1 for large display text and active UI controls) maintained across all five built-in themes, custom accent colors, and reduced opacity settings.
- Full keyboard accessibility across tab bar, overflow navigation, launcher combobox, agent review cards, sliders, and Settings window, with visible `:focus-visible` outlines and proper ARIA roles/announcements.
- First-class reduced-motion support honoring both Windows system preference and Topglint's `general.motion` setting (`system` / `reduced` / `full`): preserve meaningful state feedback while eliminating unnecessary spatial motion and continuous loops.
- Tabular numerals (`font-variant-numeric: tabular-nums`) on all clocks, countdowns, durations, percentages, and telemetry readings so changing digits never jitter layout.
