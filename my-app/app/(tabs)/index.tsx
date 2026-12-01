import { STORAGE_KEYS } from "@/constants/storageKeys";
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Pressable,
  Dimensions,
  Image,
  type LayoutChangeEvent,
  Animated,
  BackHandler,
} from "react-native";
import { useState, useEffect, useCallback, useRef } from "react";
import { FontAwesome6, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import exercises from "@/assets/exercises_es.json";
import { BottomSheetModal, BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import DraggableFlatList, {
  RenderItemParams,
} from "react-native-draggable-flatlist";
import RoutineDetailBottomSheet from "@/components/RoutineDetail";
import CardioDetailBottomSheet from "@/components/CardioDetail";
import RoutineHelp, { RoutineHelpRef } from "@/components/RoutineHelp";
import CreateCardio, { type CreateCardioRef } from "@/components/CreateCardio";
import { useTranslation } from "react-i18next";
import DynamicToast from "@/components/DynamicToast";
import LottieView from "lottie-react-native";
import ConfettiIM from "@/assets/animations/Confetti_IM.json";
import RoutineCard from "@/components/RoutineCard";
import CardioCard from "@/components/CardioCard";
import CreateRoutineForm, {
  CreateRoutineFormRef,
} from "@/components/CreateRoutineForm";
import EmptyRoutinesState from "@/components/EmptyRoutinesState";
import React from "react";
import { Book } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import {
  DEFAULT_REPS,
  MAX_REPS,
  MAX_ROUTINE_NAME_LENGTH,
  MAX_SETS_PER_EXERCISE,
  MIN_REPS,
} from "@/constants/RoutineLimits";
import type { ExerciseSetValueUpdate } from "@/constants/RoutineLimits";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import ReanimatedAnimated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type {
  ExerciseInput,
  Routine,
  RoutineExercise,
  SavedCardioWorkout,
} from "@/types/workout";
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

// Lista estable: no se reconstruye al renderizar la pantalla.
const EXERCISES_DATA = exercises.map((exercise) => ({
  id: exercise.id,
  name: exercise.name,
  level: exercise.level,
  primaryMuscles: exercise.primaryMuscles,
}));

type SavedItem = Routine | SavedCardioWorkout;

export default function RoutinesScreen() {
  const [routineName, setRoutineNameRaw] = useState("");
  const [selectedExercises, setSelectedExercises] = useState<RoutineExercise[]>(
    [],
  );
  const [savedRoutines, setSavedRoutines] = useState<SavedItem[]>([]);
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
  const [, setCardHeights] = useState<Record<string, number>>({});
  const [selectedCardio, setSelectedCardio] =
    useState<SavedCardioWorkout | null>(null);
  const { colors } = useTheme();
  const isDark = colors.mode === "dark";

  const styles = useThemedStyles(makeStyles);

  const [showConfetti, setShowConfetti] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = Dimensions.get("window");

  // Refs
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const createRoutineFormRef = useRef<CreateRoutineFormRef>(null);
  const createCardioRef = useRef<CreateCardioRef>(null);
  const routineHelpRef = useRef<RoutineHelpRef>(null);
  const cardioBottomSheetRef = useRef<BottomSheetModal>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const buttonWidth = useSharedValue(responsiveSize(55, 55, 60));
  const buttonHeight = useSharedValue(responsiveSize(55, 55, 60));
  const buttonBorderRadius = useSharedValue(50);
  const isExpanded = useSharedValue(false);

  const progress = useDerivedValue(() =>
    isExpanded.value
      ? withTiming(1, { duration: 300 })
      : withTiming(0, { duration: 300 }),
  );

  // Callbacks
  const handleClose = () => {
    bottomSheetModalRef.current?.close();
  };

  const handleCardioPress = useCallback((cardio: SavedCardioWorkout) => {
    setSelectedCardio(cardio);
    cardioBottomSheetRef.current?.present();
  }, []);

  const handleCloseCardioSheet = useCallback(() => {
    cardioBottomSheetRef.current?.close();
  }, []);

  const handlePresentModalPress = useCallback((routine: Routine) => {
    setSelectedRoutine(routine);
    bottomSheetModalRef.current?.present();
  }, []);

  const setRoutineName = useCallback((name: string) => {
    setRoutineNameRaw(name.slice(0, MAX_ROUTINE_NAME_LENGTH));
  }, []);

  const openRoutineHelp = () => {
    routineHelpRef.current?.present();
    setIsHelpOpen(true);
  };

  const startRoutineCreationFromHelp = () => {
    routineHelpRef.current?.dismiss();
    setIsHelpOpen(false);

    setTimeout(() => {
      handleExpandButton();
    }, 300);
  };

  useEffect(() => {
    const handleBackPress = () => {
      if (isHelpOpen) {
        routineHelpRef.current?.dismiss();
        setIsHelpOpen(false);
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBackPress,
    );

    return () => subscription.remove();
  }, [isHelpOpen]);

  const handleSheetChanges = useCallback((index: number) => {}, []);

  const handleWorkoutEnd = useCallback(() => {
    bottomSheetModalRef.current?.close();

    // Activar confeti y toast
    setShowConfetti(true);
    setToastMessage(t("RoutineDetailBottomSheet.toastMessage"));
    setShowToast(true);

    setTimeout(() => {
      setShowConfetti(false);
    }, 4000);

    setTimeout(() => {
      setShowToast(false);
    }, 3000);
  }, [t]);

  const handleShowToast = useCallback((message: string) => {
    setToastMessage(message);
    setShowToast(true);

    setTimeout(() => {
      setShowToast(false);
    }, 2000);
  }, []);

  const handleExpandButton = () => {
    if (!isExpanded.value) {
      buttonWidth.value = withSpring(screenWidth - responsiveSize(32, 32, 48), {
        damping: 18,
        stiffness: 150,
      });
      buttonHeight.value = withSpring(responsiveSize(270, 270, 320), {
        damping: 18,
        stiffness: 150,
      });
      buttonBorderRadius.value = withSpring(20);
      isExpanded.value = true;
    }
  };

  const handleCollapseButton = () => {
    if (isExpanded.value) {
      buttonWidth.value = withTiming(responsiveSize(50, 55, 60), {
        duration: 300,
      });
      buttonHeight.value = withTiming(responsiveSize(50, 55, 60), {
        duration: 300,
      });
      buttonBorderRadius.value = withTiming(50, { duration: 300 });
      isExpanded.value = false;
    }
  };

  const handleRoutineTypeSelection = (type: "cardio" | "muscle") => {
    if (type === "muscle") {
      handleCollapseButton();
      setTimeout(() => {
        createRoutineFormRef.current?.present();
      }, 300);
    } else if (type === "cardio") {
      handleCollapseButton();
      setTimeout(() => {
        createCardioRef.current?.present();
      }, 300);
    }
  };

  const handleDragEnd = async ({ data }: { data: SavedItem[] }) => {
    setSavedRoutines(data);

    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.fitnessRoutines,
        JSON.stringify(data),
      );
    } catch (error) {
      logger.error("Error saving reordered routines:", error);
    }
  };

  const isCardioWorkout = (item: SavedItem): item is SavedCardioWorkout =>
    "type" in item && item.type === "cardio";

  const renderRoutineItem = ({
    item,
    drag,
    isActive,
  }: RenderItemParams<SavedItem>) => {
    if (isCardioWorkout(item)) {
      return (
        <CardioCard
          key={item.id}
          cardio={item}
          onDelete={deleteRoutine}
          onPress={handleCardioPress}
          onLayout={(event) => onLayoutCard(event, item.id)}
          onLongPress={drag}
          isDragging={isActive}
          onShowToast={handleShowToast}
        />
      );
    }

    return (
      <RoutineCard
        key={item.id}
        routine={item}
        onDelete={deleteRoutine}
        onPress={handlePresentModalPress}
        onLayout={(event) => onLayoutCard(event, item.id)}
        onLongPress={drag}
        isDragging={isActive}
        onShowToast={handleShowToast}
      />
    );
  };

  const renderHeader = () => (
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

      <Text style={styles.titleText}>{t("routinesScreen.title")}</Text>

      <TouchableOpacity
        activeOpacity={0.7}
        style={styles.helpButton}
        onPress={openRoutineHelp}
      >
        <Book color={colors.primary} variant="Bold" size={24} />
      </TouchableOpacity>
    </View>
  );

  // Efectos
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadSavedRoutines = async () => {
        try {
          const routinesJson = await AsyncStorage.getItem(
            STORAGE_KEYS.fitnessRoutines,
          );
          const normalRoutines = routinesJson ? JSON.parse(routinesJson) : [];

          const cardioJson = await AsyncStorage.getItem(
            STORAGE_KEYS.savedCardioWorkouts,
          );
          const cardioRoutines = cardioJson ? JSON.parse(cardioJson) : [];

          // Combinar ambas listas y eliminar duplicados por ID
          const allRoutines = [...normalRoutines, ...cardioRoutines];

          const uniqueRoutines = allRoutines.filter(
            (routine, index, self) =>
              index === self.findIndex((r) => r.id === routine.id),
          );

          if (isActive) setSavedRoutines(uniqueRoutines);
        } catch (error) {
          logger.error("Error loading routines:", error);
        }
      };

      void loadSavedRoutines();

      return () => {
        isActive = false;
      };
    }, []),
  );

  // Funciones
  const closeRoutineForm = () => {
    createRoutineFormRef.current?.dismiss();
    setRoutineName("");
    setSelectedExercises([]);
  };

  const addExerciseToRoutine = useCallback((exercise: ExerciseInput) => {
    const newExercise: RoutineExercise = {
      ...exercise,
      sets: [{ reps: DEFAULT_REPS }],
      restTime: exercise.restTime || 1,
    };
    setSelectedExercises((currentExercises) => [
      ...currentExercises,
      newExercise,
    ]);
  }, []);

  const updateExerciseSets = useCallback(
    (
      exerciseId: string,
      setIndex: number,
      field: string,
      value: ExerciseSetValueUpdate,
    ) => {
      setSelectedExercises((currentExercises) =>
        currentExercises.map((ex) => {
          if (ex.id !== exerciseId) {
            return ex;
          }

          const updatedSets = [...ex.sets];
          const currentValue = Number(updatedSets[setIndex]?.[field]) || 0;
          const requestedValue =
            typeof value === "function" ? value(currentValue) : value;
          const nextValue =
            field === "reps"
              ? Math.min(MAX_REPS, Math.max(MIN_REPS, requestedValue))
              : requestedValue;

          updatedSets[setIndex] = {
            ...updatedSets[setIndex],
            [field]: nextValue,
          };
          return { ...ex, sets: updatedSets };
        }),
      );
    },
    [],
  );

  const addSetToExercise = useCallback((exerciseId: string) => {
    setSelectedExercises((currentExercises) =>
      currentExercises.map((ex) => {
        if (ex.id === exerciseId) {
          if (ex.sets.length >= MAX_SETS_PER_EXERCISE) {
            return ex;
          }
          return {
            ...ex,
            sets: [...ex.sets, { reps: DEFAULT_REPS }],
          };
        }
        return ex;
      }),
    );
  }, []);

  const updateExerciseRestTime = useCallback(
    (exerciseId: string, restTimeInMinutes: number) => {
      setSelectedExercises((prevExercises) =>
        prevExercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, restTime: restTimeInMinutes } : ex,
        ),
      );
    },
    [],
  );

  const saveRoutine = async () => {
    const newRoutine = {
      id: Date.now().toString(),
      name: routineName,
      exercises: selectedExercises,
      createdAt: new Date().toISOString(),
    };

    const updatedRoutines = [...savedRoutines, newRoutine];
    setSavedRoutines(updatedRoutines);

    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.fitnessRoutines,
        JSON.stringify(updatedRoutines),
      );

      setTimeout(() => {
        setToastMessage(t("CreateRoutineForm.toastMessage"));
        setShowToast(true);
      }, 300);

      setTimeout(() => {
        setShowToast(false);
      }, 2300);
    } catch (error) {
      logger.error("Error saving routines:", error);
      setTimeout(() => {
        setToastMessage("Error al crear la rutina");
        setShowToast(true);
      }, 300);

      setTimeout(() => {
        setShowToast(false);
      }, 2300);
    }

    closeRoutineForm();
  };

  const onLayoutCard = (event: LayoutChangeEvent, routineId: string) => {
    const { height } = event.nativeEvent.layout;
    setCardHeights((prev) => ({
      ...prev,
      [routineId]: height,
    }));
  };

  const deleteRoutine = async (routineId: string) => {
    setSavedRoutines((prev) => prev.filter((r) => r.id !== routineId));

    try {
      // Read both lists directly from AsyncStorage to avoid
      // inconsistencies with the combined in-memory list
      const routinesJson = await AsyncStorage.getItem(
        STORAGE_KEYS.fitnessRoutines,
      );
      const normalRoutines: SavedItem[] = routinesJson
        ? JSON.parse(routinesJson)
        : [];

      const cardioJson = await AsyncStorage.getItem(
        STORAGE_KEYS.savedCardioWorkouts,
      );
      const cardioRoutines: SavedItem[] = cardioJson
        ? JSON.parse(cardioJson)
        : [];

      const updatedNormal = normalRoutines.filter((r) => r.id !== routineId);
      const updatedCardio = cardioRoutines.filter((r) => r.id !== routineId);

      await AsyncStorage.setItem(
        STORAGE_KEYS.fitnessRoutines,
        JSON.stringify(updatedNormal),
      );
      await AsyncStorage.setItem(
        STORAGE_KEYS.savedCardioWorkouts,
        JSON.stringify(updatedCardio),
      );
    } catch (error) {
      logger.error("Error updating routines after delete:", error);
    }
  };

  const removeExerciseFromRoutine = useCallback((exerciseId: string) => {
    setSelectedExercises((currentExercises) =>
      currentExercises.filter((exercise) => exercise.id !== exerciseId),
    );
  }, []);

  const removeSetFromExercise = useCallback(
    (exerciseId: string, setIndex: number) => {
      setSelectedExercises((currentExercises) =>
        currentExercises.map((ex) => {
          if (ex.id === exerciseId && ex.sets.length > 1) {
            const updatedSets = ex.sets.filter(
              (_, index) => index !== setIndex,
            );
            return { ...ex, sets: updatedSets };
          }
          return ex;
        }),
      );
    },
    [],
  );

  const animatedButtonStyle = useAnimatedStyle(() => {
    return {
      width: buttonWidth.value,
      height: buttonHeight.value,
      borderRadius: buttonBorderRadius.value,
    };
  });

  const plusIconStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${progress.value * 45}deg` }],
    };
  });

  const optionsOpacity = useAnimatedStyle(() => {
    return {
      opacity: progress.value,
    };
  });

  return (
    <View
      style={[
        styles.container,
        { marginBottom: responsiveSize(16, 16, 24) + insets.bottom },
      ]}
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
        {savedRoutines.length > 0 ? (
          <DraggableFlatList
            data={savedRoutines}
            onDragEnd={handleDragEnd}
            keyExtractor={(item) => item.id}
            renderItem={renderRoutineItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.savedRoutinesContainer}
            ListHeaderComponent={renderHeader}
          />
        ) : (
          <>
            {renderHeader()}
            <EmptyRoutinesState />
          </>
        )}
      </Animated.View>

      {/* Botón expandible para crear rutina */}
      <ReanimatedAnimated.View
        style={[
          styles.expandableButton,
          animatedButtonStyle,
          { bottom: responsiveSize(80, 80, 90) + insets.bottom },
        ]}
      >
        {/* Opciones expandidas */}
        <ReanimatedAnimated.View
          style={[styles.optionsContainer, optionsOpacity]}
        >
          {/* Opción Cardio */}
          <Pressable
            style={styles.optionItem}
            onPress={() => handleRoutineTypeSelection("cardio")}
          >
            <View style={styles.optionIconContainer}>
              <Image
                source={require("@/assets/icons/running-shoes.png")}
                style={styles.cardioImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>
                {t("routinesScreen.buttonTitleEndurance")}
              </Text>
              <Text style={styles.optionSubtitle}>
                {t("routinesScreen.buttonSubtitleEndurance")}
              </Text>
            </View>
          </Pressable>

          {/* Opción Fuerza */}
          <Pressable
            style={styles.optionItem}
            onPress={() => handleRoutineTypeSelection("muscle")}
          >
            <View style={styles.optionIconContainer}>
              <Image
                source={require("@/assets/icons/strength.png")}
                style={styles.strengthImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>
                {t("routinesScreen.buttonTitleStrength")}
              </Text>
              <Text style={styles.optionSubtitle}>
                {t("routinesScreen.buttonSubtitleStrength")}
              </Text>
            </View>
          </Pressable>
        </ReanimatedAnimated.View>

        <Pressable
          style={styles.mainButtonArea}
          onPress={() => {
            if (!isExpanded.value) {
              handleExpandButton();
            } else {
              handleCollapseButton();
            }
          }}
        >
          <ReanimatedAnimated.View
            style={[styles.plusIconContainer, plusIconStyle]}
          >
            <FontAwesome6
              name="plus"
              size={responsiveSize(16, 20, 24)}
              color={colors.expandableIcon}
            />
          </ReanimatedAnimated.View>
        </Pressable>
      </ReanimatedAnimated.View>

      {/* Formulario de creación de rutina como BottomSheet */}
      <CreateRoutineForm
        ref={createRoutineFormRef}
        onClose={closeRoutineForm}
        routineName={routineName}
        setRoutineName={setRoutineName}
        exercises={EXERCISES_DATA}
        selectedExercises={selectedExercises}
        addExerciseToRoutine={addExerciseToRoutine}
        updateExerciseSets={updateExerciseSets}
        removeExerciseFromRoutine={removeExerciseFromRoutine}
        removeSetFromExercise={removeSetFromExercise}
        addSetToExercise={addSetToExercise}
        saveRoutine={saveRoutine}
        updateExerciseRestTime={updateExerciseRestTime}
      />

      <BottomSheetModal
        ref={bottomSheetModalRef}
        topInset={insets.top}
        onChange={handleSheetChanges}
        enablePanDownToClose={false}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.2}
          />
        )}
        backgroundStyle={{
          backgroundColor: colors.background,
          borderTopWidth: 0.3,
          borderTopColor: colors.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
        handleIndicatorStyle={{ backgroundColor: colors.background }}
      >
        {selectedRoutine && (
          <RoutineDetailBottomSheet
            onClose={handleClose}
            routine={selectedRoutine}
            onWorkoutEnd={handleWorkoutEnd}
          />
        )}
      </BottomSheetModal>

      {/* Bottom Sheet para rutinas de cardio */}
      <BottomSheetModal
        ref={cardioBottomSheetRef}
        topInset={insets.top}
        onChange={handleSheetChanges}
        enablePanDownToClose={false}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.2}
          />
        )}
        backgroundStyle={{
          backgroundColor: colors.background,
          borderTopWidth: 0.3,
          borderTopColor: colors.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
        handleIndicatorStyle={{ backgroundColor: colors.background }}
      >
        {selectedCardio && (
          <CardioDetailBottomSheet
            routine={selectedCardio}
            onClose={handleCloseCardioSheet}
            onWorkoutEnd={handleWorkoutEnd}
          />
        )}
      </BottomSheetModal>

      <RoutineHelp
        ref={routineHelpRef}
        onCreateRoutine={startRoutineCreationFromHelp}
        onClose={() => {
          routineHelpRef.current?.dismiss();
          setIsHelpOpen(false);
        }}
      />

      <CreateCardio
        ref={createCardioRef}
        onClose={() => {
          createCardioRef.current?.dismiss();
        }}
        onCardioCreated={async (newCardio) => {
          setSavedRoutines((prev) => [...prev, newCardio]);

          try {
            const existingCardioJson = await AsyncStorage.getItem(
              STORAGE_KEYS.savedCardioWorkouts,
            );
            const existingCardio = existingCardioJson
              ? JSON.parse(existingCardioJson)
              : [];
            const updatedCardio = [...existingCardio, newCardio];

            await AsyncStorage.setItem(
              STORAGE_KEYS.savedCardioWorkouts,
              JSON.stringify(updatedCardio),
            );
          } catch (error) {
            logger.error("Error saving cardio workout:", error);
          }

          setToastMessage(t("CreateRoutineForm.toastMessage"));
          setShowToast(true);

          setTimeout(() => {
            setShowToast(false);
          }, 2000);
        }}
      />

      {showConfetti && (
        <View
          style={{
            position: "absolute",
            width: screenWidth,
            height: responsiveSize(200, 250, 300),
            top: 0,
            left: 0,
            elevation: 999,
            zIndex: 999,
            justifyContent: "flex-start",
            alignItems: "center",
          }}
        >
          <LottieView
            source={ConfettiIM}
            autoPlay
            loop={false}
            style={{
              width: screenWidth,
              height: "100%",
              transform: [{ rotate: "180deg" }],
            }}
            resizeMode="cover"
            speed={1}
            onAnimationFinish={() => setShowConfetti(false)}
          />
        </View>
      )}

      <DynamicToast
        visible={showToast}
        message={
          toastMessage.includes("Notificación") ||
          toastMessage.includes("Notification")
            ? toastMessage.includes("eliminada") ||
              toastMessage.includes("deleted")
              ? t("NotificationModal.activityDeleting")
              : t("NotificationModal.activitySaving")
            : toastMessage
        }
        activity={
          toastMessage.includes("Notificación") ||
          toastMessage.includes("Notification") ||
          toastMessage.includes("completada") ||
          toastMessage.includes("completed")
            ? t("RoutineDetailBottomSheet.toastActivity")
            : t("CreateRoutineForm.toastActivity")
        }
        progress={1}
        onHide={() => setShowToast(false)}
        position="top"
        icon={
          toastMessage.includes("Notificación") ||
          toastMessage.includes("Notification") ? (
            toastMessage.includes("eliminada") ||
            toastMessage.includes("deleted") ? (
              <MaterialCommunityIcons
                name="bell-off"
                size={25}
                color="#e74c3c"
              />
            ) : (
              <MaterialCommunityIcons
                name="bell-ring"
                size={25}
                color="#fbc729"
              />
            )
          ) : undefined
        }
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
      paddingHorizontal: responsiveSize(16, 16, 24),
      backgroundColor: c.background,
    },
    titleContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(4, 5, 7),
      marginTop: responsiveSize(46, 56, 56),
    },
    titleText: {
      fontSize: responsiveSize(24, 28, 28),
      fontFamily: "Poppins-Bold",
      letterSpacing: -1,
      color: c.textPrimary,
      flex: 1,
      textAlign: "center",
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
    cardioImage: {
      marginBottom: responsiveSize(3, 4, 5),
      width: responsiveSize(25, 25, 25),
      height: responsiveSize(25, 25, 25),
      tintColor: c.expandableOptionImage,
    },
    strengthImage: {
      marginBottom: responsiveSize(2, 2, 3),
      width: responsiveSize(30, 30, 30),
      height: responsiveSize(30, 30, 30),
      tintColor: c.expandableOptionImage,
    },
    savedRoutinesContainer: {
      paddingBottom: responsiveSize(130, 150, 170),
    },
    helpButton: {
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      shadowColor: c.shadow,
      elevation: 3,
    },
    expandableButton: {
      position: "absolute",
      bottom: responsiveSize(90, 100, 120),
      alignSelf: "center",
      backgroundColor: c.expandableButton,
      shadowColor: c.shadow,
      elevation: 10,
      overflow: "hidden",
      zIndex: 10,
    },
    mainButtonArea: {
      position: "absolute",
      bottom: 0,
      width: "100%",
      height: responsiveSize(50, 55, 60),
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: c.expandableButton,
    },
    plusIconContainer: {
      width: responsiveSize(50, 55, 60),
      height: responsiveSize(50, 55, 60),
      justifyContent: "center",
      alignItems: "center",
    },
    optionsContainer: {
      flex: 1,
      paddingHorizontal: responsiveSize(10, 10, 15),
      paddingTop: responsiveSize(10, 10, 15),
      paddingBottom: responsiveSize(20, 20, 25),
      gap: responsiveSize(10, 10, 10),
    },
    optionItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: responsiveSize(8, 10, 12),
      backgroundColor: c.expandableOption,
      borderRadius: 10,
    },
    optionIconContainer: {
      width: responsiveSize(35, 40, 45),
      height: responsiveSize(35, 40, 45),
      borderRadius: responsiveSize(18, 20, 22),
      backgroundColor: c.expandableOptionIcon,
      justifyContent: "center",
      alignItems: "center",
      marginHorizontal: responsiveSize(12, 15, 18),
    },
    optionTitle: {
      color: c.expandableOptionTitle,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-SemiBold",
    },
    optionSubtitle: {
      color: c.expandableOptionSubtitle,
      paddingRight: responsiveSize(10, 12, 15),
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      flexWrap: "wrap",
      marginTop: 2,
    },
    optionTextContainer: {
      flexDirection: "column",
      flex: 1,
      paddingRight: responsiveSize(10, 12, 15),
    },
  });
