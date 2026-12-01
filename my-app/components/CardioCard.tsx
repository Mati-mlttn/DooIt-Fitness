import {
  STORAGE_KEYS,
  routineNotificationConfigKey,
} from "@/constants/storageKeys";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type LayoutChangeEvent,
  Animated,
  Dimensions,
} from "react-native";
import {
  MaterialCommunityIcons,
  FontAwesome6,
  Entypo,
} from "@expo/vector-icons";
import { useRef, useState, useEffect, useCallback } from "react";
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NotificationModal, {
  NotificationModalRef,
} from "@/components/NotificationModal";
import CardInfo, { CardInfoRef } from "@/components/CardInfo";
import { useNotifications } from "@/services/useNotifications";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import cardio_en from "@/assets/cardio_en.json";
import cardio_es from "@/assets/cardio_es.json";
import { Clock } from "iconsax-react-native";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import { getMuscleChipColors } from "@/constants/muscleColors";
import { logger } from "@/utils/logger";
import type { SavedCardioWorkout } from "@/types/workout";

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

const getTranslatedExerciseName = (exerciseId: string) => {
  const currentLang = i18n.language || "en";
  const exercises = currentLang.startsWith("es") ? cardio_es : cardio_en;

  const exercise = exercises.find((ex) => ex.exerciseId === exerciseId);
  return exercise ? exercise.name : "Exercise not found";
};

interface CardioCardProps {
  cardio: SavedCardioWorkout;
  onDelete: (cardioId: string) => void;
  onPress: (cardio: SavedCardioWorkout) => void;
  onLayout: (event: LayoutChangeEvent, cardioId: string) => void;
  onLongPress?: () => void;
  isDragging?: boolean;
  onShowToast?: (message: string) => void;
}

// Colors for the different chip types
const CHIP_COLORS = {
  duration: {
    background: "rgba(128, 128, 128, 0.2)",
    text: "#adadaf",
  },
  calories: {
    background: "#E74C3C1a",
    text: "#E74C3C",
  },
  muscles: {
    background: "rgba(52, 199, 89, 0.2)",
    text: "#34C759",
  },
};

