import React from "react";
import {
  Dimensions,
  ImageBackground,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FontAwesome6 } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import ExerciseDetailsContent from "@/components/ExerciseDetailsContent";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

const { width: screenWidth } = Dimensions.get("window");
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const muscleImages: Record<string, number> = {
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
  "middle back": require("../assets/muscles/espalda_media.png"),
  "lower back": require("../assets/muscles/espalda_baja.png"),
  lats: require("../assets/muscles/dorsales.png"),
  traps: require("../assets/muscles/trapecio.png"),
  neck: require("../assets/muscles/cuello.png"),
};

export default function ExerciseDetailsScreen() {
  const params = useLocalSearchParams<{ muscle?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const muscle = Array.isArray(params.muscle)
    ? params.muscle[0]
    : params.muscle;
  const muscleImage = muscle ? muscleImages[muscle] : undefined;
  const translatedMuscle = muscle
    ? t(`muscles.${muscle}`, { defaultValue: muscle })
    : "";

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <FontAwesome6 name="arrow-left" size={16} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {translatedMuscle}
            </Text>
          </View>

          <View style={styles.headerSpacer} />
        </View>

        {muscleImage && (
          <View style={styles.heroCard}>
            <ImageBackground
              source={muscleImage}
              style={styles.backgroundImage}
              imageStyle={styles.backgroundImageContent}
              resizeMode="contain"
            />
          </View>
        )}

        {muscle && <ExerciseDetailsContent muscle={muscle} />}
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      flex: 1,
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      marginBottom: responsiveSize(16, 22, 26),
    },
    backButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      backgroundColor: c.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: c.shadow,
      elevation: 10,
    },
    headerTitleContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 8,
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
      textTransform: "capitalize",
    },
    headerSpacer: {
      width: responsiveSize(40, 44, 48),
    },
    heroCard: {
      height: responsiveSize(150, 175, 200),
      marginHorizontal: responsiveSize(12, 16, 24),
      marginBottom: 12,
      backgroundColor: "#000",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    backgroundImage: {
      flex: 1,
      width: "100%",
      height: "100%",
      alignItems: "center",
      justifyContent: "center",
    },
    backgroundImageContent: {
      opacity: 1,
    },
  });
