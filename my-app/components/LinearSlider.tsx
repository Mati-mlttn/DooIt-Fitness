import React, {
  useState,
  useRef,
  useMemo,
  useCallback,
  useEffect,
  memo,
} from "react";
import { View, Text, PanResponder, Dimensions, StyleSheet } from "react-native";
import Svg, { Line, Circle } from "react-native-svg";
import { FontAwesome6 } from "@expo/vector-icons";
import { getIntensityMET, calculateCalories } from "../types/calorieData";
import { useTranslation } from "react-i18next";
import { Flash, Timer1 } from "iconsax-react-native";
import * as Haptics from "expo-haptics";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";

const { width } = Dimensions.get("window");
const SLIDER_WIDTH = Math.min(width * 0.8, 330);
const SLIDER_HEIGHT = 50;
const TRACK_HEIGHT = 20;
const PADDING = 10;

type Intensity = "low" | "medium" | "high";

interface LinearSliderProps {
  initialValue?: number;
  minValue?: number;
  maxValue?: number;
  onValueChange?: (value: number, intensity: Intensity) => void;
  exerciseId?: string;
  userWeight?: number;
  initialIntensity?: Intensity;
}

const LinearSlider = memo(
  ({
    initialValue = 5,
    minValue = 5,
    maxValue = 60,
    onValueChange,
    exerciseId,
    userWeight = 70,
    initialIntensity = "medium",
  }: LinearSliderProps) => {
    const [value, setValue] = useState(initialValue);
    const [intensity, setIntensity] = useState<Intensity>(initialIntensity);
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    // SVG colors (not handled by StyleSheet).
    const trackColor = withAlpha(colors.textSecondary, 0.25);
    const tickColor = withAlpha(colors.textTertiary, 0.3);

    const valueRef = useRef(value);
    valueRef.current = value;

    const intensityRef = useRef(intensity);
    intensityRef.current = intensity;

    const onValueChangeRef = useRef(onValueChange);
    onValueChangeRef.current = onValueChange;

    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
    const startPosDurationRef = useRef(0);
    const startPosIntensityRef = useRef(0);

    useEffect(() => {
      setValue(initialValue);
      valueRef.current = initialValue;
    }, [initialValue]);

    useEffect(() => {
      setIntensity(initialIntensity);
      intensityRef.current = initialIntensity;
    }, [initialIntensity]);

    useEffect(() => {
      return () => {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
      };
    }, []);

    const valueToPosition = useCallback(
      (val: number) => {
        const normalizedValue = (val - minValue) / (maxValue - minValue);
        return PADDING + normalizedValue * (SLIDER_WIDTH - 2 * PADDING);
      },
      [minValue, maxValue],
    );

    const positionToValue = useCallback(
      (x: number) => {
        const clampedX = Math.max(PADDING, Math.min(x, SLIDER_WIDTH - PADDING));
        const normalizedPosition =
          (clampedX - PADDING) / (SLIDER_WIDTH - 2 * PADDING);
        return Math.round(
          minValue + normalizedPosition * (maxValue - minValue),
        );
      },
      [minValue, maxValue],
    );

    const intensityToPosition = useCallback((intensityValue: Intensity) => {
      const intensityMap: Record<Intensity, number> = {
        low: 0,
        medium: 0.5,
        high: 1,
      };
      const position = intensityMap[intensityValue] ?? 0.5;
      return PADDING + position * (SLIDER_WIDTH - 2 * PADDING);
    }, []);

    const positionToIntensity = useCallback((x: number): Intensity => {
      const clampedX = Math.max(PADDING, Math.min(x, SLIDER_WIDTH - PADDING));
      const normalizedPosition =
        (clampedX - PADDING) / (SLIDER_WIDTH - 2 * PADDING);

      if (normalizedPosition < 0.33) return "low";
      if (normalizedPosition < 0.67) return "medium";
      return "high";
    }, []);

    const positionToValueRef = useRef(positionToValue);
    positionToValueRef.current = positionToValue;

    const positionToIntensityRef = useRef(positionToIntensity);
    positionToIntensityRef.current = positionToIntensity;

    const scheduleCommit = useCallback((v: number, i: Intensity) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        onValueChangeRef.current?.(v, i);
      }, 250);
    }, []);

    const commitImmediately = useCallback(() => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      onValueChangeRef.current?.(valueRef.current, intensityRef.current);
    }, []);

    const scheduleCommitRef = useRef(scheduleCommit);
    scheduleCommitRef.current = scheduleCommit;

    const commitImmediatelyRef = useRef(commitImmediately);
    commitImmediatelyRef.current = commitImmediately;

    const durationPanResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return Math.abs(gestureState.dx) > 3;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          const { locationX } = event.nativeEvent;
          startPosDurationRef.current = locationX;
          const newValue = positionToValueRef.current(locationX);
          if (
            newValue !== valueRef.current &&
            newValue >= minValue &&
            newValue <= maxValue
          ) {
            valueRef.current = newValue;
            setValue(newValue);
          }
        },
        onPanResponderMove: (_, gestureState) => {
          const currentX = startPosDurationRef.current + gestureState.dx;
          const newValue = positionToValueRef.current(currentX);

          if (
            newValue !== valueRef.current &&
            newValue >= minValue &&
            newValue <= maxValue
          ) {
            valueRef.current = newValue;
            setValue(newValue);
            scheduleCommitRef.current(newValue, intensityRef.current);
          }
        },
        onPanResponderRelease: () => {
          commitImmediatelyRef.current();
        },
        onPanResponderTerminate: () => {
          commitImmediatelyRef.current();
        },
      }),
    ).current;

    const intensityPanResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return Math.abs(gestureState.dx) > 3;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          const { locationX } = event.nativeEvent;
          startPosIntensityRef.current = locationX;
          const newIntensity = positionToIntensityRef.current(locationX);
          if (newIntensity !== intensityRef.current) {
            intensityRef.current = newIntensity;
            setIntensity(newIntensity);
            Haptics.selectionAsync().catch(() => {});
          }
        },
        onPanResponderMove: (_, gestureState) => {
          const currentX = startPosIntensityRef.current + gestureState.dx;
          const newIntensity = positionToIntensityRef.current(currentX);

          if (newIntensity !== intensityRef.current) {
            intensityRef.current = newIntensity;
            setIntensity(newIntensity);
            Haptics.selectionAsync().catch(() => {});
            scheduleCommitRef.current(valueRef.current, newIntensity);
          }
        },
        onPanResponderRelease: () => {
          commitImmediatelyRef.current();
        },
        onPanResponderTerminate: () => {
          commitImmediatelyRef.current();
        },
      }),
    ).current;

    const calories = useMemo(() => {
      if (!exerciseId || !userWeight) return 0;
      const metValue = getIntensityMET(exerciseId, intensity);
      return calculateCalories(metValue, userWeight, value);
    }, [exerciseId, userWeight, value, intensity]);

    const durationMarkers = useMemo(() => {
      const mainMarkers = [
        { value: 5, position: valueToPosition(5), label: "5 min" },
        { value: 60, position: valueToPosition(60), label: "60 min" },
      ];

      const secondaryMarkers: { value: number; position: number }[] = [];
      for (let i = minValue; i <= maxValue; i += 2) {
        secondaryMarkers.push({
          value: i,
          position: valueToPosition(i),
        });
      }

      return {
        main: mainMarkers,
        secondary: secondaryMarkers,
      };
    }, [minValue, maxValue, valueToPosition]);

    const intensityMarkers = useMemo(() => {
      const sectionWidth = (SLIDER_WIDTH - 2 * PADDING) / 2;
      const positions: {
        intensity: Intensity;
        position: number;
        label: string;
      }[] = [
        {
          intensity: "low",
          position: PADDING,
          label: t("CreateCardio.intensityLow"),
        },
        {
          intensity: "medium",
          position: PADDING + sectionWidth,
          label: t("CreateCardio.intensityMedium"),
        },
        {
          intensity: "high",
          position: SLIDER_WIDTH - PADDING,
          label: t("CreateCardio.intensityHigh"),
        },
      ];

      const secondaryMarkers = [{ position: PADDING + sectionWidth }];

      return {
        main: positions,
        secondary: secondaryMarkers,
      };
    }, [t]);

    const handlePosition = valueToPosition(value);
    const intensityHandlePosition = intensityToPosition(intensity);

    return (
      <View style={styles.container}>
        <View style={styles.infoContainer}>
          <View style={styles.calorieBurn}>
            <FontAwesome6 name="fire" size={12} color="#ff9500" />
            <Text style={styles.calorieCount}>
              {t("CreateCardio.exerciseKcal")} {calories}
            </Text>
          </View>
        </View>

        <View style={styles.sliderSection}>
          <View style={styles.sliderLabelContainer}>
            <Flash color={colors.textSecondary} variant="Bold" size={16} />
            <Text style={styles.sliderLabel}>
              {t("CreateCardio.intensity")}
            </Text>
          </View>

          <View
            style={styles.sliderContainer}
            collapsable={false}
            {...intensityPanResponder.panHandlers}
          >
            <Svg
              width={SLIDER_WIDTH}
              height={SLIDER_HEIGHT}
              pointerEvents="none"
            >
              <Line
                x1={PADDING}
                y1={SLIDER_HEIGHT / 2}
                x2={SLIDER_WIDTH - PADDING}
                y2={SLIDER_HEIGHT / 2}
                stroke={trackColor}
                strokeWidth={TRACK_HEIGHT}
                strokeLinecap="round"
              />

              {intensityMarkers.secondary.map((marker, index) => (
                <Line
                  key={`intensity-line-${index}`}
                  x1={marker.position}
                  y1={SLIDER_HEIGHT / 2 - TRACK_HEIGHT / 2 + 5}
                  x2={marker.position}
                  y2={SLIDER_HEIGHT / 2 + TRACK_HEIGHT / 2 - 5}
                  stroke={tickColor}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              ))}

              <Line
                x1={PADDING}
                y1={SLIDER_HEIGHT / 2}
                x2={intensityHandlePosition}
                y2={SLIDER_HEIGHT / 2}
                stroke="#0077FF"
                strokeWidth={TRACK_HEIGHT}
                strokeLinecap="round"
              />

              <Circle
                cx={intensityHandlePosition}
                cy={SLIDER_HEIGHT / 2}
                r={3}
                fill="#0077FF"
              />
              <Circle
                cx={intensityHandlePosition}
                cy={SLIDER_HEIGHT / 2}
                r={8}
                fill="#fff"
                stroke={colors.borderStrong}
                strokeWidth={1}
              />
            </Svg>

            <View style={styles.markersContainer} pointerEvents="none">
              {intensityMarkers.main.map((marker) => (
                <View
                  key={`intensity-${marker.intensity}`}
                  style={[styles.markerLabelWrapper, { left: marker.position }]}
                >
                  <Text style={styles.markerText}>{marker.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.sliderSection}>
          <View style={styles.separatorContainer}>
            <View style={styles.separatorLine} />
            <View style={styles.separatorLine} />
          </View>
          <View style={styles.sliderLabelContainer}>
            <Timer1 color={colors.textSecondary} variant="Bold" size={16} />
            <Text style={styles.sliderLabel}>
              {t("CreateCardio.exerciseDuration")} {value} min
            </Text>
          </View>

          <View
            style={styles.sliderContainer}
            collapsable={false}
            {...durationPanResponder.panHandlers}
          >
            <Svg
              width={SLIDER_WIDTH}
              height={SLIDER_HEIGHT}
              pointerEvents="none"
            >
              <Line
                x1={PADDING}
                y1={SLIDER_HEIGHT / 2}
                x2={SLIDER_WIDTH - PADDING}
                y2={SLIDER_HEIGHT / 2}
                stroke={trackColor}
                strokeWidth={TRACK_HEIGHT}
                strokeLinecap="round"
              />

              {durationMarkers.secondary.map((marker) => (
                <Line
                  key={`line-${marker.value}`}
                  x1={marker.position}
                  y1={SLIDER_HEIGHT / 2 - TRACK_HEIGHT / 2 + 5}
                  x2={marker.position}
                  y2={SLIDER_HEIGHT / 2 + TRACK_HEIGHT / 2 - 5}
                  stroke={tickColor}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              ))}

              <Line
                x1={PADDING}
                y1={SLIDER_HEIGHT / 2}
                x2={handlePosition}
                y2={SLIDER_HEIGHT / 2}
                stroke="#0077FF"
                strokeWidth={TRACK_HEIGHT}
                strokeLinecap="round"
              />

              <Circle
                cx={handlePosition}
                cy={SLIDER_HEIGHT / 2}
                r={3}
                fill="#0077FF"
              />
              <Circle
                cx={handlePosition}
                cy={SLIDER_HEIGHT / 2}
                r={8}
                fill="#fff"
                stroke={colors.borderStrong}
                strokeWidth={1}
              />
            </Svg>

            <View style={styles.markersContainer} pointerEvents="none">
              {durationMarkers.main.map((marker) => (
                <View
                  key={marker.value}
                  style={[styles.markerLabelWrapper, { left: marker.position }]}
                >
                  <Text style={styles.markerText}>{marker.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      alignItems: "center" as const,
      paddingBottom: 30,
    },
    infoContainer: {
      alignItems: "center" as const,
      alignSelf: "center" as const,
      width: "100%" as const,
      paddingHorizontal: 10,
    },
    calorieBurn: {
      backgroundColor: "#ff95001a",
      alignSelf: "center" as const,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 4,
      marginTop: 15,
      borderRadius: 12,
      paddingHorizontal: 12,
    },
    calorieCount: {
      color: "#ff9500",
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    sliderSection: {
      width: "100%" as const,
      marginVertical: 20,
      alignItems: "center" as const,
    },
    sliderLabelContainer: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      alignSelf: "flex-start" as const,
      gap: 4,
      marginBottom: 12,
      paddingHorizontal: 10,
    },
    sliderLabel: {
      color: c.textSecondary,
      fontSize: 16,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
    },
    sliderContainer: {
      position: "relative" as const,
      width: SLIDER_WIDTH,
      height: SLIDER_HEIGHT,
    },
    markersContainer: {
      position: "absolute" as const,
      top: SLIDER_HEIGHT + 5,
      left: 0,
      right: 0,
      flexDirection: "row" as const,
    },
    markerLabelWrapper: {
      position: "absolute" as const,
      width: 100,
      alignItems: "center" as const,
      transform: [{ translateX: -50 }],
    },
    markerText: {
      fontSize: 12,
      color: c.textSecondary,
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
      textAlign: "center" as const,
    },
    separatorContainer: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      marginBottom: 10,
      paddingHorizontal: 8,
    },
    separatorLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.divider,
    },
    separatorText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      marginHorizontal: 16,
      textTransform: "uppercase" as const,
      letterSpacing: 1,
    },
  });

LinearSlider.displayName = "LinearSlider";

export default LinearSlider;
