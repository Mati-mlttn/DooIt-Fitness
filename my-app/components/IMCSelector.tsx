import React, { useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Pattern,
  Rect,
  Stop,
} from "react-native-svg";
import { useTranslation } from "react-i18next";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

interface BMIVisualSectionProps {
  bmi: number;
  // No longer used: the component derives its own category and color.
  // Kept optional so the parent component does not break.
  category?: string;
  categoryColor?: string;
}

// Category colors are domain data, not theme data.
const BLUE = "#3fb1f7";
const GREEN = "#4CAF50";
const ORANGE = "#ff9318";
const RED = "#f93d32";
const DARK_RED = "#b90100";

// Single linear scale shared by the gradient, ticks, labels and indicator, so
// they cannot drift apart.
const BMI_MIN = 15;
const BMI_MAX = 40;
const BOUNDARIES = [18.5, 25, 30, 35];

// Gradient color stops, placed at the center of each category.
const GRADIENT_STOPS = [
  { bmi: 15, color: BLUE },
  { bmi: 17, color: BLUE },
  { bmi: 20, color: GREEN },
  { bmi: 23.5, color: GREEN },
  { bmi: 27.5, color: ORANGE },
  { bmi: 32.5, color: RED },
  { bmi: 37.5, color: DARK_RED },
  { bmi: 40, color: DARK_RED },
];

const SVG_HEIGHT = 44;
const LABELS_HEIGHT = 20;
const LABEL_WIDTH = 36;
const PADDING_X = 12; // margen para que el indicador no se recorte en los extremos
const BAR_MIN_HEIGHT = 6; // alto en el extremo izquierdo (IMC bajo)
const BAR_MAX_HEIGHT = 32; // alto en el extremo derecho (IMC alto)
const RIGHT_CORNER_RADIUS = 10;

const toFraction = (bmi: number) =>
  (Math.min(Math.max(bmi, BMI_MIN), BMI_MAX) - BMI_MIN) / (BMI_MAX - BMI_MIN);

// Wedge with a round cap on the left and rounded corners on the right.
const buildWedgePath = (width: number) => {
  const cy = SVG_HEIGHT / 2;
  const r0 = BAR_MIN_HEIGHT / 2;
  const h1 = BAR_MAX_HEIGHT / 2;
  const r1 = RIGHT_CORNER_RADIUS;

  return [
    `M ${r0} ${cy - r0}`,
    `L ${width - r1} ${cy - h1}`,
    `A ${r1} ${r1} 0 0 1 ${width} ${cy - h1 + r1}`,
    `L ${width} ${cy + h1 - r1}`,
    `A ${r1} ${r1} 0 0 1 ${width - r1} ${cy + h1}`,
    `L ${r0} ${cy + r0}`,
    `A ${r0} ${r0} 0 0 1 ${r0} ${cy - r0}`,
    "Z",
  ].join(" ");
};

// Half-height of the wedge at x (follows the top edge of the path).
const halfHeightAt = (x: number, width: number) => {
  const r0 = BAR_MIN_HEIGHT / 2;
  const h1 = BAR_MAX_HEIGHT / 2;
  const span = width - RIGHT_CORNER_RADIUS - r0;
  const t = span > 0 ? Math.min(Math.max((x - r0) / span, 0), 1) : 0;
  return r0 + (h1 - r0) * t;
};

