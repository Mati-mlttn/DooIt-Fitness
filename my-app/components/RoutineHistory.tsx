import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  useCallback,
  forwardRef,
  useImperativeHandle,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Calendar1, Hashtag, Share, Timer1 } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePreferences } from "@/components/MeasureSystem";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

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

interface Set {
  weight?: number;
  reps?: number;
}

interface Exercise {
  name: string;
  sets?: number;
  reps?: string;
  duration?: number;
  calories?: number;
  setDetails?: Set[];
}

interface WorkoutData {
  routineName: string;
  routineId: string;
  duration?: number;
  exercises: Exercise[];
  type: "strength" | "cardio";
  timestamp?: string;
  date?: string;
}

interface RoutineHistoryProps {
  onClose: () => void;
}

export type RoutineHistoryRef = {
  present: (workout: WorkoutData) => void;
  dismiss: () => void;
};

const RoutineHistory = forwardRef<RoutineHistoryRef, RoutineHistoryProps>(
  ({ onClose }, ref) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const [workoutData, setWorkoutData] = useState<WorkoutData | null>(null);
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const { measurementSystem } = usePreferences();

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
          setWorkoutData(null);
        }
      },
      [onClose],
    );

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      present: (workout: WorkoutData) => {
        setWorkoutData(workout);
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    const formatDuration = (seconds?: number) => {
      if (!seconds) return "0 min";
      const minutes = Math.floor(seconds / 60);
      return `${minutes} min`;
    };

    const formatReps = (reps: string) => {
      return reps === "0" ? "" : reps;
    };

    const formatWeight = (weight?: number) => {
      if (!Number.isFinite(weight) || !weight || weight <= 0) return null;
      const displayWeight =
        measurementSystem === "imperial" ? weight * 2.20462 : weight;
      const roundedWeight = Math.round(displayWeight * 10) / 10;
      return `${roundedWeight} ${measurementSystem === "imperial" ? "lb" : "kg"}`;
    };

    const handleClose = () => {
      bottomSheetModalRef.current?.dismiss();
    };

    const handleShare = () => {
      if (workoutData) {
        // Encode workout data as JSON string for URL params
        const workoutDataString = encodeURIComponent(
          JSON.stringify(workoutData),
        );

        router.push({
          pathname: "/Shareworkoutscreen",
          params: {
            workoutData: workoutDataString,
          },
        });
        handleClose();
      }
    };

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        topInset={insets.top}
        handleComponent={null}
        enablePanDownToClose={true}
        onChange={handleSheetChanges}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.6}
          />
        )}
        backgroundStyle={{
          backgroundColor: colors.background,
          borderTopWidth: 0.3,
          borderTopColor: colors.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
      >
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.contentContainer,
            { paddingBottom: 20 + insets.bottom },
          ]}
          nestedScrollEnabled={true}
        >
          {workoutData && (
            <>
              <View style={styles.headerContainer}>
                <View style={styles.titleContainer}>
                  <Text style={styles.headerTitle}>
                    {workoutData.routineName}
                  </Text>
                  <TouchableOpacity
                    onPress={handleClose}
                    style={styles.closeIcon}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={20} color={colors.primary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.infoRow}>
                  {workoutData.date && (
                    <>
                      <Calendar1 size={16} color="#888" variant="Outline" />
                      <Text style={styles.infoText}>{workoutData.date}</Text>
                      <Text style={styles.infoDivider}>•</Text>
                    </>
                  )}
                  {workoutData.duration !== undefined && (
                    <>
                      <Timer1 size={16} color="#888" variant="Outline" />
                      <Text style={styles.infoText}>
                        {formatDuration(workoutData.duration)}
                      </Text>
                      <Text style={styles.infoDivider}>•</Text>
                    </>
                  )}
                  <Hashtag size={16} color="#888" variant="Outline" />
                  <Text style={styles.infoText}>
                    {workoutData.exercises.length}{" "}
                    {workoutData.type === "cardio"
                      ? t("ResumeDetail.statsLabels.exercises") || "Ejercicios"
                      : t("ResumeDetail.statsLabels.exercises") || "Ejercicios"}
                  </Text>
                </View>
              </View>

              <View style={styles.exercisesSection}>
                {workoutData.exercises.map((exercise, exerciseIndex) => (
                  <View key={exerciseIndex} style={styles.exerciseBlock}>
                    <View style={styles.exerciseHeader}>
                      <Text style={styles.exerciseName}>{exercise.name}</Text>
                    </View>

                    {workoutData.type === "cardio" ? (
                      <>
                        <View style={styles.setRow}>
                          <Text style={styles.cardioLabel}>
                            {t("CardioDetail.duration") || "Duración"}
                          </Text>
                          <Text style={styles.cardioValue}>
                            {exercise.duration} min
                          </Text>
                        </View>
                        <View style={styles.setRow}>
                          <Text style={styles.cardioLabel}>
                            {t("CardioDetail.calories") || "Calorías"}
                          </Text>
                          <Text style={styles.cardioValue}>
                            {exercise.calories || 0} kcal
                          </Text>
                        </View>
                      </>
                    ) : (
                      <>
                        {exercise.setDetails && exercise.setDetails.length > 0
                          ? exercise.setDetails.map((set, setIndex) => (
                              <View key={setIndex} style={styles.setRow}>
                                <View style={styles.setNumberContainer}>
                                  <Text style={styles.setNumber}>
                                    {setIndex + 1}
                                  </Text>
                                  <Text style={styles.setLabel}>Set</Text>
                                </View>
                                {formatWeight(set.weight) && (
                                  <View style={styles.weightContainer}>
                                    <Text style={styles.setWeight}>
                                      {formatWeight(set.weight)}
                                    </Text>
                                  </View>
                                )}
                                <View style={styles.repsContainer}>
                                  <Text style={styles.setReps}>{set.reps}</Text>
                                  <Text style={styles.repsLabel}>Reps</Text>
                                </View>
                              </View>
                            ))
                          : Array.from({ length: exercise.sets || 0 }).map(
                              (_, setIndex) => (
                                <View key={setIndex} style={styles.setRow}>
                                  <View style={styles.setNumberContainer}>
                                    <Text style={styles.setNumber}>
                                      {setIndex + 1}
                                    </Text>
                                    <Text style={styles.setLabel}>Set</Text>
                                  </View>
                                  <View style={styles.repsContainer}>
                                    <Text style={styles.setReps}>
                                      {formatReps(exercise.reps || "0")}
                                    </Text>
                                    <Text style={styles.repsLabel}>Reps</Text>
                                  </View>
                                </View>
                              ),
                            )}
                      </>
                    )}
                  </View>
                ))}
              </View>

              <View style={styles.fixedButtonsContainer}>
                <TouchableOpacity
                  style={styles.updateButton}
                  onPress={handleShare}
                >
                  <Share
                    size={18}
                    variant="Bold"
                    color={colors.primaryContrast}
                  />
                  <Text style={styles.updateButtonText}>
                    {t("WorkoutHistoryScreen.shareButton")}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    contentContainer: {
      padding: 20,
      paddingBottom: 20,
      paddingTop: responsiveSize(30, 35, 35),
    },
    titleContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    headerContainer: {
      marginBottom: 30,
    },
    headerTitle: {
      fontSize: 30,
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
      color: c.textPrimary,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
      marginTop: 20,
    },
    infoText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    infoDivider: {
      color: c.textSecondary,
      fontSize: 14,
      marginHorizontal: 4,
    },
    exercisesSection: {
      marginBottom: 24,
      marginHorizontal: 10,
    },
    exerciseBlock: {
      backgroundColor: "transparent",
      marginBottom: 24,
    },
    exerciseHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
      paddingHorizontal: 4,
    },
    setRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderBottomWidth: 0.5,
      borderBottomColor: c.borderStrong,
    },
    cardioLabel: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    cardioValue: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    setNumberContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    repsContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    weightContainer: {
      minWidth: 72,
      alignItems: "center",
    },
    setWeight: {
      color: c.textPrimary,
      fontSize: 15,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    setNumber: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    setLabel: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    repsLabel: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    setInfo: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      flex: 1,
      textAlign: "center",
      includeFontPadding: false,
    },
    setReps: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    reps: {
      marginLeft: 10,
    },
    exerciseName: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      flex: 1,
      includeFontPadding: false,
    },
    buttonsContainer: {
      marginTop: 8,
    },
    closeIcon: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      backgroundColor: c.surface,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: c.shadow,
      elevation: 10,
    },
    fixedButtonsContainer: {
      backgroundColor: c.background,
    },
    updateButton: {
      flexDirection: "row",
      minHeight: responsiveSize(48, 52, 56),
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      alignItems: "center",
    },
    updateButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
    },
  });

export default RoutineHistory;
