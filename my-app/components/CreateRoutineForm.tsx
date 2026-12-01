import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Dimensions,
  Modal,
  FlatList,
  Keyboard,
  Image,
} from "react-native";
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
import ExerciseSearchBar, {
  type ExerciseSearchItem,
} from "@/components/ExerciseSearchBar";
import ExerciseItem from "@/components/ExerciseItem";
import type { ExerciseInput, RoutineExercise } from "@/types/workout";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  DEFAULT_REPS,
  MAX_CUSTOM_EXERCISE_NAME_LENGTH,
  MAX_ROUTINE_NAME_LENGTH,
} from "@/constants/RoutineLimits";
import type { ExerciseSetValueUpdate } from "@/constants/RoutineLimits";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha, mixColors } from "@/constants/theme";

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

interface CreateRoutineFormProps {
  onClose: () => void;
  routineName: string;
  setRoutineName: (name: string) => void;
  exercises: ExerciseSearchItem[];
  selectedExercises: RoutineExercise[];
  addExerciseToRoutine: (exercise: ExerciseInput) => void;
  updateExerciseSets: (
    exerciseId: string,
    setIndex: number,
    field: string,
    value: ExerciseSetValueUpdate,
  ) => void;
  removeExerciseFromRoutine: (exerciseId: string) => void;
  removeSetFromExercise: (exerciseId: string, setIndex: number) => void;
  addSetToExercise: (exerciseId: string) => void;
  saveRoutine: () => void;
  updateExerciseRestTime: (
    exerciseId: string,
    restTimeInMinutes: number,
  ) => void;
}

export type CreateRoutineFormRef = {
  present: () => void;
  dismiss: () => void;
};

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const AVAILABLE_MUSCLES = [
  "abdominals",
  "adductors",
  "biceps",
  "calves",
  "chest",
  "forearms",
  "glutes",
  "hamstrings",
  "lats",
  "lower back",
  "middle back",
  "neck",
  "quadriceps",
  "shoulders",
  "traps",
  "triceps",
].sort();

