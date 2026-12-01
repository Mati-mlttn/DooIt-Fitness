import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  TouchableWithoutFeedback,
  Image,
  AppState,
  AppStateStatus,
  Dimensions,
} from "react-native";
import {
  MaterialCommunityIcons,
  Ionicons,
  FontAwesome6,
  FontAwesome5,
} from "@expo/vector-icons";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMedals } from "../hooks/useMedals";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import cardioEn from "@/assets/cardio_en.json";
import cardioEs from "@/assets/cardio_es.json";
import type { CardioExercise, SavedCardioWorkout } from "@/types/workout";
import React from "react";
import { Audio } from "expo-av";
import { calculateCalories, getIntensityMET } from "@/types/calorieData";
import { Flash } from "iconsax-react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import { logger } from "@/utils/logger";

const { width: screenWidth } = Dimensions.get("window");

// Responsive constants
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

// Dynamic sizing functions
const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

// Circle constants.
const SEMICIRCLE_SIZE = 380;
const MAX_PROGRESS_BARS = 30;
const CARDIO_TIMER_STORAGE_KEY = STORAGE_KEYS.activeCardioWorkoutTimer;
const LEGACY_CARDIO_TIMER_KEYS = [
  STORAGE_KEYS.cardioWorkoutStarted,
  STORAGE_KEYS.cardioWorkoutStartTime,
  STORAGE_KEYS.cardioWorkoutIsPaused,
  STORAGE_KEYS.workoutBackgroundStart,
  STORAGE_KEYS.workoutCurrentTimer,
  STORAGE_KEYS.workoutTotalTime,
];

type StoredCardioTimer = {
  version: 1;
  routineId: string;
  currentExerciseIndex: number;
  isPaused: boolean;
  exerciseCompleted: boolean;
  workoutCompleted: boolean;
  alarmPending?: boolean;
  exerciseRemainingMs: number;
  exerciseRunningSince: number | null;
  totalElapsedMs: number;
  totalRunningSince: number | null;
  workoutStartedAt: number;
  updatedAt: number;
};

interface CardioDetailProps {
  routine: SavedCardioWorkout;
  onClose: () => void;
  onWorkoutEnd?: () => void;
}

