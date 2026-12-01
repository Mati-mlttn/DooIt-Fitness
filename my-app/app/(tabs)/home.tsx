import { STORAGE_KEYS } from "@/constants/storageKeys";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
  Animated,
  BackHandler,
  ActivityIndicator,
  Alert,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useState, useEffect, useRef, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FontAwesome6, Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import DatePickerBottom, {
  DatePickerBottomRef,
} from "@/components/DatePickerBottom";
import React from "react";
import { CalendarEdit, Share } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import ViewShot from "react-native-view-shot";
import { useFocusEffect } from "expo-router";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import {
  InfoPopoverButton,
  InfoPopoverMenu,
  useInfoPopover,
} from "@/components/InfoPopover";
import { logger } from "@/utils/logger";
import type { CardioHistoryEntry } from "@/types/workout";

const { width } = Dimensions.get("window");

// Responsive constants
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

// Dynamic sizing functions
const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const heatmapCellSize = responsiveSize(10, 11, 12);
const heatmapCellGap = responsiveSize(2, 3, 3);
const heatmapColumnWidth = heatmapCellSize + heatmapCellGap;

interface WorkoutData {
  routineName: string;
  exercises: {
    primaryMuscles: string[];
    name: string;
    sets: {
      reps: number;
    }[];
  }[];
  date: {
    day: number;
    month: number;
    year: number;
  };
  duration: number;
  type?: string;
  caloriesBurned?: number;
}

interface MuscleGroup {
  name: string;
  percentage: number;
  color: string;
  change?: number;
}

