import type { CSSProperties } from "react";
import type { Settings, Theme } from "../ipc/settings";

/** Desktop palettes (persisted keys kept stable for existing settings). */
export const themes = {
  midnight: { name: "Dusk", shell: "#19191d", accent: "#ffad83" },
  ocean: { name: "Tide", shell: "#112231", accent: "#85caff" },
  forest: { name: "Grove", shell: "#14251f", accent: "#a4dbac" },
  ember: { name: "Clay", shell: "#2c1c1e", accent: "#ff9387" },
  graphite: { name: "Ink", shell: "#121315", accent: "#dedee5" },
  glass: { name: "Glass", shell: "#101724", accent: "#b9e9ff" },
} satisfies Record<Theme, { name: string; shell: string; accent: string }>;

export function shellOpacity(theme: Theme, opacity: number) {
  // Keep Glass translucent at full strength and readable over white at minimum.
  return theme === "glass" ? 0.68 + 0.18 * (opacity / 100) : opacity / 100;
}

export function themeStyle({ theme, accent, opacity }: Settings["general"]): CSSProperties {
  const palette = themes[theme] ?? themes.midnight;
  // Keep dark custom colours visible on the dark shell and under black glyphs.
  const color = accent || palette.accent;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const brightness = 0.213 * r + 0.715 * g + 0.072 * b;
  const lift = Math.max(0, (162 - brightness) / (255 - brightness));
  return {
    "--theme-shell": palette.shell,
    "--theme-color": lift > 0 ? `color-mix(in srgb, ${color}, white ${lift * 100}%)` : color,
    "--theme-opacity": shellOpacity(theme, opacity),
  } as CSSProperties;
}
