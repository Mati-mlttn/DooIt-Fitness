import {
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  Text,
  StyleSheet,
  Image,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo, useState, useCallback, useDeferredValue, memo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import React from "react";

export interface ExerciseSearchItem {
  id: string;
  name: string;
  level?: string;
  primaryMuscles?: string[];
  targetMuscles?: string[];
}

const muscleImages: Record<string, any> = {
  abdominals: require("../assets/muscles/abs.png"),
  hamstrings: require("../assets/muscles/isquios.png"),
  adductors: require("../assets/muscles/aductores.png"),
  biceps: require("../assets/muscles/biceps.png"),
  calves: require("../assets/muscles/pantorrilla.png"),
  shoulders: require("../assets/muscles/hombros.png"),
  glutes: require("../assets/muscles/gluteo.png"),
  quadriceps: require("../assets/muscles/quad.png"),
  triceps: require("../assets/muscles/triceps.png"),
  forearms: require("../assets/muscles/antebrazo.png"),
  chest: require("../assets/muscles/pectoral.png"),
  middle_back: require("../assets/muscles/espalda_media.png"),
  lower_back: require("../assets/muscles/espalda_baja.png"),
  lats: require("../assets/muscles/dorsales.png"),
  traps: require("../assets/muscles/trapecio.png"),
  neck: require("../assets/muscles/cuello.png"),
};

interface ExerciseSearchBarProps {
  exercises: ExerciseSearchItem[];
  addExerciseToRoutine: (exercise: ExerciseSearchItem) => boolean | void;
}

const translateMuscle = (muscleName: string, t: TFunction): string => {
  const lowerName = muscleName.toLowerCase().replace(" ", "_");
  const translationKey = `muscles.${lowerName}`;
  const translated = t(translationKey);

  // If the translation equals the key, it does not exist.
  // In that case return the original name.
  if (translated === translationKey) {
    return muscleName;
  }

  return translated;
};

const getMuscleImage = (muscleName: string) => {
  // Replace spaces with underscores to match the keys.
  const formattedName = muscleName.toLowerCase().replace(" ", "_");
  return muscleImages[formattedName as keyof typeof muscleImages] || null;
};

// Memoized safe toLowerCase.
const safeToLowerCase = (text: unknown): string => {
  if (typeof text === "string") {
    return text.toLowerCase();
  }
  return "";
};

const normalizeSearchText = (text: unknown): string =>
  safeToLowerCase(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const getLevelColor = (level?: string) => {
  const levelStr = safeToLowerCase(level);

  switch (levelStr) {
    case "beginner":
      return "#4CAF50";
    case "intermediate":
      return "#FF9800";
    case "expert":
      return "#F44336";
    default:
      return "#8a8a8e";
  }
};

// Memoized component for each exercise
const ExerciseCard = memo(
  ({
    item,
    onPress,
  }: {
    item: ExerciseSearchItem;
    onPress: (exercise: ExerciseSearchItem) => void;
  }) => {
    const handlePress = useCallback(() => {
      onPress(item);
    }, [item, onPress]);

    const styles = useThemedStyles(makeStyles);

    const levelColor = useMemo(() => getLevelColor(item.level), [item.level]);
    const levelBadgeStyle = useMemo(
      () => [styles.levelBadge, { backgroundColor: levelColor + "33" }],
      [levelColor, styles.levelBadge],
    );
    const levelTextStyle = useMemo(
      () => [styles.levelText, { color: levelColor }],
      [levelColor, styles.levelText],
    );

    return (
      <TouchableOpacity
        style={styles.exerciseCard}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        <View style={styles.exerciseHeader}>
          <View style={levelBadgeStyle}>
            <Text style={levelTextStyle}>{item.level || "N/A"}</Text>
          </View>
        </View>
        <Text style={styles.exerciseName} numberOfLines={2}>
          {item.name || "Sin nombre"}
        </Text>
      </TouchableOpacity>
    );
  },
);

// Memoized exercise grid component
const ExerciseGrid = memo(
  ({
    exercises,
    onExercisePress,
  }: {
    exercises: ExerciseSearchItem[];
    onExercisePress: (exercise: ExerciseSearchItem) => void;
  }) => {
    const rows = useMemo(() => {
      const result = [];
      for (let i = 0; i < exercises.length; i += 3) {
        result.push(exercises.slice(i, i + 3));
      }
      return result;
    }, [exercises]);

    const styles = useThemedStyles(makeStyles);

    return (
      <View>
        {rows.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.row}>
            {row.map((exercise) => (
              <View
                key={(exercise.id || exercise.name).toString()}
                style={styles.gridItem}
              >
                <ExerciseCard item={exercise} onPress={onExercisePress} />
              </View>
            ))}
            {row.length < 3 &&
              [...Array(3 - row.length)].map((_, i) => (
                <View key={`phantom-${i}`} style={styles.phantomGridItem} />
              ))}
          </View>
        ))}
      </View>
    );
  },
);

