import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  AppState,
  TouchableWithoutFeedback,
  Dimensions,
  TextInput,
} from "react-native";
import {
  MaterialCommunityIcons,
  Ionicons,
  Entypo,
  FontAwesome6,
} from "@expo/vector-icons";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import ExerciseImage from "@/components/ExerciseImage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMedals } from "../hooks/useMedals";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import RestTimer from "@/components/RestTimer";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePreferences } from "@/components/MeasureSystem";
import {
  TutorialPanel,
  TutorialPanelHandle,
  TUTORIAL_PANEL_WIDTH,
  TUTORIAL_PANEL_PADDING,
} from "@/components/TutorialPanel";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import { logger } from "@/utils/logger";

// Get screen dimensions and responsive constants
const { width } = Dimensions.get("window");
// Responsive constants
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

// Dynamic sizing function
const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const WORKOUT_TIMER_STORAGE_KEY = STORAGE_KEYS.activeStrengthWorkoutTimer;
const LEGACY_TIMER_STORAGE_KEYS = [
  STORAGE_KEYS.workoutStarted,
  STORAGE_KEYS.workoutStartTime,
  STORAGE_KEYS.workoutIsPaused,
];

type StoredWorkoutTimer = {
  version?: number;
  routineId: string;
  status: "running" | "paused";
  elapsedMs: number;
  runningSince: number | null;
  workoutStartedAt: number;
  updatedAt?: number;
};

type RoutineSet = {
  reps: number;
};

type RoutineExercise = {
  id: string;
  name: string;
  primaryMuscles?: string[];
  sets: RoutineSet[];
  restTime?: number;
};

type Routine = {
  id: string;
  name: string;
  exercises: RoutineExercise[];
};

type RoutineDetailBottomSheetProps = {
  routine: Routine;
  onClose: () => void;
  onWorkoutEnd?: () => void;
};

// Ancho usable dentro de la tarjeta flotante: ancho de la tarjeta menos su
// padding horizontal (ambos lados).
const TUTORIAL_IMAGE_SIZE = TUTORIAL_PANEL_WIDTH - TUTORIAL_PANEL_PADDING * 2;
const TUTORIAL_IMAGE_INTERVAL_MS = 1000;

