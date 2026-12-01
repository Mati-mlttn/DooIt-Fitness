import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { PlayCircle, PauseCircle, RefreshCircle } from "iconsax-react-native";
import { useTranslation } from "react-i18next";
import { Audio } from "expo-av";
import { logger } from "@/utils/logger";

interface RestTimerProps {
  initialRestTimeMinutes: number;
}

const RestTimer = ({ initialRestTimeMinutes }: RestTimerProps) => {
  const { t } = useTranslation();
  const initialTimeInSeconds = initialRestTimeMinutes * 60;

  const [timeLeft, setTimeLeft] = useState(initialTimeInSeconds);
  const [isActive, setIsActive] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // --- 3. Load and unload the sound ---
  useEffect(() => {
    let soundObject: Audio.Sound | null = null;

    const loadSound = async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require("@/assets/sounds/alarm-buzzer-992.wav"),
        );
        soundObject = sound;
        setSound(sound);
      } catch (error) {
        logger.error("Error loading sound", error);
      }
    };

    loadSound();

    // Cleanup: unload the sound when the component unmounts.
    return () => {
      if (soundObject) {
        soundObject.unloadAsync();
      }
    };
  }, []);

  const playSound = useCallback(async () => {
    if (sound) {
      try {
        await sound.replayAsync();
      } catch (error) {
        logger.error("Error playing sound", error);
      }
    }
  }, [sound]);

  // Reset the timer when the initial rest time changes.
  useEffect(() => {
    clearInterval(timerRef.current!);
    setTimeLeft(initialTimeInSeconds);
    setIsActive(false);
  }, [initialRestTimeMinutes, initialTimeInSeconds]);

  // Timer logic.
  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prevTime) => prevTime - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      clearInterval(timerRef.current!);
      setIsActive(false);

      playSound();
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isActive, timeLeft, playSound]);

  const toggleTimer = useCallback(() => {
    setIsActive((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    clearInterval(timerRef.current!);
    setTimeLeft(initialTimeInSeconds);
    setIsActive(false);
  }, [initialTimeInSeconds]);

  // Formatear el tiempo a MM:SS
  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes < 10 ? "0" : ""}${minutes}:${
      seconds < 10 ? "0" : ""
    }${seconds}`;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.labelText}>
        {t("RoutineDetailBottomSheet.restTitle")}
      </Text>
      <View style={styles.timerControls}>
        <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>
        <TouchableOpacity onPress={toggleTimer} style={styles.controlButton}>
          {isActive ? (
            <PauseCircle size={28} color="#FFFFFF" variant="Bold" />
          ) : (
            <PlayCircle size={28} color="#FFFFFF" variant="Bold" />
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={resetTimer} style={styles.controlButton}>
          <RefreshCircle size={28} color="#FFFFFF" variant="Bold" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0077ff",
    borderRadius: 12,
    paddingVertical: 5,
    paddingHorizontal: 15,
    marginTop: 4,
    marginBottom: 12,
  },
  labelText: {
    color: "#FFFFFF",
    fontFamily: "Manrope-SemiBold",
    fontSize: 16,
  },
  timerControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  timerText: {
    color: "#FFFFFF",
    fontFamily: "Manrope-Bold",
    fontSize: 16,
    minWidth: 60,
    textAlign: "center",
  },
  controlButton: {
    padding: 5,
  },
});

export default RestTimer;