export default function CardioDetailBottomSheet({
  routine,
  onClose,
  onWorkoutEnd,
}: CardioDetailProps) {
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [isWorkoutStarted, setIsWorkoutStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentTimer, setCurrentTimer] = useState(0);
  const [workoutCompleted, setWorkoutCompleted] = useState(false);
  const [exerciseCompleted, setExerciseCompleted] = useState(false);
  const [exerciseData, setExerciseData] = useState<CardioExercise | null>(null);
  const [userWeight, setUserWeight] = useState(70);

  const { checkForNewMedals } = useMedals();
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const timerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exerciseRemainingMsRef = useRef(0);
  const exerciseRunningSinceRef = useRef<number | null>(null);
  const totalElapsedMsRef = useRef(0);
  const totalRunningSinceRef = useRef<number | null>(null);
  const workoutStartedAtRef = useRef<number | null>(null);
  const activeRoutineIdRef = useRef<string | null>(null);
  const currentExerciseIndexRef = useRef(0);
  const isWorkoutStartedRef = useRef(false);
  const isPausedRef = useRef(false);
  const exerciseCompletedRef = useRef(false);
  const workoutCompletedRef = useRef(false);
  const alarmPendingRef = useRef(false);
  const isEndingWorkoutRef = useRef(false);
  const timerSessionRevisionRef = useRef(0);
  const persistenceQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const insets = useSafeAreaInsets();

  const appStateRef = useRef(AppState.currentState);

  const scaleAnimStart = useRef(new Animated.Value(1)).current;
  const scaleAnimEnd = useRef(new Animated.Value(1)).current;
  const scaleAnimNext = useRef(new Animated.Value(1)).current;

  const currentExercise = routine?.exercises?.[currentExerciseIndex];
  const isLastExercise =
    currentExerciseIndex === routine?.exercises?.length - 1;

  const getTranslatedExerciseName = (exerciseId: string) => {
    const currentLang = i18n.language || "en";
    const exercises = currentLang.startsWith("es") ? cardioEs : cardioEn;

    const exercise = exercises.find((ex) => ex.exerciseId === exerciseId);
    return exercise ? exercise.name : "Exercise not found";
  };

  const getIntensityLabel = (intensity: string) => {
    switch (intensity) {
      case "low":
        return t("CreateCardio.intensityLow");
      case "medium":
        return t("CreateCardio.intensityMedium");
      case "high":
        return t("CreateCardio.intensityHigh");
      default:
        return t("CreateCardio.intensityMedium");
    }
  };

  const getIntensityColor = (intensity: string) => {
    switch (intensity) {
      case "low":
        return "#4CAF50";
      case "medium":
        return "#FF9800";
      case "high":
        return "#F44336";
      default:
        return "#FF9800";
    }
  };

  const getExerciseDurationMs = (index: number) =>
    Math.max(0, Number(routine?.exercises?.[index]?.duration) || 0) * 60 * 1000;

  const getExerciseRemainingMs = (now = Date.now()) => {
    const runningElapsed =
      exerciseRunningSinceRef.current === null
        ? 0
        : Math.max(0, now - exerciseRunningSinceRef.current);
    return Math.max(0, exerciseRemainingMsRef.current - runningElapsed);
  };

  const getTotalElapsedMs = (now = Date.now()) => {
    const runningElapsed =
      totalRunningSinceRef.current === null
        ? 0
        : Math.max(0, now - totalRunningSinceRef.current);
    return Math.max(0, totalElapsedMsRef.current + runningElapsed);
  };

  const stopCardioTimer = () => {
    if (timerTimeoutRef.current) {
      clearTimeout(timerTimeoutRef.current);
      timerTimeoutRef.current = null;
    }
  };

  const queueStorageOperation = (operation: () => Promise<unknown>) => {
    persistenceQueueRef.current = persistenceQueueRef.current
      .catch(() => undefined)
      .then(operation);
    return persistenceQueueRef.current;
  };

  const persistCardioTimer = () => {
    if (!isWorkoutStartedRef.current || !activeRoutineIdRef.current) {
      return Promise.resolve();
    }

    const snapshot: StoredCardioTimer = {
      version: 1,
      routineId: activeRoutineIdRef.current,
      currentExerciseIndex: currentExerciseIndexRef.current,
      isPaused: isPausedRef.current,
      exerciseCompleted: exerciseCompletedRef.current,
      workoutCompleted: workoutCompletedRef.current,
      alarmPending: alarmPendingRef.current,
      exerciseRemainingMs: exerciseRemainingMsRef.current,
      exerciseRunningSince: exerciseRunningSinceRef.current,
      totalElapsedMs: totalElapsedMsRef.current,
      totalRunningSince: totalRunningSinceRef.current,
      workoutStartedAt:
        workoutStartedAtRef.current ?? Date.now() - getTotalElapsedMs(),
      updatedAt: Date.now(),
    };

    return queueStorageOperation(async () => {
      await AsyncStorage.setItem(
        CARDIO_TIMER_STORAGE_KEY,
        JSON.stringify(snapshot),
      );
      await AsyncStorage.multiRemove(LEGACY_CARDIO_TIMER_KEYS);
    });
  };

  const clearPersistedCardioTimer = () =>
    queueStorageOperation(() =>
      AsyncStorage.multiRemove([
        CARDIO_TIMER_STORAGE_KEY,
        ...LEGACY_CARDIO_TIMER_KEYS,
      ]),
    );

  const resetLocalCardioTimer = () => {
    stopCardioTimer();
    const initialDurationMs = getExerciseDurationMs(0);

    exerciseRemainingMsRef.current = initialDurationMs;
    exerciseRunningSinceRef.current = null;
    totalElapsedMsRef.current = 0;
    totalRunningSinceRef.current = null;
    workoutStartedAtRef.current = null;
    activeRoutineIdRef.current = null;
    currentExerciseIndexRef.current = 0;
    isWorkoutStartedRef.current = false;
    isPausedRef.current = false;
    exerciseCompletedRef.current = false;
    workoutCompletedRef.current = false;
    alarmPendingRef.current = false;

    setCurrentExerciseIndex(0);
    setIsWorkoutStarted(false);
    setIsPaused(false);
    setCurrentTimer(Math.ceil(initialDurationMs / 1000));
    setWorkoutCompleted(false);
    setExerciseCompleted(false);
  };

  const playPendingCardioAlarm = () => {
    if (!alarmPendingRef.current || appStateRef.current !== "active") return;

    alarmPendingRef.current = false;
    playAlarmSound();
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio alarm state", error),
    );
  };

  const completeCurrentExercise = (completedAt: number) => {
    if (exerciseCompletedRef.current || workoutCompletedRef.current) return;

    const exerciseIndex = currentExerciseIndexRef.current;
    const isFinalExercise = exerciseIndex >= routine?.exercises?.length - 1;

    exerciseRemainingMsRef.current = 0;
    exerciseRunningSinceRef.current = null;
    exerciseCompletedRef.current = true;
    setCurrentTimer(0);
    setExerciseCompleted(true);

    if (isFinalExercise) {
      if (totalRunningSinceRef.current !== null) {
        totalElapsedMsRef.current += Math.max(
          0,
          completedAt - totalRunningSinceRef.current,
        );
      }
      totalRunningSinceRef.current = null;
      workoutCompletedRef.current = true;
      setWorkoutCompleted(true);
    }

    stopCardioTimer();
    alarmPendingRef.current = true;
    playPendingCardioAlarm();
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio timer", error),
    );
  };

  const syncCardioTimers = (now = Date.now()) => {
    if (
      !exerciseCompletedRef.current &&
      exerciseRunningSinceRef.current !== null
    ) {
      const remainingMs = getExerciseRemainingMs(now);
      setCurrentTimer(Math.ceil(remainingMs / 1000));

      if (remainingMs <= 0) {
        const completedAt =
          exerciseRunningSinceRef.current + exerciseRemainingMsRef.current;
        completeCurrentExercise(completedAt);
        return false;
      }
    }

    return true;
  };

  // A single scheduler updates both clocks at the next real second boundary.
  // Values are always derived from timestamps, never from ticks.
  const startCardioTimer = () => {
    stopCardioTimer();

    const tick = () => {
      if (
        !isWorkoutStartedRef.current ||
        isPausedRef.current ||
        exerciseCompletedRef.current ||
        workoutCompletedRef.current
      ) {
        return;
      }

      const now = Date.now();
      if (!syncCardioTimers(now)) return;

      const remainingMs = getExerciseRemainingMs(now);
      const nextCountdownBoundary = remainingMs % 1000 || 1000;

      timerTimeoutRef.current = setTimeout(
        tick,
        Math.max(50, nextCountdownBoundary),
      );
    };

    tick();
  };

  useEffect(() => {
    const routineId = routine?.id === undefined ? null : String(routine.id);
    const restoreRevision = ++timerSessionRevisionRef.current;
    let isEffectActive = true;

    resetLocalCardioTimer();

    const applyStoredTimer = (storedTimer: StoredCardioTimer) => {
      const now = Date.now();
      const maxExerciseIndex = Math.max(
        0,
        (routine?.exercises?.length || 1) - 1,
      );
      const exerciseIndex = Math.max(
        0,
        Math.min(
          maxExerciseIndex,
          Number(storedTimer.currentExerciseIndex) || 0,
        ),
      );
      const restoredPaused = Boolean(storedTimer.isPaused);
      const restoredExerciseCompleted = Boolean(storedTimer.exerciseCompleted);
      const restoredWorkoutCompleted = Boolean(storedTimer.workoutCompleted);
      const storedExerciseRunningSince = Number(
        storedTimer.exerciseRunningSince,
      );
      const storedTotalRunningSince = Number(storedTimer.totalRunningSince);

      currentExerciseIndexRef.current = exerciseIndex;
      exerciseRemainingMsRef.current = Math.max(
        0,
        Number(storedTimer.exerciseRemainingMs) || 0,
      );
      exerciseRunningSinceRef.current =
        restoredPaused || restoredExerciseCompleted || restoredWorkoutCompleted
          ? null
          : storedTimer.exerciseRunningSince !== null &&
              Number.isFinite(storedExerciseRunningSince)
            ? Math.min(storedExerciseRunningSince, now)
            : now;
      totalElapsedMsRef.current = Math.max(
        0,
        Number(storedTimer.totalElapsedMs) || 0,
      );
      totalRunningSinceRef.current =
        restoredPaused || restoredWorkoutCompleted
          ? null
          : storedTimer.totalRunningSince !== null &&
              Number.isFinite(storedTotalRunningSince)
            ? Math.min(storedTotalRunningSince, now)
            : now;
      workoutStartedAtRef.current = Number.isFinite(
        Number(storedTimer.workoutStartedAt),
      )
        ? Math.min(Number(storedTimer.workoutStartedAt), now)
        : now - totalElapsedMsRef.current;
      activeRoutineIdRef.current = routineId;
      isWorkoutStartedRef.current = true;
      isPausedRef.current = restoredPaused;
      exerciseCompletedRef.current = restoredExerciseCompleted;
      workoutCompletedRef.current = restoredWorkoutCompleted;
      alarmPendingRef.current = Boolean(storedTimer.alarmPending);

      setCurrentExerciseIndex(exerciseIndex);
      setIsWorkoutStarted(true);
      setIsPaused(restoredPaused);
      setExerciseCompleted(restoredExerciseCompleted);
      setWorkoutCompleted(restoredWorkoutCompleted);
      syncCardioTimers(now);
      playPendingCardioAlarm();

      if (
        !restoredPaused &&
        !exerciseCompletedRef.current &&
        !workoutCompletedRef.current
      ) {
        startCardioTimer();
      }
    };

    const restoreCardioTimer = async () => {
      if (!routineId) return;

      try {
        const storedTimerJson = await AsyncStorage.getItem(
          CARDIO_TIMER_STORAGE_KEY,
        );

        if (
          !isEffectActive ||
          restoreRevision !== timerSessionRevisionRef.current
        ) {
          return;
        }

        if (storedTimerJson) {
          const storedTimer = JSON.parse(storedTimerJson) as StoredCardioTimer;
          if (String(storedTimer.routineId) === routineId) {
            applyStoredTimer(storedTimer);
          }
          return;
        }

        // One-time migration from the previous format.
        const legacyEntries = await AsyncStorage.multiGet(
          LEGACY_CARDIO_TIMER_KEYS,
        );
        const legacyValues = Object.fromEntries(legacyEntries);
        const legacyStartedAtValue =
          legacyValues[STORAGE_KEYS.cardioWorkoutStartTime];
        const legacyStartedAt =
          legacyStartedAtValue === null ? null : Number(legacyStartedAtValue);

        if (
          !isEffectActive ||
          restoreRevision !== timerSessionRevisionRef.current ||
          legacyValues[STORAGE_KEYS.cardioWorkoutStarted] !== "true" ||
          legacyStartedAt === null ||
          !Number.isFinite(legacyStartedAt)
        ) {
          return;
        }

        const now = Date.now();
        const legacyPaused =
          legacyValues[STORAGE_KEYS.cardioWorkoutIsPaused] === "true";
        const legacyBackgroundStartValue =
          legacyValues[STORAGE_KEYS.workoutBackgroundStart];
        const savedRemainingValue =
          legacyValues[STORAGE_KEYS.workoutCurrentTimer];
        const savedTotalValue = legacyValues[STORAGE_KEYS.workoutTotalTime];
        const legacyBackgroundStart =
          legacyBackgroundStartValue === null
            ? null
            : Number(legacyBackgroundStartValue);
        const savedRemainingSeconds =
          savedRemainingValue === null ? null : Number(savedRemainingValue);
        const savedTotalSeconds =
          savedTotalValue === null ? null : Number(savedTotalValue);
        const backgroundElapsedMs =
          !legacyPaused &&
          legacyBackgroundStart !== null &&
          Number.isFinite(legacyBackgroundStart)
            ? Math.max(0, now - legacyBackgroundStart)
            : 0;
        const initialDurationMs = getExerciseDurationMs(0);
        const remainingMs =
          savedRemainingSeconds !== null &&
          Number.isFinite(savedRemainingSeconds)
            ? Math.max(0, savedRemainingSeconds * 1000 - backgroundElapsedMs)
            : Math.max(0, initialDurationMs - (now - legacyStartedAt));
        const totalElapsedMs =
          savedTotalSeconds !== null && Number.isFinite(savedTotalSeconds)
            ? Math.max(0, savedTotalSeconds * 1000 + backgroundElapsedMs)
            : Math.max(0, now - legacyStartedAt);
        const migratedTimer: StoredCardioTimer = {
          version: 1,
          routineId,
          currentExerciseIndex: 0,
          isPaused: legacyPaused,
          exerciseCompleted: remainingMs <= 0,
          workoutCompleted:
            remainingMs <= 0 && (routine?.exercises?.length || 0) <= 1,
          alarmPending: remainingMs <= 0,
          exerciseRemainingMs: remainingMs,
          exerciseRunningSince: legacyPaused || remainingMs <= 0 ? null : now,
          totalElapsedMs,
          totalRunningSince:
            legacyPaused ||
            (remainingMs <= 0 && (routine?.exercises?.length || 0) <= 1)
              ? null
              : now,
          workoutStartedAt: legacyStartedAt,
          updatedAt: now,
        };

        applyStoredTimer(migratedTimer);
        await persistCardioTimer();
      } catch (error) {
        logger.error("Error restoring cardio timer", error);
      }
    };

    restoreCardioTimer();

    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        const wasActive = appStateRef.current === "active";
        appStateRef.current = nextAppState;

        if (wasActive && nextAppState !== "active") {
          if (isWorkoutStartedRef.current) {
            syncCardioTimers();
            persistCardioTimer().catch((error) =>
              logger.error("Error persisting cardio timer", error),
            );
          }
          stopCardioTimer();
        } else if (nextAppState === "active" && isWorkoutStartedRef.current) {
          syncCardioTimers();
          playPendingCardioAlarm();
          if (
            !isPausedRef.current &&
            !exerciseCompletedRef.current &&
            !workoutCompletedRef.current
          ) {
            startCardioTimer();
          }
        }
      },
    );

    return () => {
      isEffectActive = false;
      timerSessionRevisionRef.current += 1;
      if (isWorkoutStartedRef.current) {
        persistCardioTimer().catch((error) =>
          logger.error("Error persisting cardio timer", error),
        );
      }
      stopCardioTimer();
      subscription.remove();
    };
    // Timer helpers are stable for this session; re-subscribing would reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routine?.id]);

  useEffect(() => {
    const loadUserWeight = async () => {
      try {
        const profileData = await AsyncStorage.getItem(
          STORAGE_KEYS.profileData,
        );
        if (profileData) {
          const parsedData = JSON.parse(profileData);
          if (parsedData.weight) {
            setUserWeight(Number(parsedData.weight));
          }
        }
      } catch (error) {
        logger.error("Error loading user weight:", error);
      }
    };

    loadUserWeight();
  }, []);

  const playAlarmSound = async () => {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      const { sound } = await Audio.Sound.createAsync(
        require("@/assets/sounds/alarm-buzzer-992.wav"),
      );
      await sound.playAsync();

      setTimeout(() => {
        sound.unloadAsync();
      }, 3000);
    } catch (error) {
      logger.error("Error playing alarm sound:", error);
    }
  };

  const loadExerciseData = async (exerciseId: string) => {
    try {
      const currentLanguage = i18n.language || "en";

      // Selecciona el archivo correcto basado en el idioma
      const exerciseFile = currentLanguage === "es" ? cardioEs : cardioEn;
      const exercise = exerciseFile.find((ex) => ex.exerciseId === exerciseId);

      if (exercise) {
        setExerciseData(exercise);
      }
    } catch (error) {
      logger.error("Error loading exercise data:", error);
    }
  };

  useEffect(() => {
    if (currentExercise?.exerciseId) {
      loadExerciseData(currentExercise.exerciseId);
    }
    // loadExerciseData is recreated every render; currentExercise and language drive it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExercise, i18n.language]);

  const handlePressInStart = () => {
    Animated.spring(scaleAnimStart, {
      toValue: 0.85,
      useNativeDriver: true,
      speed: 100,
      bounciness: 8,
    }).start();
  };

  const handlePressOutStart = () => {
    Animated.spring(scaleAnimStart, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const handlePressInEnd = () => {
    Animated.spring(scaleAnimEnd, {
      toValue: 0.85,
      useNativeDriver: true,
      speed: 100,
      bounciness: 8,
    }).start();
  };

  const handlePressOutEnd = () => {
    Animated.spring(scaleAnimEnd, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const handlePressInNext = () => {
    Animated.spring(scaleAnimNext, {
      toValue: 0.85,
      useNativeDriver: true,
      speed: 100,
      bounciness: 8,
    }).start();
  };

  const handlePressOutNext = () => {
    Animated.spring(scaleAnimNext, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const startWorkout = () => {
    if (
      isWorkoutStartedRef.current ||
      !routine?.id ||
      !routine?.exercises?.length
    ) {
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const now = Date.now();
    const initialDurationMs = getExerciseDurationMs(0);

    timerSessionRevisionRef.current += 1;
    currentExerciseIndexRef.current = 0;
    exerciseRemainingMsRef.current = initialDurationMs;
    exerciseRunningSinceRef.current = now;
    totalElapsedMsRef.current = 0;
    totalRunningSinceRef.current = now;
    workoutStartedAtRef.current = now;
    activeRoutineIdRef.current = String(routine.id);
    isWorkoutStartedRef.current = true;
    isPausedRef.current = false;
    exerciseCompletedRef.current = false;
    workoutCompletedRef.current = false;
    alarmPendingRef.current = false;

    setCurrentExerciseIndex(0);
    setIsWorkoutStarted(true);
    setIsPaused(false);
    setCurrentTimer(Math.ceil(initialDurationMs / 1000));
    setExerciseCompleted(false);
    setWorkoutCompleted(false);

    startCardioTimer();
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio timer", error),
    );
  };

  const pauseWorkout = () => {
    if (!isWorkoutStartedRef.current || isPausedRef.current) return;

    const now = Date.now();
    exerciseRemainingMsRef.current = getExerciseRemainingMs(now);
    totalElapsedMsRef.current = getTotalElapsedMs(now);
    exerciseRunningSinceRef.current = null;
    totalRunningSinceRef.current = null;
    isPausedRef.current = true;
    stopCardioTimer();

    setIsPaused(true);
    setCurrentTimer(Math.ceil(exerciseRemainingMsRef.current / 1000));
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio timer", error),
    );
  };

  const resumeWorkout = () => {
    if (!isWorkoutStartedRef.current || !isPausedRef.current) return;

    const now = Date.now();
    exerciseRunningSinceRef.current = exerciseCompletedRef.current ? null : now;
    totalRunningSinceRef.current = workoutCompletedRef.current ? null : now;
    isPausedRef.current = false;
    setIsPaused(false);
    startCardioTimer();
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio timer", error),
    );
  };

  const goToNextExercise = () => {
    if (
      !isWorkoutStartedRef.current ||
      !exerciseCompletedRef.current ||
      workoutCompletedRef.current ||
      currentExerciseIndexRef.current >= routine?.exercises?.length - 1
    ) {
      return;
    }

    const nextExerciseIndex = currentExerciseIndexRef.current + 1;
    const now = Date.now();
    const nextDurationMs = getExerciseDurationMs(nextExerciseIndex);

    currentExerciseIndexRef.current = nextExerciseIndex;
    exerciseRemainingMsRef.current = nextDurationMs;
    exerciseRunningSinceRef.current = now;
    exerciseCompletedRef.current = false;
    isPausedRef.current = false;
    alarmPendingRef.current = false;

    setCurrentExerciseIndex(nextExerciseIndex);
    setCurrentTimer(Math.ceil(nextDurationMs / 1000));
    setExerciseCompleted(false);
    setIsPaused(false);
    startCardioTimer();
    persistCardioTimer().catch((error) =>
      logger.error("Error persisting cardio timer", error),
    );
  };

  const saveCardioWorkoutHistory = async (
    caloriesBurned: number,
    isCompleted: boolean,
    durationSeconds: number,
  ) => {
    try {
      const currentDate = new Date();
      const day = currentDate.getDate();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();

      const workoutStartDate = workoutStartedAtRef.current
        ? new Date(workoutStartedAtRef.current)
        : currentDate;
      const hours = workoutStartDate.getHours().toString().padStart(2, "0");
      const minutes = workoutStartDate.getMinutes().toString().padStart(2, "0");
      const startTime = `${hours}:${minutes}`;

      const workoutHistory = {
        routineName: routine.name,
        type: "cardio",
        exercises: routine.exercises,
        date: { day, month, year },
        duration: durationSeconds,
        startTime: startTime,
        completed: isCompleted,
        caloriesBurned: Math.round(caloriesBurned),
      };

      // Use a cardio-specific key.
      const existingHistory = await AsyncStorage.getItem(
        STORAGE_KEYS.cardioWorkoutHistory,
      );
      let historyArray = existingHistory ? JSON.parse(existingHistory) : [];
      historyArray.push(workoutHistory);

      await AsyncStorage.setItem(
        STORAGE_KEYS.cardioWorkoutHistory,
        JSON.stringify(historyArray),
      );
    } catch (error) {
      logger.error("Failed to save cardio history:", error);
    }
  };

  const endWorkout = async () => {
    if (!isWorkoutStartedRef.current || isEndingWorkoutRef.current) return;

    isEndingWorkoutRef.current = true;

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      let totalCaloriesBurned = 0;
      const finalElapsedMs = getTotalElapsedMs();
      const finalDurationSeconds = Math.floor(finalElapsedMs / 1000);

      stopCardioTimer();
      totalElapsedMsRef.current = finalElapsedMs;
      totalRunningSinceRef.current = null;
      exerciseRunningSinceRef.current = null;

      if (routine?.exercises) {
        for (const exercise of routine.exercises) {
          const metValue = getIntensityMET(
            exercise.exerciseId,
            exercise.intensity || "medium",
          );
          const calories = calculateCalories(
            metValue,
            userWeight,
            exercise.duration,
          );
          totalCaloriesBurned += calories;
        }
      }

      await saveCardioWorkoutHistory(
        totalCaloriesBurned,
        workoutCompletedRef.current,
        finalDurationSeconds,
      );

      if (workoutCompletedRef.current) {
        try {
          await checkForNewMedals();
        } catch (error) {
          logger.error("Error checking medals:", error);
        }
      }

      timerSessionRevisionRef.current += 1;
      resetLocalCardioTimer();
      await clearPersistedCardioTimer().catch((error) =>
        logger.error("Error clearing cardio timer", error),
      );

      if (onWorkoutEnd) {
        onWorkoutEnd();
      }

      onClose();
    } catch (error) {
      logger.error("Error ending workout:", error);
    } finally {
      isEndingWorkoutRef.current = false;
    }
  };

  const cancelWorkout = async () => {
    if (isEndingWorkoutRef.current) return;

    isEndingWorkoutRef.current = true;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      timerSessionRevisionRef.current += 1;
      resetLocalCardioTimer();
      await clearPersistedCardioTimer().catch((error) =>
        logger.error("Error clearing cardio timer", error),
      );
    } finally {
      isEndingWorkoutRef.current = false;
    }
  };

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const getCircleProgress = () => {
    if (currentExercise) {
      const totalDuration = currentExercise.duration * 60;
      if (totalDuration <= 0) return 0;
      const progress = (totalDuration - currentTimer) / totalDuration;
      return Math.min(Math.max(progress, 0), 1);
    }
    return 0;
  };

  // Circular timer component.
  const CircularTimer = () => {
    const progress = getCircleProgress();
    // Invert the logic: bars are inactive instead of active.
    const inactiveBars = Math.floor(progress * MAX_PROGRESS_BARS);
    const activeBars = MAX_PROGRESS_BARS - inactiveBars;

    const renderProgressBars = () => {
      const bars = [];
      const radius = SEMICIRCLE_SIZE / 2 - 30;
      const centerX = SEMICIRCLE_SIZE / 2;
      const centerY = SEMICIRCLE_SIZE / 2;

      for (let i = 0; i < MAX_PROGRESS_BARS; i++) {
        const totalAngle = 240;
        const startAngle = 209;
        const angleInDegrees =
          startAngle - (i * totalAngle) / (MAX_PROGRESS_BARS - 1);
        const angle = angleInDegrees * (Math.PI / 180);

        const barX = centerX + radius * Math.cos(angle);
        const barY = centerY - radius * Math.sin(angle);

        // Invert the logic: the first bars are active, the last ones become inactive.
        const isActive = i < activeBars;

        bars.push(
          <View
            key={i}
            style={[
              styles.progressBar,
              {
                position: "absolute",
                left: barX - 4,
                top: barY + 19,
                backgroundColor: isActive ? "#0077FF" : colors.surfaceMuted,
                shadowColor: isActive ? "#0077FF" : "transparent",
                transform: [{ rotate: `${90 - angleInDegrees}deg` }],
              },
            ]}
          />,
        );
      }

      return bars;
    };

    return (
      <View style={styles.circularTimerContainer}>
        <View
          style={[
            styles.semicircleContainer,
            { width: SEMICIRCLE_SIZE, height: SEMICIRCLE_SIZE / 2 + 80 },
          ]}
        >
          {renderProgressBars()}

          {/* Contenido central */}
          <View style={styles.circularTimerContent}>
            <View style={styles.intensityBadge}>
              <Flash
                color={getIntensityColor(
                  currentExercise?.intensity || "medium",
                )}
                variant="Bold"
                size={14}
              />
              <Text
                style={[
                  styles.intensityText,
                  {
                    color: getIntensityColor(
                      currentExercise?.intensity || "medium",
                    ),
                  },
                ]}
              >
                {getIntensityLabel(currentExercise?.intensity || "medium")}
              </Text>
            </View>

            {exerciseCompleted ? (
              // Content when the exercise is complete.
              <View style={styles.completedContent}>
                <View style={styles.checkCircle}>
                  <FontAwesome5 name="check" size={40} color="white" />
                </View>
              </View>
            ) : (
              // Normal timer content
              <>
                <Text style={styles.circularTimer}>
                  {formatTime(currentTimer)}
                </Text>
                <Text style={styles.circularTimerLabel}>
                  {t("CardioDetail.remainingTime")}
                </Text>
              </>
            )}

            <Text style={styles.exerciseTitle}>
              {getTranslatedExerciseName(currentExercise?.exerciseId)}
            </Text>
            <Text style={styles.exerciseCounter}>
              {t("CardioDetail.exercices")} {currentExerciseIndex + 1}/
              {routine?.exercises?.length}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  // Render the main button.
  const renderWorkoutButton = () => {
    if (workoutCompleted) {
      return (
        <TouchableWithoutFeedback
          onPressIn={handlePressInEnd}
          onPressOut={handlePressOutEnd}
          onPress={endWorkout}
        >
          <Animated.View
            style={[
              styles.completedWorkoutButton,
              { transform: [{ scale: scaleAnimEnd }] },
            ]}
          >
            <Text style={[styles.startWorkoutText, { color: "black" }]}>
              {t("CardioDetail.completeButton")}
            </Text>
          </Animated.View>
        </TouchableWithoutFeedback>
      );
    }

    if (!isWorkoutStarted) {
      return (
        <TouchableWithoutFeedback
          onPressIn={handlePressInStart}
          onPressOut={handlePressOutStart}
          onPress={startWorkout}
        >
          <Animated.View
            style={[
              styles.startWorkoutButton,
              { transform: [{ scale: scaleAnimStart }] },
            ]}
          >
            <MaterialCommunityIcons
              name="play-circle"
              size={18}
              color="black"
            />
            <Text style={styles.startWorkoutText}>
              {t("CardioDetail.startButton")}
            </Text>
          </Animated.View>
        </TouchableWithoutFeedback>
      );
    }

    if (exerciseCompleted) {
      return (
        <View style={styles.workoutControlsContainer}>
          {!isLastExercise && (
            <TouchableWithoutFeedback
              onPressIn={handlePressInNext}
              onPressOut={handlePressOutNext}
              onPress={goToNextExercise}
            >
              <Animated.View
                style={[
                  styles.nextButton,
                  { transform: [{ scale: scaleAnimNext }] },
                ]}
              >
                <MaterialCommunityIcons
                  name="skip-next"
                  size={18}
                  color="black"
                />
                <Text style={[styles.startWorkoutText, { color: "black" }]}>
                  {t("CardioDetail.nextExercise")}
                </Text>
              </Animated.View>
            </TouchableWithoutFeedback>
          )}

          <TouchableWithoutFeedback
            onPressIn={handlePressInEnd}
            onPressOut={handlePressOutEnd}
            onPress={cancelWorkout}
          >
            <Animated.View
              style={[
                styles.endWorkoutButton,
                { transform: [{ scale: scaleAnimEnd }] },
              ]}
            >
              <Text style={[styles.startWorkoutText, { color: "white" }]}>
                {t("CardioDetail.endButton")}
              </Text>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      );
    }

    return (
      <View style={styles.workoutControlsContainer}>
        <View style={styles.timerContainer}>
          {isPaused ? (
            <TouchableOpacity
              style={styles.startWorkoutButton}
              onPress={resumeWorkout}
            >
              <MaterialCommunityIcons
                name="play-circle"
                size={18}
                color="black"
              />
              <Text style={styles.pauseText}>
                {t("RoutineDetailBottomSheet.resumeButton")}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.startWorkoutButton}
              onPress={pauseWorkout}
            >
              <MaterialCommunityIcons
                name="pause-circle"
                size={18}
                color="black"
              />
              <Text style={styles.pauseText}>
                {t("RoutineDetailBottomSheet.pauseButton")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableWithoutFeedback
          onPressIn={handlePressInEnd}
          onPressOut={handlePressOutEnd}
          onPress={cancelWorkout}
        >
          <Animated.View
            style={[
              styles.endWorkoutButton,
              { transform: [{ scale: scaleAnimEnd }] },
            ]}
          >
            <Text style={[styles.startWorkoutText, { color: "white" }]}>
              {t("CardioDetail.endButton")}
            </Text>
          </Animated.View>
        </TouchableWithoutFeedback>
      </View>
    );
  };

  return (
    <View style={styles.containerWrapper}>
      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          { paddingBottom: 100 + insets.bottom },
        ]}
      >
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={styles.routineTitle}>{routine?.name}</Text>
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Cronómetro circular */}
        {currentExercise && (
          <View style={styles.currentExerciseCard}>
            <CircularTimer />
          </View>
        )}

        {/* Estado del workout */}
        <View style={styles.workoutStatusContainer}>
          {exerciseCompleted && !workoutCompleted && (
            <View style={styles.checkContainer}>
              <Text style={styles.exerciseCompletedText}>
                {t("CardioDetail.exerciseDone")}
              </Text>
              <Text style={styles.nextExerciseText}>
                {t("CardioDetail.nextExercise")}
                {"    "}
                <FontAwesome6
                  name="arrow-right"
                  size={16}
                  color={colors.primary}
                />
                {"    "}
                {getTranslatedExerciseName(
                  routine?.exercises?.[currentExerciseIndex + 1]?.exerciseId,
                )}
              </Text>
            </View>
          )}
        </View>

        {/* Instrucciones del ejercicio actual */}
        {exerciseData && currentExercise && (
          <View style={styles.exerciseInstructionsContainer}>
            <View style={styles.iconInstructions}>
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.instructionsTitle}>
                {t("CardioDetail.instructionTitle")}
              </Text>
            </View>

            {/* Lista de instrucciones */}
            <View style={styles.instructionsList}>
              {exerciseData.instructions?.map((instruction, index) => (
                <View key={index} style={styles.instructionItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.instructionText}>
                    {instruction.replace(/^Step:\d+\s*/, "")}
                  </Text>
                </View>
              ))}
            </View>

            {/* GIF del ejercicio */}
            {exerciseData.gifUrl && (
              <View style={styles.gifContainer}>
                <Image
                  key={exerciseData.gifUrl}
                  source={{
                    uri: exerciseData.gifUrl,
                  }}
                  style={styles.exerciseGif}
                  resizeMode="cover"
                  onError={(e) =>
                    logger.error("Failed to load GIF:", e.nativeEvent.error)
                  }
                />
              </View>
            )}

            <View style={styles.exerciseInfoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>
                  {t("CardioDetail.objetiveMuscles")}
                </Text>
                <Text style={styles.infoValue}>
                  {exerciseData.primaryMuscles?.join(", ")}
                </Text>
              </View>
              {exerciseData.equipments &&
                exerciseData.equipments.length > 0 && (
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>
                      {t("CardioDetail.equipment")}
                    </Text>
                    <Text style={styles.infoValue}>
                      {exerciseData.equipments?.join(", ")}
                    </Text>
                  </View>
                )}
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>
                  {t("CardioDetail.intensity")}
                </Text>
                <View style={styles.intensityRow}>
                  <Flash
                    color={getIntensityColor(
                      currentExercise?.intensity || "medium",
                    )}
                    variant="Bold"
                    size={16}
                  />
                  <Text
                    style={[
                      styles.infoValue,
                      {
                        color: getIntensityColor(
                          currentExercise?.intensity || "medium",
                        ),
                      },
                    ]}
                  >
                    {getIntensityLabel(currentExercise?.intensity || "medium")}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </BottomSheetScrollView>

      {/* Botones fijos */}
      <LinearGradient
        colors={[
          colors.backgroundFade,
          withAlpha(colors.background, 0.5),
          colors.background,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.fixedButtonsContainer,
          { paddingBottom: 20 + insets.bottom },
        ]}
      >
        {renderWorkoutButton()}
      </LinearGradient>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    containerWrapper: {
      flex: 1,
      backgroundColor: c.background,
    },
    container: {
      padding: 16,
    },
    headerContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    routineTitle: {
      color: c.textPrimary,
      fontSize: 30,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    closeButton: {
      marginLeft: 10,
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      backgroundColor: c.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: c.shadow,
      elevation: 10,
    },
    workoutStatusContainer: {
      alignItems: "center",
      marginBottom: 20,
    },
    exerciseCounter: {
      backgroundColor: c.surface,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 2,
      paddingBottom: 4,
      color: c.textPrimary,
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
    },
    completedText: {
      color: "#fff",
      fontSize: 18,
      fontFamily: "Manrope-Bold",
      marginTop: 4,
    },
    exerciseCompletedText: {
      backgroundColor: "#22b05e",
      color: "#fff",
      fontSize: 14,
      fontFamily: "Manrope-SemiBold",
      marginTop: 4,
      textAlign: "center",
      includeFontPadding: false,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    nextExerciseText: {
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-SemiBold",
      marginTop: 4,
      textAlign: "center",
    },
    currentExerciseCard: {
      borderRadius: 15,
      paddingHorizontal: 20,
      marginBottom: 20,
      alignItems: "center",
    },
    circularTimerContainer: {
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 20,
    },
    semicircleContainer: {
      position: "relative",
      alignItems: "center",
      justifyContent: "flex-end",
      paddingBottom: 20,
    },
    progressBar: {
      width: 6,
      height: 22,
      borderRadius: 10,
      shadowOpacity: 0.8,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 0 },
      elevation: 5,
    },
    circularSvg: {
      position: "absolute",
    },
    circularTimerContent: {
      alignItems: "center",
      justifyContent: "center",
      position: "absolute",
    },
    circularTimer: {
      color: c.textPrimary,
      fontSize: 32,
      fontFamily: "Manrope-Bold",
      textAlign: "center",
    },
    circularTimerLabel: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      marginTop: 4,
      textAlign: "center",
    },
    exerciseTitle: {
      color: "#0077FF",
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      marginVertical: 6,
      textAlign: "center",
    },
    exerciseInstructionsContainer: {
      marginTop: 10,
    },
    iconInstructions: {
      flexDirection: "row",
      alignContent: "center",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
      paddingVertical: 10,
    },
    instructionsTitle: {
      color: c.textPrimary,
      fontSize: 18,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    gifContainer: {
      alignItems: "center",
      borderRadius: 12,
      padding: 16,
      marginBottom: 20,
    },
    exerciseGif: {
      width: 200,
      height: 200,
      borderRadius: 8,
    },
    instructionsList: {
      marginBottom: 20,
    },
    instructionItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 6,
    },
    stepNumber: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: c.surface,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
      marginTop: 2,
    },
    stepNumberText: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
    instructionText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      flex: 1,
      lineHeight: 20,
    },
    exerciseInfoGrid: {
      marginTop: 8,
    },
    infoItem: {
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: 8,
    },
    infoLabel: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 4,
      textTransform: "uppercase",
    },
    infoValue: {
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
    },
    fixedButtonsContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 16,
      paddingTop: 20,
    },
    startWorkoutButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "white",
      height: 50,
      elevation: 10,
      shadowColor: c.shadow,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 30,
      justifyContent: "center",
      alignSelf: "center",
      minWidth: "auto",
    },
    startWorkoutText: {
      fontSize: 16,
      fontFamily: "Manrope-Bold",
      marginLeft: 5,
      color: "black",
      includeFontPadding: false,
    },
    workoutControlsContainer: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    timerContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "white",
      borderRadius: 30,
      height: 50,
      overflow: "hidden",
    },
    restText: {
      fontSize: 14,
      fontFamily: "Manrope-Bold",
      paddingVertical: 10,
      paddingLeft: 30,
      color: "red",
    },
    pauseButton: {
      backgroundColor: "white",
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    pauseText: {
      color: "black",
      fontSize: 16,
      borderRadius: 30,
      paddingHorizontal: 10,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
    nextButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#fff",
      paddingVertical: 10,
      paddingHorizontal: 15,
      borderRadius: 30,
    },
    endWorkoutButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgb(231, 76, 60)",
      paddingVertical: 10,
      paddingHorizontal: 15,
      borderRadius: 30,
    },
    completedWorkoutButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#fff",
      paddingVertical: 15,
      borderRadius: 30,
    },
    checkContainer: {
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
    },
    completedContent: {
      alignItems: "center",
      justifyContent: "center",
    },
    checkCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: "#22b05e",
      justifyContent: "center",
      alignItems: "center",
      marginVertical: 10,
    },
    completedLabel: {
      color: "#22b05e",
      fontSize: 16,
      fontFamily: "Manrope-Bold",
      textAlign: "center",
    },
    intensityBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 4,
      gap: 6,
      marginTop: 8,
    },
    intensityText: {
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    intensityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
  });
