/**
 * Paleta compartida de colores para los chips de músculos.
 *
 * Se usa en RoutineCard y CardioCard para mantener ambos cards sincronizados.
 * Cada tema tiene su propia variante porque la paleta brillante pensada para
 * el fondo oscuro se pierde sobre blanco (textos ilegibles y tonos rojos/rosas
 * indistinguibles). Los colores del tema claro están oscurecidos para cumplir
 * con contraste AA (≥4.5:1) sobre #ffffff.
 */

export type MuscleChipColors = {
  background: string;
  text: string;
};

const DARK_MUSCLE_COLORS: Record<string, MuscleChipColors> = {
  abdominals: { background: "#ff3b301A", text: "#ff3b30" },
  adductors: { background: "#1b2a22", text: "#a9d7c9" },
  shoulders: { background: "#ff95001A", text: "#ff9500" },
  biceps: { background: "#3c92fd1A", text: "#3c92fd" },
  calves: { background: "#edddc11a", text: "#edddc1" },
  chest: { background: "#ff2d551A", text: "#ff2d55" },
  forearms: { background: "#00ffcc1a", text: "#00ffcc" },
  glutes: { background: "#12323d", text: "#9fd1de" },
  hamstrings: { background: "#ff41811a", text: "#ff4181" },
  lats: { background: "#32d74b1A", text: "#32d74b" },
  "lower back": { background: "#8b562a1a", text: "#8b562a" },
  "middle back": { background: "#1a2f28", text: "#a6e3c4" },
  neck: { background: "#ffdb3d1a", text: "#ffdb3d" },
  quadriceps: { background: "#ae29d01a", text: "#ae29d0" },
  traps: { background: "#fda7df33", text: "#FDA7DF" },
  triceps: { background: "#9df9711A", text: "#9df971" },
};

const LIGHT_MUSCLE_COLORS: Record<string, MuscleChipColors> = {
  abdominals: { background: "#c6282821", text: "#c62828" },
  adductors: { background: "#1f6b5521", text: "#1f6b55" },
  shoulders: { background: "#b25f0021", text: "#b25f00" },
  biceps: { background: "#1f6fdb21", text: "#1f6fdb" },
  calves: { background: "#8f6d2e21", text: "#8f6d2e" },
  chest: { background: "#d81b6021", text: "#d81b60" },
  forearms: { background: "#00866f21", text: "#00866f" },
  glutes: { background: "#1a6a8521", text: "#1a6a85" },
  hamstrings: { background: "#b0177021", text: "#b01770" },
  lats: { background: "#197a3321", text: "#197a33" },
  "lower back": { background: "#8b562a21", text: "#8b562a" },
  "middle back": { background: "#256b5221", text: "#256b52" },
  neck: { background: "#8a6d0021", text: "#8a6d00" },
  quadriceps: { background: "#7b1fa221", text: "#7b1fa2" },
  traps: { background: "#b0359c21", text: "#b0359c" },
  triceps: { background: "#3f7f1c21", text: "#3f7f1c" },
};

const LIGHT_FALLBACK: MuscleChipColors = {
  background: "#5c5c6321",
  text: "#5c5c63",
};

const DARK_FALLBACK: MuscleChipColors = {
  background: "rgba(49, 49, 51, 0.9)",
  text: "#adadaf",
};

/** Colores neutros para el chip "+X" (músculos extra) y músculos sin color asignado. */
export const getMuscleChipFallback = (
  mode: "light" | "dark",
): MuscleChipColors => (mode === "light" ? LIGHT_FALLBACK : DARK_FALLBACK);

/**
 * Devuelve los colores de la pill para un músculo dado, según el tema activo.
 * Los músculos no listados reciben un fallback neutro legible en cada tema.
 */
export const getMuscleChipColors = (
  muscle: string,
  mode: "light" | "dark",
): MuscleChipColors => {
  const palette = mode === "light" ? LIGHT_MUSCLE_COLORS : DARK_MUSCLE_COLORS;
  const fallback = mode === "light" ? LIGHT_FALLBACK : DARK_FALLBACK;
  return palette[muscle] || fallback;
};
