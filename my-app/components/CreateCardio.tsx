import { STORAGE_KEYS } from "@/constants/storageKeys";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Alert,
  Dimensions,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  FontAwesome6,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
  useState,
  useEffect,
  memo,
} from "react";
import { useTranslation } from "react-i18next";
import cardio_en from "@/assets/cardio_en.json";
import cardio_es from "@/assets/cardio_es.json";
import { getIntensityMET, calculateCalories } from "@/types/calorieData";
import LinearSlider from "./LinearSlider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CardioExercise,
  CardioIntensity,
  SavedCardioWorkout,
} from "@/types/workout";

import Bicicleta_Estatica from "@/assets/cardio/estatica.png";
import Cinta_Correr from "@/assets/cardio/cinta.png";
import Burpee from "@/assets/cardio/burpee.png";
import Saltar_Cuerda from "@/assets/cardio/cuerda.png";
import Saltos_Abiertos from "@/assets/cardio/estrella_abierto.png";
import Semi_Sentadilla from "@/assets/cardio/salto_sentadilla.png";
import Bicicleta_Estacionaria from "@/assets/cardio/estacionaria.png";
import Maquina_Escaleras from "@/assets/cardio/escalera.png";
import Rodillas_Pared from "@/assets/cardio/elevacion_rodilla.png";
import Cinta_Inclinada from "@/assets/cardio/caminata_inclinada.png";
import Escalador from "@/assets/cardio/mountain.png";
import Burpee_Mancuernas from "@/assets/cardio/burpee_mancuernas.png";
import Rodilla_Parciales from "@/assets/cardio/elevacion_rodilla.png";
import Bicicleta_Eliptica from "@/assets/cardio/eliptica.png";
import Zancadas from "@/assets/cardio/zancada.png";
import Estrella from "@/assets/cardio/estrella_abierto.png";
import Zumba from "@/assets/cardio/zumba.png";
import { Trash } from "iconsax-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MAX_ROUTINE_NAME_LENGTH } from "@/constants/RoutineLimits";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha, mixColors } from "@/constants/theme";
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

const ExerciseIcon = memo(
  ({
    exerciseId,
    size,
    color,
  }: {
    exerciseId: string;
    size: number;
    color: string;
  }) => {
    const exerciseImages: Record<string, any> = {
      a8VDgLw: Bicicleta_Estatica,
      y5p0H8a: Cinta_Correr,
      dK9394r: Burpee,
      e1e76I2: Saltar_Cuerda,
      f9lVSSI: Saltos_Abiertos,
      "6FMU51h": Semi_Sentadilla,
      H1PESYI: Bicicleta_Estacionaria,
      j9Q5crt: Maquina_Escaleras,
      ealLwvX: Rodillas_Pared,
      rjiM4L3: Cinta_Inclinada,
      RJgzwny: Escalador,
      "0JtKWum": Burpee_Mancuernas,
      ia6kIIl: Rodilla_Parciales,
      rjtuP6X: Bicicleta_Eliptica,
      J9zIWig: Zancadas,
      HtfCpfi: Estrella,
      ZMB001: Zumba,
    };

    const ImageComponent = exerciseImages[exerciseId];

    if (ImageComponent) {
      return (
        <Image
          source={ImageComponent}
          style={{
            width: size,
            height: size,
            tintColor: color,
          }}
          resizeMode="contain"
        />
      );
    } else {
      return <FontAwesome6 name="person-running" size={size} color={color} />;
    }
  },
);

interface CreateCardioProps {
  onClose: () => void;
  onCardioCreated?: (cardio: SavedCardioWorkout) => void;
}

export type CreateCardioRef = {
  present: () => void;
  dismiss: () => void;
};

interface SelectedExerciseWithDuration {
  exercise: CardioExercise;
  minutes: number;
  intensity: CardioIntensity;
}

const CARDIO_STORAGE_KEY = STORAGE_KEYS.savedCardioWorkouts;

