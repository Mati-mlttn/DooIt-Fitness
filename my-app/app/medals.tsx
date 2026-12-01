import React, { useRef, useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Image,
  ScrollView,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { FontAwesome6, Ionicons } from "@expo/vector-icons";
import { MedalService } from "@/services/MedalService";
import { MedalCategory, Medal } from "@/types/medals";
import { useTranslation } from "react-i18next";
import MedalBottomSheet, {
  MedalBottomSheetRef,
} from "@/components/MedalsBottomSheet";
import { Award } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import { logger } from "@/utils/logger";

const { width: screenWidth } = Dimensions.get("window");

// Responsive constants
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

// Dynamic sizing functions
const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

export default function MedalScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [medalCategories, setMedalCategories] = useState<MedalCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMedal, setSelectedMedal] = useState<Medal | null>(null);
  const medalBottomSheetRef = useRef<MedalBottomSheetRef>(null);

  const handleBackPress = () => {
    router.back();
  };

  const handleMedalPress = (medal: Medal) => {
    if (medal.unlocked) {
      setSelectedMedal(medal);
      setTimeout(() => {
        medalBottomSheetRef.current?.present();
      }, 100);
    }
  };

  const totalUnlocked = medalCategories.reduce(
    (acc, cat) => acc + cat.medals.filter((m) => m.unlocked).length,
    0,
  );

  const totalMedals = medalCategories.reduce(
    (acc, cat) => acc + cat.medals.length,
    0,
  );

  useEffect(() => {
    loadMedals();
  }, []);

  const loadMedals = async () => {
    try {
      setLoading(true);
      const medalsWithProgress = await MedalService.getMedalsWithProgress();
      setMedalCategories(medalsWithProgress);
    } catch (error) {
      logger.error("Error loading medals:", error);
    } finally {
      setLoading(false);
    }
  };

  const renderMedalItem = (medal: Medal) => {
    const isUnlocked = medal.unlocked;
    const progress = medal.progress || 0;

    return (
      <View
        key={medal.id}
        style={[styles.medalItem, !isUnlocked && styles.medalItemLocked]}
      >
        <View style={styles.medalImageContainer}>
          <TouchableOpacity
            onPress={() => handleMedalPress(medal)}
            disabled={!isUnlocked}
            style={styles.medalImageTouchable}
          >
            <Image
              source={medal.image}
              style={[
                styles.medalImage,
                !isUnlocked && styles.medalImageLocked,
              ]}
            />
          </TouchableOpacity>
          {!isUnlocked && (
            <View style={styles.lockOverlay}>
              <Ionicons
                name="lock-closed"
                size={20}
                color={colors.textTertiary}
              />
            </View>
          )}
        </View>

        <View style={styles.medalInfo}>
          <Text
            style={[styles.medalName, !isUnlocked && styles.medalNameLocked]}
          >
            {t(medal.name)}
          </Text>
          <Text
            style={[
              styles.medalDescription,
              !isUnlocked && styles.medalDescriptionLocked,
            ]}
          >
            {t(medal.description)}
          </Text>

          {!isUnlocked && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[styles.progressFill, { width: `${progress * 100}%` }]}
                />
              </View>
              <Text style={styles.progressText}>
                {Math.floor(progress * 100)}%
              </Text>
            </View>
          )}

          {isUnlocked && (
            <View style={styles.unlockedBadge}>
              <Text style={styles.unlockedText}>{t("medals.unlocked")}</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderCategory = (category: MedalCategory) => {
    const unlockedCount = category.medals.filter(
      (medal) => medal.unlocked,
    ).length;
    const totalCount = category.medals.length;

    return (
      <View key={category.id} style={styles.categorySection}>
        <View style={styles.categoryHeader}>
          <View style={styles.categoryTitleContainer}>
            <View style={styles.categoryTextContainer}>
              <Text style={styles.categoryTitle}>{t(category.nameKey)}</Text>
              <Text style={styles.categoryProgressText}>
                {unlockedCount}/{totalCount}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.medalsGrid}>
          {category.medals.map(renderMedalItem)}
        </View>
      </View>
    );
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: insets.top + 12,
            paddingBottom: responsiveSize(10, 10, 10) + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBackPress}
            activeOpacity={0.7}
          >
            <FontAwesome6 name="arrow-left" size={16} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text
              style={styles.headerTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t("medals.title")}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {t("medals.description")}
            </Text>
          </View>

          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.achievementContainer}>
          <Award color={colors.primary} variant="Outline" size={20} />
          <Text style={styles.achievementText}>{t("medals.subtitle")}</Text>
          <Text style={styles.achievementNumber}>
            {totalUnlocked}/{totalMedals}
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading medals...</Text>
          </View>
        ) : (
          medalCategories.map(renderCategory)
        )}
      </ScrollView>

      {/* Bottom Sheet para mostrar detalles de la medalla */}
      <MedalBottomSheet
        ref={medalBottomSheetRef}
        onClose={() => {
          setSelectedMedal(null);
          medalBottomSheetRef.current?.dismiss();
        }}
        selectedMedal={selectedMedal}
      />
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      backgroundColor: c.background,
    },
    backButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: c.shadow,
      elevation: 10,
    },
    headerContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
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
    },
    headerSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    headerSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    loadingContainer: {
      paddingVertical: 40,
      alignItems: "center",
      backgroundColor: c.background,
    },
    loadingText: {
      color: c.textTertiary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
    },
    categorySection: {
      marginBottom: 30,
    },
    categoryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
      paddingHorizontal: 4,
    },
    categoryTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    categoryTextContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
    },
    categoryTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Bold",
    },
    categoryProgressText: {
      color: c.textTertiary,
      fontSize: 16,
      fontFamily: "Manrope-Bold",
      paddingLeft: 10,
    },
    achievementContainer: {
      alignSelf: "center",
      alignItems: "center",
      marginBottom: 20,
      paddingHorizontal: 12,
      backgroundColor: c.surfaceMuted,
      gap: 4,
      borderRadius: 15,
      flexDirection: "row",
      justifyContent: "center",
      paddingVertical: 5,
    },
    achievementText: {
      color: c.textPrimary,
      fontSize: 15,
      fontFamily: "Manrope-SemiBold",
      justifyContent: "center",
      alignItems: "center",
      includeFontPadding: false,
      textAlign: "center",
    },
    achievementNumber: {
      color: c.textTertiary,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      fontSize: 15,
    },
    medalsGrid: {
      gap: 12,
    },
    medalItem: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    medalItemLocked: {
      opacity: 0.6,
    },
    medalImageContainer: {
      position: "relative",
      marginRight: 16,
    },
    medalImageTouchable: {
      borderRadius: 25,
    },
    medalImage: {
      width: 70,
      height: 70,
      borderRadius: 25,
    },
    medalImageLocked: {
      opacity: 0.1,
    },
    lockOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      width: 70,
      height: 70,
      backgroundColor: "transparent",
      borderRadius: 25,
      justifyContent: "center",
      alignItems: "center",
    },
    medalInfo: {
      flex: 1,
      justifyContent: "center",
    },
    medalName: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Bold",
      marginBottom: 4,
    },
    medalNameLocked: {
      color: c.textTertiary,
    },
    medalDescription: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      marginBottom: 8,
    },
    medalDescriptionLocked: {
      color: c.textTertiary,
    },
    progressContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 8,
    },
    progressBar: {
      flex: 1,
      height: 6,
      backgroundColor: c.surfaceMuted,
      borderRadius: 3,
      marginRight: 8,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: c.link,
      borderRadius: 3,
    },
    progressText: {
      color: c.textTertiary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      minWidth: 35,
    },
    unlockedBadge: {
      backgroundColor: c.primary,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 20,
      alignSelf: "flex-start",
      marginTop: 4,
    },
    unlockedText: {
      color: c.primaryContrast,
      fontSize: 12,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
  });
