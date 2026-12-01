import React, { memo, useMemo } from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { useTranslation } from "react-i18next";
import { WeightEntry } from "@/services/WeightTrackingService";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

type MeasurementSystem = "metric" | "imperial";

const { width: screenWidth } = Dimensions.get("window");
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

interface WeightTrendChartProps {
  entries: WeightEntry[];
  targetWeightKg?: number;
  height?: number;
  accentColor?: string;
}

interface WeightProgressCardProps {
  entries: WeightEntry[];
  currentWeightKg: number;
  targetWeightKg: number;
  measurementSystem: MeasurementSystem;
  onPress: () => void;
}

const CHART_WIDTH = 320;
const CHART_PADDING = 10;
const CHART_DATA_WIDTH_RATIO = 0.7;

const getChartData = (
  entries: WeightEntry[],
  targetWeightKg: number | undefined,
  height: number,
) => {
  const weights = entries.map((entry) => entry.weightKg);
  const hasTarget = Boolean(targetWeightKg && targetWeightKg > 0);

  if (weights.length === 0) {
    return { points: [], targetY: null, areaPath: "", linePath: "" };
  }

  const drawableHeight = height - CHART_PADDING * 2;
  const drawableWidth =
    (CHART_WIDTH - CHART_PADDING * 2) * CHART_DATA_WIDTH_RATIO;

  let getY: (weight: number) => number;
  let targetY: number | null = null;

  if (hasTarget && targetWeightKg) {
    const largestDistance = Math.max(
      ...weights.map((weight) => Math.abs(weight - targetWeightKg)),
      1.5,
    );
    const paddedDistance = largestDistance * 1.18;
    const chartCenterY = height / 2;
    const halfDrawableHeight = drawableHeight / 2;

    getY = (weight: number) =>
      chartCenterY -
      ((weight - targetWeightKg) / paddedDistance) * halfDrawableHeight;
    targetY = chartCenterY;
  } else {
    const rawMin = Math.min(...weights);
    const rawMax = Math.max(...weights);
    const padding = Math.max((rawMax - rawMin) * 0.18, 1.5);
    const minWeight = rawMin - padding;
    const maxWeight = rawMax + padding;
    const range = maxWeight - minWeight || 1;

    getY = (weight: number) =>
      CHART_PADDING + ((maxWeight - weight) / range) * drawableHeight;
  }

  const points = entries.map((entry, index) => ({
    x:
      entries.length === 1
        ? CHART_PADDING + drawableWidth
        : CHART_PADDING + (index / (entries.length - 1)) * drawableWidth,
    y: getY(entry.weightKg),
  }));

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const finalPoint = points[points.length - 1];
  const areaPath = points.length
    ? `${linePath} L ${finalPoint.x} ${height - CHART_PADDING} L ${points[0].x} ${height - CHART_PADDING} Z`
    : "";

  return {
    points,
    linePath,
    areaPath,
    targetY,
  };
};

