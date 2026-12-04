// Theme list (phase 7, requirement 6.1). The colours themselves live in
// styles/themes.css under [data-theme="<id>"]; this list feeds the picker
// (task 6.2) and the swatches. Keep the two in sync: lib/themes.test.ts reads
// the stylesheet and checks that every id and swatch matches.
export type ThemeId =
  | "ghost-mist"
  | "lab-night"
  | "pumpkin"
  | "dracula"
  | "slime"
  | "blood-moon"
  | "candy-corn"
  | "midnight-bat"
  | "mummy";

export interface Theme {
  id: ThemeId;
  label: string;
  /** Swatch colours: page background, primary, secondary accent. */
  swatch: readonly [bg: string, primary: string, accent: string];
  isDark: boolean;
}

export const DEFAULT_THEME: ThemeId = "lab-night";
/** Theme used on a first visit when the browser prefers a light scheme. */
export const LIGHT_DEFAULT_THEME: ThemeId = "ghost-mist";

export const THEMES: readonly Theme[] = [
  { id: "ghost-mist", label: "Ghost Mist", swatch: ["#F6F7FB", "#6D28D9", "#C2410C"], isDark: false },
  { id: "lab-night", label: "Lab Night", swatch: ["#0E0B16", "#A3E635", "#FB923C"], isDark: true },
  { id: "pumpkin", label: "Pumpkin", swatch: ["#1C0F05", "#FF7A00", "#FFC857"], isDark: true },
  { id: "dracula", label: "Dracula", swatch: ["#282A36", "#BD93F9", "#50FA7B"], isDark: true },
  { id: "slime", label: "Slime", swatch: ["#060D06", "#39FF14", "#C6FF00"], isDark: true },
  { id: "blood-moon", label: "Blood Moon", swatch: ["#12060A", "#FB7185", "#FDBA74"], isDark: true },
  { id: "candy-corn", label: "Candy Corn", swatch: ["#FFF8E1", "#B45309", "#C2410C"], isDark: false },
  { id: "midnight-bat", label: "Midnight Bat", swatch: ["#0A1024", "#818CF8", "#38BDF8"], isDark: true },
  { id: "mummy", label: "Mummy", swatch: ["#F1E7D0", "#8B5E34", "#9A3F08"], isDark: false },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((t) => t.id === value);
}

export function getTheme(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}
