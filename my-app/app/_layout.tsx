import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import * as Notifications from "expo-notifications";
import "react-native-reanimated";
import * as NavigationBar from "expo-navigation-bar";
import { Platform } from "react-native";
import usePreloadImages from "@/services/descarga";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { I18nextProvider } from "react-i18next";
import i18n from "../i18n";
import AppWrapper from "@/components/AppWrapper";
import React from "react";
import { MD3DarkTheme, MD3LightTheme, PaperProvider } from "react-native-paper";
import { PreferencesProvider } from "@/components/MeasureSystem";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  ThemeProvider as AppThemeProvider,
  useTheme,
} from "@/components/ThemeProvider";
import { logger } from "@/utils/logger";

SplashScreen.setOptions({
  duration: 1000,
});

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Mantiene el splash nativo visible hasta que las fuentes y el tema
 * terminen de cargar, evitando el frame en blanco al iniciar.
 * Como vive dentro de AppThemeProvider, solo se monta cuando el tema
 * ya está resuelto (ThemeProvider retorna null hasta entonces).
 */
function SplashGate({
  fontsLoaded,
  children,
}: {
  fontsLoaded: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return <>{children}</>;
}

function ThemedApp() {
  const { colors, isDark } = useTheme();

  const navigationTheme = useMemo(() => {
    const baseTheme = isDark ? DarkTheme : DefaultTheme;

    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: colors.textPrimary,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [colors, isDark]);

  const paperTheme = useMemo(() => {
    const baseTheme = isDark ? MD3DarkTheme : MD3LightTheme;

    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: colors.textPrimary,
        background: colors.background,
        surface: colors.surface,
        surfaceVariant: colors.surfaceMuted,
        onSurface: colors.textPrimary,
        onSurfaceVariant: colors.textSecondary,
        outline: colors.border,
      },
    };
  }, [colors, isDark]);

  useEffect(() => {
    const applySystemTheme = async () => {
      try {
        await SystemUI.setBackgroundColorAsync(colors.background);
        if (Platform.OS === "android") {
          await NavigationBar.setBackgroundColorAsync(colors.background);
          await NavigationBar.setButtonStyleAsync(isDark ? "light" : "dark");
          await NavigationBar.setBehaviorAsync("overlay-swipe");
        }
      } catch (error) {
        logger.warn("Error configuring theme:", error);
      }
    };

    void applySystemTheme();
  }, [colors.background, isDark]);

  return (
    <PaperProvider theme={paperTheme}>
      <PreferencesProvider>
        <I18nextProvider i18n={i18n}>
          <GestureHandlerRootView
            style={{ flex: 1, backgroundColor: colors.background }}
          >
            <BottomSheetModalProvider>
              <AppWrapper>
                <NavigationThemeProvider value={navigationTheme}>
                  <Stack
                    screenOptions={{
                      contentStyle: { backgroundColor: colors.background },
                    }}
                  >
                    <Stack.Screen
                      name="(tabs)"
                      options={{
                        headerShown: false,
                      }}
                    />
                    <Stack.Screen
                      name="exercise-details"
                      options={{
                        headerShown: false,
                        animation: "fade_from_bottom",
                      }}
                    />
                    <Stack.Screen
                      name="Shareworkoutscreen"
                      options={{
                        headerShown: false,
                        animation: "ios_from_right",
                      }}
                    />
                    <Stack.Screen
                      name="medals"
                      options={{
                        headerShown: false,
                        animation: "ios_from_right",
                      }}
                    />
                    <Stack.Screen
                      name="weight-tracking"
                      options={{
                        headerShown: false,
                        animation: "ios_from_right",
                      }}
                    />
                    <Stack.Screen name="+not-found" />
                  </Stack>
                  <StatusBar
                    style={isDark ? "light" : "dark"}
                    translucent
                    backgroundColor="transparent"
                  />
                </NavigationThemeProvider>
              </AppWrapper>
            </BottomSheetModalProvider>
          </GestureHandlerRootView>
        </I18nextProvider>
      </PreferencesProvider>
    </PaperProvider>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
    "Manrope-Regular": require("../assets/fonts/Manrope-Regular.ttf"),
    "Manrope-Medium": require("../assets/fonts/Manrope-Medium.ttf"),
    "Manrope-Bold": require("../assets/fonts/Manrope-Bold.ttf"),
    "Manrope-ExtraBold": require("../assets/fonts/Manrope-ExtraBold.ttf"),
    "Manrope-SemiBold": require("../assets/fonts/Manrope-SemiBold.ttf"),
    "Poppins-Bold": require("../assets/fonts/Poppins-Bold.ttf"),
  });

  usePreloadImages();

  useEffect(() => {
    // Use a dedicated channel so Android applies the custom sound.
    Notifications.setNotificationChannelAsync("routine-reminders", {
      name: "Recordatorios de rutinas",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "reminder_chime.wav",
    });
  }, []);

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <SplashGate fontsLoaded={loaded}>
          <ThemedApp />
        </SplashGate>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
