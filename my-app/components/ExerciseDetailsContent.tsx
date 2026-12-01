import React, { useMemo, useState } from "react";
import {
  FlatList,
  ScrollView,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
} from "react-native";
import { FontAwesome6, MaterialIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import exercises_es from "../assets/exercises_es.json";
import exercises_en from "../assets/exercises_en.json";
import muscles_es from "../assets/muscles_es.json";
import muscles_en from "../assets/muscles_en.json";
import ExerciseImage from "@/components/ExerciseImage";
import i18n from "@/i18n";
import {
  DocumentText1,
  Flag2,
  Layer,
  RefreshCircle,
  ShieldTick,
} from "iconsax-react-native";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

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

interface ExerciseDetailsContentProps {
  muscle: string;
}

const muscleGrowthDifficulty = {
  abdominals: {
    label: "hard",
    color: "#E74C3C",
    icon: "fire",
    status: "growth",
  },
  hamstrings: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "focus",
  },
  adductors: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "focus",
  },
  biceps: {
    label: "easy",
    color: "#26A65B",
    icon: "circle-plus",
    status: "growth",
  },
  calves: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "Focus zone",
  },
  shoulders: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "Focus zone",
  },
  glutes: {
    label: "easy",
    color: "#26A65B",
    icon: "circle-plus",
    status: "Growth zone",
  },
  quadriceps: {
    label: "easy",
    color: "#26A65B",
    icon: "circle-plus",
    status: "Growth zone",
  },
  triceps: {
    label: "easy",
    color: "#26A65B",
    icon: "circle-plus",
    status: "Growth zone",
  },
  forearms: {
    label: "hard",
    color: "#E74C3C",
    icon: "fire",
    status: "Growth zone",
  },
  chest: {
    label: "easy",
    color: "#26A65B",
    icon: "circle-plus",
    status: "Growth zone",
  },
  "middle back": {
    label: "hard",
    color: "#E74C3C",
    icon: "fire",
    status: "Growth zone",
  },
  "lower back": {
    label: "hard",
    color: "#E74C3C",
    icon: "fire",
    status: "Growth zone",
  },
  lats: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "Focus zone",
  },
  traps: {
    label: "moderate",
    color: "#F39C12",
    icon: "equals",
    status: "Focus zone",
  },
  neck: {
    label: "hard",
    color: "#E74C3C",
    icon: "fire",
    status: "Growth zone",
  },
};

type Exercise = (typeof exercises_es)[number];

interface MuscleInfo {
  importance: string;
  muscle_group: string[];
  functions: string[];
  ideal_frequency: string;
  injury_prevention_and_stretching: string;
}