// Memoized cardio-name input component
const CardioNameInput = memo(
  ({
    defaultValue,
    onConfirm,
    isConfirmed,
  }: {
    defaultValue: string;
    onConfirm: (name: string) => void;
    isConfirmed: boolean;
  }) => {
    const [localValue, setLocalValue] = useState(defaultValue);
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    useEffect(() => {
      setLocalValue(defaultValue.slice(0, MAX_ROUTINE_NAME_LENGTH));
    }, [defaultValue]);

    const handleChange = (text: string) => {
      const limitedText = text.slice(0, MAX_ROUTINE_NAME_LENGTH);
      setLocalValue(limitedText);
    };

    const handleConfirm = () => {
      const normalizedName = localValue
        .trim()
        .slice(0, MAX_ROUTINE_NAME_LENGTH);
      if (normalizedName) {
        setLocalValue(normalizedName);
        onConfirm(normalizedName);
      }
    };

    return (
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          {t("CreateCardio.routineNameLabel")}
        </Text>
        <View
          style={[
            styles.inputWithButtonContainer,
            isConfirmed && styles.confirmedInputContainer,
          ]}
        >
          <MaterialCommunityIcons
            name="format-letter-case"
            size={20}
            color={isConfirmed ? colors.textSecondary : colors.textTertiary}
          />
          <TextInput
            style={[styles.textInput, isConfirmed && styles.confirmedTextInput]}
            value={localValue}
            onChangeText={isConfirmed ? undefined : handleChange}
            placeholder={t("CreateCardio.routineNamePlaceholder")}
            placeholderTextColor={colors.textTertiary}
            autoCorrect={false}
            autoCapitalize="sentences"
            returnKeyType="done"
            maxLength={MAX_ROUTINE_NAME_LENGTH}
            onSubmitEditing={isConfirmed ? undefined : handleConfirm}
            editable={!isConfirmed}
          />
          <TouchableOpacity
            style={[styles.addButton, isConfirmed && styles.confirmedAddButton]}
            onPress={isConfirmed ? undefined : handleConfirm}
            disabled={isConfirmed || !localValue?.trim()}
          >
            <FontAwesome6
              name={isConfirmed ? "check-circle" : "check"}
              size={16}
              color={
                isConfirmed
                  ? "#4CAF50"
                  : localValue?.trim()
                    ? "#4CAF50"
                    : colors.textTertiary
              }
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.characterCount}>
          {localValue.length}/{MAX_ROUTINE_NAME_LENGTH}
        </Text>
      </View>
    );
  },
);

interface SelectedExerciseCardProps {
  item: SelectedExerciseWithDuration;
  userWeight: number;
  onValueChange: (
    exerciseId: string,
    minutes: number,
    intensity: CardioIntensity,
  ) => void;
  onRemoveExercise: (exerciseId: string) => void;
}

const SelectedExerciseCard = memo(
  ({
    item,
    userWeight,
    onValueChange,
    onRemoveExercise,
  }: SelectedExerciseCardProps) => {
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const handleValueChange = useCallback(
      (newValue: number, newIntensity: CardioIntensity) => {
        onValueChange(item.exercise.exerciseId, newValue, newIntensity);
      },
      [item.exercise.exerciseId, onValueChange],
    );

    const handleRemoveExercise = useCallback(() => {
      onRemoveExercise(item.exercise.exerciseId);
    }, [item.exercise.exerciseId, onRemoveExercise]);

    return (
      <View style={styles.selectedExerciseCard}>
        <View style={styles.selectedExerciseInfo}>
          <View style={styles.exerciseNameContainer}>
            <TouchableOpacity
              style={styles.deleteButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Trash color="rgba(1,1,1,0)" variant="Bold" size={20} />
            </TouchableOpacity>
            <Text style={styles.selectedExerciseName}>
              {item.exercise.name}
            </Text>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleRemoveExercise}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Trash color={colors.danger} variant="Bold" size={20} />
            </TouchableOpacity>
          </View>
          <Text style={styles.selectedExerciseEquipment}>
            {item.exercise.equipments.length > 0
              ? item.exercise.equipments.join(", ")
              : "Sin equipamiento"}
          </Text>
          <ExerciseIcon
            exerciseId={item.exercise.exerciseId}
            size={50}
            color={colors.textSecondary}
          />
        </View>

        <View style={styles.sliderContainer}>
          <LinearSlider
            initialValue={item.minutes}
            initialIntensity={item.intensity}
            minValue={5}
            maxValue={60}
            exerciseId={item.exercise.exerciseId}
            userWeight={userWeight}
            onValueChange={handleValueChange}
          />
        </View>
      </View>
    );
  },
);