function ExerciseTutorialContent({ exercise }: { exercise: RoutineExercise }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [imageIndex, setImageIndex] = useState(0);

  // Hard switch between the two images, no animation.
  useEffect(() => {
    const interval = setInterval(
      () => setImageIndex((prev) => (prev + 1) % 2),
      TUTORIAL_IMAGE_INTERVAL_MS,
    );
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <Text style={[styles.tutorialTitle, { color: colors.textPrimary }]}>
        {exercise.name}
      </Text>
      <View style={styles.tutorialImageBox}>
        <ExerciseImage
          exerciseId={exercise.id}
          imageIndex={imageIndex}
          style={styles.tutorialImage}
        />
      </View>
    </>
  );
}

export default function RoutineDetailBottomSheet({
  routine,
  onClose,
  onWorkoutEnd,
}: RoutineDetailBottomSheetProps) {
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>(
    {},
  );
  const [completedExercises, setCompletedExercises] = useState<
    Record<string, boolean>
  >({});
  const [setWeights, setSetWeights] = useState<Record<string, string>>({});

  const [isWorkoutStarted, setIsWorkoutStarted] = useState(false);
  const [timer, setTimer] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { checkForNewMedals } = useMedals();

  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tutorial = useRef<TutorialPanelHandle>(null);
  const { measurementSystem } = usePreferences();
  const weightUnit = measurementSystem === "imperial" ? "lb" : "kg";

  const timerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedBeforeRunRef = useRef(0);
  const runningSinceRef = useRef<number | null>(null);
  const workoutStartedAtRef = useRef<number | null>(null);
  const activeRoutineIdRef = useRef<string | null>(null);
  const isWorkoutStartedRef = useRef(false);
  const isPausedRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const timerSessionRevisionRef = useRef(0);
  const persistenceQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const isEndingWorkoutRef = useRef(false);

  const scaleAnimStart = useRef(new Animated.Value(1)).current;
  const scaleAnimEnd = useRef(new Animated.Value(1)).current;

  const checkAllSetsCompleted = (exerciseId: string, setsCount: number) => {
    for (let i = 0; i < setsCount; i++) {
      if (!completedSets[`${exerciseId}-${i}`]) {
        return false;
      }
    }
    return true;
  };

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

  const getElapsedMilliseconds = () => {
    const runningElapsed =
      runningSinceRef.current === null
        ? 0
        : Math.max(0, Date.now() - runningSinceRef.current);

    return Math.max(0, elapsedBeforeRunRef.current + runningElapsed);
  };

  const syncTimerDisplay = () => {
    const elapsedSeconds = Math.floor(getElapsedMilliseconds() / 1000);
    setTimer((currentTimer) =>
      currentTimer === elapsedSeconds ? currentTimer : elapsedSeconds,
    );
    return elapsedSeconds;
  };

  const stopWorkoutTimer = () => {
    if (timerTimeoutRef.current) {
      clearTimeout(timerTimeoutRef.current);
      timerTimeoutRef.current = null;
    }
  };

  // Each tick aligns to the next real second. If the JS thread falls behind,
  // the value is recomputed from Date.now() and never accumulates drift.
  const startWorkoutTimer = () => {
    stopWorkoutTimer();

    const tick = () => {
      if (
        !isWorkoutStartedRef.current ||
        isPausedRef.current ||
        runningSinceRef.current === null
      ) {
        return;
      }

      const elapsedMilliseconds = getElapsedMilliseconds();
      const elapsedSeconds = Math.floor(elapsedMilliseconds / 1000);
      setTimer((currentTimer) =>
        currentTimer === elapsedSeconds ? currentTimer : elapsedSeconds,
      );

      const millisecondsUntilNextSecond = 1000 - (elapsedMilliseconds % 1000);
      timerTimeoutRef.current = setTimeout(
        tick,
        Math.max(50, millisecondsUntilNextSecond),
      );
    };

    tick();
  };

  const queueStorageOperation = (operation: () => Promise<unknown>) => {
    persistenceQueueRef.current = persistenceQueueRef.current
      .catch(() => undefined)
      .then(operation);

    return persistenceQueueRef.current;
  };

  const persistWorkoutTimer = () => {
    if (!isWorkoutStartedRef.current || !activeRoutineIdRef.current) {
      return Promise.resolve();
    }

    const snapshot: StoredWorkoutTimer = {
      version: 1,
      routineId: activeRoutineIdRef.current,
      status: isPausedRef.current ? "paused" : "running",
      elapsedMs: elapsedBeforeRunRef.current,
      runningSince: runningSinceRef.current,
      workoutStartedAt:
        workoutStartedAtRef.current ?? Date.now() - getElapsedMilliseconds(),
      updatedAt: Date.now(),
    };

    return queueStorageOperation(async () => {
      await AsyncStorage.setItem(
        WORKOUT_TIMER_STORAGE_KEY,
        JSON.stringify(snapshot),
      );
      await AsyncStorage.multiRemove(LEGACY_TIMER_STORAGE_KEYS);
    });
  };

  const clearPersistedWorkoutTimer = () =>
    queueStorageOperation(() =>
      AsyncStorage.multiRemove([
        WORKOUT_TIMER_STORAGE_KEY,
        ...LEGACY_TIMER_STORAGE_KEYS,
      ]),
    );

  const resetLocalTimer = () => {
    stopWorkoutTimer();
    elapsedBeforeRunRef.current = 0;
    runningSinceRef.current = null;
    workoutStartedAtRef.current = null;
    activeRoutineIdRef.current = null;
    isWorkoutStartedRef.current = false;
    isPausedRef.current = false;
    setIsWorkoutStarted(false);
    setIsPaused(false);
    setTimer(0);
  };

  useEffect(() => {
    const routineId = routine?.id === undefined ? null : String(routine.id);
    const restoreRevision = ++timerSessionRevisionRef.current;
    let isEffectActive = true;

    resetLocalTimer();
    setSetWeights({});

    const applyRestoredTimer = (storedTimer: StoredWorkoutTimer) => {
      const now = Date.now();
      const elapsedMs = Math.max(0, Number(storedTimer.elapsedMs) || 0);
      const workoutStartedAt = Number(storedTimer.workoutStartedAt);
      const isStoredPaused = storedTimer.status === "paused";
      const storedRunningSince = Number(storedTimer.runningSince);

      elapsedBeforeRunRef.current = elapsedMs;
      runningSinceRef.current = isStoredPaused
        ? null
        : Number.isFinite(storedRunningSince)
          ? Math.min(storedRunningSince, now)
          : now;
      workoutStartedAtRef.current = Number.isFinite(workoutStartedAt)
        ? Math.min(workoutStartedAt, now)
        : now - elapsedMs;
      activeRoutineIdRef.current = routineId;
      isWorkoutStartedRef.current = true;
      isPausedRef.current = isStoredPaused;

      setIsWorkoutStarted(true);
      setIsPaused(isStoredPaused);
      syncTimerDisplay();

      if (!isStoredPaused) {
        startWorkoutTimer();
      }
    };

    const restoreWorkoutState = async () => {
      if (!routineId) return;

      try {
        const storedTimerJson = await AsyncStorage.getItem(
          WORKOUT_TIMER_STORAGE_KEY,
        );

        if (
          !isEffectActive ||
          restoreRevision !== timerSessionRevisionRef.current
        ) {
          return;
        }

        if (storedTimerJson) {
          const storedTimer = JSON.parse(storedTimerJson) as StoredWorkoutTimer;
          if (String(storedTimer.routineId) === routineId) {
            applyRestoredTimer(storedTimer);
          }
          return;
        }

        // One-time migration from the previous format so an active session is
        // not lost when updating the app.
        const legacyEntries = await AsyncStorage.multiGet(
          LEGACY_TIMER_STORAGE_KEYS,
        );
        const legacyValues = Object.fromEntries(legacyEntries);
        const legacyStartTime = Number(
          legacyValues[STORAGE_KEYS.workoutStartTime],
        );

        if (
          !isEffectActive ||
          restoreRevision !== timerSessionRevisionRef.current ||
          legacyValues[STORAGE_KEYS.workoutStarted] !== "true" ||
          !Number.isFinite(legacyStartTime)
        ) {
          return;
        }

        const legacyIsPaused =
          legacyValues[STORAGE_KEYS.workoutIsPaused] === "true";
        const migratedTimer: StoredWorkoutTimer = {
          routineId,
          status: legacyIsPaused ? "paused" : "running",
          elapsedMs: legacyIsPaused
            ? Math.max(0, Date.now() - legacyStartTime)
            : 0,
          runningSince: legacyIsPaused ? null : legacyStartTime,
          workoutStartedAt: legacyStartTime,
        };

        applyRestoredTimer(migratedTimer);
        await persistWorkoutTimer();
      } catch (error) {
        logger.error("Error restoring workout timer", error);
      }
    };

    restoreWorkoutState();

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      const wasActive = appStateRef.current === "active";
      appStateRef.current = nextAppState;

      if (wasActive && nextAppState !== "active") {
        if (isWorkoutStartedRef.current) {
          syncTimerDisplay();
          persistWorkoutTimer().catch((error) =>
            logger.error("Error persisting workout timer", error),
          );
        }
        stopWorkoutTimer();
      } else if (
        nextAppState === "active" &&
        isWorkoutStartedRef.current &&
        !isPausedRef.current
      ) {
        syncTimerDisplay();
        startWorkoutTimer();
      }
    });

    return () => {
      isEffectActive = false;
      timerSessionRevisionRef.current += 1;
      if (isWorkoutStartedRef.current) {
        persistWorkoutTimer().catch((error) =>
          logger.error("Error persisting workout timer", error),
        );
      }
      stopWorkoutTimer();
      subscription.remove();
    };
    // Timer helpers are stable for this session; re-subscribing would reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routine?.id]);

  const saveWorkoutHistory = async (durationSeconds: number) => {
    try {
      const currentDate = new Date();
      const day = currentDate.getDate();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();

      const completedExercises = routine.exercises
        .map((exercise) => {
          const completedSetsForExercise = exercise.sets
            .map((set, index) => ({ set, index }))
            .filter(({ index }) => completedSets[`${exercise.id}-${index}`]);

          if (completedSetsForExercise.length === 0) return null;

          return {
            name: exercise.name,
            primaryMuscles: exercise.primaryMuscles,
            sets: completedSetsForExercise.map(({ set, index }) => {
              const enteredWeight = Number.parseFloat(
                (setWeights[`${exercise.id}-${index}`] || "").replace(",", "."),
              );
              const weightKg =
                measurementSystem === "imperial"
                  ? enteredWeight / 2.20462
                  : enteredWeight;

              return {
                reps: set.reps,
                ...(Number.isFinite(weightKg) && weightKg > 0
                  ? { weight: Math.round(weightKg * 100) / 100 }
                  : {}),
              };
            }),
          };
        })
        .filter((exercise) => exercise !== null);

      if (completedExercises.length === 0) return;

      // Keep the real workout start time.
      const workoutStartDate = workoutStartedAtRef.current
        ? new Date(workoutStartedAtRef.current)
        : currentDate;
      const hours = workoutStartDate.getHours().toString().padStart(2, "0");
      const minutes = workoutStartDate.getMinutes().toString().padStart(2, "0");
      const startTime = `${hours}:${minutes}`;

      // Crear el objeto de historial
      const workoutHistory = {
        routineId: routine.id,
        routineName: routine.name,
        exercises: completedExercises,
        date: { day, month, year },
        duration: durationSeconds,
        startTime: startTime,
      };

      const existingHistory = await AsyncStorage.getItem(
        STORAGE_KEYS.workoutHistory,
      );
      let historyArray = [];

      if (existingHistory) {
        historyArray = JSON.parse(existingHistory);
      }

      // Append the new record to history
      historyArray.push(workoutHistory);

      await AsyncStorage.setItem(
        STORAGE_KEYS.workoutHistory,
        JSON.stringify(historyArray),
      );
    } catch (error) {
      logger.error("Failed to save history:", error);
    }
  };

  const handleSetCompletion = (exerciseId: string, setIndex: number) => {
    setCompletedSets((prev) => {
      const newCompletedSets = {
        ...prev,
        [`${exerciseId}-${setIndex}`]: !prev[`${exerciseId}-${setIndex}`],
      };

      const exercise = routine.exercises.find((ex) => ex.id === exerciseId);
      if (exercise && checkAllSetsCompleted(exerciseId, exercise.sets.length)) {
        setCompletedExercises((prev) => ({
          ...prev,
          [exerciseId]: true,
        }));
      } else {
        setCompletedExercises((prev) => ({
          ...prev,
          [exerciseId]: false,
        }));
      }

      return newCompletedSets;
    });
  };

  const handleSetWeightChange = (
    exerciseId: string,
    setIndex: number,
    value: string,
  ) => {
    const normalizedValue = value.replace(",", ".").replace(/[^0-9.]/g, "");
    const [wholePart = "", ...decimalParts] = normalizedValue.split(".");
    const decimalPart = decimalParts.join("").slice(0, 1);
    const limitedWholePart = wholePart.slice(0, 3);
    const sanitizedValue = normalizedValue.includes(".")
      ? `${limitedWholePart}.${decimalPart}`
      : limitedWholePart;

    setSetWeights((currentWeights) => ({
      ...currentWeights,
      [`${exerciseId}-${setIndex}`]: sanitizedValue,
    }));
  };

  // Complete all sets of an exercise.
  const completeAllSets = (exercise: RoutineExercise) => {
    const newCompletedSets = { ...completedSets };
    exercise.sets.forEach((set, index) => {
      newCompletedSets[`${exercise.id}-${index}`] = true;
    });
    setCompletedSets(newCompletedSets);

    // Mark the exercise as fully complete
    setCompletedExercises((prev) => ({
      ...prev,
      [exercise.id]: true,
    }));
  };

  const startWorkout = () => {
    if (isWorkoutStartedRef.current || !routine?.id) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const now = Date.now();
    timerSessionRevisionRef.current += 1;
    elapsedBeforeRunRef.current = 0;
    runningSinceRef.current = now;
    workoutStartedAtRef.current = now;
    activeRoutineIdRef.current = String(routine.id);
    isWorkoutStartedRef.current = true;
    isPausedRef.current = false;
    setIsWorkoutStarted(true);
    setIsPaused(false);
    setTimer(0);

    startWorkoutTimer();
    persistWorkoutTimer().catch((error) =>
      logger.error("Error persisting workout timer", error),
    );
  };

  const pauseWorkout = () => {
    if (!isWorkoutStartedRef.current || isPausedRef.current) return;

    elapsedBeforeRunRef.current = getElapsedMilliseconds();
    runningSinceRef.current = null;
    isPausedRef.current = true;
    stopWorkoutTimer();
    setTimer(Math.floor(elapsedBeforeRunRef.current / 1000));
    setIsPaused(true);
    persistWorkoutTimer().catch((error) =>
      logger.error("Error persisting workout timer", error),
    );
  };

  const resumeWorkout = () => {
    if (!isWorkoutStartedRef.current || !isPausedRef.current) return;

    runningSinceRef.current = Date.now();
    isPausedRef.current = false;
    setIsPaused(false);
    startWorkoutTimer();
    persistWorkoutTimer().catch((error) =>
      logger.error("Error persisting workout timer", error),
    );
  };

  const endWorkout = async () => {
    if (!isWorkoutStartedRef.current || isEndingWorkoutRef.current) return;

    isEndingWorkoutRef.current = true;

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const hasCompletedSets = Object.values(completedSets).some(Boolean);
      const finalElapsedMilliseconds = getElapsedMilliseconds();
      const finalDurationSeconds = Math.floor(finalElapsedMilliseconds / 1000);

      // Freeze the clock at the exact moment Finish is pressed.
      elapsedBeforeRunRef.current = finalElapsedMilliseconds;
      runningSinceRef.current = null;
      isPausedRef.current = true;
      stopWorkoutTimer();
      setTimer(finalDurationSeconds);

      await saveWorkoutHistory(finalDurationSeconds);

      if (hasCompletedSets) {
        try {
          await checkForNewMedals();
        } catch (error) {
          logger.error("Error checking medals:", error);
        }
      }

      setCompletedSets({});
      setCompletedExercises({});
      setSetWeights({});

      timerSessionRevisionRef.current += 1;
      stopWorkoutTimer();
      elapsedBeforeRunRef.current = 0;
      runningSinceRef.current = null;
      workoutStartedAtRef.current = null;
      activeRoutineIdRef.current = null;
      isWorkoutStartedRef.current = false;
      isPausedRef.current = false;
      setIsWorkoutStarted(false);
      setTimer(0);
      setIsPaused(false);
      await clearPersistedWorkoutTimer().catch((error) =>
        logger.error("Error clearing workout timer", error),
      );

      if (onWorkoutEnd && hasCompletedSets) {
        onWorkoutEnd();
      }
    } catch (error) {
      logger.error("Failed to finish workout:", error);

      if (isWorkoutStartedRef.current) {
        runningSinceRef.current = Date.now();
        isPausedRef.current = false;
        setIsPaused(false);
        startWorkoutTimer();
        persistWorkoutTimer().catch((persistError) =>
          logger.error("Error restoring workout timer", persistError),
        );
      }
    } finally {
      isEndingWorkoutRef.current = false;
    }
  };

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = Math.floor(totalSeconds % 60);

    if (hours > 0) {
      return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    } else {
      return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
  };

  // Render the workout button.
  const renderWorkoutButton = () => {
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
              {t("RoutineDetailBottomSheet.startButton")}
            </Text>
          </Animated.View>
        </TouchableWithoutFeedback>
      );
    }

    return (
      <View style={styles.workoutControlsContainer}>
        <View style={styles.timerContainer}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.timerText]} numberOfLines={1}>
              {formatTime(timer)}
            </Text>
          </View>

          {isPaused ? (
            <TouchableOpacity
              style={styles.pauseButton}
              onPress={resumeWorkout}
            >
              <Text style={[styles.pauseText, { backgroundColor: "#26A65B" }]}>
                {t("RoutineDetailBottomSheet.resumeButton")}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.pauseButton} onPress={pauseWorkout}>
              <Text style={styles.pauseText}>
                {t("RoutineDetailBottomSheet.pauseButton")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableWithoutFeedback
          onPressIn={handlePressInEnd}
          onPressOut={handlePressOutEnd}
          onPress={endWorkout}
        >
          <Animated.View
            style={[
              styles.endWorkoutButton,
              { transform: [{ scale: scaleAnimEnd }] },
            ]}
          >
            <MaterialCommunityIcons
              name="stop-circle"
              size={18}
              color="white"
            />
            <Text style={[styles.startWorkoutText, { color: "white" }]}>
              {t("RoutineDetailBottomSheet.endButton")}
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
        {/* Contenedor para el título y el ícono de cierre */}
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

        <View style={styles.reminderContainer}>
          <View style={styles.reminderIconContainer}>
            <FontAwesome6
              name="bottle-water"
              size={20}
              color={colors.textSecondary}
            />
          </View>
          <Text style={styles.reminderText}>
            {t("RoutineDetailBottomSheet.reminderMessage")}
          </Text>
        </View>

        {routine?.exercises.map((exercise) => {
          const isExerciseCompleted = completedExercises[exercise.id];

          return (
            <View key={exercise.id}>
              {/* Overlay para ejercicios completados */}
              {isExerciseCompleted && <View style={styles.completedOverlay} />}

              <View
                style={[
                  styles.exerciseCard,
                  isExerciseCompleted && styles.completedExerciseCard,
                ]}
                pointerEvents={isExerciseCompleted ? "none" : "auto"}
              >
                <View style={styles.exerciseHeader}>
                  <Text
                    style={[
                      styles.exerciseName,
                      isExerciseCompleted && styles.completedExerciseText,
                    ]}
                  >
                    {exercise.name}
                  </Text>
                  <Text style={styles.optionalWeightHint}>
                    {t("RoutineDetailBottomSheet.weightLabel")} ({weightUnit})
                  </Text>
                </View>

                <View style={styles.setsContainer}>
                  {exercise.sets.map((set, index) => {
                    const isCompleted =
                      completedSets[`${exercise.id}-${index}`];
                    return (
                      <View key={index} style={styles.setRow}>
                        <View
                          style={[
                            styles.setNumberContainer,
                            isExerciseCompleted &&
                              styles.completedSetNumberContainer,
                          ]}
                        >
                          <Text
                            style={[
                              styles.setNumber,
                              isExerciseCompleted && styles.completedSetNumber,
                            ]}
                          >
                            {index + 1}
                          </Text>
                        </View>

                        <View style={styles.setContainer}>
                          <Text
                            style={[
                              styles.setText,
                              isExerciseCompleted && styles.completedText,
                            ]}
                          >
                            {t("RoutineDetailBottomSheet.setLabel")}
                          </Text>
                        </View>

                        <View style={styles.weightContainer}>
                          <TextInput
                            value={setWeights[`${exercise.id}-${index}`] || ""}
                            onChangeText={(value) =>
                              handleSetWeightChange(exercise.id, index, value)
                            }
                            placeholder="—"
                            placeholderTextColor="#6f6f72"
                            keyboardType="decimal-pad"
                            inputMode="decimal"
                            maxLength={5}
                            selectTextOnFocus
                            style={styles.weightInput}
                            accessibilityLabel={t(
                              "RoutineDetailBottomSheet.weightLabel",
                            )}
                          />
                          <Text
                            style={[
                              styles.weightUnit,
                              isExerciseCompleted && styles.completedText,
                            ]}
                          >
                            {weightUnit}
                          </Text>
                        </View>

                        <View style={styles.repsContainer}>
                          <Text
                            style={[
                              styles.repsNumber,
                              isExerciseCompleted && styles.completedText,
                            ]}
                          >
                            {set.reps}
                          </Text>
                          <Text
                            style={[
                              styles.repsText,
                              isExerciseCompleted && styles.completedText,
                            ]}
                          >
                            {" "}
                            {t("RoutineDetailBottomSheet.repsLabel")}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={
                            isCompleted
                              ? styles.completedContainer
                              : styles.uncompletedContainer
                          }
                          onPress={() =>
                            handleSetCompletion(exercise.id, index)
                          }
                        >
                          <FontAwesome6
                            name={isCompleted ? "check" : "check"}
                            size={12}
                            color={
                              isCompleted ? "#ffffff" : colors.textSecondary
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}

                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={[
                        styles.infoIcon,
                        isExerciseCompleted && styles.disabledAction,
                      ]}
                      onPress={() => tutorial.current?.toggle(exercise)}
                      disabled={isExerciseCompleted}
                    >
                      <Entypo
                        name="graduation-cap"
                        size={15}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.actionButton,
                        isExerciseCompleted && styles.disabledAction,
                      ]}
                      onPress={() => completeAllSets(exercise)}
                      disabled={isExerciseCompleted}
                    >
                      <Text
                        style={[
                          styles.actionButtonText,
                          isExerciseCompleted && styles.disabledActionText,
                        ]}
                      >
                        {t("RoutineDetailBottomSheet.completedButton")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
              {!isExerciseCompleted && exercise.restTime && (
                <RestTimer initialRestTimeMinutes={exercise.restTime} />
              )}
            </View>
          );
        })}
      </BottomSheetScrollView>

      {/* Botones fijos en la parte inferior */}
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
      <TutorialPanel
        ref={tutorial}
        renderContent={(payload) => (
          <ExerciseTutorialContent exercise={payload as RoutineExercise} />
        )}
      />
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
      marginBottom: 16,
    },
    TutorialHeaderContainer: {
      width: "100%",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    routineTitle: {
      color: c.textPrimary,
      fontSize: 30,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    closeButton: {
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      shadowColor: c.shadow,
      elevation: 10,
    },
    reminderContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 20,
    },
    reminderIconContainer: {
      width: 28,
      alignItems: "center",
      marginRight: 6,
    },
    reminderText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      flex: 1,
    },
    exerciseCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      marginBottom: 8,
    },
    exerciseHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    exerciseName: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    optionalWeightHint: {
      color: c.textTertiary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      marginLeft: 10,
    },
    setsContainer: {
      marginTop: 8,
    },
    setRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 10,
    },
    setNumberContainer: {
      width: 23,
      height: 23,
      borderRadius: 12,
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
    },
    setNumber: {
      color: c.textSecondary,
      fontFamily: "Manrope-Bold",
      fontSize: 12,
      includeFontPadding: false,
    },
    multiplySymbol: {
      fontSize: 14,
      marginHorizontal: 90,
      alignSelf: "center",
      color: c.textSecondary,
      fontFamily: "Manrope-Bold",
    },
    setContainer: {
      flex: 1,
    },
    setText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
    },
    repsContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      marginRight: 10,
    },
    repsText: {
      fontFamily: "Manrope-Regular",
      lineHeight: 18,
      color: c.textSecondary,
      fontSize: 14,
    },
    repsNumber: {
      fontSize: 16,
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    weightContainer: {
      width: 74,
      height: 32,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceMuted,
      borderRadius: 8,
      marginRight: 10,
    },
    weightInput: {
      minWidth: 38,
      height: "100%",
      padding: 0,
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-Medium",
      textAlign: "right",
    },
    weightUnit: {
      color: c.textTertiary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      marginLeft: 3,
    },
    uncompletedContainer: {
      width: 40,
      height: 25,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 18,
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: c.shadow,
      elevation: 3,
    },
    completedContainer: {
      width: 40,
      height: 25,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 18,
      backgroundColor: "#22b05e",
    },
    actionsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    actionButton: {
      backgroundColor: c.surfaceMuted,
      shadowColor: c.shadow,
      elevation: 2,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 30,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    infoIcon: {
      backgroundColor: c.surfaceMuted,
      shadowColor: c.shadow,
      elevation: 2,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 30,
      paddingHorizontal: 9,
      paddingVertical: 8,
    },
    actionButtonText: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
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
    timerText: {
      fontSize: 14,
      fontFamily: "Manrope-Bold",
      paddingVertical: 10,
      paddingLeft: 20,
      color: "black",
    },
    pauseButton: {
      backgroundColor: "white",
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    pauseText: {
      color: "white",
      fontSize: 14,
      backgroundColor: "black",
      borderRadius: 30,
      paddingHorizontal: 10,
      paddingVertical: 5,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
    },
    endWorkoutButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgb(231, 76, 60)",
      paddingVertical: 10,
      paddingHorizontal: 15,
      borderRadius: 30,
    },
    modalOverlay: {
      flex: 1,
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.1)",
      justifyContent: "flex-end",
    },
    modalContainer: {
      width: "100%",
      backgroundColor: "#282828",
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      overflow: "hidden",
      borderTopWidth: 0.6,
      borderTopColor: "#303030",
      paddingLeft: 16,
      paddingRight: 16,
    },
    modalTopSection: {
      backgroundColor: "#282828",
      paddingVertical: 20,
      alignItems: "center",
    },
    modalBottomSection: {
      backgroundColor: "#282828",
      paddingVertical: 20,
      alignItems: "center",
      paddingBottom: 50,
    },
    imageContainer: {
      width: 250,
      height: 250,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 15,
    },
    modalImage: {
      width: 250,
      height: 250,
      borderRadius: 10,
    },
    modalCloseButton: {
      width: "100%",
      backgroundColor: "white",
      paddingHorizontal: 30,
      paddingVertical: 15,
      borderRadius: 50,
      alignItems: "center",
    },
    modalCloseButtonText: {
      color: "black",
      fontSize: 16,
      fontFamily: "Manrope-Bold",
    },
    modalExerciseName: {
      flex: 1,
      flexShrink: 1,
      color: "white",
      fontSize: 20,
      fontFamily: "Manrope-SemiBold",
      marginRight: 12,
    },
    completedOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 8,
      borderRadius: 18,
      zIndex: 10,
      borderWidth: 1,
      borderColor: "rgba(34, 176, 93, 0.43)",
    },
    completedExerciseCard: {
      opacity: 0.7,
    },
    completedExerciseText: {
      color: "#666",
    },
    completedSetNumberContainer: {
      backgroundColor: c.surfaceMuted,
    },
    completedSetNumber: {
      color: "#666",
    },
    completedText: {
      color: "#666",
    },
    disabledAction: {
      opacity: 0.5,
    },
    disabledActionText: {
      color: "#666",
    },
    tutorialTitle: {
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      marginBottom: 12,
    },
    tutorialImageBox: {
      width: TUTORIAL_IMAGE_SIZE,
      height: TUTORIAL_IMAGE_SIZE,
      alignSelf: "center",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      overflow: "hidden",
    },
    tutorialImage: {
      width: TUTORIAL_IMAGE_SIZE,
      height: TUTORIAL_IMAGE_SIZE,
    },
  });
