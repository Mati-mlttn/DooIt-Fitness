import { useState, useCallback } from "react";
import { MedalService } from "../services/MedalService";
import { Medal } from "../types/medals";
import { logger } from "@/utils/logger";

export const useMedals = () => {
  const [newMedal, setNewMedal] = useState<Medal | null>(null);
  const [showMedalNotification, setShowMedalNotification] = useState(false);

  const checkForNewMedals = useCallback(async () => {
    try {
      const newMedals = await MedalService.checkAndUnlockMedals();

      if (newMedals.length > 0) {
        // Show the first new medal
        setNewMedal(newMedals[0]);
        setShowMedalNotification(true);

        // If there are more medals, you could queue them or show them sequentially
        // For now, we'll just show the first one
      }

      return newMedals;
    } catch (error) {
      logger.error("Error checking for new medals:", error);
      return [];
    }
  }, []);

  const closeMedalNotification = useCallback(() => {
    setShowMedalNotification(false);
    setNewMedal(null);
  }, []);

  return {
    newMedal,
    showMedalNotification,
    checkForNewMedals,
    closeMedalNotification,
  };
};
