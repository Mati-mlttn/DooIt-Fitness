import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Animated,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isToday,
} from "date-fns";
import { enUS, es, Locale } from "date-fns/locale";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import React from "react";
import { Calendar1 } from "iconsax-react-native";
import RoutineHistory, { RoutineHistoryRef } from "@/components/RoutineHistory";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import { logger } from "@/utils/logger";
import type { WorkoutHistoryEntry } from "@/types/workout";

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

const WorkoutHistoryScreen = () => {
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistoryEntry[]>(
    [],
  );
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [monthDays, setMonthDays] = useState([] as Date[]);

  // Ref for the RoutineHistory bottom sheet
  const routineHistoryRef = useRef<RoutineHistoryRef>(null);

  // Animation refs for custom refresh indicator
  const refreshHeight = useRef(new Animated.Value(0)).current;

  // Animation refs for icon movement
  const iconPosition = useRef(new Animated.Value(0)).current;

  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isDark = colors.mode === "dark";
  const insets = useSafeAreaInsets();
  const supportedLocales: Record<string, Locale> = {
    en: enUS,
    es: es,
  };

  // ScrollView refs
  const leftScrollRef = useRef<ScrollView>(null);
  const rightScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start, end });
    setMonthDays(days);
  }, [currentMonth]);

  const loadWorkoutHistory = async () => {
    try {
      const [strengthHistory, cardioHistory] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.workoutHistory),
        AsyncStorage.getItem(STORAGE_KEYS.cardioWorkoutHistory),
      ]);

      let combinedHistory: WorkoutHistoryEntry[] = [];

      // Procesar historial de fuerza
      if (strengthHistory) {
        const parsedStrength = JSON.parse(strengthHistory);
        if (Array.isArray(parsedStrength)) {
          // Agregar tipo a cada entrada de fuerza
          const strengthWithType = parsedStrength.map((workout) => ({
            ...workout,
            type: "strength",
          }));
          combinedHistory = [...combinedHistory, ...strengthWithType];
        }
      }

      // Procesar historial de cardio
      if (cardioHistory) {
        const parsedCardio = JSON.parse(cardioHistory);
        if (Array.isArray(parsedCardio)) {
          combinedHistory = [...combinedHistory, ...parsedCardio];
        }
      }

      combinedHistory.sort((a, b) => {
        const dateA = new Date(a.date.year, a.date.month - 1, a.date.day);
        const dateB = new Date(b.date.year, b.date.month - 1, b.date.day);
        return dateB.getTime() - dateA.getTime();
      });

      setWorkoutHistory(combinedHistory);
    } catch (error) {
      logger.error("Failed to load history:", error);
      setWorkoutHistory([]);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void loadWorkoutHistory();
    }, []),
  );

  const onRefresh = async () => {
    setRefreshing(true);

    // Reset icon to initial position
    iconPosition.setValue(0);

    // Start refresh animation with smoother settings
    Animated.parallel([
      Animated.timing(refreshHeight, {
        toValue: 30, // Reduced height for less visual impact
        duration: 400,
        useNativeDriver: false,
      }),
    ]).start();

    // Start icon animation
    const iconAnimation = () => {
      Animated.timing(iconPosition, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      }).start(() => {
        // Reset and repeat
        iconPosition.setValue(0);
        if (refreshing) {
          iconAnimation();
        }
      });
    };

    iconAnimation();

    await loadWorkoutHistory();

    // Wait a bit before collapsing the refresh indicator
    setTimeout(() => {
      Animated.timing(refreshHeight, {
        toValue: 0,
        duration: 350,
        useNativeDriver: false,
      }).start();
    }, 800); // Wait 800ms before starting the collapse animation

    setRefreshing(false);
  };

  const formatDuration = (durationInSeconds: number) => {
    if (!durationInSeconds || durationInSeconds === 0) return "0 min";

    const minutes = Math.round(durationInSeconds / 60);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours > 0 && remainingMinutes > 0) {
      return t("WorkoutHistoryScreen.durationHoursMinutes", {
        hours,
        minutes: remainingMinutes,
      });
    }

    if (hours > 0) {
      return t("WorkoutHistoryScreen.durationHours", { hours });
    }

    return t("WorkoutHistoryScreen.durationMinutes", { minutes });
  };

  const getExerciseCount = (workout: WorkoutHistoryEntry) =>
    Array.isArray(workout.exercises) ? workout.exercises.length : 0;

  const getSetCount = (workout: WorkoutHistoryEntry) =>
    Array.isArray(workout.exercises)
      ? workout.exercises.reduce(
          (total, exercise) =>
            total + (Array.isArray(exercise.sets) ? exercise.sets.length : 0),
          0,
        )
      : 0;

  const getWorkoutDetails = (workout: WorkoutHistoryEntry) => {
    const exerciseCount = getExerciseCount(workout);

    if (workout.type === "cardio") {
      const activityLabel = t("WorkoutHistoryScreen.activityCount", {
        count: exerciseCount,
      });
      const calories = Number(workout.caloriesBurned) || 0;

      return calories > 0
        ? `${activityLabel} · ${Math.round(calories)} kcal`
        : activityLabel;
    }

    const exerciseLabel = t("WorkoutHistoryScreen.exerciseCount", {
      count: exerciseCount,
    });
    const setLabel = t("WorkoutHistoryScreen.setCount", {
      count: getSetCount(workout),
    });

    return `${exerciseLabel} · ${setLabel}`;
  };

  const getFilteredWorkouts = () => {
    const day = selectedDay.getDate();
    const month = selectedDay.getMonth() + 1;
    const year = selectedDay.getFullYear();

    return workoutHistory.filter((workout) => {
      return (
        workout.date.day === day &&
        workout.date.month === month &&
        workout.date.year === year
      );
    });
  };

  const openRoutineDetails = (workout: WorkoutHistoryEntry) => {
    // Formatear la fecha
    const workoutDate = new Date(
      workout.date.year,
      workout.date.month - 1,
      workout.date.day,
    );
    const formattedDate = format(workoutDate, "dd/MM/yy");

    const workoutData = {
      routineName: workout.routineName ?? "",
      routineId: workout.routineId ?? "",
      duration: workout.duration,
      date: formattedDate,
      exercises: (Array.isArray(workout.exercises)
        ? workout.exercises
        : []
      ).map((exercise) => ({
        name: exercise.name ?? "",
        sets: exercise.sets?.length,
        setDetails: exercise.sets || [],
        duration: exercise.duration,
        calories: exercise.calories,
      })),
      type: (workout.type === "cardio" ? "cardio" : "strength") as
        | "strength"
        | "cardio",
    };

    routineHistoryRef.current?.present(workoutData);
  };

  const getBarColor = (routineId: string) => {
    const colors = [
      "#9df971",
      "#ff3b30",
      "#3c92fd",
      "#fd9c4c",
      "#fea1ec",
      "#ff6b6b",
      "#8b7ed8",
      "#f7d154",
      "#a0e7e5",
      "#00ffcc",
      "#ff9500",
      "#ff2d55",
      "#32d74b",
    ];

    const idNumber = parseInt(routineId.replace(/[^0-9]/g, "")) || 0;
    return colors[idNumber % colors.length];
  };

  const goToToday = () => {
    const today = new Date();
    setSelectedDay(today);
    setCurrentMonth(today);

    // Auto-scroll the left bar to the current day.
    setTimeout(() => {
      const todayIndex = monthDays.findIndex((day) => isSameDay(day, today));
      if (todayIndex !== -1 && leftScrollRef.current) {
        leftScrollRef.current.scrollTo({
          y: todayIndex * 60,
          animated: true,
        });
      }
    }, 100);
  };

  const changeMonth = (direction: "next" | "prev") => {
    const newMonth =
      direction === "next"
        ? addMonths(currentMonth, 1)
        : subMonths(currentMonth, 1);
    setCurrentMonth(newMonth);
  };

  const hasWorkouts = (day: Date) => {
    const dayNum = day.getDate();
    const month = day.getMonth() + 1;
    const year = day.getFullYear();

    return workoutHistory.some(
      (workout) =>
        workout.date.day === dayNum &&
        workout.date.month === month &&
        workout.date.year === year,
    );
  };

  // Animation interpolations
  const iconTranslateX = iconPosition.interpolate({
    inputRange: [0, 1],
    outputRange: [-150, width + 50],
  });

  const filteredWorkouts = getFilteredWorkouts().sort((a, b) => {
    const timeA = a.startTime || "00:00";
    const timeB = b.startTime || "00:00";
    return timeA.localeCompare(timeB);
  });
  return (
    <View style={styles.container}>
      <View style={styles.titleContainer}>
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
        <Text style={styles.titleText}>{t("WorkoutHistoryScreen.title")}</Text>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={goToToday}
          style={styles.todayButton}
        >
          <Calendar1 color={colors.primary} variant="Bold" size={24} />
        </TouchableOpacity>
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
                  transform: [{ translateX: iconTranslateX }],
                },
              ]}
            >
              <Text
                style={{
                  color: colors.textPrimary,
                  fontFamily: "Manrope-Bold",
                  paddingRight: 20,
                }}
              >
                dooooooooooit
              </Text>
            </Animated.View>
          </View>
        </View>
      </Animated.View>

      <View
        style={[
          styles.mainContent,
          { marginBottom: responsiveSize(80, 80, 80) + insets.bottom },
        ]}
      >
        {/* Barra lateral izquierda con días */}
        <View style={styles.leftSidebar}>
          <ScrollView
            ref={leftScrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.daysContainer}
          >
            {monthDays.map((day, index) => {
              const isSelected = isSameDay(day, selectedDay);
              const isTodayDay = isToday(day);
              const hasWorkoutData = hasWorkouts(day);

              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.dayItem,
                    isTodayDay && styles.todayDayItem,
                    isSelected && styles.selectedDayItem,
                  ]}
                  onPress={() => setSelectedDay(day)}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      isTodayDay && styles.todayDayNumber,
                      isSelected && styles.selectedDayNumber,
                    ]}
                  >
                    {format(day, "dd")}
                  </Text>
                  <Text
                    style={[
                      styles.dayName,
                      isTodayDay && styles.todayDayName,
                      isSelected && styles.selectedDayName,
                    ]}
                  >
                    {format(day, "EEE", {
                      locale: supportedLocales[i18n.language] || enUS,
                    }).toLowerCase()}
                  </Text>
                  {hasWorkoutData && (
                    <View
                      style={[
                        styles.workoutIndicator,
                        isSelected && styles.selectedWorkoutIndicator,
                      ]}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {/* Gradient superior */}
          <LinearGradient
            colors={[
              withAlpha(colors.surfaceElevated, 0.98),
              withAlpha(colors.surfaceElevated, 0),
            ]}
            locations={[0, 1]}
            style={styles.topGradient}
            pointerEvents="none"
          />
          {/* Gradient inferior */}
          <LinearGradient
            colors={[
              withAlpha(colors.surfaceElevated, 0),
              withAlpha(colors.surfaceElevated, 0.98),
            ]}
            locations={[0, 1]}
            style={styles.bottomGradient}
            pointerEvents="none"
          />
        </View>

        {/* Contenido principal */}
        <View style={styles.rightContent}>
          {/* Navegación de mes */}
          <View style={styles.monthNavigation}>
            <Text style={styles.monthText}>
              {format(currentMonth, "MMMM yyyy", {
                locale: supportedLocales[i18n.language] || enUS,
              })}
            </Text>
            <View style={styles.monthSwitcher}>
              <TouchableOpacity
                onPress={() => changeMonth("prev")}
                style={styles.monthArrow}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t("WorkoutHistoryScreen.previousMonth")}
              >
                <Ionicons
                  name="chevron-back"
                  size={responsiveSize(17, 18, 19)}
                  color="#b2b2b4"
                />
              </TouchableOpacity>

              <View style={styles.monthSwitcherDivider} />

              <TouchableOpacity
                onPress={() => changeMonth("next")}
                style={styles.monthArrow}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t("WorkoutHistoryScreen.nextMonth")}
              >
                <Ionicons
                  name="chevron-forward"
                  size={responsiveSize(17, 18, 19)}
                  color="#b2b2b4"
                />
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView
            ref={rightScrollRef}
            style={styles.workoutList}
            contentContainerStyle={
              filteredWorkouts.length === 0
                ? styles.emptyContentContainer
                : undefined
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="transparent"
                colors={["transparent"]}
                progressBackgroundColor="transparent"
                progressViewOffset={-300}
              />
            }
          >
            {filteredWorkouts.length > 0 ? (
              <>
                <View style={styles.timelineList}>
                  {filteredWorkouts.map((workout, index) => {
                    const workoutColor = getBarColor(
                      workout.routineId || workout.routineName || "",
                    );
                    const isLast = index === filteredWorkouts.length - 1;

                    return (
                      <View
                        key={`${workout.routineId || workout.routineName}-${workout.startTime || index}-${index}`}
                        style={styles.timelineRow}
                      >
                        <Text style={styles.timelineTime}>
                          {workout.startTime || "--:--"}
                        </Text>

                        <TouchableOpacity
                          style={styles.timelineCard}
                          onPress={() => openRoutineDetails(workout)}
                          activeOpacity={0.72}
                        >
                          <View
                            style={[
                              styles.timelineAccent,
                              { backgroundColor: workoutColor },
                            ]}
                          />

                          <View style={styles.timelineCardContent}>
                            <View style={styles.timelineCardHeader}>
                              <Text
                                style={styles.timelineWorkoutName}
                                numberOfLines={1}
                              >
                                {workout.routineName}
                              </Text>
                            </View>

                            <Text style={styles.timelineMeta} numberOfLines={1}>
                              {formatDuration(workout.duration ?? 0)} ·{" "}
                              {getWorkoutDetails(workout)}
                            </Text>
                          </View>

                          <Ionicons
                            name="chevron-forward"
                            size={responsiveSize(14, 15, 16)}
                            color="#66666a"
                          />
                        </TouchableOpacity>

                        {!isLast && (
                          <View style={styles.timelineConnector}>
                            <View style={styles.timelineLine} />
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>
                  {t("WorkoutHistoryScreen.noWorkoutsTitle")}
                </Text>
                <Text style={styles.emptySubtext}>
                  {t("WorkoutHistoryScreen.noWorkoutsSubtitle")}
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      <RoutineHistory ref={routineHistoryRef} onClose={() => {}} />
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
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
      width: responsiveSize(140, 150, 160),
      height: responsiveSize(28, 32, 36),
      justifyContent: "center",
      alignItems: "center",
      position: "absolute",
      left: 0,
      top: "50%",
      marginTop: responsiveSize(-14, -16, -18),
    },
    titleContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: responsiveSize(30, 40, 40),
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
      fontSize: responsiveSize(24, 28, 28),
      fontFamily: "Poppins-Bold",
      letterSpacing: -1,
      color: c.textPrimary,
    },
    todayButton: {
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
    monthNavigation: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: c.surfaceMuted,
      borderTopRightRadius: 18,
      borderTopWidth: 1,
      borderRightWidth: 1,
      borderColor: c.border,
      paddingHorizontal: responsiveSize(16, 20, 24),
      paddingVertical: responsiveSize(12, 14, 16),
    },
    monthSwitcher: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    monthArrow: {
      height: responsiveSize(34, 38, 40),
      width: responsiveSize(34, 38, 40),
      justifyContent: "center",
      alignItems: "center",
    },
    monthSwitcherDivider: {
      width: StyleSheet.hairlineWidth,
      height: "50%",
      backgroundColor: c.surface,
    },
    monthText: {
      fontSize: responsiveSize(16, 18, 20),
      fontFamily: "Manrope-SemiBold",
      color: c.textPrimary,
      textTransform: "capitalize",
      flexShrink: 1,
      marginRight: 10,
    },
    mainContent: {
      flex: 1,
      flexDirection: "row",
    },
    leftSidebar: {
      width: responsiveSize(60, 70, 80),
      backgroundColor: c.surface,
      borderTopLeftRadius: 18,
      borderBottomLeftRadius: 18,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderBottomWidth: 1,
      borderColor: c.border,
      position: "relative",
      overflow: "hidden",
    },
    topGradient: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: responsiveSize(64, 78, 92),
      zIndex: 999,
    },
    bottomGradient: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: responsiveSize(64, 78, 92),
      zIndex: 999,
    },
    daysContainer: {
      paddingVertical: responsiveSize(8, 10, 12),
    },
    dayItem: {
      height: responsiveSize(50, 60, 70),
      alignItems: "center",
      justifyContent: "center",
      marginVertical: responsiveSize(1, 2, 3),
      marginHorizontal: responsiveSize(6, 8, 10),
      borderRadius: 12,
      position: "relative",
    },
    selectedDayItem: {
      backgroundColor: c.primary,
    },
    todayDayItem: {
      backgroundColor: c.surfaceMuted,
    },
    dayNumber: {
      fontSize: responsiveSize(16, 18, 20),
      fontFamily: "Manrope-Bold",
      color: c.textPrimary,
    },
    dayName: {
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      color: c.textSecondary,
    },
    selectedDayNumber: {
      color: c.primaryContrast,
    },
    selectedDayName: {
      color: c.textTertiary,
    },
    todayDayNumber: {
      color: c.textPrimary,
    },
    todayDayName: {
      color: c.textSecondary,
    },
    workoutIndicator: {
      position: "absolute",
      top: responsiveSize(4, 5, 6),
      width: responsiveSize(3, 4, 5),
      height: responsiveSize(3, 4, 5),
      borderRadius: responsiveSize(1.5, 2, 2.5),
      backgroundColor: "#ff4500",
    },
    selectedWorkoutIndicator: {
      backgroundColor: "#ff4500",
    },
    rightContent: {
      flex: 1,
    },
    workoutList: {
      flex: 1,
      paddingHorizontal: responsiveSize(16, 20, 20),
      paddingTop: responsiveSize(12, 14, 16),
      backgroundColor: c.surfaceMuted,
      borderBottomRightRadius: 18,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderColor: c.border,
    },
    timelineList: {
      marginTop: responsiveSize(18, 22, 26),
      paddingBottom: responsiveSize(18, 22, 26),
    },
    timelineRow: {
      width: "100%",
    },
    timelineTime: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      marginLeft: responsiveSize(8, 8, 8),
      marginBottom: responsiveSize(6, 7, 8),
    },
    timelineCard: {
      width: "100%",
      backgroundColor: c.surface,
      minHeight: responsiveSize(60, 66, 72),
      flexDirection: "row",
      alignItems: "center",
      borderRadius: responsiveSize(13, 14, 15),
      paddingRight: responsiveSize(9, 11, 13),
      overflow: "hidden",
    },
    timelineAccent: {
      width: responsiveSize(8, 8, 8),
      height: responsiveSize(32, 34, 34),
      borderRadius: 4,
      marginLeft: responsiveSize(6, 7, 8),
      marginRight: responsiveSize(9, 11, 13),
    },
    timelineCardContent: {
      flex: 1,
      paddingVertical: responsiveSize(9, 10, 11),
      paddingRight: 6,
    },
    timelineCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    timelineWorkoutName: {
      flex: 1,
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 16),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      marginRight: 6,
    },
    timelineMeta: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 13),
      fontFamily: "Manrope-Regular",
      marginTop: responsiveSize(3, 4, 5),
      includeFontPadding: false,
    },
    timelineConnector: {
      height: responsiveSize(18, 20, 22),
      justifyContent: "center",
    },
    timelineLine: {
      width: responsiveSize(1, 1.5, 2),
      height: "50%",
      marginLeft: responsiveSize(8, 11, 10.5),
      backgroundColor: c.textSecondary,
      borderRadius: 2,
    },
    emptyContentContainer: {
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingBottom: responsiveSize(112, 114, 116),
    },
    emptyContainer: {
      padding: responsiveSize(30, 40, 50),
      alignItems: "center",
      justifyContent: "center",
    },
    emptyText: {
      color: c.textSecondary,
      fontSize: responsiveSize(16, 18, 20),
      fontFamily: "Manrope-Medium",
      marginTop: responsiveSize(12, 15, 18),
      textAlign: "center",
    },
    emptySubtext: {
      color: c.textTertiary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Regular",
    },
  });

export default WorkoutHistoryScreen;
