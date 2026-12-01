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
import { Entypo, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRef, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CardInfo, { CardInfoRef } from "@/components/CardInfo";
import NotificationModal, {
  NotificationModalRef,
} from "@/components/NotificationModal";
import { useNotifications } from "@/services/useNotifications";
import { useTranslation } from "react-i18next";
import React from "react";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import {
  getMuscleChipColors,
  getMuscleChipFallback,
} from "@/constants/muscleColors";
import { logger } from "@/utils/logger";
import type { Routine } from "@/types/workout";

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

interface RoutineCardProps {
  routine: Routine;
  onDelete: (routineId: string) => void;
  onPress: (routine: Routine) => void;
  onLayout: (event: LayoutChangeEvent, routineId: string) => void;
  onLongPress?: () => void;
  isDragging?: boolean;
  onShowToast?: (message: string) => void;
}

export default function RoutineCard({
  routine,
  onDelete,
  onPress,
  onLayout,
  onLongPress,
  isDragging = false,
  onShowToast,
}: RoutineCardProps) {
  const [hasNotification, setHasNotification] = useState(false);
  const notificationModalRef = useRef<NotificationModalRef>(null);
  const infoModalRef = useRef<CardInfoRef>(null);
  const { cancelRoutineNotifications } = useNotifications();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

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
      setHasNotification(!!(all[routine.name] && all[routine.name].length > 0));
    } catch {
      setHasNotification(false);
    }
  }, [routine.name]);

  useEffect(() => {
    checkNotification();
  }, [checkNotification]);
  const [slideAnim] = useState(new Animated.Value(0));
  const [cardOpacity] = useState(new Animated.Value(1));

  const getAllMuscles = () => {
    const allMuscles = routine.exercises.flatMap(
      (exercise) => exercise.primaryMuscles || exercise.targetMuscles || [],
    );

    return [...new Set(allMuscles)];
  };

  const getMuscleColor = (muscleKey: string) => {
    return getMuscleChipColors(muscleKey, colors.mode);
  };

  const getTranslatedMuscleName = (muscleKey: string) => {
    return t(`muscles.${muscleKey}`) || muscleKey;
  };

  const handleDelete = async (routineId: string) => {
    if (isDeleting.current) return;
    isDeleting.current = true;

    try {
      await cancelRoutineNotifications(routine.name);
      await AsyncStorage.removeItem(routineNotificationConfigKey(routine.name));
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
      onDelete(routineId);
      isDeleting.current = false;
    });
  };
  const muscles = getAllMuscles();
  const plusChip = getMuscleChipFallback(colors.mode);
  return (
    <>
      <Animated.View
        style={[
          styles.routineCard,
          isDragging && styles.draggingCard,
          {
            transform: [{ translateX: slideAnim }],
            opacity: cardOpacity,
          },
        ]}
        onLayout={(event) => onLayout(event, routine.id)}
      >
        <TouchableOpacity
          style={styles.cardTouchable}
          onPress={() => onPress(routine)}
          onLongPress={onLongPress}
          activeOpacity={isDragging ? 1 : 0.7}
          delayLongPress={300}
        >
          <View style={styles.routineCardHeader}>
            <Text style={styles.routineCardTitle}>{routine.name}</Text>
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
              <TouchableOpacity
                style={styles.dotsButton}
                onPress={openInfoModal}
              >
                <Entypo
                  name="dots-three-horizontal"
                  size={responsiveSize(15, 16, 17)}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.routineExercisesList}>
            {routine.exercises.slice(0, 5).map((exercise, index) => (
              <View key={exercise.id} style={styles.exerciseDetailRow}>
                <View style={styles.numberCircle}>
                  <Text style={styles.numberText}>{index + 1}</Text>
                </View>
                <Text style={styles.routineExerciseItem}>{exercise.name}</Text>
              </View>
            ))}

            {routine.exercises.length > 5 && (
              <View style={styles.moreExercisesContainer}>
                <View style={styles.moreExercisesCircle}>
                  <Text style={styles.moreExercisesText}>
                    +{routine.exercises.length - 5}
                  </Text>
                </View>
              </View>
            )}
          </View>
          <View style={styles.chipsContainer}>
            {/* Chips de Músculos trabajados */}
            {muscles.slice(0, 4).map((muscle, index) => {
              const muscleColor = getMuscleColor(muscle);
              const translatedMuscle = getTranslatedMuscleName(muscle);
              return (
                <View
                  key={index}
                  style={[
                    styles.chip,
                    { backgroundColor: muscleColor.background },
                  ]}
                >
                  <Text
                    style={[styles.chipText, { color: muscleColor.text }]}
                    numberOfLines={1}
                  >
                    {translatedMuscle}
                  </Text>
                </View>
              );
            })}

            {/* Mostrar +X si hay más músculos */}
            {muscles.length > 4 && (
              <View
                style={[styles.chip, { backgroundColor: plusChip.background }]}
              >
                <Text style={[styles.chipText, { color: plusChip.text }]}>
                  +{muscles.length - 4}
                </Text>
              </View>
            )}
          </View>
          {/* Indicador visual de drag cuando está siendo arrastrado */}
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
      </Animated.View>
      <NotificationModal
        ref={notificationModalRef}
        onClose={handleNotificationClosed}
        routineName={routine.name}
        onNotificationSaved={handleNotificationSaved}
        onShowToast={onShowToast}
      />

      <CardInfo
        ref={infoModalRef}
        onClose={handleInfoClosed}
        routineName={routine.name}
        onDelete={() => handleDelete(routine.id)}
      />
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    routineCard: {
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
    routineCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(10, 12, 12),
    },
    routineCardTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(16, 18, 18),
      fontFamily: "Manrope-SemiBold",
    },
    routineExercisesList: {
      marginBottom: responsiveSize(7, 9, 9),
    },
    routineExerciseItem: {
      flex: 1,
      color: c.textSecondary,
      fontSize: responsiveSize(14, 14, 14),
      marginBottom: responsiveSize(1, 2, 2),
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
      textTransform: "capitalize",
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
    },
    chipText: {
      fontSize: 12,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
      textTransform: "capitalize",
    },
  });
