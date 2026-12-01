import {
  useState,
  useRef,
  useCallback,
  useImperativeHandle,
  forwardRef,
  useEffect,
} from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { FontAwesome6 } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useTranslation } from "react-i18next";
import React from "react";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import MeasurementSelectorLayout, {
  makeMeasurementSelectorStyles,
} from "@/components/MeasurementSelectorLayout";

interface HeightSelectorProps {
  initialValue: string;
  min?: number;
  max?: number;
  step?: number;
  onUpdate: (value: string) => void;
  onClose: () => void;
}

export type HeightSelectorRef = {
  present: () => void;
  dismiss: () => void;
};

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

const HeightSelector = forwardRef<HeightSelectorRef, HeightSelectorProps>(
  (
    { initialValue, min = 140, max = 220, step = 1, onUpdate, onClose },
    ref,
  ) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeMeasurementSelectorStyles);
    const bottomSheetModalRef = useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();

    const [originalValue, setOriginalValue] = useState(Number(initialValue));
    const [localValue, setLocalValue] = useState(Number(initialValue));

    // Animated values for each digit
    const digit1Opacity = useSharedValue(1);
    const digit1TranslateY = useSharedValue(0);
    const digit1Scale = useSharedValue(1);

    const digit2Opacity = useSharedValue(1);
    const digit2TranslateY = useSharedValue(0);
    const digit2Scale = useSharedValue(1);

    const digit3Opacity = useSharedValue(1);
    const digit3TranslateY = useSharedValue(0);
    const digit3Scale = useSharedValue(1);

    const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    const currentIndex = values.indexOf(localValue);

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
        let initialVal = Number(initialValue);

        // Clamp the value to the [min, max] range
        if (initialVal < min) initialVal = min;
        if (initialVal > max) initialVal = max;

        // Round to the nearest integer
        initialVal = Math.round(initialVal);

        setOriginalValue(initialVal);
        setLocalValue(initialVal);
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    useEffect(() => {
      let newValue = Number(initialValue);

      // Clamp to the range and round to an integer
      if (newValue < min) newValue = min;
      if (newValue > max) newValue = max;
      newValue = Math.round(newValue);

      setOriginalValue(newValue);
      setLocalValue(newValue);
    }, [initialValue, min, max]);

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

    const handleDecrease = () => {
      if (currentIndex > 0) {
        const newValue = values[currentIndex - 1];
        const oldDigits = localValue.toString().padStart(3, "0").split("");
        const newDigits = newValue.toString().padStart(3, "0").split("");

        setLocalValue(newValue);

        // Determine which digits changed
        const digit1Changed = oldDigits[0] !== newDigits[0];
        const digit2Changed = oldDigits[1] !== newDigits[1];
        const digit3Changed = oldDigits[2] !== newDigits[2];

        if (digit1Changed && digit2Changed && digit3Changed) {
          // All three digits change (e.g. 200 -> 199)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
          setTimeout(() => {
            animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
            setTimeout(() => {
              animateDigitChange(
                digit1Opacity,
                digit1TranslateY,
                digit1Scale,
                1,
              );
            }, 60);
          }, 60);
        } else if (digit2Changed && digit3Changed) {
          // Two digits change (e.g. 190 -> 189)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
          setTimeout(() => {
            animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
          }, 80);
        } else if (digit3Changed) {
          // Only the third digit changes (e.g. 185 -> 184)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
        } else if (digit2Changed) {
          // Only the second digit changes (rare but possible)
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
        } else if (digit1Changed) {
          // Only the first digit changes (rare but possible)
          animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, 1);
        }
      }
    };

    const handleIncrease = () => {
      if (currentIndex < values.length - 1) {
        const newValue = values[currentIndex + 1];
        const oldDigits = localValue.toString().padStart(3, "0").split("");
        const newDigits = newValue.toString().padStart(3, "0").split("");

        setLocalValue(newValue);

        // Determine which digits changed
        const digit1Changed = oldDigits[0] !== newDigits[0];
        const digit2Changed = oldDigits[1] !== newDigits[1];
        const digit3Changed = oldDigits[2] !== newDigits[2];

        if (digit1Changed && digit2Changed && digit3Changed) {
          // All three digits change (e.g. 199 -> 200)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
          setTimeout(() => {
            animateDigitChange(
              digit2Opacity,
              digit2TranslateY,
              digit2Scale,
              -1,
            );
            setTimeout(() => {
              animateDigitChange(
                digit1Opacity,
                digit1TranslateY,
                digit1Scale,
                -1,
              );
            }, 60);
          }, 60);
        } else if (digit2Changed && digit3Changed) {
          // Two digits change (e.g. 189 -> 190)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
          setTimeout(() => {
            animateDigitChange(
              digit2Opacity,
              digit2TranslateY,
              digit2Scale,
              -1,
            );
          }, 80);
        } else if (digit3Changed) {
          // Only the third digit changes (e.g. 184 -> 185)
          animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
        } else if (digit2Changed) {
          // Only the second digit changes (rare but possible)
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
        } else if (digit1Changed) {
          // Only the first digit changes (rare but possible)
          animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, -1);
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

    const animatedDigit3Style = useAnimatedStyle(() => {
      return {
        opacity: digit3Opacity.value,
        transform: [
          { translateY: digit3TranslateY.value },
          { scale: digit3Scale.value },
        ],
      };
    });

    // Animated style for the increment button
    const incrementButtonStyle = useAnimatedStyle(() => ({
      opacity: withTiming(currentIndex >= values.length - 1 ? 0.3 : 1, {
        duration: 200,
      }),
      transform: [
        {
          scale: withTiming(currentIndex >= values.length - 1 ? 0.95 : 1, {
            duration: 200,
          }),
        },
      ],
    }));

    // Animated style for the decrement button
    const decrementButtonStyle = useAnimatedStyle(() => ({
      opacity: withTiming(currentIndex <= 0 ? 0.3 : 1, { duration: 200 }),
      transform: [
        { scale: withTiming(currentIndex <= 0 ? 0.95 : 1, { duration: 200 }) },
      ],
    }));

    // Split the digits to render them separately
    const digits = localValue.toString().padStart(3, "0").split("");

    return (
      <MeasurementSelectorLayout
        modalRef={bottomSheetModalRef}
        topInset={insets.top}
        bottomInset={insets.bottom}
        onSheetChange={handleSheetChanges}
        title={t("HeightSelector.title")}
        subtitle={t("HeightSelector.subtitle")}
        selectorContent={
          <View style={styles.selectorRow}>
            <AnimatedTouchableOpacity
              style={[styles.controlButton, decrementButtonStyle]}
              onPress={handleDecrease}
              disabled={currentIndex <= 0}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="minus"
                size={22}
                color={
                  currentIndex <= 0 ? colors.textTertiary : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>

            <View style={styles.valueDisplay}>
              <Animated.View style={animatedDigit1Style}>
                <Text style={styles.displayValue}>{digits[0]}</Text>
              </Animated.View>
              <Animated.View style={animatedDigit2Style}>
                <Text style={styles.displayValue}>{digits[1]}</Text>
              </Animated.View>
              <Animated.View style={animatedDigit3Style}>
                <Text style={styles.displayValue}>{digits[2]}</Text>
              </Animated.View>
              <Text style={styles.unitSymbol}> cm</Text>
            </View>

            <AnimatedTouchableOpacity
              style={[styles.controlButton, incrementButtonStyle]}
              onPress={handleIncrease}
              disabled={currentIndex >= values.length - 1}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="plus"
                size={22}
                color={
                  currentIndex >= values.length - 1
                    ? colors.textTertiary
                    : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>
          </View>
        }
        rangeLabel={t("HeightSelector.rangeLabel")}
        rangeValue={`${min}–${max} cm`}
        updateLabel={t("HeightSelector.updateButton")}
        cancelLabel={t("HeightSelector.cancelButton")}
        onUpdate={handleUpdate}
        onCancel={handleCancel}
      />
    );
  },
);

export default HeightSelector;
