import {
  useState,
  useRef,
  useCallback,
  forwardRef,
  useImperativeHandle,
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

interface CustomWeightObjectiveImperialProps {
  initialValue: string; // Valor en kg
  min?: number;
  max?: number;
  onUpdate: (value: string) => void; // Devuelve kg
  onClose: () => void;
}

export type CustomWeightObjectiveImperialRef = {
  present: () => void;
  dismiss: () => void;
};

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

// Conversion function
const kgToLbs = (kg: number) => Math.round(kg * 2.20462);
const lbsToKg = (lbs: number) => lbs * 0.453592;

const CustomWeightObjectiveImperial = forwardRef<
  CustomWeightObjectiveImperialRef,
  CustomWeightObjectiveImperialProps
>(({ initialValue, min = 110, max = 286, onUpdate, onClose }, ref) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeMeasurementSelectorStyles);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();

  // Convert the initial value from kg to lbs
  const initialLbs = kgToLbs(Number(initialValue));
  const [originalValue, setOriginalValue] = useState(initialLbs);
  const [localValue, setLocalValue] = useState(initialLbs);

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

  // Array of values in lbs
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const currentIndex = values.indexOf(localValue);

  const handleSheetChanges = useCallback(
    (index: number) => {
      if (index === -1) {
        setLocalValue(originalValue);
        onClose();
      }
    },
    [onClose, originalValue],
  );

  useImperativeHandle(ref, () => ({
    present: () => {
      const lbs = kgToLbs(Number(initialValue));
      setOriginalValue(lbs);
      setLocalValue(lbs);
      bottomSheetModalRef.current?.present();
    },
    dismiss: () => {
      bottomSheetModalRef.current?.dismiss();
    },
  }));

  useEffect(() => {
    const lbs = kgToLbs(Number(initialValue));
    setOriginalValue(lbs);
    setLocalValue(lbs);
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

  const handleDecrease = () => {
    if (currentIndex > 0) {
      const newValue = values[currentIndex - 1];
      const oldDigits = localValue.toString().padStart(3, "0").split("");
      const newDigits = newValue.toString().padStart(3, "0").split("");

      setLocalValue(newValue);

      const digit1Changed = oldDigits[0] !== newDigits[0];
      const digit2Changed = oldDigits[1] !== newDigits[1];
      const digit3Changed = oldDigits[2] !== newDigits[2];

      if (digit1Changed && digit2Changed && digit3Changed) {
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
        setTimeout(() => {
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
          setTimeout(() => {
            animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, 1);
          }, 60);
        }, 60);
      } else if (digit2Changed && digit3Changed) {
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
        setTimeout(() => {
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
        }, 80);
      } else if (digit3Changed) {
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, 1);
      } else if (digit2Changed) {
        animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, 1);
      } else if (digit1Changed) {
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

      const digit1Changed = oldDigits[0] !== newDigits[0];
      const digit2Changed = oldDigits[1] !== newDigits[1];
      const digit3Changed = oldDigits[2] !== newDigits[2];

      if (digit1Changed && digit2Changed && digit3Changed) {
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
        setTimeout(() => {
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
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
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
        setTimeout(() => {
          animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
        }, 80);
      } else if (digit3Changed) {
        animateDigitChange(digit3Opacity, digit3TranslateY, digit3Scale, -1);
      } else if (digit2Changed) {
        animateDigitChange(digit2Opacity, digit2TranslateY, digit2Scale, -1);
      } else if (digit1Changed) {
        animateDigitChange(digit1Opacity, digit1TranslateY, digit1Scale, -1);
      }
    }
  };

  const handleUpdate = () => {
    // Convert lbs to kg before returning
    const kgValue = lbsToKg(localValue);
    onUpdate(kgValue.toString());
    setOriginalValue(localValue);
    bottomSheetModalRef.current?.dismiss();
  };

  const handleCancel = () => {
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

  const decrementButtonStyle = useAnimatedStyle(() => ({
    opacity: withTiming(currentIndex <= 0 ? 0.3 : 1, { duration: 200 }),
    transform: [
      { scale: withTiming(currentIndex <= 0 ? 0.95 : 1, { duration: 200 }) },
    ],
  }));

  const displayDigits = localValue.toString().split("");
  const animationDigits = localValue.toString().padStart(3, "0").split("");

  return (
    <MeasurementSelectorLayout
      modalRef={bottomSheetModalRef}
      topInset={insets.top}
      bottomInset={insets.bottom}
      onSheetChange={handleSheetChanges}
      title={t("CustomWeightObjective.headerTitle")}
      subtitle={t("CustomWeightObjective.subtitle")}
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
            <Animated.View
              style={[
                animatedDigit1Style,
                animationDigits[0] === "0" && styles.hiddenDigit,
              ]}
            >
              <Text style={styles.displayValue}>{animationDigits[0]}</Text>
            </Animated.View>
            <Animated.View
              style={[
                animatedDigit2Style,
                displayDigits.length === 1 && styles.hiddenDigit,
              ]}
            >
              <Text style={styles.displayValue}>{animationDigits[1]}</Text>
            </Animated.View>
            <Animated.View style={animatedDigit3Style}>
              <Text style={styles.displayValue}>{animationDigits[2]}</Text>
            </Animated.View>
            <Text style={styles.unitSymbol}> lbs</Text>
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
      rangeLabel={t("CustomWeightObjective.rangeLabel")}
      rangeValue={`${min}–${max} lbs`}
      updateLabel={t("CustomWeightObjective.buttonUpdate")}
      cancelLabel={t("CustomWeightObjective.buttonCancel")}
      onUpdate={handleUpdate}
      onCancel={handleCancel}
    />
  );
});

export default CustomWeightObjectiveImperial;
