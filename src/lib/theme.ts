export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = "theme";

export const toTheme = (value: unknown): Theme =>
  THEMES.includes(value as Theme) ? (value as Theme) : "system";