export const WeightTrendChart = memo(function WeightTrendChart({
  entries,
  targetWeightKg,
  height = responsiveSize(96, 112, 130),
  accentColor = "#0077FF",
}: WeightTrendChartProps) {
  const { colors } = useTheme();
  const chartData = useMemo(
    () => getChartData(entries, targetWeightKg, height),
    [entries, targetWeightKg, height],
  );

  if (chartData.points.length === 0) {
    return <View style={{ height }} />;
  }

  const lastPoint = chartData.points[chartData.points.length - 1];

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${CHART_WIDTH} ${height}`}>
      <Defs>
        <LinearGradient id="weightArea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={accentColor} stopOpacity="0.24" />
          <Stop offset="1" stopColor={accentColor} stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {chartData.targetY !== null && (
        <Line
          x1={CHART_PADDING}
          x2={CHART_WIDTH - CHART_PADDING}
          y1={chartData.targetY}
          y2={chartData.targetY}
          stroke="#717171"
          strokeWidth={1}
          strokeDasharray="5 7"
          opacity={0.75}
        />
      )}

      {chartData.areaPath && (
        <Path d={chartData.areaPath} fill="url(#weightArea)" />
      )}
      <Path
        d={chartData.linePath}
        fill="none"
        stroke={accentColor}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {lastPoint && (
        <>
          <Circle
            cx={lastPoint.x}
            cy={lastPoint.y}
            r={5.5}
            fill={colors.surface}
            stroke={accentColor}
            strokeWidth={2.5}
          />
          <Circle cx={lastPoint.x} cy={lastPoint.y} r={2} fill={accentColor} />
        </>
      )}
    </Svg>
  );
});

const formatWeight = (weightKg: number, system: MeasurementSystem) => {
  const value = system === "imperial" ? weightKg * 2.20462 : weightKg;
  return value.toFixed(1);
};

const createInitialWeekEntries = (
  weightKg: number,
  endDate = new Date(),
): WeightEntry[] => {
  const lastDay = new Date(endDate);

  return Array.from({ length: 7 }, (_, index) => {
    const recordedAt = new Date(lastDay);
    recordedAt.setDate(lastDay.getDate() - (6 - index));

    return {
      id: `initial-weight-${index}`,
      weightKg,
      recordedAt: recordedAt.toISOString(),
    };
  });
};

export const getWeightChartEntries = (
  entries: WeightEntry[],
  currentWeightKg: number,
  targetWeightKg: number,
): WeightEntry[] => {
  if (entries.length > 1) return entries.slice(-30);

  if (entries.length === 1) {
    const initialEntry = entries[0];
    const previewEntries = createInitialWeekEntries(
      initialEntry.weightKg,
      new Date(initialEntry.recordedAt),
    );

    return [...previewEntries.slice(0, -1), initialEntry];
  }

  const initialWeight = currentWeightKg || targetWeightKg;
  return initialWeight > 0 ? createInitialWeekEntries(initialWeight) : [];
};

const WeightProgressCard = memo(function WeightProgressCard({
  entries,
  currentWeightKg,
  targetWeightKg,
  measurementSystem,
  onPress,
}: WeightProgressCardProps) {
  const { t } = useTranslation();
  const unit = measurementSystem === "imperial" ? "lb" : "kg";
  const chartEntries = useMemo(
    () => getWeightChartEntries(entries, currentWeightKg, targetWeightKg),
    [entries, currentWeightKg, targetWeightKg],
  );
  const latestWeight =
    chartEntries[chartEntries.length - 1]?.weightKg ||
    currentWeightKg ||
    targetWeightKg;
  const remaining = Math.abs(latestWeight - targetWeightKg);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <View>
            <Text style={styles.title}>{t("WeightTracking.cardTitle")}</Text>
          </View>
        </View>

        <View style={styles.currentWeightContainer}>
          <Text style={styles.currentWeight}>
            {formatWeight(latestWeight, measurementSystem)}
            <Text style={styles.unit}> {unit}</Text>
          </Text>
        </View>
      </View>

      <WeightTrendChart
        entries={chartEntries}
        targetWeightKg={targetWeightKg}
      />

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <Text style={styles.footerLabel}>{t("WeightTracking.goal")}</Text>
          <Text style={styles.footerValue} numberOfLines={1}>
            {targetWeightKg > 0
              ? `${formatWeight(targetWeightKg, measurementSystem)} ${unit}`
              : t("WeightTracking.noGoal")}
          </Text>
        </View>

        <View style={styles.footerCenter}>
          {targetWeightKg > 0 && (
            <Text style={styles.remainingText} numberOfLines={1}>
              {t("WeightTracking.remaining", {
                value: formatWeight(remaining, measurementSystem),
                unit,
              })}
            </Text>
          )}
        </View>

        <View style={styles.footerRight}>
          <View style={styles.arrowButton}>
            <Feather
              name="arrow-up-right"
              size={17}
              color={colors.textSecondary}
            />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      width: "100%",
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      marginTop: 4,
      marginBottom: responsiveSize(10, 14, 16),
      overflow: "hidden",
    },
    header: {
      flexDirection: isSmallScreen ? "column" : "row",
      alignItems: isSmallScreen ? "stretch" : "flex-start",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    titleGroup: {
      flexDirection: "row",
      alignItems: "center",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? "100%" : undefined,
    },
    title: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Bold",
    },
    currentWeightContainer: {
      width: isSmallScreen ? "100%" : undefined,
      flexDirection: isSmallScreen ? "row" : "column",
      alignItems: isSmallScreen ? "center" : "flex-end",
      justifyContent: isSmallScreen ? "space-between" : undefined,
      marginLeft: isSmallScreen ? 0 : 8,
      marginTop: isSmallScreen ? 10 : 0,
    },
    currentWeight: {
      color: c.textPrimary,
      fontSize: responsiveSize(20, 22, 25),
      fontFamily: "Manrope-SemiBold",
    },
    unit: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
    },
    arrowButton: {
      width: responsiveSize(30, 34, 38),
      height: responsiveSize(30, 34, 38),
      borderRadius: 50,
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
    },
    footer: {
      minHeight: 22,
      flexDirection: "row",
      alignItems: "center",
    },
    footerLeft: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
    },
    footerCenter: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    footerRight: {
      flex: 1,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    footerLabel: {
      color: c.textPrimary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
      paddingRight: 5,
    },
    footerValue: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      flexShrink: 1,
    },
    remainingText: {
      color: "#0077FF",
      fontSize: 11,
      fontFamily: "Manrope-SemiBold",
      flexShrink: 1,
      textAlign: "center",
      includeFontPadding: false,
    },
    fill: {
      color: c.background,
    },
  });

export default WeightProgressCard;