const ExerciseDetailsContent = ({ muscle }: ExerciseDetailsContentProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("all");
  const [currentSection, setCurrentSection] = useState(0);

  const difficultyLevels = [
    { key: "all", value: t("exerciseDetails.all") },
    { key: "beginner", value: t("exerciseDetails.difficultyLevels.beginner") },
    {
      key: "intermediate",
      value: t("exerciseDetails.difficultyLevels.intermediate"),
    },
    { key: "expert", value: t("exerciseDetails.difficultyLevels.expert") },
  ];

  const exercises = i18n.language === "es" ? exercises_es : exercises_en;
  const muscles = i18n.language === "es" ? muscles_es : muscles_en;

  const difficultyToNumber = {
    beginner: 1,
    intermediate: 2,
    expert: 3,
  };

  const filteredExercises = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return exercises
      .filter((exercise) => exercise.primaryMuscles.includes(muscle))
      .filter(
        (exercise) =>
          (selectedDifficulty === "all" ||
            exercise.level === selectedDifficulty) &&
          (!normalizedQuery ||
            exercise.name.toLowerCase().includes(normalizedQuery) ||
            exercise.instructions.some((instruction) =>
              instruction.toLowerCase().includes(normalizedQuery),
            )),
      );
  }, [exercises, muscle, searchQuery, selectedDifficulty]);

  const muscleInfo = (muscles as Record<string, MuscleInfo>)[muscle];
  const growthInfo = (
    muscleGrowthDifficulty as Record<
      string,
      { label: string; color: string; icon: string; status: string }
    >
  )[muscle];

  const handleTabPress = (index: number) => {
    setCurrentSection(index);
  };

  const generateProgressSegments = (muscleKey: string) => {
    const segments = [];
    const totalSegments = 5;
    const growthInfo = (
      muscleGrowthDifficulty as Record<
        string,
        { label: string; color: string; icon: string; status: string }
      >
    )[muscleKey];
    const { color } = growthInfo || { color: "#7F8C8D" };

    // Pick how many segments to fill from the color (difficulty).
    let segmentsToFill = 5; // Default for red.

    if (color === "#26A65B") {
      // green - easy
      segmentsToFill = 2;
    } else if (color === "#F39C12") {
      // yellow - moderate
      segmentsToFill = 3;
    }
    // red - hard stays at 5.

    for (let i = 0; i < totalSegments; i++) {
      segments.push(
        <View
          key={i}
          style={[
            styles.difficultyProgressSegment,
            {
              backgroundColor: i < segmentsToFill ? color : colors.surfaceMuted,
            },
          ]}
        />,
      );
    }
    return segments;
  };

  const renderMuscleInfo = () => (
    <ScrollView
      style={styles.sectionScroll}
      contentContainerStyle={styles.scrollContainer}
      showsVerticalScrollIndicator={false}
    >
      {muscleInfo && (
        <View style={styles.muscleInfoContent}>
          <View style={styles.headerInfoCard}>
            <Text style={styles.muscleMainTitle}>
              {t("muscleInfo.importance")}
            </Text>
            <Text style={styles.muscleDescription}>
              {muscleInfo.importance}
            </Text>
          </View>

          <View style={styles.simpleCard}>
            <View style={styles.difficultyContent}>
              <View style={styles.difficultyStatusContainer}>
                <FontAwesome6
                  name={
                    growthInfo?.icon === "fire"
                      ? "fire"
                      : growthInfo?.icon === "equals"
                        ? "circle-minus"
                        : "leaf"
                  }
                  size={responsiveSize(14, 18, 18)}
                  color={growthInfo?.color || "#7F8C8D"}
                  style={styles.difficultyStatusIcon}
                />
                <Text
                  style={[
                    styles.difficultyStatusText,
                    {
                      color: growthInfo?.color || "#7F8C8D",
                    },
                  ]}
                >
                  {t(
                    `muscleScreen.growthDifficulty.${growthInfo?.label || "unknown"}`,
                  )}
                </Text>
              </View>
              <View style={styles.difficultyProgressBar}>
                {generateProgressSegments(muscle)}
              </View>
            </View>
          </View>

          <View style={styles.simpleCard}>
            <View style={styles.cardHeader}>
              <Layer size={18} color={colors.primary} variant="Bold" />
              <Text style={styles.cardHeaderTitle}>
                {t("muscleInfo.muscleGroup") || "Grupo muscular"}
              </Text>
            </View>
            <View style={styles.muscleGroupGrid}>
              {muscleInfo.muscle_group.map((muscle, index) => (
                <View key={index} style={styles.muscleTag}>
                  <Text style={styles.muscleTagText}>{muscle}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.simpleCard}>
            <View style={styles.cardHeader}>
              <Flag2 size={18} color={colors.primary} variant="Bold" />
              <Text style={styles.cardHeaderTitle}>
                {t("muscleInfo.functions") || "Funciones principales"}
              </Text>
            </View>
            <View style={styles.functionsContainer}>
              {muscleInfo.functions.map((func, index) => (
                <View key={index} style={styles.functionItem}>
                  <View style={styles.numberContainer}>
                    <Text style={styles.functionNumber}>{index + 1}</Text>
                  </View>
                  <Text style={styles.functionLabel}>{func}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.simpleCard}>
            <View style={styles.cardHeader}>
              <RefreshCircle size={18} color={colors.primary} variant="Bold" />
              <Text style={styles.cardHeaderTitle}>
                {t("muscleInfo.idealFrequency") || "Frecuencia recomendada"}
              </Text>
            </View>
            <Text style={styles.frequencyDescription}>
              {muscleInfo.ideal_frequency}
            </Text>

            <View style={styles.frequencyChart}>
              <View style={styles.weekCircles}>
                {Array.from({ length: 7 }).map((_, index) => {
                  const frequencyText =
                    muscleInfo.ideal_frequency.toLowerCase();
                  const numbers = frequencyText.match(/\d+/g);
                  let activeDays = 2;

                  if (numbers && numbers.length > 0) {
                    activeDays = parseInt(numbers[numbers.length - 1]);

                    activeDays = Math.min(activeDays, 7);
                  }

                  const isActive = index < activeDays;

                  return (
                    <View
                      key={index}
                      style={[
                        styles.dayCircle,
                        isActive && styles.activeDayCircle,
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.simpleCard}>
            <View style={styles.cardHeader}>
              <ShieldTick size={18} color={colors.primary} variant="Bold" />
              <Text style={styles.cardHeaderTitle}>
                {t("muscleInfo.injuryPrevention") || "Prevención y cuidados"}
              </Text>
            </View>
            <Text style={styles.preventionDescription}>
              {muscleInfo.injury_prevention_and_stretching}
            </Text>

            <View style={styles.preventionGrid}>
              <View style={styles.preventionTip}>
                <Image
                  source={require("@/assets/images/stretch.png")}
                  style={styles.preventionImage}
                  resizeMode="contain"
                />
                <Text style={styles.tipLabel}>
                  {t("muscleInfo.stretch") || "Estiramiento"}
                </Text>
              </View>
              <View style={styles.preventionTip}>
                <Image
                  source={require("@/assets/images/rest.png")}
                  style={styles.preventionImage}
                  resizeMode="contain"
                />
                <Text style={styles.tipLabel}>
                  {t("muscleInfo.recovery") || "Descanso"}
                </Text>
              </View>
              <View style={styles.preventionTip}>
                <Image
                  source={require("@/assets/images/drink.png")}
                  style={styles.preventionImage}
                  resizeMode="contain"
                />
                <Text style={styles.tipLabel}>
                  {t("muscleInfo.hydration") || "Hidratación"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderExerciseItem = ({ item }: { item: Exercise }) => {
    return (
      <View style={styles.exerciseItem}>
        <Text style={styles.exerciseName}>{item.name}</Text>
        <View style={styles.detailsContainer}>
          <View style={styles.difficultyContainer}>
            <Text style={styles.exerciseDetails}>
              {t("exerciseDetails.difficultyLabel")}:
            </Text>
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyNumber}>
                {difficultyToNumber[
                  item.level as keyof typeof difficultyToNumber
                ] || "?"}
              </Text>
            </View>
          </View>
          <Text style={styles.exerciseDetails}>
            {t("exerciseDetails.equipmentLabel")}: {item.equipment}
          </Text>
        </View>
        <View style={{ marginTop: 8 }}>
          {item.instructions.map((instruction, index) => (
            <View
              key={index}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                marginBottom: 6,
                paddingRight: 10,
              }}
            >
              <Text
                style={{
                  color: colors.textPrimary,
                  fontSize: 14,
                  paddingRight: 8,
                }}
              >
                •
              </Text>
              <Text style={[styles.exerciseInstructions, { flex: 1 }]}>
                {instruction}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.containerImage}>
          <ExerciseImage
            exerciseId={item.id}
            imageIndex={0}
            style={{
              width: responsiveSize(130, 150, 150),
              height: responsiveSize(130, 150, 150),
            }}
          />
          <ExerciseImage
            exerciseId={item.id}
            imageIndex={1}
            style={{
              width: responsiveSize(130, 150, 150),
              height: responsiveSize(130, 150, 150),
            }}
          />
        </View>
      </View>
    );
  };

  const renderExercisesSection = () => {
    return (
      <FlatList
        style={styles.sectionScroll}
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        renderItem={renderExerciseItem}
        contentContainerStyle={styles.exercisesList}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.filtersContainer}>
            <View style={styles.searchInputContainer}>
              <MaterialIcons
                name="search"
                size={20}
                color="#77777b"
                style={styles.searchIcon}
              />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t("exerciseDetails.searchPlaceholder")}
                placeholderTextColor="#66666a"
                autoCorrect={false}
              />
            </View>

            <View style={styles.difficultyFilters}>
              {difficultyLevels.map((difficulty) => {
                const isSelected = selectedDifficulty === difficulty.key;
                return (
                  <TouchableOpacity
                    key={difficulty.key}
                    style={[
                      styles.difficultyFilterButton,
                      isSelected && styles.difficultyFilterButtonSelected,
                    ]}
                    onPress={() => setSelectedDifficulty(difficulty.key)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.difficultyFilterText,
                        isSelected && styles.difficultyFilterTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {difficulty.value}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={() => (
          <View style={styles.emptyResultsContainer}>
            <MaterialIcons name="search-off" size={50} color="#555557" />
            <Text style={styles.emptyResultsText}>
              {searchQuery.length > 0 || selectedDifficulty !== "all"
                ? t("exerciseDetails.noResultsFound")
                : t("exerciseDetails.noExercisesAvailable")}
            </Text>
          </View>
        )}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  const renderHeader = () => {
    return (
      <View style={styles.headerContainer}>
        {/* Tabs de navegación */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              currentSection === 0 && styles.activeTabButton,
            ]}
            onPress={() => handleTabPress(0)}
          >
            {currentSection === 0 ? (
              <DocumentText1
                size={22}
                color={colors.textSecondary}
                variant="Bold"
              />
            ) : (
              <Text
                style={[
                  styles.tabText,
                  currentSection === 0 && styles.activeTabText,
                ]}
              >
                {t("muscleInfo.info") || "Info"}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabButton,
              currentSection === 1 && styles.activeTabButton,
            ]}
            onPress={() => handleTabPress(1)}
          >
            {currentSection === 1 ? (
              <FontAwesome6
                name="person-running"
                size={20}
                color={colors.textSecondary}
              />
            ) : (
              <Text
                style={[
                  styles.tabText,
                  currentSection === 1 && styles.activeTabText,
                ]}
              >
                {t("exerciseDetails.exercises") || "Ejercicios"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {renderHeader()}
      <View style={styles.contentWrapper}>
        {currentSection === 0 ? renderMuscleInfo() : renderExercisesSection()}
      </View>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    contentWrapper: {
      flex: 1,
    },
    sectionScroll: {
      flex: 1,
    },
    headerContainer: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 12,
      backgroundColor: c.background,
    },
    tabsContainer: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 25,
      padding: 4,
    },
    tabButton: {
      flex: 1,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
      zIndex: 1,
    },
    activeTabButton: {
      backgroundColor: "#f1f1f1",
    },
    tabText: {
      fontSize: 14,
      fontFamily: "Manrope-Medium",
      color: "#aaa",
    },
    activeTabText: {
      color: "#000",
    },
    sectionContainer: {
      flex: 1,
      paddingTop: 16,
    },
    scrollContainer: {
      paddingHorizontal: 16,
      paddingBottom: 30,
    },
    muscleInfoContent: {
      flex: 1,
    },
    headerInfoCard: {
      padding: 16,
      marginBottom: 8,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    muscleMainTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
      marginBottom: 8,
    },
    muscleDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Regular",
      lineHeight: 24,
    },
    simpleCard: {
      padding: 16,
      marginBottom: 8,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
    },
    cardHeaderTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-SemiBold",
      marginLeft: 8,
    },
    muscleGroupGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    muscleTag: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: c.surfaceMuted,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    muscleTagText: {
      color: c.textTertiary,
      fontSize: 12,
      fontFamily: "Manrope-Bold",
      textTransform: "capitalize",
      includeFontPadding: false,
    },
    functionsContainer: {
      gap: 12,
    },
    functionItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },
    numberContainer: {
      width: 20,
      height: 20,
      backgroundColor: c.surfaceMuted,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    functionNumber: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Bold",
      textAlign: "center",
      includeFontPadding: false,
    },
    functionLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Regular",
      textTransform: "capitalize",
      flex: 1,
    },
    frequencyDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Regular",
      marginBottom: 16,
      lineHeight: 20,
    },
    frequencyChart: {
      borderRadius: 8,
      paddingVertical: 5,
    },
    weekCircles: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    dayCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
    },
    activeDayCircle: {
      backgroundColor: "#38cf5c",
      borderColor: "#38cf5c",
    },
    preventionDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Regular",
      lineHeight: 20,
      marginBottom: 16,
    },
    preventionGrid: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: c.surfaceMuted,
      borderRadius: 8,
      padding: 16,
    },
    preventionImage: {
      marginBottom: responsiveSize(2, 2, 3),
      width: responsiveSize(30, 30, 30),
      height: responsiveSize(30, 30, 30),
      tintColor: c.textSecondary,
    },
    preventionTip: {
      alignItems: "center",
      flex: 1,
    },
    tipLabel: {
      color: c.textSecondary,
      fontSize: 10,
      fontFamily: "Manrope-Medium",
      textAlign: "center",
    },
    filtersContainer: {
      marginBottom: 12,
    },
    searchInputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 18,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: c.border,
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      color: c.textPrimary,
      fontFamily: "Manrope-Regular",
      fontSize: 14,
      paddingVertical: 4,
    },
    difficultyFilters: {
      flexDirection: "row",
      flexWrap: isSmallScreen ? "wrap" : "nowrap",
      gap: 6,
      marginTop: 10,
    },
    difficultyFilterButton: {
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? "48%" : undefined,
      backgroundColor: c.surface,
      borderRadius: 18,
      paddingVertical: 8,
      paddingHorizontal: 8,
      alignItems: "center",
    },
    difficultyFilterButtonSelected: {
      backgroundColor: c.expandableButton,
    },
    difficultyFilterText: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
    },
    difficultyFilterTextSelected: {
      color: c.expandableIcon,
    },
    exercisesList: {
      paddingHorizontal: 16,
      paddingBottom: 30,
    },
    exerciseItem: {
      padding: 16,
      marginBottom: 8,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    exerciseName: {
      fontSize: responsiveSize(16, 18, 18),
      fontFamily: "Manrope-SemiBold",
      color: c.textPrimary,
    },
    detailsContainer: {
      paddingBottom: 5,
    },
    difficultyContainer: {
      flexDirection: "row",
      alignItems: "center",
      paddingBottom: 3,
      paddingTop: 3,
    },
    difficultyBadge: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 12,
      width: 20,
      height: 20,
      justifyContent: "center",
      alignItems: "center",
      marginLeft: 3,
    },
    difficultyNumber: {
      color: c.textTertiary,
      fontSize: 12,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
    exerciseDetails: {
      fontSize: 14,
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
    },
    exerciseInstructions: {
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      color: c.textPrimary,
    },
    containerImage: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: responsiveSize(8, 10, 12),
      gap: responsiveSize(2, 10, 12),
    },
    emptyResultsContainer: {
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      height: 200,
    },
    emptyResultsText: {
      marginTop: 10,
      color: c.textSecondary,
      fontFamily: "Manrope-Medium",
      textAlign: "center",
    },
    difficultyContent: {
      gap: 12,
    },
    difficultyStatusContainer: {
      flexDirection: "row",
      alignItems: "center",
    },
    difficultyStatusIcon: {
      marginRight: 8,
    },
    difficultyStatusText: {
      fontSize: responsiveSize(14, 16, 16),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    difficultyProgressBar: {
      flexDirection: "row",
      height: 50,
      width: "50%",
    },
    difficultyProgressSegment: {
      flex: 1,
      height: 45,
      marginHorizontal: 1,
      borderRadius: 8,
    },
  });

export default ExerciseDetailsContent;