// Memoized routine-name input component
const RoutineNameInput = memo(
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
          {t("CreateRoutineForm.routineNameLabel")}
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
            color={isConfirmed ? "#8a8a8e" : "#6c6c6c"}
          />
          <TextInput
            style={[styles.textInput, isConfirmed && styles.confirmedTextInput]}
            value={localValue}
            onChangeText={isConfirmed ? undefined : handleChange}
            placeholder={t("CreateRoutineForm.routineNamePlaceholder")}
            placeholderTextColor="#6c6c6c"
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
                    : "#6c6c6c"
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

// Memoized custom-exercise component
const CustomExerciseInput = memo(
  ({
    tempExerciseName,
    setTempExerciseName,
    selectedMuscle,
    setSelectedMuscle,
    onCreateExercise,
    isDisabled,
  }: {
    tempExerciseName: string;
    setTempExerciseName: (name: string) => void;
    selectedMuscle: string;
    setSelectedMuscle: (muscle: string) => void;
    onCreateExercise: () => void;
    isDisabled: boolean;
  }) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const [showMuscleModal, setShowMuscleModal] = useState(false);
    const [showMuscleSelector, setShowMuscleSelector] = useState(false);
    const [localExerciseName, setLocalExerciseName] = useState(""); // Estado local

    const handleExerciseNameChange = (name: string) => {
      setLocalExerciseName(name.slice(0, MAX_CUSTOM_EXERCISE_NAME_LENGTH));
    };

    const getTranslatedMuscle = (muscleKey: string) => {
      return t(`muscles.${muscleKey}`, { defaultValue: muscleKey });
    };

    const handleNameConfirm = () => {
      if (localExerciseName.trim().length > 0) {
        setTempExerciseName(
          localExerciseName.trim().slice(0, MAX_CUSTOM_EXERCISE_NAME_LENGTH),
        ); // Solo aquí actualizamos el estado global
        setShowMuscleSelector(true);
      }
    };

    const handleMuscleSelect = (muscle: string) => {
      setSelectedMuscle(muscle);
      setShowMuscleModal(false);
    };

    const handleCreateExercise = () => {
      if (tempExerciseName.trim().length > 0 && selectedMuscle) {
        onCreateExercise();
        setShowMuscleSelector(false);
        setLocalExerciseName(""); // Limpiar estado local
      }
    };

    const handleReset = () => {
      setTempExerciseName("");
      setSelectedMuscle("");
      setShowMuscleSelector(false);
      setLocalExerciseName(""); // Limpiar estado local
    };

    const isNameValid = showMuscleSelector
      ? tempExerciseName.trim().length > 0
      : localExerciseName.trim().length > 0;
    const isCreateEnabled = isNameValid && selectedMuscle && showMuscleSelector;

    return (
      <View style={styles.createExerciseContainer}>
        <Text style={styles.inputLabel}>
          {t("CreateRoutineForm.customExerciseLabel")}
        </Text>

        {/* Input para el nombre del ejercicio */}
        <View style={styles.searchInputContainer}>
          <MaterialCommunityIcons
            name="plus-circle-outline"
            size={20}
            color="#6c6c6c"
          />
          <TextInput
            style={[styles.searchInput, isDisabled && styles.disabledInput]}
            value={showMuscleSelector ? tempExerciseName : localExerciseName}
            onChangeText={
              showMuscleSelector ? undefined : handleExerciseNameChange
            }
            placeholder={
              isDisabled
                ? t("CreateRoutineForm.maxExercisesReached")
                : t("CreateRoutineForm.customExercisePlaceholder")
            }
            placeholderTextColor="#6c6c6c"
            returnKeyType="done"
            maxLength={MAX_CUSTOM_EXERCISE_NAME_LENGTH}
            onSubmitEditing={handleNameConfirm}
            autoCorrect={false}
            autoCapitalize="words"
            editable={!showMuscleSelector && !isDisabled}
          />
          {isNameValid && !showMuscleSelector && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleNameConfirm}
            >
              <FontAwesome6 name="arrow-right" size={16} color="#000000" />
            </TouchableOpacity>
          )}
          {showMuscleSelector && (
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <FontAwesome6 name="xmark" size={16} color="#ffffff" />
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.characterCount}>
          {(showMuscleSelector ? tempExerciseName : localExerciseName).length}/
          {MAX_CUSTOM_EXERCISE_NAME_LENGTH}
        </Text>

        {showMuscleSelector && (
          <View style={styles.muscleInputContainer}>
            <TouchableOpacity
              style={styles.muscleSelector}
              onPress={() => setShowMuscleModal(true)}
            >
              <MaterialCommunityIcons
                name="arm-flex"
                size={20}
                color="#6c6c6c"
              />
              <Text
                style={[
                  styles.muscleSelectorText,
                  !selectedMuscle && styles.musclePlaceholder,
                ]}
              >
                {selectedMuscle
                  ? getTranslatedMuscle(selectedMuscle)
                  : t("CreateRoutineForm.selectPrimaryMusclePlaceholder")}
              </Text>
              <FontAwesome6 name="chevron-down" size={14} color="#6c6c6c" />
            </TouchableOpacity>

            {/* Botón para crear el ejercicio */}
            {selectedMuscle && (
              <TouchableOpacity
                style={[
                  styles.createExerciseButton,
                  isCreateEnabled && styles.createExerciseButtonEnabled,
                ]}
                onPress={handleCreateExercise}
                disabled={!isCreateEnabled}
              >
                <FontAwesome6
                  name="plus"
                  size={16}
                  color={isCreateEnabled ? "#4CAF50" : "#6c6c6c"}
                />
                <Text
                  style={[
                    styles.createExerciseButtonText,
                    isCreateEnabled && styles.createExerciseButtonTextEnabled,
                  ]}
                >
                  {t("CreateRoutineForm.createExerciseButton")}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Modal para seleccionar músculo */}
        <Modal
          visible={showMuscleModal}
          transparent={true}
          statusBarTranslucent={true}
          animationType="fade"
          onRequestClose={() => setShowMuscleModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {t("CreateRoutineForm.selectPrimaryMuscleTitle")}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowMuscleModal(false)}
                  style={styles.modalCloseButton}
                >
                  <Ionicons name="close" size={20} color={colors.primary} />
                </TouchableOpacity>
              </View>

              <FlatList
                data={AVAILABLE_MUSCLES}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.muscleOption,
                      selectedMuscle === item && styles.muscleOptionSelected,
                    ]}
                    onPress={() => handleMuscleSelect(item)}
                  >
                    <Text
                      style={[
                        styles.muscleOptionText,
                        selectedMuscle === item &&
                          styles.muscleOptionTextSelected,
                      ]}
                    >
                      {getTranslatedMuscle(item)}
                    </Text>
                    {selectedMuscle === item && (
                      <FontAwesome6 name="check" size={16} color="#4CAF50" />
                    )}
                  </TouchableOpacity>
                )}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </View>
        </Modal>
      </View>
    );
  },
);

const CreateRoutineForm = forwardRef<
  CreateRoutineFormRef,
  CreateRoutineFormProps