const CardioExerciseAccordion = memo(
  ({
    exercises,
    onExerciseSelect,
    selectedExercises,
    userWeight,
    isExpanded,
    onToggleExpand,
    maxExercisesReached,
  }: {
    exercises: CardioExercise[];
    onExerciseSelect: (exercise: CardioExercise) => void;
    selectedExercises: SelectedExerciseWithDuration[];
    userWeight: number;
    isExpanded: boolean;
    onToggleExpand: () => void;
    maxExercisesReached: boolean;
  }) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const getExerciseCalories = (
      exerciseId: string,
      minutes: number = 5,
      intensity: CardioIntensity = "medium",
    ): number => {
      const metValue = getIntensityMET(exerciseId, intensity);
      return calculateCalories(metValue, userWeight, minutes);
    };

    const isExerciseSelected = (exerciseId: string) => {
      return selectedExercises.some(
        (selected) => selected.exercise.exerciseId === exerciseId,
      );
    };

    const renderExercise = (exercise: CardioExercise) => {
      const isSelected = isExerciseSelected(exercise.exerciseId);
      const calories = getExerciseCalories(exercise.exerciseId);
      const isDisabled = maxExercisesReached && !isSelected;

      return (
        <TouchableOpacity
          key={exercise.exerciseId}
          activeOpacity={isDisabled ? 1 : 0.7}
          style={[
            styles.exerciseCard,
            isSelected && styles.exerciseCardSelected,
            isDisabled && styles.exerciseCardDisabled,
          ]}
          onPress={() => !isDisabled && onExerciseSelect(exercise)}
          disabled={isDisabled}
        >
          <View style={styles.exerciseHeader}>
            <View style={styles.exerciseIconContainer}>
              <ExerciseIcon
                exerciseId={exercise.exerciseId}
                size={24}
                color={colors.textSecondary}
              />
            </View>
            <View style={styles.exerciseInfo}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <Text style={styles.exerciseEquipment}>
                {exercise.equipments.length > 0
                  ? exercise.equipments.join(", ")
                  : "Sin equipamiento"}
              </Text>

              {exercise.targetMuscles.length > 0 && (
                <View style={styles.exerciseStats}>
                  <View style={styles.statItem}>
                    <FontAwesome6
                      name="heart-pulse"
                      size={12}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.statText}>
                      {exercise.targetMuscles.slice(0, 2).join(", ")}
                      {exercise.targetMuscles.length > 2 ? "..." : ""}
                    </Text>
                  </View>
                </View>
              )}

              {/* Mostrar calorías */}
              <View style={styles.calorieInfo}>
                <FontAwesome6 name="fire" size={12} color="#ff9500" />
                <Text style={styles.calorieText}>
                  {calories} kcal aprox. (5 min)
                </Text>
              </View>
            </View>
            <View style={styles.exerciseCheckbox}>
              <View
                style={[styles.checkbox, isSelected && styles.checkboxSelected]}
              >
                {isSelected && (
                  <FontAwesome6
                    name="check"
                    size={12}
                    color={colors.primaryContrast}
                  />
                )}
              </View>
            </View>
          </View>
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.accordionContainer}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={onToggleExpand}
        >
          <Image
            source={require("@/assets/icons/running-shoes.png")}
            style={styles.cardioImage}
            resizeMode="contain"
          />
          <Text style={styles.accordionSubText}>
            {selectedExercises.length > 0
              ? `${selectedExercises.length} ${t("CreateCardio.selectedExercises")}`
              : t("CreateCardio.selectRoutinePlaceholder")}
          </Text>
          <FontAwesome6
            name={isExpanded ? "chevron-up" : "chevron-down"}
            size={14}
            color={colors.textTertiary}
          />
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.accordionContent}>
            {exercises.map(renderExercise)}
          </View>
        )}
      </View>
    );
  },
);

