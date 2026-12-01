/**
 * Adaptador para consumir los tokens del tema activo.
 * Preferir `useTheme()` directamente en código nuevo.
 */

import { ThemeColors } from "@/constants/theme";
import { useTheme } from "@/components/ThemeProvider";

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof ThemeColors,
) {
  const { isDark, colors } = useTheme();
  const colorFromProps = isDark ? props.dark : props.light;

  if (colorFromProps) {
    return colorFromProps;
  }

  return colors[colorName];
}
