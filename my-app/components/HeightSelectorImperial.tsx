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

interface HeightSelectorImperialProps {
  initialValue: string;
  minFeet?: number;
  maxFeet?: number;
  onUpdate: (value: string) => void;
  onClose: () => void;
}

export type HeightSelectorImperialRef = {
  present: () => void;
  dismiss: () => void;
};

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

// Conversion functions
const cmToFeetAndInches = (cm: number): { feet: number; inches: number } => {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { feet, inches };
};

const feetAndInchesToCm = (feet: number, inches: number): number => {
  return (feet * 12 + inches) * 2.54;
};

const HeightSelectorImperial = forwardRef<
  HeightSelectorImperialRef,
  HeightSelectorImperialProps
>(({ initialValue, minFeet = 4, maxFeet = 7, onUpdate, onClose }, ref) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeMeasurementSelectorStyles);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();

  // Convert the initial value from cm to feet and inches
  const initialHeight = cmToFeetAndInches(Number(initialValue));
  const [originalFeet, setOriginalFeet] = useState(initialHeight.feet);
  const [originalInches, setOriginalInches] = useState(initialHeight.inches);
  const [localFeet, setLocalFeet] = useState(initialHeight.feet);
  const [localInches, setLocalInches] = useState(initialHeight.inches);

  // Animated values for feet
  const feetOpacity = useSharedValue(1);
  const feetTranslateY = useSharedValue(0);
  const feetScale = useSharedValue(1);

  // Animated values for inches (2 digits)
  const inch1Opacity = useSharedValue(1);
  const inch1TranslateY = useSharedValue(0);
  const inch1Scale = useSharedValue(1);

  const inch2Opacity = useSharedValue(1);
  const inch2TranslateY = useSharedValue(0);
  const inch2Scale = useSharedValue(1);

  const feetValues = Array.from(
    { length: maxFeet - minFeet + 1 },
    (_, i) => minFeet + i,
  );
  const inchesValues = Array.from({ length: 12 }, (_, i) => i);

  const feetIndex = feetValues.indexOf(localFeet);
  const inchesIndex = inchesValues.indexOf(localInches);

  const handleSheetChanges = useCallback(
    (index: number) => {
      if (index === -1) {
        setLocalFeet(originalFeet);
        setLocalInches(originalInches);
        onClose();
      }
    },
    [onClose, originalFeet, originalInches],
  );

  useImperativeHandle(ref, () => ({
    present: () => {
      const height = cmToFeetAndInches(Number(initialValue));
      setOriginalFeet(height.feet);
      setOriginalInches(height.inches);
      setLocalFeet(height.feet);
      setLocalInches(height.inches);
      bottomSheetModalRef.current?.present();
    },
    dismiss: () => {
      bottomSheetModalRef.current?.dismiss();
    },
  }));

  useEffect(() => {
    const height = cmToFeetAndInches(Number(initialValue));
    setOriginalFeet(height.feet);
    setOriginalInches(height.inches);
    setLocalFeet(height.feet);
    setLocalInches(height.inches);
  }, [initialValue]);

  const animateDigitChange = (
    digitOpacity: Animated.SharedValue<number>,
    digitTranslateY: Animated.SharedValue<number>,
    digitScale: Animated.SharedValue<number>,
    direction: number,
  ) => {
    digitOpacity.value = withTiming(0, { duration: 100 });
    digitTranslateY.value = withTiming(20 * direction, { duration: 100 });
    digitScale.value = withTiming(0.8, { duration: 100 }, (finished) => {
      if (finished) {
        digitTranslateY.value = -20 * direction;
        digitScale.value = 0.8;
        digitOpacity.value = withTiming(1, { duration: 150 });
        digitTranslateY.value = withTiming(0, { duration: 150 });
        digitScale.value = withTiming(1, { duration: 150 });
      }
    });
  };

  const handleDecreaseFeet = () => {
    if (feetIndex > 0) {
      const newFeet = feetValues[feetIndex - 1];
      setLocalFeet(newFeet);
      animateDigitChange(feetOpacity, feetTranslateY, feetScale, 1);
    }
  };

  const handleIncreaseFeet = () => {
    if (feetIndex < feetValues.length - 1) {
      const newFeet = feetValues[feetIndex + 1];
      setLocalFeet(newFeet);
      animateDigitChange(feetOpacity, feetTranslateY, feetScale, -1);
    }
  };

  const handleDecreaseInches = () => {
    if (inchesIndex > 0) {
      const newInches = inchesValues[inchesIndex - 1];
      const oldDigits = localInches.toString().padStart(2, "0").split("");
      const newDigits = newInches.toString().padStart(2, "0").split("");

      setLocalInches(newInches);

      const digit1Changed = oldDigits[0] !== newDigits[0];
      const digit2Changed = oldDigits[1] !== newDigits[1];

      if (digit1Changed && digit2Changed) {
        animateDigitChange(inch2Opacity, inch2TranslateY, inch2Scale, 1);
        setTimeout(() => {
          animateDigitChange(inch1Opacity, inch1TranslateY, inch1Scale, 1);
        }, 60);
      } else if (digit2Changed) {
        animateDigitChange(inch2Opacity, inch2TranslateY, inch2Scale, 1);
      } else if (digit1Changed) {
        animateDigitChange(inch1Opacity, inch1TranslateY, inch1Scale, 1);
      }
    }
  };

  const handleIncreaseInches = () => {
    if (inchesIndex < inchesValues.length - 1) {
      const newInches = inchesValues[inchesIndex + 1];
      const oldDigits = localInches.toString().padStart(2, "0").split("");
      const newDigits = newInches.toString().padStart(2, "0").split("");

      setLocalInches(newInches);

      const digit1Changed = oldDigits[0] !== newDigits[0];
      const digit2Changed = oldDigits[1] !== newDigits[1];

      if (digit1Changed && digit2Changed) {
        animateDigitChange(inch2Opacity, inch2TranslateY, inch2Scale, -1);
        setTimeout(() => {
          animateDigitChange(inch1Opacity, inch1TranslateY, inch1Scale, -1);
        }, 60);
      } else if (digit2Changed) {
        animateDigitChange(inch2Opacity, inch2TranslateY, inch2Scale, -1);
      } else if (digit1Changed) {
        animateDigitChange(inch1Opacity, inch1TranslateY, inch1Scale, -1);
      }
    }
  };

  const handleUpdate = () => {
    const cmValue = feetAndInchesToCm(localFeet, localInches);
    onUpdate(cmValue.toString());
    setOriginalFeet(localFeet);
    setOriginalInches(localInches);
    bottomSheetModalRef.current?.dismiss();
  };

  const handleCancel = () => {
    setLocalFeet(originalFeet);
    setLocalInches(originalInches);
    bottomSheetModalRef.current?.dismiss();
  };

  const animatedFeetStyle = useAnimatedStyle(() => {
    return {
      opacity: feetOpacity.value,
      transform: [
        { translateY: feetTranslateY.value },
        { scale: feetScale.value },
      ],
    };
  });

  const animatedInch1Style = useAnimatedStyle(() => {
    return {
      opacity: inch1Opacity.value,
      transform: [
        { translateY: inch1TranslateY.value },
        { scale: inch1Scale.value },
      ],
    };
  });

  const animatedInch2Style = useAnimatedStyle(() => {
    return {
      opacity: inch2Opacity.value,
      transform: [
        { translateY: inch2TranslateY.value },
        { scale: inch2Scale.value },
      ],
    };
  });

  const feetDecrementStyle = useAnimatedStyle(() => ({
    opacity: withTiming(feetIndex <= 0 ? 0.3 : 1, { duration: 200 }),
    transform: [
      { scale: withTiming(feetIndex <= 0 ? 0.95 : 1, { duration: 200 }) },
    ],
  }));

  const feetIncrementStyle = useAnimatedStyle(() => ({
    opacity: withTiming(feetIndex >= feetValues.length - 1 ? 0.3 : 1, {
      duration: 200,
    }),
    transform: [
      {
        scale: withTiming(feetIndex >= feetValues.length - 1 ? 0.95 : 1, {
          duration: 200,
        }),
      },
    ],
  }));

  const inchesDecrementStyle = useAnimatedStyle(() => ({
    opacity: withTiming(inchesIndex <= 0 ? 0.3 : 1, { duration: 200 }),
    transform: [
      { scale: withTiming(inchesIndex <= 0 ? 0.95 : 1, { duration: 200 }) },
    ],
  }));

  const inchesIncrementStyle = useAnimatedStyle(() => ({
    opacity: withTiming(inchesIndex >= inchesValues.length - 1 ? 0.3 : 1, {
      duration: 200,
    }),
    transform: [
      {
        scale: withTiming(inchesIndex >= inchesValues.length - 1 ? 0.95 : 1, {
          duration: 200,
        }),
      },
    ],
  }));

  const inchDigits = localInches.toString().padStart(2, "0").split("");

  return (
    <MeasurementSelectorLayout
      modalRef={bottomSheetModalRef}
      topInset={insets.top}
      bottomInset={insets.bottom}
      onSheetChange={handleSheetChanges}
      title={t("HeightSelector.title")}
      subtitle={t("HeightSelector.subtitle")}
      selectorContent={
        <>
          <View style={styles.compactSelectorRow}>
            <AnimatedTouchableOpacity
              style={[styles.controlButton, feetDecrementStyle]}
              onPress={handleDecreaseFeet}
              disabled={feetIndex <= 0}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="minus"
                size={22}
                color={
                  feetIndex <= 0 ? colors.textTertiary : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>

            <View style={styles.valueDisplay}>
              <Animated.View style={animatedFeetStyle}>
                <Text style={styles.compactDisplayValue}>{localFeet}</Text>
              </Animated.View>
              <Text style={styles.unitSymbol}> ft</Text>
            </View>

            <AnimatedTouchableOpacity
              style={[styles.controlButton, feetIncrementStyle]}
              onPress={handleIncreaseFeet}
              disabled={feetIndex >= feetValues.length - 1}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="plus"
                size={22}
                color={
                  feetIndex >= feetValues.length - 1
                    ? colors.textTertiary
                    : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>
          </View>

          <View style={styles.innerDivider} />

          <View style={styles.compactSelectorRow}>
            <AnimatedTouchableOpacity
              style={[styles.controlButton, inchesDecrementStyle]}
              onPress={handleDecreaseInches}
              disabled={inchesIndex <= 0}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="minus"
                size={22}
                color={
                  inchesIndex <= 0 ? colors.textTertiary : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>

            <View style={styles.valueDisplay}>
              <Animated.View style={animatedInch1Style}>
                <Text style={styles.compactDisplayValue}>{inchDigits[0]}</Text>
              </Animated.View>
              <Animated.View style={animatedInch2Style}>
                <Text style={styles.compactDisplayValue}>{inchDigits[1]}</Text>
              </Animated.View>
              <Text style={styles.unitSymbol}> in</Text>
            </View>

            <AnimatedTouchableOpacity
              style={[styles.controlButton, inchesIncrementStyle]}
              onPress={handleIncreaseInches}
              disabled={inchesIndex >= inchesValues.length - 1}
              activeOpacity={0.75}
            >
              <FontAwesome6
                name="plus"
                size={22}
                color={
                  inchesIndex >= inchesValues.length - 1
                    ? colors.textTertiary
                    : colors.textPrimary
                }
              />
            </AnimatedTouchableOpacity>
          </View>
        </>
      }
      rangeLabel={t("HeightSelector.rangeLabel")}
      rangeValue={`${minFeet}–${maxFeet} ft · 0–11 in`}
      updateLabel={t("HeightSelector.updateButton")}
      cancelLabel={t("HeightSelector.cancelButton")}
      onUpdate={handleUpdate}
      onCancel={handleCancel}
    />
  );
});

export default HeightSelectorImperial;