export default function BMIVisualSection({ bmi }: BMIVisualSectionProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [width, setWidth] = useState(0);

  const trackWidth = Math.max(width - PADDING_X * 2, 0);
  const cy = SVG_HEIGHT / 2;

  const wedgePath = useMemo(() => buildWedgePath(trackWidth), [trackWidth]);

  const getBMICategory = (bmiValue: number) => {
    if (bmiValue < 18.5)
      return {
        name: t("BMIVisualSection.categories.underweight"),
        color: BLUE,
      };
    if (bmiValue < 25)
      return { name: t("BMIVisualSection.categories.normal"), color: GREEN };
    if (bmiValue < 30)
      return {
        name: t("BMIVisualSection.categories.overweight"),
        color: ORANGE,
      };
    if (bmiValue < 35)
      return { name: t("BMIVisualSection.categories.obesity1"), color: RED };
    return { name: t("BMIVisualSection.categories.obesity2"), color: DARK_RED };
  };

  const { name: category, color: categoryColor } = getBMICategory(bmi);
  const indicatorX = toFraction(bmi) * trackWidth;

  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.bmiSection}>
      <Text style={styles.bmiTitle}>{t("BMIVisualSection.title")}</Text>

      <View style={styles.bmiContainer}>
        <View style={styles.mainContainer}>
          <View style={styles.barsSection} onLayout={onLayout}>
            {width > 0 && (
              <Svg width={width} height={SVG_HEIGHT}>
                <Defs>
                  <LinearGradient id="bmiBar" x1="0" y1="0" x2="1" y2="0">
                    {GRADIENT_STOPS.map((stop) => (
                      <Stop
                        key={stop.bmi}
                        offset={toFraction(stop.bmi)}
                        stopColor={stop.color}
                      />
                    ))}
                  </LinearGradient>
                  {/* Rayas diagonales "/": línea vertical rotada 45° */}
                  <Pattern
                    id="bmiHatch"
                    patternUnits="userSpaceOnUse"
                    width={5}
                    height={5}
                    patternTransform="rotate(45)"
                  >
                    <Line
                      x1={2.5}
                      x2={2.5}
                      y1={0}
                      y2={5}
                      stroke={colors.textTertiary}
                      strokeOpacity={0.35}
                      strokeWidth={1.5}
                    />
                  </Pattern>
                </Defs>

                <G transform={`translate(${PADDING_X} 0)`}>
                  {/* Banda rayada que llega hasta el valor actual */}
                  <Rect
                    x={0}
                    y={0}
                    width={indicatorX}
                    height={SVG_HEIGHT}
                    rx={4}
                    fill={colors.surfaceMuted}
                  />
                  <Rect
                    x={0}
                    y={0}
                    width={indicatorX}
                    height={SVG_HEIGHT}
                    rx={4}
                    fill="url(#bmiHatch)"
                  />

                  <Path d={wedgePath} fill="url(#bmiBar)" />

                  {BOUNDARIES.map((value) => {
                    const x = toFraction(value) * trackWidth;
                    const half = halfHeightAt(x, trackWidth) * 0.55;
                    return (
                      <Line
                        key={value}
                        x1={x}
                        x2={x}
                        y1={cy - half}
                        y2={cy + half}
                        stroke="#ffffff"
                        strokeOpacity={0.85}
                        strokeWidth={1.5}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Indicador: halo, anillo blanco y punto del color de la categoría */}
                  <Circle
                    cx={indicatorX}
                    cy={cy}
                    r={13}
                    fill={colors.shadow}
                    opacity={0.22}
                  />
                  <Circle cx={indicatorX} cy={cy} r={10.5} fill="#ffffff" />
                  <Circle
                    cx={indicatorX}
                    cy={cy}
                    r={6.5}
                    fill={categoryColor}
                  />
                </G>
              </Svg>
            )}

            <View style={styles.labelsRow}>
              {width > 0 &&
                BOUNDARIES.map((value) => (
                  <Text
                    key={value}
                    style={[
                      styles.marker,
                      {
                        left:
                          PADDING_X +
                          toFraction(value) * trackWidth -
                          LABEL_WIDTH / 2,
                      },
                    ]}
                  >
                    {value}
                  </Text>
                ))}
            </View>
          </View>

          <View style={styles.bmiValueContainer}>
            <Text style={styles.bmiNumber}>{bmi}</Text>
            <Text style={[styles.bmiCategory, { color: categoryColor }]}>
              {category}
            </Text>
          </View>
        </View>
      </View>
      <Text style={styles.bmiNoteText}>{t("BMIVisualSection.note")}</Text>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    bmiSection: {
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: "4%",
    },
    bmiTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Bold",
    },
    bmiContainer: {
      width: "100%",
      marginTop: 12,
    },
    mainContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    barsSection: {
      flex: 1,
      marginRight: 8,
    },
    labelsRow: {
      position: "relative",
      height: LABELS_HEIGHT,
    },
    marker: {
      position: "absolute",
      top: 0,
      width: LABEL_WIDTH,
      textAlign: "center",
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
    },
    bmiValueContainer: {
      alignItems: "center",
      padding: 15,
      minWidth: 100,
      marginTop: -LABELS_HEIGHT,
    },
    bmiNumber: {
      color: c.textPrimary,
      fontSize: 28,
      fontFamily: "Manrope-Bold",
      marginBottom: 5,
    },
    bmiCategory: {
      fontSize: 12,
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    bmiNoteText: {
      fontSize: 11,
      color: c.textSecondary,
      lineHeight: 16,
      textAlign: "left",
      fontFamily: "Manrope-Regular",
    },
  });
