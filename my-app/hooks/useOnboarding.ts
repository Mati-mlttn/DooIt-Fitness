import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "@/utils/logger";

const ONBOARDING_KEY = STORAGE_KEYS.onboardingCompleted;

export const useOnboarding = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    checkOnboardingStatus();
  }, []);

  const checkOnboardingStatus = async () => {
    try {
      const onboardingCompleted = await AsyncStorage.getItem(ONBOARDING_KEY);
      setShowOnboarding(onboardingCompleted === null);
    } catch (error) {
      logger.error("Error checking onboarding status:", error);
      setShowOnboarding(true); // Mostrar onboarding por defecto si hay error
    } finally {
      setIsLoading(false);
    }
  };

  const completeOnboarding = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, "true");
      setShowOnboarding(false);
    } catch (error) {
      logger.error("Error saving onboarding completion:", error);
    }
  };

  const resetOnboarding = async () => {
    try {
      await AsyncStorage.removeItem(ONBOARDING_KEY);
      setShowOnboarding(true);
    } catch (error) {
      logger.error("Error resetting onboarding:", error);
    }
  };

  return {
    isLoading,
    showOnboarding,
    completeOnboarding,
    resetOnboarding,
  };
};
