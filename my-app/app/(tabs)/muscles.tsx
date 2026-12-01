import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Image,
  Animated,
  Pressable,
  Dimensions,
  TouchableOpacity,
  type GestureResponderEvent,
} from "react-native";
import { FontAwesome6 } from "@expo/vector-icons";
import exercises from "../../assets/exercises_es.json";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useRef } from "react";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";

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

const muscleImages: Record<string, number> = {
  abdominals: require("../../assets/muscles/abs.png"),
  hamstrings: require("../../assets/muscles/isquios.png"),
  adductors: require("../../assets/muscles/aductores.png"),
  biceps: require("../../assets/muscles/biceps.png"),
  calves: require("../../assets/muscles/pantorrilla.png"),
  shoulders: require("../../assets/muscles/hombros.png"),
  glutes: require("../../assets/muscles/gluteo.png"),
  quadriceps: require("../../assets/muscles/quad.png"),
  triceps: require("../../assets/muscles/triceps.png"),
  forearms: require("../../assets/muscles/antebrazo.png"),
  chest: require("../../assets/muscles/pectoral.png"),
  "middle back": require("../../assets/muscles/espalda_media.png"),
  "lower back": require("../../assets/muscles/espalda_baja.png"),
  lats: require("../../assets/muscles/dorsales.png"),
  traps: require("../../assets/muscles/trapecio.png"),
  neck: require("../../assets/muscles/cuello.png"),
};

const muscleGrowthDifficulty: Record<
  string,
  { label: string; color: string; icon: string; status: string }
> = {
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

const muscleGroups = Array.from(
  new Set(exercises.flatMap((exercise) => exercise.primaryMuscles)),
).filter((muscle) => muscle !== "abductors");

function getExerciseCount(muscleKey: string) {
  return exercises.filter((ex) => ex.primaryMuscles.includes(muscleKey)).length;
}

interface MuscleCardProps {
  muscle: string;
  onPress: () => void;
}

function MuscleCard({ muscle, onPress }: MuscleCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const scaleValue = useRef(new Animated.Value(1)).current;
  const pressStartTime = useRef(0);
  const pressStartPosition = useRef({ x: 0, y: 0 });

  const muscleName = t(`muscleScreen.muscleNames.${muscle}`);

  const { color, icon, label } = muscleGrowthDifficulty[muscle] || {
    color: "#7F8C8D",
    icon: "question",
    label: "unknown",
  };

  const exerciseCount = getExerciseCount(muscle);

  const handlePressIn = (event: GestureResponderEvent) => {
    pressStartTime.current = Date.now();
    pressStartPosition.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };

    Animated.spring(scaleValue, {
      toValue: 0.95,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    const pressEndTime = Date.now();
    const pressDuration = pressEndTime - pressStartTime.current;

    const endPosition = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };

    const distance = Math.sqrt(
      Math.pow(endPosition.x - pressStartPosition.current.x, 2) +
        Math.pow(endPosition.y - pressStartPosition.current.y, 2),
    );

    Animated.spring(scaleValue, {
      toValue: 1,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();

    // Navigate only on a short tap without much movement
    if (pressDuration < 500 && distance < 10) {
      setTimeout(() => {
        onPress();
      }, 100);
    }
  };

  const generateProgressSegments = () => {
    const segments = [];
    const totalSegments = 5;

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
            styles.progressSegment,
            {
              backgroundColor: i < segmentsToFill ? color : colors.surfaceMuted,
            },
          ]}
        />,
      );
    }
    return segments;
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
    >
      <Animated.View
        style={[styles.cardContent, { transform: [{ scale: scaleValue }] }]}
      >
        <View style={styles.infoContainer}>
          <Text style={styles.title}>{muscleName.toUpperCase()}</Text>

          <View style={styles.statusContainer}>
            <FontAwesome6
              name={
                icon === "fire"
                  ? "fire"
                  : icon === "equals"
                    ? "circle-minus"
                    : "leaf"
              }
              size={responsiveSize(13, 15, 17)}
              color={color}
              style={styles.statusIcon}
            />
            <Text style={[styles.statusText, { color }]}>
              {t(`muscleScreen.growthDifficulty.${label}`)}
            </Text>
          </View>

          <View style={styles.progressBar}>{generateProgressSegments()}</View>

          <Text style={styles.exerciseCount}>
            {exerciseCount} {t("muscleScreen.exerciseCountLabel")}
          </Text>
        </View>

        <View style={styles.imageContainer}>
          <Image
            source={muscleImages[muscle]}
            style={styles.image}
            resizeMode="cover"
          />
        </View>
      </Animated.View>
    </Pressable>
  );
}

export default function MuscleScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isDark = colors.mode === "dark";
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const filteredMuscles = muscleGroups;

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
      <FlatList
        data={filteredMuscles}
        keyExtractor={(item) => item}
        numColumns={1}
        renderItem={({ item }) => (
          <MuscleCard
            muscle={item}
            onPress={() => {
              router.push({
                pathname: "/exercise-details",
                params: {
                  muscle: item,
                  muscleName: t(`muscleNames.${item}`),
                },
              });
            }}
          />
        )}
        contentContainerStyle={{ paddingBottom: responsiveSize(60, 70, 80) }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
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

            <Text style={styles.titleText}>{t("muscleScreen.title")}</Text>

            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.settingButton}
            ></TouchableOpacity>
          </View>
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
    },
    settingButton: {
      backgroundColor: c.background,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.background,
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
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
    card: {
      backgroundColor: c.surface,
      width: "100%",
      height: responsiveSize(150, 160, 160),
      padding: responsiveSize(16, 18, 18),
      marginBottom: responsiveSize(8, 10, 10),
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    cardContent: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    infoContainer: {
      flex: 1,
      justifyContent: "center",
    },
    title: {
      fontSize: responsiveSize(16, 18, 18),
      color: c.textPrimary,
      fontFamily: "Manrope-SemiBold",
      marginBottom: responsiveSize(12, 15, 15),
      textTransform: "capitalize",
    },
    statusContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(8, 10, 10),
    },
    statusIcon: {
      marginRight: responsiveSize(4, 5, 6),
    },
    statusText: {
      fontSize: responsiveSize(14, 14, 14),
      fontFamily: "Manrope-Regular",
    },
    progressBar: {
      flexDirection: "row",
      height: responsiveSize(3, 4, 5),
      marginBottom: responsiveSize(8, 10, 12),
      width: "50%",
    },
    progressSegment: {
      flex: 1,
      height: responsiveSize(2, 3, 4),
      marginHorizontal: 1,
      borderRadius: 5,
    },
    exerciseCount: {
      fontSize: responsiveSize(11, 13, 15),
      color: c.textTertiary,
      fontFamily: "Manrope-Regular",
      marginTop: responsiveSize(4, 5, 6),
    },
    imageContainer: {
      width: responsiveSize(75, 105, 105),
      height: responsiveSize(75, 105, 105),
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      alignSelf: "center",
    },
    image: {
      width: responsiveSize(75, 105, 105),
      height: responsiveSize(75, 105, 105),
      opacity: c.imageOpacity,
    },
  });
