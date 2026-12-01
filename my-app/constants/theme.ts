/**
 * Tokens semánticos de color. Cada pantalla debe consumir estos tokens en
 * lugar de valores hex para que el cambio entre modo claro y oscuro funcione.
 */
export type ThemeColors = {
  background: string;
  backgroundFade: string;
  surfaceFade: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  primary: string;
  primaryContrast: string;
  link: string;
  success: string;
  warning: string;
  danger: string;
  overlay: string;
  shadow: string;
  inputBackground: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabBarActive: string;
  tabBarInactive: string;
  expandableButton: string;
  expandableIcon: string;
  expandableOption: string;
  expandableOptionIcon: string;
  expandableOptionTitle: string;
  expandableOptionSubtitle: string;
  expandableOptionImage: string;
  topGradient: string;
  calendarBackground: string;
  calendarPrimary: string;
  calendarBadge: string;
  calendarBadgeSecondary: string;
  heatmap: string[];
  imageOpacity: number;
  mode: "light" | "dark";
};

export const darkColors: ThemeColors = {
  background: "#141414",
  backgroundFade: "rgba(20, 20, 20, 0)",
  surfaceFade: "rgba(32, 32, 32, 0)",
  surface: "#202020",
  surfaceElevated: "#242426",
  surfaceMuted: "#2a2a2d",
  border: "#2b2b2b",
  borderStrong: "#3d3d40",
  divider: "#303034",
  textPrimary: "#ffffff",
  textSecondary: "#8a8a8e",
  textTertiary: "#77777d",
  textInverse: "#000000",
  primary: "#ffffff",
  primaryContrast: "#000000",
  link: "#0077ff",
  success: "#4caf50",
  warning: "#ff9800",
  danger: "#e74c3c",
  overlay: "rgba(0, 0, 0, 0.6)",
  shadow: "#000000",
  inputBackground: "#1d1d1f",
  tabBarBackground: "#141414",
  tabBarBorder: "#191919",
  tabBarActive: "#ffffff",
  tabBarInactive: "#787878",
  expandableButton: "#ffffff",
  expandableIcon: "#000000",
  expandableOption: "#f0f0f0",
  expandableOptionIcon: "rgba(0, 0, 0, 0.08)",
  expandableOptionTitle: "#000000",
  expandableOptionSubtitle: "#666666",
  expandableOptionImage: "#000000",
  topGradient: "#0f0f0f",
  calendarBackground: "#f2f2f2ff",
  calendarPrimary: "#000000",
  calendarBadge: "rgba(242, 242, 242, 1)",
  calendarBadgeSecondary: "#000000",
  heatmap: ["#2c2c2e", "#163a5c", "#1a5490", "#1c70c4", "#0077FF"],
  imageOpacity: 0.7,
  mode: "dark",
};

export const lightColors: ThemeColors = {
  background: "#f4f4f6",
  backgroundFade: "rgba(244, 244, 246, 0)",
  surfaceFade: "rgba(255, 255, 255, 0)",
  surface: "#ffffff",
  surfaceElevated: "#ffffff",
  surfaceMuted: "#ededf0",
  border: "#e0e0e5",
  borderStrong: "#c9c9d1",
  divider: "#e8e8ec",
  textPrimary: "#111113",
  textSecondary: "#5c5c63",
  textTertiary: "#8a8a92",
  textInverse: "#ffffff",
  primary: "#111113",
  primaryContrast: "#ffffff",
  link: "#0a66c2",
  success: "#2e7d32",
  warning: "#b26a00",
  danger: "#e74c3c",
  overlay: "rgba(0, 0, 0, 0.35)",
  shadow: "#85858F",
  inputBackground: "#ffffff",
  tabBarBackground: "#f4f4f6",
  tabBarBorder: "#f0f0f4",
  tabBarActive: "#111113",
  tabBarInactive: "#9a9aa2",
  expandableButton: "#000000",
  expandableIcon: "#ffffff",
  expandableOption: "#2a2a2d",
  expandableOptionIcon: "rgba(255, 255, 255, 0.12)",
  expandableOptionTitle: "#ffffff",
  expandableOptionSubtitle: "#a1a1a6",
  expandableOptionImage: "#ffffff",
  topGradient: "#d8d8de",
  calendarBackground: "#0077ff",
  calendarPrimary: "#ffffff",
  calendarBadge: "rgba(0, 119, 255, 1)",
  calendarBadgeSecondary: "#ffffff",
  heatmap: ["#e4e4ea", "#bcd9ff", "#82bbff", "#3d97ff", "#0077FF"],
  imageOpacity: 1,
  mode: "light",
};

export const themes: Record<"light" | "dark", ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

/** Convierte un color hex en `rgba` con la opacidad indicada. */
export const withAlpha = (hex: string, alpha: number): string => {
  const normalized = hex.replace("#", "");
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((char) => char + char)
          .join("")
      : normalized.slice(0, 6);

  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/**
 * Mezcla `fg` sobre `bg` con la proporción `amount` (0 a 1) y devuelve un
 * hex opaco. Equivale a pintar `fg` con esa opacidad sobre `bg`, sin
 * transparencia real.
 */
export const mixColors = (fg: string, bg: string, amount: number): string => {
  const toRgb = (hex: string) => {
    const n = hex.replace("#", "");
    const full =
      n.length === 3
        ? n
            .split("")
            .map((ch) => ch + ch)
            .join("")
        : n.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };

  const a = toRgb(fg);
  const b = toRgb(bg);
  const mixed = a.map((v, i) => Math.round(v * amount + b[i] * (1 - amount)));

  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

/**
 * Permite definir las hojas de estilo como una fábrica que recibe los tokens.
 * Uso:
 *   const makeStyles = (c: ThemeColors) => StyleSheet.create({ ... });
 *   const styles = useThemedStyles(makeStyles);
 */
export type ThemedStyleSheet<T> = (colors: ThemeColors) => T;
