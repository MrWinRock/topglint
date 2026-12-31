---
version: 1
slug: "src-island-island-tsx"
primary_target: "src/island/Island.tsx"
related_targets: ["src/settings/SettingsApp.tsx"]
---

# Topglint Desktop Application Surface Brief

- **Scope:** Topglint Windows desktop Island (`src/island/`, `src/modules/`) and companion Preferences window (`src/settings/`). `site/` and `src-tauri/` remain untouched.
- **Mode:** Operate
- **Audience & Job:** Windows 11 developers and power multitaskers glancing up to the top edge of their monitor to monitor and act on music, AI coding agent approvals, timers, calendar meetings, system controls, clipboard, and file sharing without breaking focus.
- **Preserved Constraints:** 680 × 380 logical-px Win32 island ceiling (`MAX_ISLAND_WIDTH = 650`, `MAX_ISLAND_HEIGHT = 372`, `TAB_BAR_HEIGHT = 32`), all 14 modules, all IPC/store/machine contracts, all 5 persisted theme keys (`midnight`, `ocean`, `forest`, `ember`, `graphite`), custom accents, opacity, shortcuts, drag-and-drop, and unobstructed Cascadia Mono command review for AI agents.

## Direction contract

- **THESIS:** Topglint abandons Quiera's pitch-black iOS notch and dark-grey left-sidebar Settings in favor of **Midnight Transit Enamel** — a vitreous midnight-blue enamel desktop wayfinding surface where four calibrated route inks (Cobalt, Scarlet, Amber, Emerald) and porcelain circular interchange nodes give every live stream instant 0.4-second visual identity.
- **OWN-WORLD:** Deep midnight-enamel ground (`#0B1230`), recessed concourse wells (`#070C22`), lifted enamel station panels (`#111C42`), porcelain white typography (`#F7FAFC`) and crisp porcelain enamel hairlines (`rgba(218, 232, 255, 0.22)`), plus four vitreous line inks (`Cobalt #38BDF8 / #1E5BFF`, `Scarlet #E21D2D / #FF6B74`, `Amber #FFC20E`, `Emerald #22B14C / #3DD66E`). All 5 built-in themes re-derive as vitreous enamel finishes; every seeker, timeline, and route tab carries porcelain circular interchange nodes.
- **STORY:** Users glance at the top bezel and immediately recognize which stream is active by its porcelain interchange node and route ink, switch modules along a steady horizontal transit bar, act safely on waiting Scarlet AI approvals or Cobalt media playback, and configure Topglint inside a split two-column enamel Preferences window with a persistent live Transit Inspector.
- **FIRST VIEWPORT:** Top-anchored midnight-enamel Island (`≤ 650 × 372`) with a 32px route-node navigation header (`Home` [Cobalt] + 4 permanent route stations + `More` + `Settings`), 2-column Interchange Home layout pairing primary Media/Clock with a live vertical-track Interchange status card (Agents, Calendar, Timer, Weather), and a redesigned Settings window featuring a 54px top enamel command header (4 route groups + `Ctrl F` search), 38px sub-route station strip, and a `1fr 308px` two-column workspace with a persistent right-hand Live Island Inspector & 4-line Active Stream Legend.
- **FORM:** Midnight Transit Enamel (`wayfinding-cartography-signage-midnight-transit-diagram`), competitive challenger chosen by user over assigned candidate 5; `seed:3ef13ce9e7682673`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