// Memoized component for each category.
const CategorySection = memo(
  ({
    muscle,
    exercises,
    isExpanded,
    onToggle,
    onExercisePress,
    t,
  }: {
    muscle: string;
    exercises: ExerciseSearchItem[];
    isExpanded: boolean;
    onToggle: (muscle: string) => void;
    onExercisePress: (exercise: ExerciseSearchItem) => void;
    t: TFunction;
  }) => {
    const handleToggle = useCallback(() => {
      onToggle(muscle);
    }, [muscle, onToggle]);

    const translatedMuscle = useMemo(
      () => translateMuscle(muscle, t),
      [muscle, t],
    );
    const muscleImage = useMemo(() => getMuscleImage(muscle), [muscle]);

    const styles = useThemedStyles(makeStyles);

    return (
      <View style={styles.categoryContainer}>
        <TouchableOpacity style={styles.categoryHeader} onPress={handleToggle}>
          <View style={styles.categoryTitleContainer}>
            {muscleImage && (
              <Image
                source={muscleImage}
                style={styles.muscleImage}
                resizeMode="contain"
              />
            )}
            <Text style={styles.categoryTitle}>{translatedMuscle}</Text>
          </View>
          <MaterialCommunityIcons
            name={isExpanded ? "chevron-up" : "chevron-down"}
            size={20}
            color="#8d8c91"
          />
        </TouchableOpacity>

        {isExpanded && (
          <ExerciseGrid
            exercises={exercises}
            onExercisePress={onExercisePress}
          />
        )}
      </View>
    );
  },
);

