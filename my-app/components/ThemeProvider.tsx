import { STORAGE_KEYS } from "@/constants/storageKeys";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, useColorScheme } from "react-native";
import { themes, ThemeColors } from "@/constants/theme";
import { logger } from "@/utils/logger";

export type ThemeMode = "light" | "dark" | "system";

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
};

const THEME_STORAGE_KEY = STORAGE_KEYS.themeMode;

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const loadStoredMode = async () => {
      try {
        const storedMode = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (
          storedMode === "light" ||
          storedMode === "dark" ||
          storedMode === "system"
        ) {
          setModeState(storedMode);
        }
      } catch (error) {
        logger.error("Error loading theme mode:", error);
      } finally {
        setIsReady(true);
      }
    };

    void loadStoredMode();
  }, []);

  const isDark = mode === "system" ? systemScheme !== "light" : mode === "dark";

  // Keeps native components (keyboard, pickers, alerts) in sync.
  useEffect(() => {
    if (typeof Appearance.setColorScheme !== "function") {
      return;
    }

    Appearance.setColorScheme(mode === "system" ? null : mode);
  }, [mode]);

  const setMode = useCallback(async (nextMode: ThemeMode) => {
    setModeState(nextMode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch (error) {
      logger.error("Error saving theme mode:", error);
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark,
      colors: isDark ? themes.dark : themes.light,
      setMode,
    }),
    [mode, isDark, setMode],
  );

  if (!isReady) {
    return null;
  }

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

/** Acceso rápido solo al modo, para pantallas de ajustes. */
export const useThemeMode = () => {
  const { mode, setMode } = useTheme();
  return { mode, setMode };
};

/**
 * Crea la hoja de estilos a partir de los tokens del tema actual.
 * La fábrica debe declararse a nivel de módulo para mantener la memoización.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
