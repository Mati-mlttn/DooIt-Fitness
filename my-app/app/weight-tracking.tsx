import { STORAGE_KEYS } from "@/constants/storageKeys";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather, FontAwesome6 } from "@expo/vector-icons";
import { WeightMeter } from "iconsax-react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/components/MeasureSystem";
import {
  getWeightChartEntries,
  WeightTrendChart,
} from "@/components/WeightProgressCard";
import {
  ensureInitialWeight,
  recordWeight,
  updateProfileWeight,
  WeightEntry,
} from "@/services/WeightTrackingService";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import { logger } from "@/utils/logger";

type DateRange = "7d" | "30d" | "3m" | "all";

const POUNDS_PER_KG = 2.20462;
const { width: screenWidth } = Dimensions.get("window");
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const getRangeStart = (range: DateRange) => {
  if (range === "all") return null;

  const start = new Date();
  if (range === "3m") {
    start.setMonth(start.getMonth() - 3);
  } else {
    start.setDate(start.getDate() - (range === "7d" ? 7 : 30));
  }
  return start.getTime();
};

export default function WeightTrackingScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { measurementSystem } = usePreferences();
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [currentWeightKg, setCurrentWeightKg] = useState(0);
  const [targetWeightKg, setTargetWeightKg] = useState(0);
  const [selectedRange, setSelectedRange] = useState<DateRange>("30d");
  const [weightInput, setWeightInput] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const unit = measurementSystem === "imperial" ? "lb" : "kg";

  const toDisplayWeight = useCallback(
    (weightKg: number) =>
      measurementSystem === "imperial" ? weightKg * POUNDS_PER_KG : weightKg,
    [measurementSystem],
  );

  const formatWeight = useCallback(
    (weightKg: number) => toDisplayWeight(weightKg).toFixed(1),
    [toDisplayWeight],
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        try {
          const storedProfile = await AsyncStorage.getItem(
            STORAGE_KEYS.profileData,
          );
          const profile = storedProfile ? JSON.parse(storedProfile) : {};
          const profileWeight = Number.parseFloat(profile.weight || "0");
          const profileTarget = Number.parseFloat(profile.targetWeight || "0");
          const history = await ensureInitialWeight(profileWeight);

          if (!isActive) return;
          setEntries(history);
          setCurrentWeightKg(
            history[history.length - 1]?.weightKg || profileWeight || 0,
          );
          setTargetWeightKg(Number.isFinite(profileTarget) ? profileTarget : 0);
        } catch (loadError) {
          logger.error("Error loading weight tracking data:", loadError);
          if (isActive) setError(t("WeightTracking.loadError"));
        } finally {
          if (isActive) setIsLoading(false);
        }
      };

      void loadData();
      return () => {
        isActive = false;
      };
    }, [t]),
  );

  useEffect(() => {
    if (currentWeightKg <= 0) return;
    setWeightInput(formatWeight(currentWeightKg));
  }, [currentWeightKg, formatWeight]);

  const filteredEntries = useMemo(() => {
    const rangeStart = getRangeStart(selectedRange);
    if (rangeStart === null) return entries;
    return entries.filter(
      (entry) => new Date(entry.recordedAt).getTime() >= rangeStart,
    );
  }, [entries, selectedRange]);

  const visibleEntries = filteredEntries;
  const chartEntries = useMemo(
    () =>
      entries.length <= 1
        ? getWeightChartEntries(entries, currentWeightKg, targetWeightKg)
        : visibleEntries,
    [entries, visibleEntries, currentWeightKg, targetWeightKg],
  );
  const latestWeight =
    entries[entries.length - 1]?.weightKg || currentWeightKg || 0;
  const rangeFirstWeight = visibleEntries[0]?.weightKg || latestWeight;
  const rangeLatestWeight =
    visibleEntries[visibleEntries.length - 1]?.weightKg || latestWeight;
  const rangeChange = rangeLatestWeight - rangeFirstWeight;

  const handleSaveWeight = async () => {
    const parsedValue = Number.parseFloat(weightInput.replace(",", "."));
    const weightKg =
      measurementSystem === "imperial"
        ? parsedValue / POUNDS_PER_KG
        : parsedValue;

    if (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 350) {
      setError(t("WeightTracking.invalidWeight"));
      return;
    }

    try {
      setError("");
      setIsSaving(true);
      const nextHistory = await recordWeight(weightKg);
      await updateProfileWeight(weightKg);
      setEntries(nextHistory);
      setCurrentWeightKg(weightKg);
      Keyboard.dismiss();
    } catch (saveError) {
      logger.error("Error saving weight:", saveError);
      setError(t("WeightTracking.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage || "es", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(date));

  const formatChartMonth = (date: string) => {
    const locale = i18n.resolvedLanguage || "es";
    const parsedDate = new Date(date);
    const month = new Intl.DateTimeFormat(locale, { month: "short" })
      .format(parsedDate)
      .replace(".", "");
    const year = new Intl.DateTimeFormat(locale, { year: "2-digit" }).format(
      parsedDate,
    );

    return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`;
  };

  const ranges: { value: DateRange; label: string }[] = [
    { value: "7d", label: t("WeightTracking.range7Days") },
    { value: "30d", label: t("WeightTracking.range30Days") },
    { value: "3m", label: t("WeightTracking.range3Months") },
    { value: "all", label: t("WeightTracking.rangeAll") },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <FontAwesome6 name="arrow-left" size={16} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text
              style={styles.headerTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t("WeightTracking.title")}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {t("WeightTracking.subtitle")}
            </Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#0077FF" />
          </View>
        ) : (
          <>
            <View style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <View>
                  <Text style={styles.eyebrow}>
                    {t("WeightTracking.currentWeight")}
                  </Text>
                  <Text style={styles.heroWeight}>
                    {formatWeight(latestWeight)}
                    <Text style={styles.heroUnit}> {unit}</Text>
                  </Text>
                </View>
              </View>

              <View style={styles.rangeRow}>
                {ranges.map((range) => {
                  const isSelected = selectedRange === range.value;
                  return (
                    <TouchableOpacity
                      key={range.value}
                      style={[
                        styles.rangeButton,
                        isSelected && styles.rangeButtonSelected,
                      ]}
                      onPress={() => setSelectedRange(range.value)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.rangeText,
                          isSelected && styles.rangeTextSelected,
                        ]}
                      >
                        {range.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.chartContainer}>
                <WeightTrendChart
                  entries={chartEntries}
                  targetWeightKg={targetWeightKg}
                  height={responsiveSize(155, 190, 220)}
                />
              </View>

              <View style={styles.chartFooter}>
                <Text style={styles.chartDate}>
                  {chartEntries[0]
                    ? formatChartMonth(chartEntries[0].recordedAt)
                    : "—"}
                </Text>
                <View style={styles.changeBadge}>
                  <Feather
                    name={rangeChange <= 0 ? "trending-down" : "trending-up"}
                    size={15}
                    color="#0077FF"
                  />
                  <Text style={styles.changeText}>
                    {rangeChange > 0 ? "+" : ""}
                    {formatWeight(rangeChange)} {unit}
                  </Text>
                </View>
                <Text style={styles.chartDate}>
                  {t("WeightTracking.today")}
                </Text>
              </View>
            </View>

            <View style={styles.registerCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <WeightMeter
                    size={20}
                    color={colors.textSecondary}
                    variant="Bold"
                  />
                </View>
                <View style={styles.sectionHeaderText}>
                  <Text style={styles.sectionTitle}>
                    {t("WeightTracking.newMeasurement")}
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    {t("WeightTracking.newMeasurementHint")}
                  </Text>
                </View>
              </View>

              <View style={styles.inputRow}>
                <View style={styles.weightInputContainer}>
                  <TextInput
                    style={styles.weightInput}
                    value={weightInput}
                    onChangeText={(value) => {
                      setWeightInput(value);
                      if (error) setError("");
                    }}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    placeholder="0.0"
                    placeholderTextColor="#505054"
                    maxLength={6}
                  />
                  <Text style={styles.inputUnit}>{unit}</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    isSaving && styles.saveButtonDisabled,
                  ]}
                  onPress={handleSaveWeight}
                  disabled={isSaving}
                  activeOpacity={0.8}
                >
                  {isSaving ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primaryContrast}
                    />
                  ) : (
                    <>
                      <Feather
                        name="plus"
                        size={18}
                        color={colors.primaryContrast}
                      />
                      <Text style={styles.saveButtonText}>
                        {t("WeightTracking.save")}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
              {!!error && <Text style={styles.errorText}>{error}</Text>}
            </View>

            <View style={styles.historySection}>
              <View style={styles.historyHeader}>
                <Text style={styles.historyTitle}>
                  {t("WeightTracking.history")}
                </Text>
                <Text style={styles.historyCount}>
                  {t("WeightTracking.measurementCount", {
                    count: entries.length,
                  })}
                </Text>
              </View>

              <View style={styles.historyList}>
                {[...entries]
                  .reverse()
                  .slice(0, 12)
                  .map((entry, index, reversedEntries) => {
                    const previous = reversedEntries[index + 1];
                    const difference = previous
                      ? entry.weightKg - previous.weightKg
                      : 0;

                    return (
                      <View key={entry.id} style={styles.historyItem}>
                        <View style={styles.historyTimeline}>
                          <View style={styles.historyDot} />
                          {index < reversedEntries.length - 1 && (
                            <View style={styles.historyLine} />
                          )}
                        </View>
                        <View style={styles.historyInfo}>
                          <Text style={styles.historyDate}>
                            {formatDate(entry.recordedAt)}
                          </Text>
                          <Text style={styles.historyTime}>
                            {new Intl.DateTimeFormat(
                              i18n.resolvedLanguage || "es",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            ).format(new Date(entry.recordedAt))}
                          </Text>
                        </View>
                        <View style={styles.historyValueContainer}>
                          <Text style={styles.historyValue}>
                            {formatWeight(entry.weightKg)}
                            <Text style={styles.historyUnit}> {unit}</Text>
                          </Text>
                          {previous && (
                            <Text
                              style={[
                                styles.historyDifference,
                                difference <= 0
                                  ? styles.positiveDifference
                                  : styles.negativeDifference,
                              ]}
                            >
                              {difference > 0 ? "+" : ""}
                              {formatWeight(difference)} {unit}
                            </Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
    },
    headerButton: {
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
    headerTextContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 8,
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
    },
    headerSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    headerSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    loadingContainer: {
      minHeight: 420,
      alignItems: "center",
      justifyContent: "center",
    },
    heroCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: responsiveSize(12, 16, 22),
      overflow: "hidden",
    },
    heroHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    eyebrow: {
      color: c.textPrimary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-SemiBold",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    heroWeight: {
      color: c.textTertiary,
      fontSize: responsiveSize(29, 34, 39),
      fontFamily: "Manrope-Bold",
      marginTop: 2,
    },
    heroUnit: {
      color: c.textPrimary,
      fontSize: responsiveSize(12, 15, 17),
      fontFamily: "Manrope-Regular",
    },
    changeBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(0, 34, 127, 0.0)",
      borderRadius: 30,
      paddingHorizontal: responsiveSize(8, 10, 12),
      paddingVertical: responsiveSize(5, 6, 7),
      gap: 5,
    },
    changeText: {
      color: "#0077FF",
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-SemiBold",
    },
    rangeRow: {
      flexDirection: "row",
      flexWrap: isSmallScreen ? "wrap" : "nowrap",
      gap: 6,
      marginTop: responsiveSize(14, 18, 20),
    },
    rangeButton: {
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? "48%" : undefined,
      backgroundColor: c.surfaceMuted,
      borderRadius: 18,
      paddingVertical: responsiveSize(8, 7, 8),
      alignItems: "center",
    },
    rangeButtonSelected: {
      backgroundColor: c.expandableButton,
    },
    rangeText: {
      color: "#8d8d91",
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-SemiBold",
    },
    rangeTextSelected: {
      color: c.primaryContrast,
    },
    chartContainer: {
      marginTop: 10,
      marginHorizontal: -5,
    },
    chartFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    chartDate: {
      color: "#66666a",
      fontSize: responsiveSize(9, 10, 11),
      fontFamily: "Manrope-Regular",
    },
    registerCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: responsiveSize(12, 16, 20),
      marginTop: responsiveSize(14, 18, 20),
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
    },
    sectionIcon: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: responsiveSize(11, 13, 14),
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    sectionHeaderText: {
      flex: 1,
    },
    sectionTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Bold",
    },
    sectionSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    inputRow: {
      flexDirection: isSmallScreen ? "column" : "row",
      alignItems: isSmallScreen ? "stretch" : "center",
      gap: 10,
      marginTop: 16,
    },
    weightInputContainer: {
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? "100%" : undefined,
      height: responsiveSize(50, 54, 58),
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceMuted,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 15,
    },
    weightInput: {
      flex: 1,
      color: c.textPrimary,
      fontSize: responsiveSize(20, 22, 24),
      fontFamily: "Manrope-SemiBold",
      paddingVertical: 0,
    },
    inputUnit: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-Regular",
    },
    saveButton: {
      width: isSmallScreen ? "100%" : undefined,
      height: responsiveSize(50, 54, 58),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      borderRadius: 50,
      paddingHorizontal: responsiveSize(14, 17, 20),
      gap: 5,
    },
    saveButtonDisabled: {
      opacity: 0.55,
    },
    saveButtonText: {
      color: c.primaryContrast,
      fontSize: 13,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
    errorText: {
      color: "#f07167",
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      marginTop: 9,
    },
    historySection: {
      marginTop: responsiveSize(20, 24, 28),
    },
    historyHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
      paddingHorizontal: 3,
    },
    historyTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(15, 17, 19),
      fontFamily: "Manrope-Bold",
    },
    historyCount: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
    },
    historyList: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: responsiveSize(10, 15, 18),
      paddingVertical: 8,
    },
    historyItem: {
      minHeight: 66,
      flexDirection: "row",
      alignItems: "center",
    },
    historyTimeline: {
      width: 22,
      height: "100%",
      alignItems: "center",
    },
    historyDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#0077FF",
      marginTop: 29,
      zIndex: 1,
    },
    historyLine: {
      position: "absolute",
      top: 34,
      bottom: -30,
      width: 1,
      backgroundColor: "#0077FF",
    },
    historyInfo: {
      flex: 1,
      marginLeft: 8,
    },
    historyDate: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
    },
    historyTime: {
      color: c.textTertiary,
      fontSize: 10,
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    historyValueContainer: {
      alignItems: "flex-end",
    },
    historyValue: {
      color: c.textPrimary,
      fontSize: 15,
      fontFamily: "Manrope-SemiBold",
    },
    historyUnit: {
      color: c.textSecondary,
      fontSize: 10,
      fontFamily: "Manrope-Regular",
    },
    historyDifference: {
      fontSize: 10,
      fontFamily: "Manrope-SemiBold",
      marginTop: 2,
    },
    positiveDifference: {
      color: "#0077FF",
    },
    negativeDifference: {
      color: "#f29b88",
    },
  });