const ExerciseSearchBar = memo(function ExerciseSearchBar({
  exercises,
  addExerciseToRoutine,
}: ExerciseSearchBarProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({});

  // Memoize the toggle function.
  const toggleCategory = useCallback((muscle: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [muscle]: !prev[muscle],
    }));
  }, []);

  // Memoize the add-exercise function.
  const handleAddExercise = useCallback(
    (exercise: ExerciseSearchItem) => {
      const wasAdded = addExerciseToRoutine(exercise);
      if (wasAdded === false) return;

      setSearchQuery("");
      setExpandedCategories({});
    },
    [addExerciseToRoutine],
  );

  // Normalize names once while the list is unchanged.
  const searchableExercises = useMemo(
    () =>
      exercises.map((exercise) => ({
        exercise,
        normalizedName: normalizeSearchText(exercise.name),
      })),
    [exercises],
  );

  // Deferring heavy work keeps the TextInput fluid while typing.
  const filteredResults = useMemo(() => {
    const query = normalizeSearchText(deferredSearchQuery);
    if (!query) return [];

    return searchableExercises
      .filter(({ normalizedName }) => normalizedName.includes(query))
      .map(({ exercise }) => exercise);
  }, [deferredSearchQuery, searchableExercises]);

  // Agrupar resultados
  const groupedResults = useMemo(() => {
    const groups: Record<string, ExerciseSearchItem[]> = {};

    filteredResults.forEach((exercise) => {
      const muscle = (exercise.primaryMuscles || "Otros").toString();
      if (!groups[muscle]) {
        groups[muscle] = [];
      }
      groups[muscle].push(exercise);
    });

    return groups;
  }, [filteredResults]);

  // Convertir a secciones
  const sections = useMemo(() => {
    return Object.entries(groupedResults)
      .filter(([muscle]) => muscle.toLowerCase() !== "abductors")
      .map(([muscle, exercises]) => ({
        muscle,
        exercises,
      }));
  }, [groupedResults]);

  const renderCategory = useCallback(
    ({
      item,
    }: {
      item: { muscle: string; exercises: ExerciseSearchItem[] };
    }) => {
      return (
        <CategorySection
          muscle={item.muscle}
          exercises={item.exercises}
          isExpanded={expandedCategories[item.muscle] || false}
          onToggle={toggleCategory}
          onExercisePress={handleAddExercise}
          t={t}
        />
      );
    },
    [expandedCategories, handleAddExercise, t, toggleCategory],
  );

  const keyExtractor = useCallback(
    (item: { muscle: string }) => item.muscle.toString(),
    [],
  );

  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    setExpandedCategories({});
  }, []);

  const hasSearchQuery = searchQuery.trim().length > 0;
  const isSearchPending = searchQuery !== deferredSearchQuery;

  return (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color="#6c6c6c" />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={handleSearchChange}
          placeholder={t("ExerciseSearchBar.placeholder")}
          placeholderTextColor="#6c6c6c"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      {hasSearchQuery && filteredResults.length > 0 ? (
        <FlatList
          data={sections}
          keyExtractor={keyExtractor}
          renderItem={renderCategory}
          extraData={expandedCategories}
          contentContainerStyle={styles.resultsContainer}
          keyboardShouldPersistTaps="handled"
        />
      ) : hasSearchQuery && !isSearchPending ? (
        <View style={styles.noResultsContainer}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={48}
            color="#6c6c6c"
          />
          <Text style={styles.noResultsText}>
            {t("ExerciseSearchBar.noResultsTitle")}
          </Text>
          <Text style={styles.noResultsSubText}>
            {t("ExerciseSearchBar.noResultsSubtitle")}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    searchContainer: {
      marginBottom: 16,
      flex: 1,
    },
    searchInputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 15,
      paddingHorizontal: 16,
      height: 55,
      marginVertical: 6,
      borderWidth: 1,
      borderColor: c.border,
    },
    searchInput: {
      flex: 1,
      color: c.textPrimary,
      fontSize: 16,
      marginLeft: 10,
      fontFamily: "Manrope-Regular",
      paddingVertical: 0,
      textAlignVertical: "center",
      height: "100%",
    },
    searchResults: {
      flex: 1,
      marginTop: 8,
    },
    resultsContainer: {
      paddingBottom: 0,
    },
    categoryContainer: {
      marginTop: 12,
      backgroundColor: c.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: c.border,
    },
    categoryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderRadius: 15,
      paddingVertical: 20,
      paddingHorizontal: 10,
      paddingRight: 20,
      backgroundColor: c.surface,
    },
    categoryTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 30,
    },
    muscleImage: {
      position: "absolute",
      left: 10,
      width: 45,
      height: 45,
      borderRadius: 200,
      opacity: c.imageOpacity,
    },
    categoryTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
      marginLeft: 40,
    },
    row: {
      flexDirection: "row",
      justifyContent: "center",
      marginBottom: 5,
    },
    gridItem: {
      flex: 1,
      maxWidth: "33%",
      padding: 4,
    },
    phantomGridItem: {
      flex: 1,
      maxWidth: "33%",
    },
    exerciseCard: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 15,
      padding: 10,
      minHeight: 100,
    },
    exerciseHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    levelBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 30,
    },
    levelText: {
      fontSize: 9,
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
    },
    exerciseName: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
    },
    noResultsContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 30,
    },
    noResultsText: {
      color: c.textPrimary,
      fontSize: 16,
      marginTop: 10,
      fontFamily: "Manrope-SemiBold",
    },
    noResultsSubText: {
      color: c.textTertiary,
      fontSize: 14,
      marginTop: 4,
      fontFamily: "Manrope-Regular",
    },
  });

export default ExerciseSearchBar;
