import React from "react";
import { View, ActivityIndicator } from "react-native";
import { useOnboarding } from "@/hooks/useOnboarding";
import OnboardingScreen from "@/components/OnboardingScreen";
import { useTheme } from "@/components/ThemeProvider";

interface AppWrapperProps {
  children: React.ReactNode;
}

export default function AppWrapper({ children }: AppWrapperProps) {
  const { isLoading, showOnboarding, completeOnboarding } = useOnboarding();
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.textPrimary} />
      </View>
    );
  }

  if (showOnboarding) {
    return <OnboardingScreen onComplete={completeOnboarding} />;
  }

  return <>{children}</>;
}
