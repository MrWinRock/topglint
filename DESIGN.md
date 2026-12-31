---
name: Topglint
description: Windows desktop island and settings in the Dusk theme.
colors:
  dusk-shell: "#19191d"
  dusk-accent: "#ffad83"
  tide-shell: "#112231"
  tide-accent: "#85caff"
  grove-shell: "#14251f"
  grove-accent: "#a4dbac"
  clay-shell: "#2c1c1e"
  clay-accent: "#ff9387"
  glass-shell: "#101724"
  glass-accent: "#b9e9ff"
  ink-shell: "#121315"
  ink-accent: "#dedee5"
  text-1: "#f7fafc"
  text-2: "#cac9ce"
  text-3: "#aaa9b0"
  danger: "#ff8587"
  warning: "#f0c77b"
  success: "#85d7a5"
typography:
  display:
    fontFamily: "\"Segoe UI Variable Display\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "40px"
    fontWeight: 500
    lineHeight: "46px"
  headline:
    fontFamily: "\"Segoe UI Variable Display\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "25px"
    fontWeight: 600
    lineHeight: "30px"
  body:
    fontFamily: "\"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "19px"
  description:
    fontFamily: "\"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "17px"
rounded:
  xs: "8px"
  sm: "11px"
  md: "14px"
  lg: "18px"
  pill: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "20px"
  space-6: "24px"
components:
  navigation:
    textColor: "{colors.dusk-accent}"
    rounded: "{rounded.sm}"
    padding: "6px 9px"
  search:
    height: "32px"
    rounded: "8px"
  tab:
    textColor: "{colors.dusk-accent}"
    height: "32px"
  choice:
    height: "29px"
    rounded: "6px"
  toggle:
    backgroundColor: "{colors.dusk-accent}"
    rounded: "{rounded.pill}"
    width: "44px"
    height: "24px"
  timer:
    backgroundColor: "{colors.dusk-accent}"
    rounded: "{rounded.sm}"
    height: "36px"
---
# Design System: Topglint

## Overview

**Creative North Star: "Dusk"**

The island sits at the edge of the desktop throughout the workday. Matte charcoal keeps the clock legible against a busy application. Apricot draws the eye to the selected tab and the controls that change its behavior.

Settings shows the floating island against a mountain panorama. On Home, the same ridgeline follows local time, with the sun or moon to the right of the clock.

**Key Characteristics**

- One selection color per theme.
- Stable shortcuts with activity counts.
- Compact rows with a single shared background.

## Colors

Dusk is the default. Tide pairs navy with sky blue, Grove pairs pine with pale green, Clay pairs brown with coral, and Ink pairs charcoal with silver. Glass combines a translucent blue shell with ice blue controls. A custom accent overrides the preset. The app lightens dark choices for legibility. Reserve red for urgent or destructive actions, amber for warnings and running timers, and green for success.

## Typography

Use Segoe UI Variable Display for the clock and section titles. Use the Text face for controls and descriptions. Set commands and hex values in Cascadia Mono. The clock carries the largest type so users can read it at a glance.

## Layout

Keep the island within the transparent 680 × 380 window. Allow 13px of hover padding on each side and limit the body to 650 × 372. Put the full tool collection in a five-column grid.

Settings uses a horizontal navigation bar with a searchable More menu. Keep the Appearance preview visible beside the scrolling controls, including at the minimum window size of 680 × 460.

## Elevation & Depth

Mix the theme shell with 5%, 10% and 17% warm white for successive surface levels. A subtle divider separates rows. Keep shadows shallow and inset for selection edges.

## Shapes

Use compact rounded corners on controls, 19px corners on grouped settings and fully rounded switches. The island floats 6px below the top edge with an invisible hover target extending to the edge.

## Components

- **Island tabs** keep Home and three labeled shortcuts beside All tools and Settings. A selected tool outside the first four temporarily occupies the last shortcut.
- **Settings navigation** highlights the current section with a tinted fill. Search shows a focus border and a Ctrl F shortcut.
- **Setting rows** align controls opposite the label and description. Dim disabled rows. The switch moves its thumb right when enabled.
- **Buttons** use a subtle raised edge for actions. Use an accent fill for primary actions, a neutral fill for secondary actions and red for destructive choices.
- **Switches** show a checkmark beside the thumb when on. Keep the track 44 × 24 in Settings and 36 × 20 or 30 × 17 in compact tools.
- **Segmented controls** support arrow keys, Home and End. Use radio semantics for choosing a preference and tabs for switching between tools.
- **Dropdowns** keep native selection and keyboard handling. Give the selected option a checkmark and a tinted background where the host supports customizable selects.
- **Display placement** presents three monitor diagrams showing the left, center and right positions.
- **Appearance** shows a fictional idle clock, player or approval request. Keep the sample beside the theme choices so the result stays visible while comparing presets.

## Do's and Don'ts

### Do:

- **Do** use tabular numerals for clocks, countdowns and readings.
- **Do** keep keyboard focus visible and respect reduced motion.

### Don't:

- **Don't** show personal content in the preview.
- **Don't** hide the only copy of a command or diff behind truncation.
