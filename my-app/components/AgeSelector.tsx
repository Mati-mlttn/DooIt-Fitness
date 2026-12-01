import {
  useState,
  useRef,
  useEffect,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useTranslation } from "react-i18next";
import React from "react";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

const { width } = Dimensions.get("window");
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

interface AgeSelectorProps {
  initialValue: string;
  min?: number;
  max?: number;
  step?: number;
  onUpdate: (value: string) => void;
  onClose: () => void;
}

export type AgeSelectorRef = {
  present: () => void;
  dismiss: () => void;
};

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

const AgeSelector = forwardRef<AgeSelectorRef, AgeSelectorProps>(
  ({ initialValue, min = 14, max = 80, step = 1, onUpdate, onClose }, ref) => {
    const bottomSheetModalRef = useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const [originalValue, setOriginalValue] = useState(Number(initialValue));
    const [localValue, setLocalValue] = useState(Number(initialValue));

    // Animated values for each digit
    const digit1Opacity = useSharedValue(1);
    const digit1TranslateY = useSharedValue(0);
    const digit1Scale = useSharedValue(1);

    const digit2Opacity = useSharedValue(1);
    const digit2TranslateY = useSharedValue(0);
    const digit2Scale = useSharedValue(1);

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          // Restore the original value when the modal closes without saving
          setLocalValue(originalValue);
          onClose();
        }
      },
      [onClose, originalValue],
    );

    useImperativeHandle(ref, () => ({
      present: () => {
        // On present, store the current value as the original
        setOriginalValue(Number(initialValue));
        setLocalValue(Number(initialValue));
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    useEffect(() => {
      setOriginalValue(Number(initialValue));
      setLocalValue(Number(initialValue));
    }, [initialValue]);

    const animateDigitChange = (
      digitOpacity: Animated.SharedValue<number>,
      digitTranslateY: Animated.SharedValue<number>,
      digitScale: Animated.SharedValue<number>,
      direction: number,
    ) => {
      // Phase 1: fade out and move the current digit
      digitOpacity.value = withTiming(0, { duration: 100 });
      digitTranslateY.value = withTiming(20 * direction, { duration: 100 });
      digitScale.value = withTiming(0.8, { duration: 100 }, (finished) => {
        if (finished) {
          // Prepare the next animation (start from the opposite direction)
          digitTranslateY.value = -20 * direction;
          digitScale.value = 0.8;

          // Phase 2: fade in the new digit
          digitOpacity.value = withTiming(1, { duration: 150 });
          digitTranslateY.value = withTiming(0, { duration: 150 });
          digitScale.value = withTiming(1, { duration: 150 });
        }
      });
    };

    const handleIncrement = () => {
      if (localValue < max) {
        const newValue = Math.min(max, localValue + step);
        const oldDigits = localValue.toString().padStart(2, "0").split("");
        const newDigits = newValue.toString().padStart(2, "0").split("");

        setLocalValue(newValue);

        // Determine which digits changed
        const digit1Changed = oldDigits[0] !== newDigits[0];
        const digit2Changed = oldDigits[1] !== newDigits[1];

        if (digit1Changed && digit2Changed) {
          // Both digits change (e.g. 29 -> 30)
          // Animate the second digit first
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
          // Then animate the first digit with a small delay
          setTimeout(() => {
            animateDigitChange(
              digit1Opacity,
              digit1TranslateY,
              digit1Scale,
              -1,
            );
          }, 80);
        } else if (digit2Changed) {
          // Only the second digit changes (e.g. 27 -> 28)
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
        } else if (digit1Changed) {
          // Only the first digit changes (rare but possible)
          animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, -1);
        }
      }
    };

    const handleDecrement = () => {
      if (localValue > min) {
        const newValue = Math.max(min, localValue - step);
        const oldDigits = localValue.toString().padStart(2, "0").split("");
        const newDigits = newValue.toString().padStart(2, "0").split("");

        setLocalValue(newValue);

        // Determine which digits changed
        const digit1Changed = oldDigits[0] !== newDigits[0];
        const digit2Changed = oldDigits[1] !== newDigits[1];

        if (digit1Changed && digit2Changed) {
          // Both digits change (e.g. 30 -> 29)
          // Animate the second digit first
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
          // Then animate the first digit with a small delay
          setTimeout(() => {
            animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, 1);
          }, 80);
        } else if (digit2Changed) {
          // Only the second digit changes (e.g. 28 -> 27)
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
        } else if (digit1Changed) {
          // Only the first digit changes
          animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, 1);
        }
      }
    };

    const handleUpdate = () => {
      onUpdate(localValue.toString());
      setOriginalValue(localValue);
      bottomSheetModalRef.current?.dismiss();
    };

    const handleCancel = () => {
      // Restore the original value on cancel
      setLocalValue(originalValue);
      bottomSheetModalRef.current?.dismiss();
    };

    const animatedDigit1Style = useAnimatedStyle(() => {
      return {
        opacity: digit1Opacity.value,
        transform: [
          { translateY: digit1TranslateY.value },
          { scale: digit1Scale.value },
        ],
      };
    });

    const animatedDigit2Style = useAnimatedStyle(() => {
      return {
        opacity: digit2Opacity.value,
        transform: [
          { translateY: digit2TranslateY.value },
          { scale: digit2Scale.value },
        ],
      };
    });

    // Animated style for the increment button
    const incrementButtonStyle = useAnimatedStyle(() => ({
      opacity: withTiming(localValue >= max ? 0.3 : 1, { duration: 200 }),
      transform: [
        { scale: withTiming(localValue >= max ? 0.95 : 1, { duration: 200 }) },
      ],
    }));

    // Animated style for the decrement button
    const decrementButtonStyle = useAnimatedStyle(() => ({
      opacity: withTiming(localValue <= min ? 0.3 : 1, { duration: 200 }),
      transform: [
        { scale: withTiming(localValue <= min ? 0.95 : 1, { duration: 200 }) },
      ],
    }));

    // Split the digits to render them separately
    const digits = localValue.toString().padStart(2, "0").split("");

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        topInset={insets.top}
        handleComponent={null}
        enablePanDownToClose={true}
        onChange={handleSheetChanges}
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
      >
        <BottomSheetScrollView
          contentContainerStyle={[
            styles.contentContainer,
            {
              paddingBottom: responsiveSize(16, 18, 20) + insets.bottom,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerContainer}>
            <View style={styles.headerSpacer} />
            <View style={styles.headerTitleContainer}>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {t("AgeSelector.title")}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={2}>
                {t("AgeSelector.subtitle")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={handleCancel}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <View style={styles.selectorCard}>
              <View style={styles.selectorRow}>
                <AnimatedTouchableOpacity
                  style={[styles.controlButton, decrementButtonStyle]}
                  onPress={handleDecrement}
                  disabled={localValue <= min}
                  activeOpacity={0.75}
                >
                  <Feather
                    name="minus"
                    size={responsiveSize(22, 24, 26)}
                    color={localValue <= min ? "#444" : colors.textTertiary}
                  />
                </AnimatedTouchableOpacity>

                <View style={styles.numberDisplay}>
                  <Animated.View style={[animatedDigit1Style]}>
                    <Text style={styles.displayValue}>{digits[0]}</Text>
                  </Animated.View>
                  <Animated.View style={[animatedDigit2Style]}>
                    <Text style={styles.displayValue}>{digits[1]}</Text>
                  </Animated.View>
                  <Text style={styles.unitText}> {t("AgeSelector.unit")}</Text>
                </View>

                <AnimatedTouchableOpacity
                  style={[styles.controlButton, incrementButtonStyle]}
                  onPress={handleIncrement}
                  disabled={localValue >= max}
                  activeOpacity={0.75}
                >
                  <Feather
                    name="plus"
                    size={responsiveSize(22, 24, 26)}
                    color={localValue >= max ? "#444" : colors.textTertiary}
                  />
                </AnimatedTouchableOpacity>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.rangeRow}>
                <View style={styles.rangeIconContainer}>
                  <Ionicons
                    name="information-circle-outline"
                    size={responsiveSize(18, 20, 21)}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.rangeLabel}>
                  {t("AgeSelector.rangeLabel")}
                </Text>
                <Text style={styles.rangeValue}>
                  {min}–{max} {t("AgeSelector.unit").toLowerCase()}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.buttonsContainer}>
            <TouchableOpacity
              style={styles.updateButton}
              onPress={handleUpdate}
              activeOpacity={0.8}
            >
              <Text style={styles.updateButtonText}>
                {t("AgeSelector.updateButton")}
              </Text>
            </TouchableOpacity>
            {/*
              <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
              activeOpacity={0.75}
            >
              <Text style={styles.cancelButtonText}>
                {t("AgeSelector.cancelButton")}
              </Text>
            </TouchableOpacity>
            */}
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    contentContainer: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      paddingTop: responsiveSize(30, 35, 35),
    },
    headerContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
    },
    headerSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    headerTitleContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: responsiveSize(6, 8, 10),
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    headerSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 16, 18),
      textAlign: "center",
      marginTop: responsiveSize(1, 2, 2),
    },
    headerActionButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: c.shadow,
      elevation: 6,
    },
    section: {
      marginTop: responsiveSize(14, 16, 20),
    },
    selectorCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    selectorRow: {
      minHeight: responsiveSize(126, 140, 154),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: responsiveSize(14, 20, 26),
      paddingVertical: responsiveSize(18, 22, 26),
    },
    controlButton: {
      width: responsiveSize(44, 48, 52),
      height: responsiveSize(44, 48, 52),
      borderRadius: responsiveSize(22, 24, 26),
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    numberDisplay: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "center",
    },
    displayValue: {
      fontSize: responsiveSize(46, 52, 58),
      fontFamily: "Manrope-Bold",
      color: c.textPrimary,
      includeFontPadding: false,
    },
    unitText: {
      color: c.textSecondary,
      fontSize: responsiveSize(16, 18, 20),
      fontFamily: "Manrope-Regular",
    },
    settingDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.borderStrong,
      marginHorizontal: responsiveSize(12, 14, 16),
    },
    rangeRow: {
      minHeight: responsiveSize(56, 60, 64),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(9, 10, 11),
    },
    rangeIconContainer: {
      width: responsiveSize(34, 36, 38),
      height: responsiveSize(34, 36, 38),
      borderRadius: responsiveSize(10, 11, 12),
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    rangeLabel: {
      flex: 1,
      color: c.textPrimary,
      fontSize: responsiveSize(13, 14, 15),
      fontFamily: "Manrope-SemiBold",
    },
    rangeValue: {
      color: c.textSecondary,
      fontSize: responsiveSize(11, 12, 13),
      fontFamily: "Manrope-Regular",
    },
    buttonsContainer: {
      marginTop: responsiveSize(18, 22, 26),
      gap: responsiveSize(8, 10, 12),
    },
    updateButton: {
      minHeight: responsiveSize(48, 52, 56),
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      alignItems: "center",
    },
    updateButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
    },
    cancelButton: {
      minHeight: responsiveSize(48, 52, 56),
      backgroundColor: "#202020",
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "#2b2b2b",
    },
    cancelButtonText: {
      color: "#b2b2b4",
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
  });

export default AgeSelector;