export default function IndexScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isDark = colors.mode === "dark";
  const heatmapColors = colors.heatmap;
  const styles = useThemedStyles(makeStyles);
  const muscleInfo = useInfoPopover();
  const insets = useSafeAreaInsets();
  const [, setWorkoutData] = useState({
    totalWorkouts: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [, setScrollY] = useState(0);
  const [isAtTop, setIsAtTop] = useState(true);

  // Animation refs for custom refresh indicator
  const refreshHeight = useRef(new Animated.Value(0)).current;

  // Animation refs for loading squares
  const square1Position = useRef(new Animated.Value(0)).current;

  const [workoutHistory, setWorkoutHistory] = useState<WorkoutData[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const datePickerBottomRef = useRef<DatePickerBottomRef>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const shareReportRef = useRef<ViewShot>(null);
  const [isSharing, setIsSharing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadWorkoutHistoryForResume();
    }, []),
  );

  useEffect(() => {
    const handleBackPress = () => {
      if (isDatePickerOpen) {
        datePickerBottomRef.current?.dismiss();
        setIsDatePickerOpen(false);
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBackPress,
    );

    return () => subscription.remove();
  }, [isDatePickerOpen]);

  const openDatePicker = () => {
    datePickerBottomRef.current?.present();
    setIsDatePickerOpen(true);
  };

  const closeDatePicker = () => {
    datePickerBottomRef.current?.dismiss();
    setIsDatePickerOpen(false);
  };

  const handleSheetClose = () => {
    setIsDatePickerOpen(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);

    square1Position.setValue(0);

    Animated.parallel([
      Animated.timing(refreshHeight, {
        toValue: 30,
        duration: 400,
        useNativeDriver: false,
      }),
    ]).start();

    const iconAnimation = () => {
      Animated.timing(square1Position, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      }).start(() => {
        square1Position.setValue(0);
        if (refreshing) {
          iconAnimation();
        }
      });
    };

    iconAnimation();

    await loadWorkoutHistoryForResume();

    setTimeout(() => {
      Animated.timing(refreshHeight, {
        toValue: 0,
        duration: 350,
        useNativeDriver: false,
      }).start();
    }, 800);

    setRefreshing(false);
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentScrollY = event.nativeEvent.contentOffset.y;
    setScrollY(currentScrollY);
    setIsAtTop(currentScrollY <= 0);

    // Overscrolling at the top triggers refresh with less resistance.
    if (currentScrollY < -30 && !refreshing && isAtTop) {
      handleRefresh();
    }
  };

  const loadWorkoutHistoryForResume = async () => {
    try {
      const strengthHistory = await AsyncStorage.getItem(
        STORAGE_KEYS.workoutHistory,
      );
      const cardioHistory = await AsyncStorage.getItem(
        STORAGE_KEYS.cardioWorkoutHistory,
      );

      let combinedWorkoutHistory: WorkoutData[] = [];
      let totalWorkouts = 0;

      // Procesar historial de fuerza
      if (strengthHistory) {
        const strengthWorkouts = JSON.parse(strengthHistory);
        if (Array.isArray(strengthWorkouts) && strengthWorkouts.length > 0) {
          combinedWorkoutHistory = [
            ...combinedWorkoutHistory,
            ...strengthWorkouts,
          ];
          totalWorkouts += strengthWorkouts.length;
        }
      }

      // Procesar historial de cardio
      if (cardioHistory) {
        const cardioWorkouts = JSON.parse(cardioHistory);
        if (Array.isArray(cardioWorkouts) && cardioWorkouts.length > 0) {
          const formattedCardioWorkouts: WorkoutData[] = cardioWorkouts.map(
            (cardio: CardioHistoryEntry) => ({
              routineName: cardio.routineName,
              exercises: cardio.exercises.map((exercise) => ({
                name: exercise.exerciseId,
                primaryMuscles: exercise.primaryMuscles || [],
                sets: [{ reps: 1 }],
              })),
              date: cardio.date,
              duration: cardio.duration,
              type: "cardio",
              caloriesBurned: cardio.caloriesBurned || 0,
            }),
          );

          combinedWorkoutHistory = [
            ...combinedWorkoutHistory,
            ...formattedCardioWorkouts,
          ];
          totalWorkouts += cardioWorkouts.length;
        }
      }

      setWorkoutHistory(combinedWorkoutHistory);
      setWorkoutData({
        totalWorkouts: totalWorkouts,
      });
    } catch (error) {
      logger.error("Error loading workout history:", error);
      setWorkoutHistory([]);
      setWorkoutData({
        totalWorkouts: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const getFirstYear = (workoutHistory: WorkoutData[]) => {
    if (workoutHistory.length === 0) return new Date().getFullYear();
    const years = workoutHistory.map((w) => w.date.year);
    return Math.min(...years);
  };

  const firstYear = getFirstYear(workoutHistory);

  const monthNames = [
    t("january"),
    t("february"),
    t("march"),
    t("april"),
    t("may"),
    t("june"),
    t("july"),
    t("august"),
    t("september"),
    t("october"),
    t("november"),
    t("december"),
  ];

  const getWorkoutsForMonth = () => {
    return workoutHistory.filter((workout) => {
      return (
        workout.date.month === selectedMonth &&
        workout.date.year === selectedYear
      );
    });
  };

  const getWorkoutsForPreviousMonth = () => {
    let prevMonth = selectedMonth - 1;
    let prevYear = selectedYear;

    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = selectedYear - 1;
    }

    return workoutHistory.filter((workout) => {
      return workout.date.month === prevMonth && workout.date.year === prevYear;
    });
  };

  const getMostWorkedMuscles = (): MuscleGroup[] => {
    const currentMonthWorkouts = getWorkoutsForMonth();
    const previousMonthWorkouts = getWorkoutsForPreviousMonth();

    const currentMuscleCount: { [muscle: string]: number } = {};
    currentMonthWorkouts.forEach((workout) => {
      workout.exercises.forEach((exercise) => {
        if (exercise.primaryMuscles) {
          exercise.primaryMuscles.forEach((muscle: string | number) => {
            currentMuscleCount[muscle] = (currentMuscleCount[muscle] || 0) + 1;
          });
        }
      });
    });

    const previousMuscleCount: { [muscle: string]: number } = {};
    previousMonthWorkouts.forEach((workout) => {
      workout.exercises.forEach((exercise) => {
        if (exercise.primaryMuscles) {
          exercise.primaryMuscles.forEach((muscle: string | number) => {
            previousMuscleCount[muscle] =
              (previousMuscleCount[muscle] || 0) + 1;
          });
        }
      });
    });

    const currentTotal = Object.values(currentMuscleCount).reduce(
      (acc, count) => acc + count,
      0,
    );
    const previousTotal = Object.values(previousMuscleCount).reduce(
      (acc, count) => acc + count,
      0,
    );

    const sortedMuscles = Object.entries(currentMuscleCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3);

    const top3MuscleNames = sortedMuscles.map(([muscle]) => muscle);
    const othersCurrentCount = Object.entries(currentMuscleCount)
      .filter(([muscle]) => !top3MuscleNames.includes(muscle))
      .reduce((sum, [, count]) => sum + count, 0);

    const othersPreviousCount = Object.entries(previousMuscleCount)
      .filter(([muscle]) => !top3MuscleNames.includes(muscle))
      .reduce((sum, [, count]) => sum + count, 0);

    const colors = ["#8A2BE2", "#0077FF", "#30C759", "#FFCD00"];

    const result = sortedMuscles.map(([muscle, count], index) => {
      const currentPercentage = Math.round((count / currentTotal) * 100);
      const previousCount = previousMuscleCount[muscle] || 0;
      const previousPercentage =
        previousTotal > 0
          ? Math.round((previousCount / previousTotal) * 100)
          : 0;
      const change = currentPercentage - previousPercentage;

      return {
        name: t(`${muscle}`),
        percentage: currentPercentage,
        color: colors[index],
        change: change,
      };
    });

    if (othersCurrentCount > 0) {
      const othersCurrentPercentage = Math.round(
        (othersCurrentCount / currentTotal) * 100,
      );
      const othersPreviousPercentage =
        previousTotal > 0
          ? Math.round((othersPreviousCount / previousTotal) * 100)
          : 0;
      const othersChange = othersCurrentPercentage - othersPreviousPercentage;

      result.push({
        name: t("ResumeDetail.musclesOthers"),
        percentage: othersCurrentPercentage,
        color: colors[3],
        change: othersChange,
      });
    }

    return result;
  };

  const getWorkoutDays = () => {
    const monthWorkouts = getWorkoutsForMonth();
    return [...new Set(monthWorkouts.map((workout) => workout.date.day))];
  };

  const generateCalendarData = () => {
    const firstDay = new Date(selectedYear, selectedMonth - 1, 1);
    const lastDay = new Date(selectedYear, selectedMonth, 0);
    const startDate = new Date(firstDay);
    const dayOfWeek = firstDay.getDay();
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    startDate.setDate(firstDay.getDate() - mondayOffset);

    const weeks = [];
    let currentWeek = [];

    for (let i = 0; i < 42; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);

      if (currentDate.getMonth() === selectedMonth - 1) {
        currentWeek.push(currentDate.getDate());
      } else {
        currentWeek.push(null);
      }

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];

        if (currentDate > lastDay) break;
      }
    }

    return weeks;
  };

  const getWorkoutStats = () => {
    const monthWorkouts = getWorkoutsForMonth();
    const totalWorkouts = monthWorkouts.length;

    const totalExercises = monthWorkouts.reduce(
      (sum, workout) => sum + workout.exercises.length,
      0,
    );

    const totalSets = monthWorkouts.reduce(
      (sum, workout) =>
        sum +
        workout.exercises.reduce(
          (exerciseSum, exercise) => exerciseSum + exercise.sets.length,
          0,
        ),
      0,
    );

    const totalDuration = monthWorkouts.reduce(
      (sum, workout) => sum + (workout.duration || 0),
      0,
    );

    return { totalWorkouts, totalExercises, totalSets, totalDuration };
  };

  const formatDurationResume = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours}${t("ResumeDetail.units.hours")} ${minutes}${t("ResumeDetail.units.minutes")}`;
    }
    return `${minutes}${t("ResumeDetail.units.minutes")}`;
  };

  const getBestWorkoutDay = () => {
    const monthWorkouts = getWorkoutsForMonth();
    if (monthWorkouts.length === 0) return null;

    const dayExerciseCount: {
      [day: number]: { count: number; workouts: WorkoutData[] };
    } = {};

    monthWorkouts.forEach((workout) => {
      const day = workout.date.day;
      if (!dayExerciseCount[day]) {
        dayExerciseCount[day] = { count: 0, workouts: [] };
      }
      dayExerciseCount[day].count += workout.exercises.length;
      dayExerciseCount[day].workouts.push(workout);
    });

    const bestDay = Object.entries(dayExerciseCount).reduce(
      (best, [day, data]) => {
        return data.count > best.count
          ? { day: parseInt(day), count: data.count, workouts: data.workouts }
          : best;
      },
      { day: 0, count: 0, workouts: [] as WorkoutData[] },
    );

    return bestDay.count > 0 ? bestDay : null;
  };

  const getTotalCaloriesForMonth = () => {
    const monthWorkouts = getWorkoutsForMonth();
    let totalCalories = 0;

    monthWorkouts.forEach((workout) => {
      if (workout.caloriesBurned) {
        totalCalories += workout.caloriesBurned;
      }
    });

    return Math.round(totalCalories);
  };

  // Build the annual GitHub-style heatmap for selectedYear.
  // Each day's intensity is based on how many exercises were completed.
  const getYearActivityData = () => {
    const dailyCounts: { [key: string]: number } = {};

    workoutHistory.forEach((workout) => {
      if (workout.date.year === selectedYear) {
        const key = `${workout.date.month}-${workout.date.day}`;
        dailyCounts[key] = (dailyCounts[key] || 0) + workout.exercises.length;
      }
    });

    const maxCount = Math.max(0, ...Object.values(dailyCounts));

    const getLevel = (count: number) => {
      if (count === 0 || maxCount === 0) return 0;
      const ratio = count / maxCount;
      if (ratio <= 0.25) return 1;
      if (ratio <= 0.5) return 2;
      if (ratio <= 0.75) return 3;
      return 4;
    };

    const startOfYear = new Date(selectedYear, 0, 1);
    const startDayOfWeek = startOfYear.getDay();
    const mondayOffset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;
    const startDate = new Date(startOfYear);
    startDate.setDate(startOfYear.getDate() - mondayOffset);

    const endOfYear = new Date(selectedYear, 11, 31);

    const weeks: {
      day: number;
      month: number;
      inYear: boolean;
      count: number;
      level: number;
    }[][] = [];

    let currentDate = new Date(startDate);
    let currentWeek: (typeof weeks)[number] = [];

    while (currentDate <= endOfYear || currentWeek.length > 0) {
      const inYear = currentDate.getFullYear() === selectedYear;
      const key = `${currentDate.getMonth() + 1}-${currentDate.getDate()}`;
      const count = inYear ? dailyCounts[key] || 0 : 0;

      currentWeek.push({
        day: currentDate.getDate(),
        month: currentDate.getMonth() + 1,
        inYear,
        count,
        level: inYear ? getLevel(count) : -1,
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];

        if (currentDate >= endOfYear) break;
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return weeks;
  };

  // Find the column (week) where each month starts, to place the month labels
  // ("Jan, Feb, Mar...") above the heatmap.
  const getMonthLabelsForWeeks = (
    weeks: ReturnType<typeof getYearActivityData>,
  ) => {
    const labels: (string | null)[] = weeks.map(() => null);
    let lastMonth = -1;

    weeks.forEach((week, weekIndex) => {
      const firstInYearDay = week.find((d) => d.inYear);
      if (
        firstInYearDay &&
        firstInYearDay.month !== lastMonth &&
        firstInYearDay.day <= 7
      ) {
        labels[weekIndex] = monthNames[firstInYearDay.month - 1].slice(0, 3);
        lastMonth = firstInYearDay.month;
      }
    });

    return labels;
  };

  const handleDatePickerConfirm = (month: number, year: number) => {
    setSelectedMonth(month);
    setSelectedYear(year);
    closeDatePicker();
  };

  // ResumeDetail data
  const calendarData = generateCalendarData();
  const workoutDays = getWorkoutDays();
  const stats = getWorkoutStats();
  const bestWorkoutDay = getBestWorkoutDay();
  const muscleGroups = getMostWorkedMuscles();

  // Annual activity heatmap data
  const yearActivityData = getYearActivityData();
  const monthLabelRow = getMonthLabelsForWeeks(yearActivityData);
  const weekDayLabelsFull = t("ResumeDetail.calendar.weekDays", {
    returnObjects: true,
  }) as string[];
  const heatmapWeekDayLabels = weekDayLabelsFull.map((day, idx) =>
    [0, 2, 4, 6].includes(idx) ? day : null,
  );
  const totalWorkoutsYear = workoutHistory.filter(
    (w) => w.date.year === selectedYear,
  ).length;

  const handleShareReport = async () => {
    if (isSharing) return;

    try {
      setIsSharing(true);
      const isAvailable = await Sharing.isAvailableAsync();

      if (!isAvailable) {
        Alert.alert(
          t("ResumeDetail.share.unavailableTitle", {
            defaultValue: "Compartir no disponible",
          }),
          t("ResumeDetail.share.unavailableMessage", {
            defaultValue: "Este dispositivo no permite compartir imágenes.",
          }),
        );
        return;
      }

      // Let the off-screen report finish layout before capturing it,
      // especially after changing the month.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );

      const uri = await shareReportRef.current?.capture?.();
      if (!uri) throw new Error("The report could not be captured");

      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: t("ResumeDetail.share.dialogTitle", {
          defaultValue: "Compartir resumen de entrenamiento",
        }),
      });
    } catch (shareError) {
      logger.error("Error sharing monthly report:", shareError);
      Alert.alert(
        t("ResumeDetail.share.errorTitle", {
          defaultValue: "No se pudo compartir",
        }),
        t("ResumeDetail.share.errorMessage", {
          defaultValue: "Inténtalo nuevamente en unos segundos.",
        }),
      );
    } finally {
      setIsSharing(false);
    }
  };

  // Animation interpolations
  const square1TranslateX = square1Position.interpolate({
    inputRange: [0, 1],
    outputRange: [-150, width + 50],
  });

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator
          size="large"
          color={colors.textPrimary}
          accessibilityLabel={t("index.loading")}
        />
      </View>
    );
  }

  return (
    <View
      ref={muscleInfo.rootRef}
      collapsable={false}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[colors.topGradient, withAlpha(colors.topGradient, 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { height: insets.top + 22 }]}
      />
      <Animated.View
        style={{
          flex: 1,

          overflow: "hidden",
        }}
      >
        <ScrollView
          style={[
            styles.container,
            {
              marginBottom: responsiveSize(70, 70, 80) + insets.bottom,
            },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="transparent"
              colors={["transparent"]}
              progressBackgroundColor="transparent"
              progressViewOffset={-200}
            />
          }
          showsVerticalScrollIndicator={false}
          bounces={true}
          alwaysBounceVertical={true}
          scrollEventThrottle={16}
          onScroll={handleScroll}
          overScrollMode="always"
        >
          <View style={styles.titleContainer}>
            <View style={styles.titleLeftSection}>
              <View style={styles.logoShadow}>
                <Image
                  source={
                    isDark
                      ? require("@/assets/icons/spark-dark.png")
                      : require("@/assets/icons/spark-light.png")
                  }
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
            </View>

            <Text style={styles.titleText} numberOfLines={1}>
              {t("ResumeDetail.headerTitle")}
            </Text>

            <View style={styles.titleActions}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.monthButton}
                onPress={handleShareReport}
                disabled={isSharing}
                accessibilityRole="button"
                accessibilityLabel={t("ResumeDetail.share.button", {
                  defaultValue: "Compartir resumen",
                })}
              >
                {isSharing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Share variant="Bold" size={24} color={colors.primary} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.monthButton}
                onPress={openDatePicker}
              >
                <CalendarEdit variant="Bold" size={24} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Custom Refresh Indicator */}
          <Animated.View
            style={[
              styles.refreshContainer,
              {
                height: refreshHeight,
              },
            ]}
          >
            <View style={styles.refreshContent}>
              <View style={styles.squaresContainer}>
                <Animated.View
                  style={[
                    styles.iconContainer,
                    {
                      transform: [{ translateX: square1TranslateX }],
                    },
                  ]}
                >
                  <Text style={styles.refreshText}>dooooooooooit</Text>
                </Animated.View>
              </View>
            </View>
          </Animated.View>

          {/* ResumeDetail Content */}
          <View style={styles.resumeContainer}>
            {/* Workout Stats Section */}
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t("ResumeDetail.sections.stats")}
                </Text>
              </View>

              <View style={styles.progressContainer}>
                <View style={styles.progressItem}>
                  <Text style={styles.progressPercentage}>
                    {stats.totalWorkouts}
                  </Text>
                  <Text style={styles.progressLabel}>
                    {t("ResumeDetail.statsLabels.routines")}
                  </Text>
                  <View style={styles.progressBarContainer}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          backgroundColor: "#8A2BE2",
                          width: `${Math.min(stats.totalWorkouts * 3, 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.progressItem}>
                  <Text style={styles.progressPercentage}>
                    {stats.totalExercises}
                  </Text>
                  <Text style={styles.progressLabel}>
                    {t("ResumeDetail.statsLabels.exercises")}
                  </Text>
                  <View style={styles.progressBarContainer}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          backgroundColor: "#0077FF",
                          width: `${Math.min(stats.totalExercises * 1, 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.progressItem}>
                  <Text style={styles.progressPercentage}>
                    {stats.totalSets}
                  </Text>
                  <Text style={styles.progressLabel}>
                    {t("ResumeDetail.statsLabels.sets")}
                  </Text>
                  <View style={styles.progressBarContainer}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          backgroundColor: "#30C759",
                          width: `${Math.min(stats.totalSets * 0.3, 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.progressItem}>
                  <Text style={styles.progressPercentage}>
                    {formatDurationResume(stats.totalDuration)}
                  </Text>
                  <Text style={styles.progressLabel}>
                    {t("ResumeDetail.statsLabels.totalTime")}
                  </Text>
                  <View style={styles.progressBarContainer}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          backgroundColor: "#FFCD00",
                          width: `${Math.min(stats.totalDuration / 90, 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Stats Cards Row */}
            <View style={styles.statsRowResume}>
              <View style={styles.leftColumn}>
                {/* Best Day Card */}
                <View style={styles.resultCard}>
                  <Text style={styles.cardTitle}>
                    {t("ResumeDetail.cards.bestDay")}
                  </Text>
                  <View style={styles.dateContainer}>
                    <Text style={styles.dateText}>
                      {bestWorkoutDay
                        ? `${bestWorkoutDay.day} ${monthNames[selectedMonth - 1].slice(0, 3).toUpperCase()}`
                        : t("ResumeDetail.placeholders.noData")}
                    </Text>
                  </View>
                  <View style={styles.resultContainer}>
                    <Text style={styles.resultNumber}>
                      {bestWorkoutDay ? bestWorkoutDay.count : 0}
                    </Text>
                    <Text style={styles.resultLabel}>
                      {bestWorkoutDay
                        ? `${t("ResumeDetail.statsLabels.exercises").toLowerCase()}`
                        : t("ResumeDetail.placeholders.noWorkouts")}
                    </Text>
                  </View>
                </View>

                {/* Calorías Quemadas */}
                <View style={styles.resultCard}>
                  <Text style={styles.cardTitle}>
                    {t("ResumeDetail.cards.caloriesBurned")}{" "}
                  </Text>
                  <View style={styles.resultContainer}>
                    <Text style={styles.resultNumber}>
                      {getTotalCaloriesForMonth()}
                    </Text>
                    <Text style={styles.resultLabel}>
                      {t("ResumeDetail.units.calories")}{" "}
                    </Text>
                  </View>
                  <Text style={styles.resultLabel}>
                    {t("ResumeDetail.thisMonth")}{" "}
                  </Text>
                </View>
              </View>

              {/* Monthly Calendar Card */}
              <View style={styles.calendarCard}>
                <View style={styles.calendarHeader}>
                  <View style={styles.monthSelector}>
                    <Text style={styles.monthTitle}>
                      {monthNames[selectedMonth - 1]}
                    </Text>
                    <Text style={styles.yearTitle}>{selectedYear}</Text>
                  </View>
                </View>

                <View style={styles.totalsContainer}>
                  <View>
                    <Text style={styles.daysNumber}>
                      {new Date(selectedYear, selectedMonth, 0).getDate()}
                    </Text>
                    <Text style={styles.daysLabel}>
                      {t("ResumeDetail.cards.days")}
                    </Text>
                  </View>
                  <View style={styles.completedContainer}>
                    <View style={styles.completedBadgeWrapper}>
                      <View style={styles.completedBadgeBelow}>
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={colors.calendarBackground}
                        />
                      </View>
                      <View style={styles.completedBadge}>
                        <Text style={styles.completedNumber}>
                          {workoutDays.length}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.completedLabel}>
                      {t("ResumeDetail.cards.completed")}
                    </Text>
                  </View>
                </View>

                {/* Calendar Grid */}
                <View style={styles.calendarContainer}>
                  <View style={styles.weekDays}>
                    {(
                      t("ResumeDetail.calendar.weekDays", {
                        returnObjects: true,
                      }) as string[]
                    ).map((day: string, index: number) => (
                      <Text key={index} style={styles.weekDayText}>
                        {day}
                      </Text>
                    ))}
                  </View>
                  {calendarData.map((week, weekIndex) => (
                    <View key={weekIndex} style={styles.calendarWeek}>
                      {week.map((day, dayIndex) => (
                        <View key={dayIndex} style={styles.calendarDay}>
                          {day && (
                            <View style={styles.dayContainer}>
                              {workoutDays.includes(day) ? (
                                <View style={styles.checkmarkContainer}>
                                  <Ionicons
                                    name="checkmark"
                                    size={12}
                                    color={colors.calendarBackground}
                                  />
                                </View>
                              ) : (
                                <Text style={styles.dayText}>{day}</Text>
                              )}
                            </View>
                          )}
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Most Worked Muscles Section */}
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t("ResumeDetail.sections.muscles")}
                </Text>
                <InfoPopoverButton
                  buttonRef={muscleInfo.buttonRef}
                  onPress={muscleInfo.open}
                />
              </View>

              <View style={styles.muscleProgressContainer}>
                {muscleGroups.map((muscle, index) => (
                  <View key={index} style={styles.muscleProgressItem}>
                    <View style={styles.muscleChangeContainer}>
                      {muscle.change !== undefined && muscle.change !== 0 && (
                        <View style={styles.changeIndicator}>
                          <Text style={styles.changeText}>
                            {muscle.change > 0 ? "+" : ""}
                            {muscle.change}%
                          </Text>
                          {muscle.change > 0 && (
                            <FontAwesome6
                              name="circle-arrow-up"
                              size={10}
                              color={colors.primary}
                            />
                          )}
                        </View>
                      )}
                      {muscle.change === 0 && (
                        <View style={styles.changeIndicator}>
                          <Text style={styles.changeText}>-</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.separatorLine} />

                    <Text style={styles.muscleName}>{muscle.name}</Text>

                    <View style={styles.muscleBarContainer}>
                      <View
                        style={[
                          styles.muscleBar,
                          {
                            backgroundColor: muscle.color,
                            height: `${Math.max(muscle.percentage * 1.5, 10)}%`,
                          },
                        ]}
                      />
                    </View>

                    <Text style={styles.musclePercentageBottom}>
                      {muscle.percentage}
                      <Text style={styles.percentBottom}>%</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Yearly Activity Heatmap */}
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t("ResumeDetail.sections.activity")}
                </Text>
              </View>

              <Text style={styles.heatmapSubtitle}>
                {totalWorkoutsYear} {t("ResumeDetail.statsLabels.routines")} •{" "}
                {selectedYear}
              </Text>

              <View style={styles.heatmapWrapper}>
                <View style={styles.weekDayLabelsColumn}>
                  <View style={styles.monthLabelSpacer} />
                  {heatmapWeekDayLabels.map((day, idx) => (
                    <View key={idx} style={styles.weekDayLabelCell}>
                      {day && (
                        <Text style={styles.weekDayLabelText}>{day}</Text>
                      )}
                    </View>
                  ))}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ flexDirection: "column" }}
                >
                  <View style={styles.monthLabelsRow}>
                    {monthLabelRow.map((label, idx) => (
                      <View key={idx} style={styles.monthLabelCell}>
                        {label && (
                          <Text style={styles.monthLabelText} numberOfLines={1}>
                            {label}
                          </Text>
                        )}
                      </View>
                    ))}
                  </View>

                  <View style={styles.weeksRow}>
                    {yearActivityData.map((week, weekIndex) => (
                      <View key={weekIndex} style={styles.weekColumn}>
                        {week.map((dayData, dayIndex) => (
                          <View
                            key={dayIndex}
                            style={[
                              styles.heatmapCell,
                              {
                                backgroundColor: dayData.inYear
                                  ? heatmapColors[dayData.level]
                                  : "transparent",
                              },
                            ]}
                          />
                        ))}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>

              <View style={styles.heatmapLegendRow}>
                <Text style={styles.heatmapLegendText}>
                  {t("ResumeDetail.heatmap.less")}
                </Text>
                {heatmapColors.map((color, idx) => (
                  <View
                    key={idx}
                    style={[styles.legendSquare, { backgroundColor: color }]}
                  />
                ))}
                <Text style={styles.heatmapLegendText}>
                  {t("ResumeDetail.heatmap.more")}
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </Animated.View>

      {/* Reporte horizontal independiente para exportar todos los gráficos. */}
      <ViewShot
        ref={shareReportRef}
        options={{
          format: "png",
          quality: 1,
          width: 1920,
          height: 1200,
        }}
        style={styles.exportShot}
      >
        <View style={styles.exportCanvas} collapsable={false}>
          <View style={styles.exportHeader}>
            <View style={styles.exportBrand}>
              <Image
                source={require("@/assets/icons/spark-logo.png")}
                style={styles.exportLogo}
                resizeMode="contain"
              />
              <View style={styles.exportTitleLine}>
                <Text style={styles.exportTitle}>
                  {t("ResumeDetail.headerTitle")}
                </Text>
              </View>
            </View>

            <View style={styles.exportHeaderBadge}>
              <Text style={styles.exportHeaderBadgeValue}>
                {stats.totalWorkouts}
              </Text>
              <Text style={styles.exportHeaderBadgeLabel}>
                {t("ResumeDetail.statsLabels.routines")}
              </Text>
            </View>
          </View>

          <View style={styles.exportBody}>
            <View style={styles.exportLeftColumn}>
              <View style={styles.exportPanel}>
                <Text style={styles.exportSectionTitle}>
                  {t("ResumeDetail.sections.stats")}
                </Text>
                <View style={styles.exportStatsRow}>
                  {[
                    {
                      value: stats.totalWorkouts,
                      label: t("ResumeDetail.statsLabels.routines"),
                      color: "#8A2BE2",
                      progress: Math.min(stats.totalWorkouts * 3, 100),
                    },
                    {
                      value: stats.totalExercises,
                      label: t("ResumeDetail.statsLabels.exercises"),
                      color: "#0077FF",
                      progress: Math.min(stats.totalExercises, 100),
                    },
                    {
                      value: stats.totalSets,
                      label: t("ResumeDetail.statsLabels.sets"),
                      color: "#30C759",
                      progress: Math.min(stats.totalSets * 0.3, 100),
                    },
                    {
                      value: formatDurationResume(stats.totalDuration),
                      label: t("ResumeDetail.statsLabels.totalTime"),
                      color: "#FFCD00",
                      progress: Math.min(stats.totalDuration / 90, 100),
                    },
                  ].map((item) => (
                    <View key={item.label} style={styles.exportStatItem}>
                      <Text style={styles.exportStatValue}>{item.value}</Text>
                      <Text style={styles.exportStatLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <View style={styles.exportProgressTrack}>
                        <View
                          style={[
                            styles.exportProgressFill,
                            {
                              width: `${item.progress}%`,
                              backgroundColor: item.color,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.exportHighlightsRow}>
                <View style={[styles.exportPanel, styles.exportHighlightCard]}>
                  <Text style={styles.exportCardLabel}>
                    {t("ResumeDetail.cards.bestDay")}
                  </Text>
                  <Text style={styles.exportHighlightValue}>
                    {bestWorkoutDay
                      ? `${bestWorkoutDay.day} ${monthNames[selectedMonth - 1]
                          .slice(0, 3)
                          .toUpperCase()}`
                      : "—"}
                  </Text>
                  <Text style={styles.exportMutedText}>
                    {bestWorkoutDay
                      ? `${bestWorkoutDay.count} ${t(
                          "ResumeDetail.statsLabels.exercises",
                        ).toLowerCase()}`
                      : t("ResumeDetail.placeholders.noWorkouts")}
                  </Text>
                </View>

                <View style={[styles.exportPanel, styles.exportHighlightCard]}>
                  <Text style={styles.exportCardLabel}>
                    {t("ResumeDetail.cards.caloriesBurned")}
                  </Text>
                  <Text style={styles.exportHighlightValue}>
                    {getTotalCaloriesForMonth()}
                  </Text>
                  <Text style={styles.exportMutedText}>
                    {t("ResumeDetail.units.calories")}
                  </Text>
                </View>
              </View>

              <View style={[styles.exportPanel, styles.exportMusclePanel]}>
                <Text style={styles.exportSectionTitle}>
                  {t("ResumeDetail.sections.muscles")}
                </Text>
                <View style={styles.exportMuscleChart}>
                  {muscleGroups.map((muscle, index) => (
                    <View
                      key={`${muscle.name}-${index}`}
                      style={styles.exportMuscleItem}
                    >
                      <Text style={styles.exportMusclePercent}>
                        {muscle.percentage}%
                      </Text>
                      <View style={styles.exportMuscleTrack}>
                        <View
                          style={[
                            styles.exportMuscleFill,
                            {
                              height: `${Math.max(muscle.percentage, 6)}%`,
                              backgroundColor: muscle.color,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.exportMuscleName} numberOfLines={1}>
                        {muscle.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.exportRightColumn}>
              <View style={[styles.exportPanel, styles.exportCalendarPanel]}>
                <View style={styles.exportCalendarHeader}>
                  <View>
                    <Text style={styles.exportSectionTitle}>
                      {monthNames[selectedMonth - 1]} {selectedYear}
                    </Text>
                    <Text style={styles.exportMutedText}>
                      {workoutDays.length} {t("ResumeDetail.cards.completed")}
                    </Text>
                  </View>
                  <View style={styles.exportDaysBadge}>
                    <Text style={styles.exportDaysValue}>
                      {new Date(selectedYear, selectedMonth, 0).getDate()}
                    </Text>
                    <Text style={styles.exportDaysLabel}>
                      {t("ResumeDetail.cards.days")}
                    </Text>
                  </View>
                </View>

                <View style={styles.exportCalendarWeek}>
                  {weekDayLabelsFull.map((day, index) => (
                    <Text key={`${day}-${index}`} style={styles.exportWeekDay}>
                      {day}
                    </Text>
                  ))}
                </View>

                {calendarData.map((week, weekIndex) => (
                  <View key={weekIndex} style={styles.exportCalendarWeek}>
                    {week.map((day, dayIndex) => (
                      <View key={dayIndex} style={styles.exportCalendarDay}>
                        {day &&
                          (workoutDays.includes(day) ? (
                            <View style={styles.exportCompletedDay}>
                              <Ionicons
                                name="checkmark"
                                size={13}
                                color="#fff"
                              />
                            </View>
                          ) : (
                            <Text style={styles.exportDayText}>{day}</Text>
                          ))}
                      </View>
                    ))}
                  </View>
                ))}
              </View>

              <View style={[styles.exportPanel, styles.exportActivityPanel]}>
                <View style={styles.exportActivityHeader}>
                  <Text style={styles.exportSectionTitle}>
                    {t("ResumeDetail.sections.activity")}
                  </Text>
                  <Text style={styles.exportMutedText}>
                    {totalWorkoutsYear} {t("ResumeDetail.statsLabels.routines")}{" "}
                    · {selectedYear}
                  </Text>
                </View>

                <View style={styles.exportHeatmapWrapper}>
                  <View style={styles.exportWeekLabelsColumn}>
                    <View style={styles.exportHeatmapMonthSpacer} />
                    {heatmapWeekDayLabels.map((day, index) => (
                      <View key={index} style={styles.exportWeekLabelCell}>
                        {!!day && (
                          <Text style={styles.exportWeekLabelText}>{day}</Text>
                        )}
                      </View>
                    ))}
                  </View>

                  <View>
                    <View style={styles.exportMonthLabelsRow}>
                      {monthLabelRow.map((label, index) => (
                        <View key={index} style={styles.exportMonthLabelCell}>
                          {!!label && (
                            <Text style={styles.exportMonthLabelText}>
                              {label.slice(0, 1)}
                            </Text>
                          )}
                        </View>
                      ))}
                    </View>
                    <View style={styles.exportWeeksRow}>
                      {yearActivityData.map((week, weekIndex) => (
                        <View key={weekIndex} style={styles.exportWeekColumn}>
                          {week.map((dayData, dayIndex) => (
                            <View
                              key={dayIndex}
                              style={[
                                styles.exportHeatmapCell,
                                {
                                  backgroundColor: dayData.inYear
                                    ? heatmapColors[dayData.level]
                                    : "transparent",
                                },
                              ]}
                            />
                          ))}
                        </View>
                      ))}
                    </View>
                  </View>
                </View>

                <View style={styles.exportLegend}>
                  <Text style={styles.exportLegendText}>
                    {t("ResumeDetail.heatmap.less")}
                  </Text>
                  {heatmapColors.map((color) => (
                    <View
                      key={color}
                      style={[
                        styles.exportLegendSquare,
                        { backgroundColor: color },
                      ]}
                    />
                  ))}
                  <Text style={styles.exportLegendText}>
                    {t("ResumeDetail.heatmap.more")}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ViewShot>

      <DatePickerBottom
        ref={datePickerBottomRef}
        onClose={handleSheetClose}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        onConfirm={handleDatePickerConfirm}
        firstWorkoutYear={firstYear}
      />
      <InfoPopoverMenu
        ref={muscleInfo.menuRef}
        text={t("ResumeDetail.muscleNote")}
      />
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    topGradient: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      elevation: 10,
    },
    container: {
      flex: 1,
      padding: responsiveSize(16, 16, 24),
      backgroundColor: c.background,
    },
    refreshContainer: {
      width: "100%",
      backgroundColor: c.background,
      marginBottom: responsiveSize(4, 5, 6),
      overflow: "hidden",
    },
    refreshContent: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: responsiveSize(3, 4, 5),
    },
    refreshText: {
      color: c.textPrimary,
      fontFamily: "Manrope-Bold",
      paddingRight: 20,
    },
    squaresContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      height: "100%",
      position: "relative",
    },
    iconContainer: {
      flexDirection: "row",
      width: responsiveSize(150, 150, 150),
      height: responsiveSize(28, 32, 36),
      justifyContent: "center",
      alignItems: "center",
      position: "absolute",
      left: 0,
      top: "50%",
      marginTop: responsiveSize(-14, -16, -18),
    },
    titleContainer: {
      position: "relative",
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      minHeight: responsiveSize(36, 40, 44),
      marginTop: responsiveSize(30, 40, 40),
    },
    titleLeftSection: {
      position: "absolute",
      left: 0,
      flexDirection: "row",
      alignItems: "center",
    },
    logoShadow: {
      marginBottom: responsiveSize(3, 4, 5),
      width: responsiveSize(40, 45, 50),
      height: responsiveSize(40, 45, 50),
      borderRadius: 24,
    },
    logoImage: {
      width: "100%",
      height: "100%",
    },
    titleText: {
      width: "42%",
      textAlign: "center",
      fontSize: responsiveSize(24, 28, 28),
      fontFamily: "Poppins-Bold",
      letterSpacing: -1,
      color: c.textPrimary,
    },
    titleActions: {
      position: "absolute",
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: responsiveSize(4, 4, 6),
    },
    progressBarContainer: {
      width: "100%",
      height: responsiveSize(35, 40, 45),
      backgroundColor: c.surfaceMuted,
      borderRadius: responsiveSize(6, 8, 10),
      overflow: "hidden",
    },
    resumeContainer: {
      paddingBottom: responsiveSize(25, 30, 35),
    },
    sectionContainer: {
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: responsiveSize(12, 16, 20),
      marginBottom: responsiveSize(8, 10, 12),
      borderWidth: 1,
      borderColor: c.border,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(12, 16, 20),
    },
    sectionTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(16, 18, 20),
      fontFamily: "Manrope-SemiBold",
    },
    progressContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    progressItem: {
      flex: 1,
      alignItems: "center",
      marginHorizontal: responsiveSize(2, 4, 6),
    },
    progressPercentage: {
      color: c.textPrimary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
      marginBottom: responsiveSize(3, 4, 5),
    },
    progressLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      marginBottom: responsiveSize(6, 8, 10),
    },
    progressBar: {
      height: "100%",
      borderRadius: responsiveSize(6, 8, 10),
    },
    statsRowResume: {
      flexDirection: isSmallScreen ? "column" : "row",
      gap: responsiveSize(8, 10, 12),
      marginBottom: responsiveSize(8, 10, 12),
      minHeight: responsiveSize(180, 200, 220),
    },
    leftColumn: {
      flex: 1,
      gap: responsiveSize(10, 12, 14),
    },
    resultCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: responsiveSize(12, 16, 20),
      minHeight: responsiveSize(80, 94, 108),
      borderWidth: 1,
      borderColor: c.border,
    },
    cardTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
      marginBottom: responsiveSize(6, 8, 10),
    },
    dateContainer: {
      backgroundColor: c.surfaceMuted,
      borderRadius: responsiveSize(6, 8, 10),
      paddingHorizontal: responsiveSize(6, 8, 10),
      paddingVertical: responsiveSize(3, 4, 5),
      alignSelf: "flex-start",
      marginBottom: responsiveSize(10, 12, 14),
    },
    dateText: {
      color: c.textPrimary,
      fontSize: responsiveSize(9, 10, 11),
      fontFamily: "Manrope-SemiBold",
    },
    resultContainer: {
      flexDirection: "row",
      alignItems: "baseline",
      marginBottom: responsiveSize(3, 4, 5),
    },
    resultNumber: {
      color: c.textPrimary,
      fontSize: responsiveSize(20, 24, 28),
      fontFamily: "Manrope-Bold",
    },
    resultTotal: {
      color: c.textTertiary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Regular",
    },
    resultLabel: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      marginLeft: responsiveSize(3, 4, 5),
    },
    calendarCard: {
      flex: isSmallScreen ? 1 : 1.5,
      backgroundColor: c.calendarBackground,
      borderRadius: 18,
      padding: responsiveSize(20, 16, 20),
      marginTop: isSmallScreen ? responsiveSize(8, 10, 12) : 0,
    },
    calendarHeader: {
      marginBottom: responsiveSize(10, 12, 14),
    },
    monthSelector: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: responsiveSize(6, 8, 10),
    },
    monthTitle: {
      color: c.calendarPrimary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
    },
    yearTitle: {
      color: c.calendarPrimary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
    },
    totalsContainer: {
      marginBottom: responsiveSize(12, 16, 20),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    daysNumber: {
      color: c.calendarPrimary,
      fontSize: responsiveSize(20, 24, 28),
      fontFamily: "Manrope-Bold",
    },
    daysLabel: {
      color: c.calendarPrimary,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
    },
    completedContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 1,
    },
    completedBadgeWrapper: {
      position: "relative",
      width: responsiveSize(22, 25, 28),
      height: responsiveSize(22, 25, 28),
    },
    completedBadge: {
      position: "absolute",
      top: -1,
      left: responsiveSize(-20, -23, -26),
      width: responsiveSize(24, 27, 30),
      height: responsiveSize(24, 27, 30),
      borderRadius: responsiveSize(12, 15, 18),
      backgroundColor: c.calendarBadge,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.primaryContrast,
      borderStyle: "dotted",
      zIndex: 2,
    },
    completedBadgeBelow: {
      position: "absolute",
      top: 0,
      left: 0,
      width: responsiveSize(22, 25, 28),
      height: responsiveSize(22, 25, 28),
      borderRadius: responsiveSize(11, 15, 18),
      backgroundColor: c.calendarBadgeSecondary,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },
    completedNumber: {
      color: c.calendarBadgeSecondary,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    completedLabel: {
      color: c.primaryContrast,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      paddingLeft: responsiveSize(3, 4, 5),
    },
    calendarContainer: {
      marginTop: responsiveSize(6, 8, 10),
    },
    weekDays: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: responsiveSize(6, 8, 10),
    },
    weekDayText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(10, 10, 12),
      fontFamily: "Manrope-Regular",
      width: responsiveSize(18, 20, 22),
      textAlign: "center",
    },
    calendarWeek: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: responsiveSize(3, 4, 5),
    },
    calendarDay: {
      width: responsiveSize(18, 20, 22),
      height: responsiveSize(18, 20, 22),
      alignItems: "center",
      justifyContent: "center",
    },
    dayContainer: {
      width: responsiveSize(14, 16, 18),
      height: responsiveSize(14, 16, 18),
      alignItems: "center",
      justifyContent: "center",
    },
    checkmarkContainer: {
      width: responsiveSize(14, 16, 18),
      height: responsiveSize(14, 16, 18),
      borderRadius: responsiveSize(7, 8, 9),
      backgroundColor: c.primaryContrast,
      alignItems: "center",
      justifyContent: "center",
    },
    dayText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(10, 10, 12),
      fontFamily: "Manrope-Regular",
    },
    muscleProgressContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
      height: responsiveSize(220, 250, 280),
      paddingHorizontal: responsiveSize(1, 2, 3),
    },
    muscleProgressItem: {
      flex: 1,
      marginHorizontal: responsiveSize(2, 4, 6),
      height: "100%",
    },
    muscleChangeContainer: {
      height: responsiveSize(12, 15, 18),
      marginBottom: responsiveSize(6, 8, 10),
      alignItems: "flex-start",
      justifyContent: "center",
    },
    changeIndicator: {
      flexDirection: "row",
      alignItems: "center",
      gap: responsiveSize(1, 2, 3),
    },
    changeText: {
      color: c.primary,
      fontSize: responsiveSize(8, 10, 12),
      fontFamily: "Manrope-SemiBold",
    },
    separatorLine: {
      width: "100%",
      height: 1,
      backgroundColor: c.border,
      marginBottom: responsiveSize(3, 4, 5),
    },
    muscleName: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      marginBottom: responsiveSize(10, 12, 14),
      textAlign: "left",
    },
    muscleBarContainer: {
      width: "100%",
      height: responsiveSize(130, 150, 170),
      backgroundColor: c.surfaceMuted,
      borderRadius: responsiveSize(6, 8, 10),
      overflow: "hidden",
      justifyContent: "flex-end",
      marginBottom: responsiveSize(6, 8, 10),
    },
    muscleBar: {
      width: "100%",
      borderRadius: responsiveSize(6, 8, 10),
      minHeight: responsiveSize(6, 8, 10),
    },
    musclePercentageBottom: {
      color: c.textPrimary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
    },
    percentBottom: {
      color: c.textTertiary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
    },
    monthButton: {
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
    heatmapSubtitle: {
      color: "#8a8a8e",
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      marginBottom: responsiveSize(10, 12, 14),
    },
    heatmapWrapper: {
      flexDirection: "row",
    },
    weekDayLabelsColumn: {
      marginRight: responsiveSize(4, 6, 8),
    },
    monthLabelSpacer: {
      height: responsiveSize(16, 17, 18),
    },
    weekDayLabelCell: {
      height: heatmapColumnWidth,
      justifyContent: "center",
    },
    weekDayLabelText: {
      color: c.textSecondary,
      fontSize: responsiveSize(8, 9, 10),
      fontFamily: "Manrope-Regular",
    },
    monthLabelsRow: {
      flexDirection: "row",
      marginBottom: responsiveSize(4, 5, 6),
    },
    monthLabelCell: {
      width: heatmapColumnWidth,
      overflow: "visible",
    },
    monthLabelText: {
      color: c.textSecondary,
      fontSize: responsiveSize(9, 10, 11),
      fontFamily: "Manrope-Regular",
      width: responsiveSize(28, 30, 32),
    },
    weeksRow: {
      flexDirection: "row",
    },
    weekColumn: {
      width: heatmapColumnWidth,
    },
    heatmapCell: {
      width: heatmapCellSize,
      height: heatmapCellSize,
      borderRadius: responsiveSize(2, 3, 3),
      marginBottom: heatmapCellGap,
    },
    heatmapLegendRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      marginTop: responsiveSize(10, 12, 14),
      gap: responsiveSize(3, 4, 4),
    },
    heatmapLegendText: {
      color: c.textSecondary,
      fontSize: responsiveSize(9, 10, 11),
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    legendSquare: {
      width: responsiveSize(9, 10, 11),
      height: responsiveSize(9, 10, 11),
      borderRadius: responsiveSize(2, 3, 3),
    },
    exportShot: {
      position: "absolute",
      left: -1050,
      top: 0,
      width: 960,
      height: 600,
    },
    exportCanvas: {
      width: 960,
      height: 600,
      backgroundColor: c.background,
      padding: 24,
      overflow: "hidden",
    },
    exportHeader: {
      height: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    exportBrand: {
      flexDirection: "row",
      alignItems: "center",
    },
    exportLogo: {
      width: 42,
      height: 42,
      marginRight: 12,
      borderRadius: 12,
    },
    exportTitleLine: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 10,
    },
    exportTitle: {
      color: c.textPrimary,
      fontSize: 22,
      fontFamily: "Poppins-Bold",
      letterSpacing: -0.5,
    },
    exportSubtitle: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
    },
    exportHeaderBadge: {
      minWidth: 112,
      height: 42,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },
    exportHeaderBadgeValue: {
      color: c.textPrimary,
      fontSize: 20,
      fontFamily: "Manrope-Bold",
    },
    exportHeaderBadgeLabel: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
    },
    exportBody: {
      flex: 1,
      flexDirection: "row",
      gap: 12,
    },
    exportLeftColumn: {
      width: 330,
      gap: 10,
    },
    exportRightColumn: {
      flex: 1,
      gap: 10,
    },
    exportPanel: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
    },
    exportSectionTitle: {
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
    },
    exportStatsRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 12,
    },
    exportStatItem: {
      flex: 1,
    },
    exportStatValue: {
      color: c.textPrimary,
      fontSize: 15,
      fontFamily: "Manrope-Bold",
    },
    exportStatLabel: {
      color: c.textSecondary,
      fontSize: 9,
      fontFamily: "Manrope-Regular",
      marginTop: 2,
      marginBottom: 7,
    },
    exportProgressTrack: {
      width: "100%",
      height: 26,
      backgroundColor: c.surfaceMuted,
      borderRadius: 6,
      overflow: "hidden",
    },
    exportProgressFill: {
      height: "100%",
      borderRadius: 6,
    },
    exportHighlightsRow: {
      height: 82,
      flexDirection: "row",
      gap: 10,
    },
    exportHighlightCard: {
      flex: 1,
      justifyContent: "center",
    },
    exportCardLabel: {
      color: c.textSecondary,
      fontSize: 10,
      fontFamily: "Manrope-Regular",
    },
    exportHighlightValue: {
      color: c.textPrimary,
      fontSize: 20,
      fontFamily: "Manrope-Bold",
      marginTop: 3,
    },
    exportMutedText: {
      color: c.textSecondary,
      fontSize: 10,
      fontFamily: "Manrope-Regular",
    },
    exportMusclePanel: {
      flex: 1,
    },
    exportMuscleChart: {
      flex: 1,
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 7,
      marginTop: 10,
    },
    exportMuscleItem: {
      flex: 1,
      height: "100%",
      justifyContent: "flex-end",
    },
    exportMusclePercent: {
      color: c.primary,
      fontSize: 10,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 4,
    },
    exportMuscleTrack: {
      flex: 1,
      minHeight: 80,
      maxHeight: 142,
      backgroundColor: c.surfaceMuted,
      borderRadius: 7,
      overflow: "hidden",
      justifyContent: "flex-end",
    },
    exportMuscleFill: {
      width: "100%",
      minHeight: 7,
      borderRadius: 7,
    },
    exportMuscleName: {
      color: c.textSecondary,
      fontSize: 9,
      fontFamily: "Manrope-Regular",
      marginTop: 5,
    },
    exportCalendarPanel: {
      flex: 1,
    },
    exportCalendarHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    exportDaysBadge: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 4,
    },
    exportDaysValue: {
      color: c.textPrimary,
      fontSize: 20,
      fontFamily: "Manrope-Bold",
    },
    exportDaysLabel: {
      color: c.textSecondary,
      fontSize: 9,
      fontFamily: "Manrope-Regular",
    },
    exportCalendarWeek: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 25,
    },
    exportWeekDay: {
      flex: 1,
      color: c.textTertiary,
      fontSize: 10,
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    exportCalendarDay: {
      flex: 1,
      height: 25,
      alignItems: "center",
      justifyContent: "center",
    },
    exportCompletedDay: {
      width: 21,
      height: 21,
      borderRadius: 11,
      backgroundColor: "#0077FF",
      alignItems: "center",
      justifyContent: "center",
    },
    exportDayText: {
      color: c.textPrimary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
    },
    exportActivityPanel: {
      height: 172,
    },
    exportActivityHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    exportHeatmapWrapper: {
      flexDirection: "row",
      alignSelf: "center",
    },
    exportWeekLabelsColumn: {
      width: 30,
      marginRight: 5,
    },
    exportHeatmapMonthSpacer: {
      height: 12,
    },
    exportWeekLabelCell: {
      height: 9,
      justifyContent: "center",
    },
    exportWeekLabelText: {
      color: c.textSecondary,
      fontSize: 7,
      fontFamily: "Manrope-Regular",
    },
    exportMonthLabelsRow: {
      height: 12,
      flexDirection: "row",
    },
    exportMonthLabelCell: {
      width: 9,
      overflow: "visible",
    },
    exportMonthLabelText: {
      color: c.textSecondary,
      fontSize: 7,
      fontFamily: "Manrope-Regular",
    },
    exportWeeksRow: {
      flexDirection: "row",
    },
    exportWeekColumn: {
      width: 9,
    },
    exportHeatmapCell: {
      width: 7,
      height: 7,
      borderRadius: 2,
      marginBottom: 2,
    },
    exportLegend: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 4,
      marginTop: 7,
    },
    exportLegendText: {
      color: c.textSecondary,
      fontSize: 8,
      fontFamily: "Manrope-Regular",
    },
    exportLegendSquare: {
      width: 7,
      height: 7,
      borderRadius: 2,
    },
  });