>(
  (
    {
      onClose,
      routineName,
      setRoutineName,
      exercises,
      selectedExercises,
      addExerciseToRoutine,
      updateExerciseSets,
      removeExerciseFromRoutine,
      removeSetFromExercise,
      addSetToExercise,
      saveRoutine,
      updateExerciseRestTime,
    },
    ref,
  ) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const [tempExerciseName, setTempExerciseName] = useState("");
    const [selectedMuscle, setSelectedMuscle] = useState("");
    const [tempRoutineName, setTempRoutineName] = useState(routineName);
    const [isRoutineNameConfirmed, setIsRoutineNameConfirmed] = useState(false);
    const [searchResetKey, setSearchResetKey] = useState(0);

    const MAX_EXERCISES = 10;

    // Wrapper for addExerciseToRoutine with a limit.
    const handleAddExercise = useCallback(
      (exercise: ExerciseInput) => {
        if (selectedExercises.length >= MAX_EXERCISES) {
          return false;
        }
        const exerciseWithDefaults = {
          ...exercise,
          restTime: exercise.restTime || 1,
        };
        addExerciseToRoutine(exerciseWithDefaults);
        return true;
      },
      [selectedExercises.length, addExerciseToRoutine],
    );

    const clearAllFields = useCallback(() => {
      setRoutineName("");
      setTempRoutineName("");
      setTempExerciseName("");
      setSelectedMuscle("");
      setSearchResetKey((currentKey) => currentKey + 1);
      setIsRoutineNameConfirmed(false);
    }, [setRoutineName]);

    const handlePressOk = useCallback(
      (name: string) => {
        const normalizedName = name.trim().slice(0, MAX_ROUTINE_NAME_LENGTH);
        if (normalizedName) {
          setTempRoutineName(normalizedName);
          setRoutineName(normalizedName);
          setIsRoutineNameConfirmed(true);
          Keyboard.dismiss();
        }
      },
      [setRoutineName],
    );

    const keyboardBehavior = "interactive";

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          clearAllFields();
          onClose();
        }
      },
      [onClose, clearAllFields],
    );

    const handleCreateExercise = useCallback(() => {
      if (tempExerciseName?.trim() && selectedMuscle) {
        const newExercise = {
          id: Date.now().toString(),
          name: tempExerciseName
            .trim()
            .slice(0, MAX_CUSTOM_EXERCISE_NAME_LENGTH),
          muscle: selectedMuscle,
          primaryMuscles: [selectedMuscle],
          sets: [{ reps: DEFAULT_REPS, weight: 0 }],
        };
        handleAddExercise(newExercise);
        setTempExerciseName("");
        setSelectedMuscle("");
      }
    }, [tempExerciseName, selectedMuscle, handleAddExercise]);

    const handleSaveRoutine = useCallback(() => {
      saveRoutine();
      clearAllFields();
      bottomSheetModalRef.current?.dismiss();
    }, [saveRoutine, clearAllFields]);

    const isSaveDisabled = useMemo(() => {
      return !routineName?.trim() || selectedExercises.length === 0;
    }, [routineName, selectedExercises.length]);

    const saveButtonStyle = useMemo(
      () => [styles.saveButton, isSaveDisabled && styles.saveButtonDisabled],
      [isSaveDisabled, styles.saveButton, styles.saveButtonDisabled],
    );

    const saveButtonTextStyle = useMemo(
      () => [styles.saveButtonText, isSaveDisabled && styles.saveTextDisabled],
      [isSaveDisabled, styles.saveButtonText, styles.saveTextDisabled],
    );

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          bottomSheetModalRef.current?.present();
        },
        dismiss: () => {
          bottomSheetModalRef.current?.dismiss();
        },
      }),
      [],
    );

    return (
      <>
        <BottomSheetModal
          ref={bottomSheetModalRef}
          index={0}
          snapPoints={["100%"]}
          topInset={insets.top}
          detached={true}
          enablePanDownToClose={false}
          onChange={handleSheetChanges}
          keyboardBehavior={keyboardBehavior}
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
            {/* Header */}
            <View style={styles.headerContainer}>
              <View style={styles.titleContainer}>
                <Text style={styles.headerTitle}>
                  {t("CreateRoutineForm.headerTitle")}
                </Text>
                <Text style={styles.headerSubtitle}>
                  {t("CreateRoutineForm.headerSubtitle")}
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
              {/* Sección 1: Nombre de la rutina */}
              <View style={styles.section}>
                <RoutineNameInput
                  defaultValue={tempRoutineName}
                  onConfirm={handlePressOk}
                  isConfirmed={isRoutineNameConfirmed}
                />
                {/* Línea curva separadora */}
                <Image
                  source={require("@/assets/images/curved-line.png")}
                  style={styles.dottedSeparator}
                  resizeMode="contain"
                />
              </View>

              {/* Sección 2: Búsqueda de ejercicios */}
              <View style={styles.section}>
                <View style={styles.searchBarContainer}>
                  <Text style={styles.inputLabel}>
                    {t("CreateRoutineForm.searchExercisesLabel")}
                  </Text>
                  <ExerciseSearchBar
                    key={searchResetKey}
                    exercises={exercises}
                    addExerciseToRoutine={handleAddExercise}
                  />
                </View>

                {/* Separador "O" */}
                <View style={styles.separatorContainer}>
                  <View style={styles.separatorLine} />
                  <Text style={styles.separatorText}>
                    {t("CreateRoutineForm.orSeparator")}
                  </Text>
                  <View style={styles.separatorLine} />
                </View>

                {/* Crear ejercicio personalizado */}
                <CustomExerciseInput
                  tempExerciseName={tempExerciseName}
                  setTempExerciseName={setTempExerciseName}
                  selectedMuscle={selectedMuscle}
                  setSelectedMuscle={setSelectedMuscle}
                  onCreateExercise={handleCreateExercise}
                  isDisabled={selectedExercises.length >= MAX_EXERCISES}
                />
              </View>

              {/* Sección 3: Ejercicios seleccionados */}
              {selectedExercises.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.exerciseCountContainer}>
                    <Text style={styles.selectedExercisesTitle}>
                      {t("CreateRoutineForm.exercisesLabel")} (
                      {selectedExercises.length}/{MAX_EXERCISES})
                    </Text>
                    {selectedExercises.length >= MAX_EXERCISES && (
                      <Text style={styles.limitReachedText}>
                        {t("CreateRoutineForm.maxExercisesReached")}
                      </Text>
                    )}
                  </View>

                  {selectedExercises.map((exercise) => (
                    <ExerciseItem
                      key={exercise.id}
                      exercise={exercise}
                      removeExerciseFromRoutine={removeExerciseFromRoutine}
                      updateExerciseSets={updateExerciseSets}
                      removeSetFromExercise={removeSetFromExercise}
                      addSetToExercise={addSetToExercise}
                      updateExerciseRestTime={updateExerciseRestTime}
                    />
                  ))}
                </View>
              )}
            </BottomSheetScrollView>

            {/* Botón fijo para guardar */}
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
                  style={saveButtonStyle}
                  onPress={handleSaveRoutine}
                  disabled={isSaveDisabled}
                >
                  <Text style={saveButtonTextStyle}>
                    {t("CreateRoutineForm.createRoutineButton")}
                  </Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>
        </BottomSheetModal>
      </>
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
      borderRadius: 30,
      borderWidth: 1,
      borderColor: c.border,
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
    searchBarContainer: {
      marginBottom: 5,
    },
    separatorContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 10,
      paddingHorizontal: 16,
    },
    separatorLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.border,
    },
    separatorText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      marginHorizontal: 16,
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    createExerciseContainer: {
      marginBottom: 16,
    },
    searchInputContainer: {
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
    searchInput: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      marginLeft: 10,
      fontFamily: "Manrope-Regular",
      textAlignVertical: "center",
      height: "100%",
    },
    resetButton: {
      backgroundColor: "#ff4444",
      borderRadius: 20,
      paddingVertical: 8,
      paddingHorizontal: 18,
    },
    muscleInputContainer: {
      marginTop: 16,
    },
    muscleSelector: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 15,
      paddingHorizontal: 16,
      height: 55,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "space-between",
    },
    muscleSelectorText: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      marginLeft: 10,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
    },
    musclePlaceholder: {
      color: c.textPrimary,
    },
    createExerciseButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#2c2c2e",
      borderRadius: 50,
      paddingVertical: 13,
      marginTop: 20,
      gap: 8,
      marginBottom: 20,
    },
    disabledInput: {
      opacity: 0.5,
    },
    createExerciseButtonEnabled: {
      backgroundColor: "rgba(76, 175, 80, 0.1)",
    },
    createExerciseButtonText: {
      color: "#6c6c6c",
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
    },
    createExerciseButtonTextEnabled: {
      color: "#4CAF50",
    },
    selectedExercisesContainer: {
      marginBottom: 16,
    },
    selectedExercisesTitle: {
      color: c.textSecondary,
      fontSize: 14,
      marginBottom: 8,
      fontFamily: "Manrope-Regular",
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
    },
    modalContent: {
      backgroundColor: c.background,
      borderRadius: 20,
      marginHorizontal: 20,
      maxHeight: screenHeight * 0.7,
      minWidth: screenWidth * 0.8,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    modalTitle: {
      color: c.textPrimary,
      fontSize: 18,
      fontFamily: "Manrope-SemiBold",
    },
    modalCloseButton: {
      width: 30,
      height: 30,
      backgroundColor: c.surface,
      borderRadius: 15,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: c.shadow,
      elevation: 5,
    },
    muscleOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 15,
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    muscleOptionSelected: {
      backgroundColor: "rgba(76, 175, 80, 0.1)",
    },
    muscleOptionText: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
    },
    muscleOptionTextSelected: {
      color: "#4CAF50",
      fontFamily: "Manrope-SemiBold",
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
  });

export default CreateRoutineForm;
