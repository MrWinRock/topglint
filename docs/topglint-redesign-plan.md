# Topglint redesign plan

Proposed scope for the Windows app, based on v0.4.0. Start with the island and its Settings window. Update the website demo and README after the desktop interactions are validated.

## What should feel different

Someone working in an editor should be able to glance up, see that a build is running, review a waiting agent request and return to their work without hunting for a control. Keep the small black silhouette and the way it joins the screen edge. Give the inside a predictable reading order and make the current task easy to recognize as the shell opens.

The first prototype should answer one question. Can people find occasional tools as easily as they do today while reaching frequent ones more reliably?

## Start with navigation

The current [tab registry](../src/island/tabs.ts) offers nine permanent and five content-dependent tabs. With default settings, [Island.tsx](../src/island/Island.tsx) reserves 122 px plus 38 px per visible tab and one Settings slot. That puts the minimum expanded width at 502 px with nine tabs and 692 px with all 14. A new item can widen the shell and shift controls while the user is pointing at them. Verify this risk in the running app before implementation.

Compare these two arrangements using identical content. Brackets indicate hit areas. The existing row uses icons, represented here by short names.

~~~
Current, with all modules active
[Home][Time][Cal][Sky][Tools][AI][Build][Mix][BT][CPU][Cam][Bell][Files][Clip]  Music  ⚙

Proposed, with the same content
[Home] [Timer] [Calendar] [Weather] [Tools]     [More •]    [⚙]
 ━━━━
 [art]  Night train                               1:42 / 3:58
        June Park               [Previous] [Pause] [Next]
        ━━━━━━━━━━━━━●───────────────────────────────────
~~~

Use Home plus the first four enabled permanent tabs in saved order. Keep the existing Home icon change for playback, with a stable Home label and an accessible description of what is playing. Give the selected tab a short accent stroke along its lower edge. This is the signature detail. Keep the stroke still during background updates.

- **More** opens a two-column list inside the island, with icons, names and existing badges. Follow saved order, omit hidden items and apply current content rules. A dot signals outstanding attention, with a spoken summary such as “More, two agent requests waiting”. Keep counts distinct from urgency.
- **When a secondary tool opens**, underline More and show the tool name at the top of the body. Keep it reachable until the user leaves it, even when its last item clears. Direct shortcuts and file drops still open their destination immediately.
- **At narrower widths**, remove text from the four permanent shortcuts together, retaining accessible names and focus hints. Keep More and Settings in place. Choose the breakpoint from the smallest actual panel. Hold the layout steady while moving between panels.
- **Keyboard** keeps arrow keys, Home and End within the tab row. More and Settings are separate buttons reached with Tab. Enter opens More, arrows move through its choices and Escape returns to the trigger. Restore the previous panel on dismissal. Never move focus because a badge changed.

**Tradeoff to test** — People who put Agents or Shelf first in their saved order would need an extra click. Prototype a second variant in which a user can reserve a fixed slot for a content-dependent tool. Keep its empty state useful. If frequent users are slower with More, test that variant before committing to a new preference.

## Make expansion predictable

Use the base sizes from [geometry.ts](../src/island/geometry.ts) as starting points. Preserve module overrides, the 372 px height ceiling, edge anchors and the transparent region outside the shell.

| Surface | Proposed composition | Check |
| --- | --- | --- |
| Idle · 124 × 34 | Center the clock. When configured, keep the existing wider layout for a performance or weather reading. | Tabular digits prevent time changes from shifting the pin. |
| Activity · 200 × 34 | Put the source icon on the left, a short description in the middle and the time, count or progress on the right. | Shorten the description first. Keep the value visible. |
| Peek · 340 × 46 | Lead with the source and one meaningful line. Reserve the trailing space for an existing action or value. | Respect muted apps and Do Not Disturb. |
| Expanded · 600 × 196 | Keep navigation above one task. Align titles and details left, values and actions right. Use the existing taller targets for dense views. | Scroll lists internally. Keep the selected row and primary action visible. |
| Launcher · 640 × 58 initially | Give the query the full first row. Align result names with the input and show the selected action at the right. | Keep keyboard focus in the input as results update. |

### Three prototype scenarios

1. **Idle to playback.** Expand the clock into time, date and the next available meeting. During playback, use the artwork as the left anchor. Keep playback controls in the same positions when a long title changes. Show lyrics on demand. Avoid repeating the track title in navigation.
2. **Build to agent review.** Keep the existing activity priority rules. Show the build percentage until the machine selects a higher priority activity. Open a request with Ctrl + Alt + Shift + A. Show repository, worktree, requested action and the existing review controls. Keep command details selectable where supported. Never truncate the only copy of a command or switch the target under a pending click.
3. **File drop to Shelf.** During drag, replace the task body with a single drop target. After a successful drop, show the file name and existing actions. If the drop fails, explain why and keep the previous files accessible. Verify the first file arriving and the last file leaving.