export default function CardioCard({
  cardio,
  onDelete,
  onPress,
  onLayout,
  onLongPress,
  isDragging = false,
  onShowToast,
}: CardioCardProps) {
  const [hasNotification, setHasNotification] = useState(false);
  const notificationModalRef = useRef<NotificationModalRef>(null);
  const infoModalRef = useRef<CardInfoRef>(null);
  const { cancelRoutineNotifications } = useNotifications();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [slideAnim] = useState(new Animated.Value(0));
  const [cardOpacity] = useState(new Animated.Value(1));

  const isDeleting = useRef(false);

  const openInfoModal = async () => {
    infoModalRef.current?.present();
  };

  const handleInfoClosed = () => {
    infoModalRef.current?.dismiss();
  };

  const openNotificationModal = async () => {
    notificationModalRef.current?.present();
  };

  const handleNotificationSaved = () => {
    checkNotification();
  };

  const handleNotificationClosed = () => {
    notificationModalRef.current?.dismiss();

    checkNotification();
  };

  const checkNotification = useCallback(async () => {
    try {
      const data = await AsyncStorage.getItem(
        STORAGE_KEYS.routineNotifications,
      );
      const all = data ? JSON.parse(data) : {};
      setHasNotification(!!(all[cardio.name] && all[cardio.name].length > 0));
    } catch {
      setHasNotification(false);
    }
  }, [cardio.name]);

  useEffect(() => {
    checkNotification();
  }, [checkNotification]);

  const formatDuration = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  };

  const getAllMuscles = () => {
    const allMuscles = cardio.exercises.flatMap(
      (exercise) => exercise.primaryMuscles || [],
    );

    return [...new Set(allMuscles)];
  };

  const handleDelete = async (cardioId: string) => {
    if (isDeleting.current) return;
    isDeleting.current = true;

    try {
      await cancelRoutineNotifications(cardio.name);

      await AsyncStorage.removeItem(routineNotificationConfigKey(cardio.name));
    } catch (error) {
      logger.error("Error canceling notifications:", error);
    }

    Animated.sequence([
      Animated.timing(cardOpacity, {
        toValue: 0.8,
        duration: 100,
        useNativeDriver: true,
      }),

      Animated.timing(slideAnim, {
        toValue: -500,
        duration: 300,
        useNativeDriver: true,
      }),

      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDelete(cardioId);
      isDeleting.current = false;
    });
  };

  const muscles = getAllMuscles();

  return (
    <Animated.View
      style={[
        styles.cardioCard,
        isDragging && styles.draggingCard,
        {
          transform: [{ translateX: slideAnim }],
          opacity: cardOpacity,
        },
      ]}
      onLayout={(event) => onLayout(event, cardio.id)}
    >
      <TouchableOpacity
        style={styles.cardTouchable}
        onPress={() => onPress(cardio)}
        onLongPress={onLongPress}
        activeOpacity={isDragging ? 1 : 0.7}
        delayLongPress={300}
      >
        <View style={styles.cardioCardHeader}>
          <Text style={styles.cardioCardTitle}>{cardio.name}</Text>
          <View style={{ flexDirection: "row", gap: 5 }}>
            <TouchableOpacity
              style={
                hasNotification
                  ? styles.hasNotificationButton
                  : styles.notificationButton
              }
              onPress={openNotificationModal}
            >
              <MaterialCommunityIcons
                name={hasNotification ? "bell-ring" : "bell-outline"}
                size={responsiveSize(15, 17, 19)}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            <TouchableOpacity style={styles.dotsButton} onPress={openInfoModal}>
              <Entypo
                name="dots-three-horizontal"
                size={responsiveSize(15, 16, 17)}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.cardioExercisesList}>
          {cardio.exercises.slice(0, 5).map((exercise, index) => (
            <View key={exercise.exerciseId} style={styles.exerciseDetailRow}>
              <View style={styles.numberCircle}>
                <Text style={styles.numberText}>{index + 1}</Text>
              </View>

              <Text style={styles.cardioExerciseItem}>
                {getTranslatedExerciseName(exercise.exerciseId)}
              </Text>
            </View>
          ))}

          {cardio.exercises.length > 5 && (
            <View style={styles.moreExercisesContainer}>
              <View style={styles.moreExercisesCircle}>
                <Text style={styles.moreExercisesText}>
                  +{cardio.exercises.length - 5}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.chipsContainer}>
          {/* Chip de Duración */}
          <View
            style={[
              styles.chip,
              { backgroundColor: CHIP_COLORS.duration.background },
            ]}
          >
            <Clock size={14} color={CHIP_COLORS.duration.text} variant="Bold" />
            <Text
              style={[styles.chipText, { color: CHIP_COLORS.duration.text }]}
            >
              {formatDuration(cardio.totalDuration)}
            </Text>
          </View>

          {/* Chip de Calorías */}
          <View
            style={[
              styles.chip,
              { backgroundColor: CHIP_COLORS.calories.background },
            ]}
          >
            <FontAwesome6
              name="fire"
              size={12}
              color={CHIP_COLORS.calories.text}
            />
            <Text
              style={[styles.chipText, { color: CHIP_COLORS.calories.text }]}
            >
              {cardio.totalCalories} kcal
            </Text>
          </View>

          {/* Chips de Músculos trabajados */}
          {muscles.slice(0, 3).map((muscleKey) => {
            const muscleColor = getMuscleChipColors(muscleKey, colors.mode);

            return (
              <View
                key={muscleKey}
                style={[
                  styles.chip,
                  { backgroundColor: muscleColor.background },
                ]}
              >
                <Text
                  style={[styles.chipText, { color: muscleColor.text }]}
                  numberOfLines={1}
                >
                  {t(`muscles.${muscleKey}`)}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Drag indicator */}
        {isDragging && (
          <View style={styles.dragIndicator}>
            <MaterialCommunityIcons
              name="drag-vertical"
              size={responsiveSize(14, 16, 18)}
              color="#666"
            />
          </View>
        )}
      </TouchableOpacity>
      <NotificationModal
        ref={notificationModalRef}
        onClose={handleNotificationClosed}
        routineName={cardio.name}
        onNotificationSaved={handleNotificationSaved}
        onShowToast={onShowToast}
      />

      <CardInfo
        ref={infoModalRef}
        onClose={handleInfoClosed}
        routineName={cardio.name}
        onDelete={() => handleDelete(cardio.id)}
      />
    </Animated.View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    cardioCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: responsiveSize(8, 10, 10),
      elevation: 1,
      shadowColor: c.shadow,
    },
    cardTouchable: {
      padding: responsiveSize(14, 16, 16),
    },
    draggingCard: {
      opacity: 0.9,
      transform: [{ scale: 1.02 }],
      shadowOffset: { width: 0, height: responsiveSize(6, 8, 10) },
      shadowOpacity: 0.4,
      shadowRadius: responsiveSize(10, 12, 14),
      elevation: 2,
      backgroundColor: c.surfaceMuted,
      borderColor: c.border,
      borderWidth: 1,
      shadowColor: c.shadow,
    },
    cardioCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(10, 12, 12),
    },
    cardioCardTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(16, 18, 18),
      fontFamily: "Manrope-SemiBold",
    },
    chipsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      alignItems: "center",
    },
    chip: {
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 7,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    chipText: {
      fontSize: 12,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
      textTransform: "capitalize",
    },
    cardioExercisesList: {
      marginBottom: responsiveSize(7, 9, 9),
    },
    exerciseDetailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(2, 2, 2),
    },
    numberCircle: {
      width: responsiveSize(18, 18, 18),
      height: responsiveSize(18, 18, 18),
      borderRadius: responsiveSize(9, 9, 10),
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      marginRight: responsiveSize(3, 4, 5),
    },
    numberText: {
      color: c.textTertiary,
      fontFamily: "Manrope-Bold",
      fontSize: responsiveSize(10, 10, 10),
      includeFontPadding: false,
    },
    cardioExerciseItem: {
      flex: 1,
      color: c.textSecondary,
      fontSize: responsiveSize(14, 14, 14),
      marginBottom: responsiveSize(1, 2, 2),
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
      textTransform: "capitalize",
    },
    moreExercisesContainer: {
      marginTop: responsiveSize(3, 4, 4),
      flexDirection: "row",
      alignItems: "center",
    },
    moreExercisesCircle: {
      backgroundColor: c.surfaceMuted,
      borderRadius: responsiveSize(13, 15, 17),
      paddingHorizontal: responsiveSize(7, 8, 8),
      paddingVertical: responsiveSize(2, 3, 3),
      justifyContent: "center",
      alignItems: "center",
    },
    moreExercisesText: {
      color: c.textTertiary,
      fontFamily: "Manrope-Bold",
      fontSize: responsiveSize(8, 10, 10),
    },
    dragIndicator: {
      position: "absolute",
      top: "45%",
      right: 15,
      backgroundColor: "rgba(255, 255, 255, 0.1)",
      borderRadius: responsiveSize(10, 12, 14),
      paddingVertical: responsiveSize(20, 20, 30),
      padding: responsiveSize(3, 4, 5),
    },
    dotsButton: {
      height: responsiveSize(24, 27, 30),
      width: responsiveSize(24, 27, 30),
      borderRadius: 50,
      justifyContent: "center",
      alignItems: "center",
    },
    notificationButton: {
      height: responsiveSize(24, 27, 30),
      width: responsiveSize(24, 27, 30),
      borderRadius: 50,
      justifyContent: "center",
      alignItems: "center",
    },
    hasNotificationButton: {
      height: responsiveSize(24, 27, 30),
      width: responsiveSize(24, 27, 30),
      borderRadius: 50,
      justifyContent: "center",
      alignItems: "center",
    },
  });