const CreateCardio = forwardRef<CreateCardioRef, CreateCardioProps>(
  ({ onClose, onCardioCreated }, ref) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t, i18n } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const [cardioName, setCardioName] = useState("");
    const [tempCardioName, setTempCardioName] = useState("");
    const [isCardioNameConfirmed, setIsCardioNameConfirmed] = useState(false);
    const [allExercises, setAllExercises] = useState<CardioExercise[]>([]);
    const [selectedExercises, setSelectedExercises] = useState<
      SelectedExerciseWithDuration[]
    >([]);
    const [isSaving, setIsSaving] = useState(false);
    const [userWeight, setUserWeight] = useState<number>(70);
    const [isAccordionExpanded, setIsAccordionExpanded] = useState(false);

    const MAX_EXERCISES = 10;

    const toggleAccordion = useCallback(() => {
      setIsAccordionExpanded((prev) => !prev);
    }, []);

    const handleCreateCardio = async () => {
      if (!cardioName.trim() || selectedExercises.length === 0) {
        Alert.alert(t("common.error"), t("CreateCardio.errors.requiredFields"));
        return;
      }

      const validExercises = selectedExercises.filter(
        (selected) => selected.minutes > 0,
      );

      if (validExercises.length === 0) {
        Alert.alert(t("common.error"), t("CreateCardio.errors.noExercises"));
        return;
      }

      setIsSaving(true);

      try {
        const totalDuration = validExercises.reduce(
          (sum, exercise) => sum + exercise.minutes,
          0,
        );
        let totalCalories = 0;

        const exercisesWithCalories = validExercises.map((selected) => {
          const metValue = getIntensityMET(
            selected.exercise.exerciseId,
            selected.intensity,
          );
          const exerciseCalories = calculateCalories(
            metValue,
            userWeight,
            selected.minutes,
          );
          totalCalories += exerciseCalories;

          const exerciseInEnglish = cardio_en.find(
            (ex) => ex.exerciseId === selected.exercise.exerciseId,
          );

          return {
            exerciseId: selected.exercise.exerciseId,
            name: selected.exercise.name,
            duration: selected.minutes,
            intensity: selected.intensity,
            targetMuscles: selected.exercise.targetMuscles,
            equipments: selected.exercise.equipments,
            primaryMuscles: exerciseInEnglish
              ? exerciseInEnglish.primaryMuscles.map((m) => m.toLowerCase())
              : selected.exercise.primaryMuscles.map((m) => m.toLowerCase()),
            calories: exerciseCalories,
          };
        });

        const generateUniqueId = () => {
          return `cardio-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        };

        const cardioData: SavedCardioWorkout = {
          id: generateUniqueId(),
          type: "cardio",
          name: cardioName.trim().slice(0, MAX_ROUTINE_NAME_LENGTH),
          exercises: exercisesWithCalories,
          createdAt: new Date().toISOString(),
          totalDuration,
          totalCalories: Math.round(totalCalories),
        };

        const success = await saveCardioToStorage(cardioData);

        if (success) {
          onCardioCreated?.(cardioData);
          clearAllFields();
          bottomSheetModalRef.current?.dismiss();
        }
      } catch (error) {
        logger.error("Error creating cardio:", error);
        Alert.alert(t("common.error"), t("CreateCardio.errors.createFailed"));
      } finally {
        setIsSaving(false);
      }
    };

    const handleButtonPress = () => {
      if (isAccordionExpanded) {
        setIsAccordionExpanded(false);
      } else {
        handleCreateCardio();
      }
    };

    const buttonText = useMemo(() => {
      return isAccordionExpanded ? "Ok" : t("CreateCardio.createRoutineButton");
    }, [isAccordionExpanded, t]);

    const clearAllFields = useCallback(() => {
      setCardioName("");
      setTempCardioName("");
      setSelectedExercises([]);
      setIsCardioNameConfirmed(false);
    }, []);

    const loadCardioExercises = useCallback(() => {
      const currentLang = i18n.language || "en";
      const exercises = currentLang.startsWith("es") ? cardio_es : cardio_en;
      setAllExercises(exercises);
    }, [i18n.language]);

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

    useEffect(() => {
      loadCardioExercises();
    }, [loadCardioExercises]);

    const saveCardioToStorage = async (cardioData: SavedCardioWorkout) => {
      try {
        const existingCardios = await AsyncStorage.getItem(CARDIO_STORAGE_KEY);
        const cardios: SavedCardioWorkout[] = existingCardios
          ? JSON.parse(existingCardios)
          : [];

        const existingIndex = cardios.findIndex((c) => c.id === cardioData.id);

        if (existingIndex === -1) {
          cardios.push(cardioData);
        } else {
          cardios[existingIndex] = cardioData;
        }

        await AsyncStorage.setItem(CARDIO_STORAGE_KEY, JSON.stringify(cardios));
        return true;
      } catch (error) {
        logger.error("Error saving cardio:", error);
        return false;
      }
    };

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          clearAllFields();
          onClose();
        }
      },
      [onClose, clearAllFields],
    );

    const handlePressOk = useCallback((name: string) => {
      const normalizedName = name.trim().slice(0, MAX_ROUTINE_NAME_LENGTH);
      if (normalizedName) {
        setTempCardioName(normalizedName);
        setCardioName(normalizedName);
        setIsCardioNameConfirmed(true);
      }
    }, []);

    const handleExerciseSelect = useCallback(
      (exercise: CardioExercise) => {
        setSelectedExercises((prev) => {
          const isSelected = prev.some(
            (selected) => selected.exercise.exerciseId === exercise.exerciseId,
          );

          if (isSelected) {
            return prev.filter(
              (selected) =>
                selected.exercise.exerciseId !== exercise.exerciseId,
            );
          } else {
            if (prev.length >= MAX_EXERCISES) {
              return prev;
            }
            return [...prev, { exercise, minutes: 5, intensity: "medium" }];
          }
        });
      },
      [MAX_EXERCISES],
    );

    const updateExerciseMinutes = useCallback(
      (exerciseId: string, minutes: number, intensity: CardioIntensity) => {
        setSelectedExercises((prev) =>
          prev.map((selected) =>
            selected.exercise.exerciseId === exerciseId
              ? { ...selected, minutes, intensity }
              : selected,
          ),
        );
      },
      [],
    );

    const removeSelectedExercise = useCallback((exerciseId: string) => {
      setSelectedExercises((prev) =>
        prev.filter((selected) => selected.exercise.exerciseId !== exerciseId),
      );
    }, []);

    const isSaveDisabled = useMemo(() => {
      if (isAccordionExpanded) {
        return false;
      }

      const validExercises = selectedExercises.filter(
        (selected) => selected.minutes > 0,
      );
      return !cardioName?.trim() || validExercises.length === 0 || isSaving;
    }, [cardioName, selectedExercises, isSaving, isAccordionExpanded]);

    useImperativeHandle(ref, () => ({
      present: async () => {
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

        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        snapPoints={["100%"]}
        topInset={insets.top}
        enablePanDownToClose={false}
        onChange={handleSheetChanges}
        keyboardBehavior="interactive"
        android_keyboardInputMode="adjustResize"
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
        handleIndicatorStyle={{ backgroundColor: colors.background }}
      >
        <View style={styles.container}>
          <View style={styles.headerContainer}>
            <View style={styles.titleContainer}>
              <Text style={styles.headerTitle}>
                {t("CreateCardio.headerTitle")}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t("CreateCardio.headerSubtitle")}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.7}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            style={styles.scrollContainer}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: 100 + insets.bottom },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.section}>
              <CardioNameInput
                defaultValue={tempCardioName}
                onConfirm={handlePressOk}
                isConfirmed={isCardioNameConfirmed}
              />
              {/* Línea curva separadora */}
              <Image
                source={require("@/assets/images/curved-line.png")}
                style={styles.dottedSeparator}
                resizeMode="contain"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.inputLabel}>
                {t("CreateCardio.selectRoutineLabel")}
              </Text>
              <CardioExerciseAccordion
                exercises={allExercises}
                onExerciseSelect={handleExerciseSelect}
                selectedExercises={selectedExercises}
                userWeight={userWeight}
                isExpanded={isAccordionExpanded}
                onToggleExpand={toggleAccordion}
                maxExercisesReached={selectedExercises.length >= MAX_EXERCISES}
              />
            </View>

            {selectedExercises.length > 0 && (
              <View style={styles.section}>
                <View style={styles.exerciseCountContainer}>
                  <Text style={styles.selectedExercisesTitle}>
                    {t("CreateCardio.exercisesListTitle")} (
                    {selectedExercises.length}/{MAX_EXERCISES})
                  </Text>
                  {selectedExercises.length >= MAX_EXERCISES && (
                    <Text style={styles.limitReachedText}>
                      {t("CreateRoutineForm.maxExercisesReached")}
                    </Text>
                  )}
                </View>

                {selectedExercises.map((item) => (
                  <SelectedExerciseCard
                    key={item.exercise.exerciseId}
                    item={item}
                    userWeight={userWeight}
                    onValueChange={updateExerciseMinutes}
                    onRemoveExercise={removeSelectedExercise}
                  />
                ))}
              </View>
            )}
          </BottomSheetScrollView>

          <LinearGradient
            colors={[
              colors.backgroundFade,
              withAlpha(colors.background, 0.5),
              colors.background,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 0.8 }}
            style={[
              styles.fixedButtonsContainer,
              { paddingBottom: 20 + insets.bottom },
            ]}
          >
            <View>
              <TouchableOpacity
                style={[
                  styles.saveButton,
                  isSaveDisabled && styles.saveButtonDisabled,
                ]}
                onPress={handleButtonPress}
                disabled={isAccordionExpanded ? false : isSaveDisabled}
              >
                {isSaving ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      isSaveDisabled
                        ? colors.textSecondary
                        : colors.primaryContrast
                    }
                  />
                ) : (
                  <Text
                    style={[
                      styles.saveButtonText,
                      isSaveDisabled && styles.saveTextDisabled,
                    ]}
                  >
                    {buttonText}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </BottomSheetModal>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    headerContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: 16,
      marginBottom: 20,
    },
    titleContainer: {
      flex: 1,
      alignItems: "center",
      paddingLeft: "10%",
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: 24,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    headerSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 16, 18),
      textAlign: "center",
      marginTop: 2,
    },
    closeButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: c.shadow,
      elevation: 10,
    },
    scrollContainer: {
      paddingTop: 20,
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingBottom: 100,
    },
    section: {
      marginBottom: 30,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-SemiBold",
      marginLeft: responsiveSize(4, 5, 6),
      marginBottom: responsiveSize(7, 8, 9),
      letterSpacing: 0.25,
    },
    inputWithButtonContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 15,
      paddingHorizontal: 16,
      paddingRight: 8,
      height: 55,
      borderWidth: 1,
      borderColor: c.border,
    },
    textInput: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      marginLeft: 10,
      fontFamily: "Manrope-Regular",
      textAlignVertical: "center",
      height: "100%",
    },
    characterCount: {
      color: c.textTertiary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      textAlign: "right",
      marginTop: 5,
      marginRight: 4,
    },
    addButton: {
      backgroundColor: "#ffffff",
      borderRadius: 20,
      paddingVertical: 8,
      paddingHorizontal: 18,
    },
    confirmedInputContainer: {
      backgroundColor: c.surfaceMuted,
      borderColor: c.border,
    },
    confirmedTextInput: {
      color: "#8a8a8e",
    },
    confirmedAddButton: {
      backgroundColor: c.surfaceMuted,
    },
    dottedSeparator: {
      width: "100%",
      height: 10,
      marginTop: 10,
      tintColor: c.border,
    },
    accordionContainer: {
      backgroundColor: c.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: c.border,
    },
    accordionHeader: {
      justifyContent: "space-between",
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    accordionHeaderText: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      marginLeft: 10,
    },
    accordionSubText: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      marginRight: 8,
    },
    accordionContent: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      paddingHorizontal: 14,
      paddingVertical: 14,
    },
    exerciseCard: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginVertical: 4,
    },
    exerciseCardSelected: {
      backgroundColor: c.surfaceMuted,
      borderColor: c.surfaceMuted,
    },
    exerciseCardDisabled: {
      opacity: 0.4,
    },
    exerciseHeader: {
      flexDirection: "row",
      alignItems: "center",
    },
    exerciseIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    exerciseInfo: {
      flex: 1,
    },
    exerciseName: {
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 2,
    },
    exerciseEquipment: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
      marginBottom: 2,
    },
    calorieInfo: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
      gap: 4,
    },
    calorieBurn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
      gap: 4,
    },
    durationInfo: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
      gap: 4,
    },
    calorieText: {
      color: "#ff9500",
      fontSize: 12,
      fontFamily: "Manrope-Regular",
    },
    exerciseStats: {
      flexDirection: "row",
      gap: 16,
      marginTop: 2,
    },
    statItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    statText: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
    },
    exerciseCheckbox: {
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: c.textTertiary,
      justifyContent: "center",
      alignItems: "center",
    },
    checkboxSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    exerciseCountContainer: {
      marginBottom: 10,
    },
    limitReachedText: {
      color: "#ff6b6b",
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      marginTop: 4,
      fontStyle: "italic",
    },
    selectedExercisesTitle: {
      color: c.textSecondary,
      fontSize: 14,
      marginBottom: 8,
      fontFamily: "Manrope-Regular",
    },
    selectedExerciseCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      marginBottom: 12,
    },
    selectedExerciseHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 16,
      position: "relative",
    },
    selectedExerciseInfo: {
      justifyContent: "center",
      alignItems: "center",
      flex: 1,
    },
    exerciseNameContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginVertical: 4,
      width: "100%",
    },
    selectedExerciseName: {
      color: c.textPrimary,
      fontSize: 18,
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    deleteButton: {
      borderRadius: 8,
    },
    selectedExerciseEquipment: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
      marginBottom: 12,
      textAlign: "center",
    },
    sliderContainer: {
      marginTop: 0,
    },
    fixedButtonsContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 16,
      paddingTop: 30,
      zIndex: 1000,
    },
    saveButton: {
      minHeight: responsiveSize(48, 52, 56),
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      alignItems: "center",
    },
    saveButtonDisabled: {
      backgroundColor: mixColors(c.primary, c.background, 0.7),
    },
    saveButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
    },
    saveTextDisabled: {
      color: c.textTertiary,
    },
    cardioImage: {
      width: 25,
      height: 25,
      tintColor: c.textTertiary,
    },
  });

export default CreateCardio;