~~~
Compact                         Expanded agent review
╭─────────────────────╮         ╭─────────────────────────────────────────────────╮
│ ◇  Review needed  2 │         │ Home  Timer  Calendar  Weather  Tools   More  ⚙ │
╰─────────────────────╯         │                                        ━━━━     │
                                │ Agents                             1 of 2       │
                                │ topglint / main                    Codex        │
                                │ Run command                                     │
                                │ pnpm test                                       │
                                │                     [existing review actions]   │
                                ╰─────────────────────────────────────────────────╯
~~~

## Visual language

Keep the current Midnight theme as the reference. Derive other themes through [themeStyle](../src/settings/theme.ts) and shared [tokens](../src/styles/tokens.css). Keep custom accent and opacity settings.

| Role | Midnight reference | Use |
| --- | --- | --- |
| Shell | `#000000` | Continuous exterior and panel background |
| Raised surface | `#16161B` | Selected result, editable field or command preview |
| Primary | `#F7F7FA` | Current task, clock and actions |
| Secondary | `#B0AFBB` | Source, timestamps and inactive icons |
| Accent | `#A17AFF` | Selection stroke and progress position |
| Danger | `#FF6B5E` | Destructive action or failure with a text cue |

Use Segoe UI Variable Text at 12/16 px for supporting detail and 14/20 px for controls. Use Segoe UI Variable Display at 18/24 px for the task title and 32/36 px for expanded time. Reserve Cascadia Mono with Consolas fallback for commands. Use 4 px spacing increments, 16 px body insets and 8 px between related controls. Keep the shell's curves. Avoid enclosing each row in a second rounded rectangle.

Reuse the existing shell spring. Crossfade changing content over 120 ms without moving controls. With reduced motion, change state immediately. Avoid continuous animation for waiting requests. Check text contrast against the composited background at minimum opacity and add a local backing behind text if required.

## Settings and first use

Keep section IDs, search results and existing saved values. Group the sidebar visually into **Desktop** (General, Appearance, Tabs), **Tools** (Calendar, Weather, AI agents, Launcher, Media, Clipboard), **Alerts** (Notifications, Peeks) and **About**. Search should still jump directly to the relevant control.

In Tabs, preview which items appear in the row and which appear under More while reordering. Explain when content-dependent tools appear. In Appearance, show the same sample clock and player using live theme values. Use sample data so a preview never exposes real notifications or clipboard contents. In the welcome tour, let the user practice opening More and launching a timer with Alt + Space.

## Delivery order and release checks

| Stage | Work | Exit condition |
| --- | --- | --- |
| 1. Baseline | Capture current idle, playback, all-tabs, agent review and Shelf states. Record time, clicks and misclicks for the three scenarios above. | Reference captures and task results exist at 100%, 150% and 200% Windows scaling. |
| 2. Prototype | Compare the current row and proposed More layout with the same saved order. Include empty, full and changing content. | No stationary target moves on arrival of a request. All enabled tools are reachable within two clicks from an open island. Compare task times and address regressions before rollout. |
| 3. Implement the shell | Update tokens, `TabBar.tsx`, `tabs.ts`, `tabs.css` and `Island.tsx`. Add tests for ordering, visibility, active exceptions, focus and overflow. | Pass keyboard and pointer checks with all 14 tabs, custom order, hidden tabs and 99+ badges. |
| 4. Migrate panels | Start with Home, media, agents and Shelf. Follow with launcher, clipboard, timer, calendar, weather, tools, progress, controls, devices, performance, mirror and notifications. | Each panel handles long content and applicable empty, unavailable and error states within its height budget. |
| 5. Finish Settings and verify | Update `SettingsApp.tsx`, settings styles, search tests, welcome views and English strings. Run `pnpm test` and `pnpm build`, then check the native app. | Existing profiles retain themes, order, hidden tabs, shortcuts and monitor position. Verify all five themes, reduced motion, keyboard focus, multi-monitor movement and click-through around the silhouette. |
| 6. Publish matching examples | Refresh `site/src/demo`, README visuals and help text once the desktop design is settled. | Demo and screenshots show the shipped navigation and use fictional content. |

The first decision is whether the More layout improves the three workflows enough to justify changing navigation. Keep the visual and spacing improvements independently shippable if the existing row performs better.
