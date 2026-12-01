import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Pressable,
} from "react-native";
import { memo, useCallback, useRef } from "react";
import SetRow from "@/components/SetRow";
import { useTranslation } from "react-i18next";
import React from "react";
import { AddCircle, Trash } from "iconsax-react-native";
import { MAX_SETS_PER_EXERCISE } from "@/constants/RoutineLimits";
import type { ExerciseSetValueUpdate } from "@/constants/RoutineLimits";
import { useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import type { RoutineExercise } from "@/types/workout";

interface ExerciseItemProps {
  exercise: RoutineExercise;
  removeExerciseFromRoutine: (exerciseId: string) => void;
  updateExerciseSets: (
    exerciseId: string,
    setIndex: number,
    field: string,
    value: ExerciseSetValueUpdate,
  ) => void;
  removeSetFromExercise: (exerciseId: string, setIndex: number) => void;
  addSetToExercise: (exerciseId: string) => void;
  updateExerciseRestTime: (
    exerciseId: string,
    restTimeInMinutes: number,
  ) => void;
}

const REST_TIME_OPTIONS = [1, 2, 3];

const ExerciseItem = memo(function ExerciseItem({
  exercise,
  removeExerciseFromRoutine,
  updateExerciseSets,
  removeSetFromExercise,
  addSetToExercise,
  updateExerciseRestTime,
}: ExerciseItemProps) {
  // Ref for the add-set button animation.
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handleRemoveExercise = useCallback(() => {
    removeExerciseFromRoutine(exercise.id);
  }, [removeExerciseFromRoutine, exercise.id]);

  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const hasReachedMaxSets = exercise.sets.length >= MAX_SETS_PER_EXERCISE;

  const handleAddSet = useCallback(() => {
    if (!hasReachedMaxSets) {
      addSetToExercise(exercise.id);
    }
  }, [addSetToExercise, exercise.id, hasReachedMaxSets]);

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
      speed: 50,
    }).start();
  }, [scaleAnim]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
    }).start();
    handleAddSet();
  }, [scaleAnim, handleAddSet]);

  return (
    <View style={styles.exerciseItem}>
      <View style={styles.exerciseHeaderRow}>
        <Text style={styles.exerciseItemTitle}>{exercise.name}</Text>
        <TouchableOpacity
          style={styles.deleteExerciseButton}
          onPress={handleRemoveExercise}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Trash color="#E74C3C" variant="Bold" size={20} />
        </TouchableOpacity>
      </View>

      {/* Sets del ejercicio */}
      {exercise.sets.map((set, index) => (
        <SetRow
          key={`${exercise.id}-${index}`}
          exerciseId={exercise.id}
          set={set}
          index={index}
          updateExerciseSets={updateExerciseSets}
          removeSetFromExercise={removeSetFromExercise}
          totalSets={exercise.sets.length}
        />
      ))}

      {/* Botón para añadir otro set con efecto bounce */}
      <View style={styles.addSetContainer}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={hasReachedMaxSets}
          hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
        >
          <Animated.View
            style={[
              styles.addSetButton,
              hasReachedMaxSets && styles.addSetButtonDisabled,
              { transform: [{ scale: scaleAnim }] },
            ]}
          >
            <AddCircle color="#8a8a8e" variant="Bold" size={16} />
            <Text style={styles.addSetButtonText}>
              {hasReachedMaxSets
                ? t("ExerciseItem.maxSetsReached", {
                    max: MAX_SETS_PER_EXERCISE,
                  })
                : t("ExerciseItem.addSetButton")}
            </Text>
          </Animated.View>
        </Pressable>
      </View>

      <View style={styles.restTimeContainer}>
        <View style={styles.restHeader}>
          <Text style={styles.restTimeLabel}>
            {t("ExerciseItem.restTimeLabel")}
          </Text>
        </View>
        <View style={styles.restTimeOptions}>
          {REST_TIME_OPTIONS.map((minutes) => (
            <TouchableOpacity
              key={minutes}
              style={[
                styles.restTimeButton,
                exercise.restTime === minutes && styles.restTimeButtonActive,
              ]}
              onPress={() => updateExerciseRestTime(exercise.id, minutes)}
            >
              <Text
                style={[
                  styles.restTimeButtonText,
                  exercise.restTime === minutes &&
                    styles.restTimeButtonTextActive,
                ]}
              >
                {minutes} {t("ExerciseItem.minutesUnit")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    exerciseItem: {
      backgroundColor: c.surface,
      borderRadius: 15,
      padding: 12,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: c.border,
    },
    exerciseHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
      width: "100%",
    },
    exerciseItemTitle: {
      color: c.textPrimary,
      fontSize: 16,
      marginBottom: 8,
      fontFamily: "Manrope-Bold",
    },
    deleteExerciseButton: {
      padding: 8,
      borderRadius: 20,
    },
    addSetContainer: {
      alignItems: "flex-start",
      marginBottom: 10,
    },
    addSetButton: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.surfaceMuted,
      padding: 9,
      borderWidth: 0.3,
      borderColor: c.border,
      borderRadius: 20,
      shadowColor: c.shadow,
      elevation: 2,
    },
    addSetButtonText: {
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
      fontSize: 14,
      marginLeft: 4,
      marginRight: 4,
      lineHeight: 18,
    },
    addSetButtonDisabled: {
      opacity: 0.5,
    },
    restTimeContainer: {
      marginTop: 10,
      borderTopWidth: 0.5,
      borderTopColor: c.border,
      paddingTop: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    restHeader: {
      flexDirection: "row",
      gap: 5,
    },
    restTimeLabel: {
      color: c.textPrimary,
      fontFamily: "Manrope-Bold",
      fontSize: 14,
      marginBottom: 10,
      includeFontPadding: false,
    },
    restTimeOptions: {
      flexDirection: "row",
      justifyContent: "flex-start",
      gap: 10,
    },
    restTimeButton: {
      backgroundColor: c.surfaceMuted,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
    },
    restTimeButtonActive: {
      backgroundColor: "#0A84FF",
    },
    restTimeButtonText: {
      color: "#8a8a8e",
      fontFamily: "Manrope-Regular",
      fontSize: 14,
      includeFontPadding: false,
    },
    restTimeButtonTextActive: {
      color: "#FFFFFF",
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
  });

export default ExerciseItem;
