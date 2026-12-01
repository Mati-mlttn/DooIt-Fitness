import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import React from "react";
import { MinusCirlce } from "iconsax-react-native";
import { MAX_REPS, MIN_REPS } from "@/constants/RoutineLimits";
import type { ExerciseSetValueUpdate } from "@/constants/RoutineLimits";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

interface SetRowProps {
  exerciseId: string;
  set: { reps: number };
  index: number;
  updateExerciseSets: (
    exerciseId: string,
    setIndex: number,
    field: string,
    value: ExerciseSetValueUpdate,
  ) => void;
  removeSetFromExercise: (exerciseId: string, setIndex: number) => void;
  totalSets: number;
}

const SetRow = memo(function SetRow({
  exerciseId,
  set,
  index,
  updateExerciseSets,
  removeSetFromExercise,
  totalSets,
}: SetRowProps) {
  const repeatDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentReps = Math.min(
    MAX_REPS,
    Math.max(MIN_REPS, Number(set.reps) || MIN_REPS),
  );
  const [repsInput, setRepsInput] = useState(String(currentReps));
  const repsInputRef = useRef(String(currentReps));
  const isEditingRef = useRef(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  useEffect(() => {
    if (!isEditingRef.current) {
      const nextValue = String(currentReps);
      repsInputRef.current = nextValue;
      setRepsInput(nextValue);
    }
  }, [currentReps]);

  const displayedReps = Math.min(
    MAX_REPS,
    Math.max(MIN_REPS, Number(repsInput) || currentReps),
  );

  const adjustReps = useCallback(
    (change: number) => {
      const typedValue = Number(repsInputRef.current);
      const baseValue = Number.isFinite(typedValue)
        ? Math.min(MAX_REPS, Math.max(MIN_REPS, typedValue))
        : currentReps;
      const nextValue = Math.min(
        MAX_REPS,
        Math.max(MIN_REPS, baseValue + change),
      );

      const nextInput = String(nextValue);
      repsInputRef.current = nextInput;
      setRepsInput(nextInput);
      updateExerciseSets(exerciseId, index, "reps", nextValue);
    },
    [currentReps, exerciseId, index, updateExerciseSets],
  );

  // Memoized function to update reps.
  const incrementReps = useCallback(() => {
    adjustReps(1);
  }, [adjustReps]);

  const decrementReps = useCallback(() => {
    adjustReps(-1);
  }, [adjustReps]);

  const handleRepsChange = useCallback((value: string) => {
    const sanitizedValue = value.replace(/[^0-9]/g, "").slice(0, 2);
    repsInputRef.current = sanitizedValue;
    setRepsInput(sanitizedValue);
  }, []);

  const commitTypedReps = useCallback(() => {
    const typedValue = Number(repsInputRef.current);
    const nextValue =
      repsInputRef.current && Number.isFinite(typedValue)
        ? Math.min(MAX_REPS, Math.max(MIN_REPS, typedValue))
        : currentReps;

    const nextInput = String(nextValue);
    isEditingRef.current = false;
    repsInputRef.current = nextInput;
    setRepsInput(nextInput);
    updateExerciseSets(exerciseId, index, "reps", nextValue);
  }, [currentReps, exerciseId, index, updateExerciseSets]);

  const stopRepeating = useCallback(() => {
    if (repeatDelayRef.current) {
      clearTimeout(repeatDelayRef.current);
      repeatDelayRef.current = null;
    }
    if (repeatIntervalRef.current) {
      clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
  }, []);

  const startRepeating = useCallback(
    (action: () => void) => {
      stopRepeating();
      action();
      repeatDelayRef.current = setTimeout(() => {
        repeatIntervalRef.current = setInterval(action, 75);
      }, 300);
    },
    [stopRepeating],
  );

  useEffect(() => stopRepeating, [stopRepeating]);

  useEffect(() => {
    if (displayedReps <= MIN_REPS || displayedReps >= MAX_REPS) {
      stopRepeating();
    }
  }, [displayedReps, stopRepeating]);

  const handleRemoveSet = useCallback(() => {
    removeSetFromExercise(exerciseId, index);
  }, [removeSetFromExercise, exerciseId, index]);

  return (
    <View style={styles.setRow}>
      <TouchableOpacity
        style={styles.deleteSetButton}
        onPress={handleRemoveSet}
        disabled={totalSets <= 1}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <MinusCirlce
          color={totalSets > 1 ? "#E74C3C" : "#6c6c6c"}
          variant="Bold"
          size={16}
        />
      </TouchableOpacity>
      <Text style={styles.setText}>Set {index + 1}</Text>
      <View style={styles.repWeightContainer}>
        <View style={styles.inputGroup}>
          <Text style={styles.inputGroupLabel}>Reps</Text>
          <View style={styles.repsControl}>
            <Pressable
              style={({ pressed }) => [
                styles.repButton,
                pressed && styles.repButtonPressed,
              ]}
              onPressIn={() => startRepeating(decrementReps)}
              onPressOut={stopRepeating}
              disabled={displayedReps <= MIN_REPS}
              hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
            >
              <MaterialCommunityIcons
                name="minus"
                size={18}
                color={
                  displayedReps <= MIN_REPS ? "#6c6c6c" : colors.textSecondary
                }
              />
            </Pressable>
            <View style={styles.repsValueContainer}>
              <TextInput
                value={repsInput}
                onChangeText={handleRepsChange}
                onFocus={() => {
                  isEditingRef.current = true;
                  stopRepeating();
                }}
                onBlur={commitTypedReps}
                onSubmitEditing={commitTypedReps}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={2}
                selectTextOnFocus
                style={styles.repsValue}
                accessibilityLabel="Repeticiones"
                accessibilityValue={{
                  min: MIN_REPS,
                  max: MAX_REPS,
                  now: displayedReps,
                }}
              />
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.repButton,
                pressed && styles.repButtonPressed,
              ]}
              onPressIn={() => startRepeating(incrementReps)}
              onPressOut={stopRepeating}
              disabled={displayedReps >= MAX_REPS}
              hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
            >
              <MaterialCommunityIcons
                name="plus"
                size={18}
                color={
                  displayedReps >= MAX_REPS ? "#6c6c6c" : colors.textSecondary
                }
              />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    setRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    setText: {
      color: c.textPrimary,
      fontSize: 14,
      width: 50,
      fontFamily: "Manrope-Regular",
    },
    repWeightContainer: {
      flexDirection: "row",
      flex: 1,
      justifyContent: "flex-end",
    },
    inputGroup: {
      marginLeft: 16,
      alignItems: "center",
    },
    inputGroupLabel: {
      color: c.textSecondary,
      fontSize: 12,
      marginBottom: 4,
      fontFamily: "Manrope-Regular",
    },
    repsControl: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceMuted,
      borderRadius: 6,
      width: 100,
      height: 32,
      justifyContent: "space-between",
    },
    repsValueContainer: {
      width: 36,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    repButton: {
      height: "100%",
      width: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    repButtonPressed: {
      backgroundColor: c.border,
      borderRadius: 6,
    },
    repsValue: {
      color: c.textPrimary,
      fontSize: 14,
      textAlign: "center",
      fontWeight: "500",
      fontFamily: "Manrope-Medium",
      width: "100%",
      height: "100%",
      padding: 0,
    },
    deleteSetButton: {
      marginLeft: 10,
      padding: 5,
    },
  });

export default SetRow;
