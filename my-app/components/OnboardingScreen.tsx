import { STORAGE_KEYS } from "@/constants/storageKeys";
import React, {
  useRef,
  useState,
  useEffect,
  forwardRef,
  useImperativeHandle,
  useCallback,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Image,
  Animated,
  Platform,
  Easing,
  Alert,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import * as NavigationBar from "expo-navigation-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TextInput } from "react-native-paper";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Cake,
  Global,
  Ruler,
  RulerPen,
  WeightMeter,
} from "iconsax-react-native";
import i18n from "@/i18n";
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  usePreferences,
  type MeasurementSystem,
} from "@/components/MeasureSystem";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
import { logger } from "@/utils/logger";

const { width, height } = Dimensions.get("window");
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};
const ONBOARDING_IMAGES = {
  hero: {
    light: require("../assets/images/onboarding-1.png"),
    dark: require("../assets/images/onboarding-2.png"),
  },
};
const FAMILY_IMAGE = {
  family: {
    light: require("../assets/images/family.png"),
    dark: require("../assets/images/family-2.png"),
  },
};

const diagonal = Math.sqrt(width * width + height * height);

interface OnboardingScreenProps {
  onComplete: () => void;
}

const kgToLb = (kg: number) => parseFloat((kg * 2.20462).toFixed(1));
const lbToKg = (lb: number) => parseFloat((lb / 2.20462).toFixed(1));

const cmToIn = (cm: number) => parseFloat((cm / 2.54).toFixed(1));
const inToCm = (inch: number) => parseFloat((inch * 2.54).toFixed(1));

export interface LanguageSelectorRef {
  present: () => void;
  dismiss: () => void;
}

const LanguageSelector = forwardRef<LanguageSelectorRef>((props, ref) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();

  useImperativeHandle(ref, () => ({
    present: () => {
      bottomSheetModalRef.current?.present();
    },
    dismiss: () => {
      bottomSheetModalRef.current?.dismiss();
    },
  }));

  const handleLanguageSelect = async (lang: string) => {
    await i18n.changeLanguage(lang);
    await AsyncStorage.setItem(STORAGE_KEYS.userLanguage, lang);
    bottomSheetModalRef.current?.dismiss();
  };

  const handleClose = useCallback(() => {
    bottomSheetModalRef.current?.dismiss();
  }, []);

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.6}
      />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={bottomSheetModalRef}
      index={0}
      topInset={insets.top}
      handleComponent={null}
      enablePanDownToClose={true}
      backgroundStyle={{
        backgroundColor: colors.background,
        borderTopWidth: 0.3,
        borderTopColor: colors.border,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      }}
      backdropComponent={renderBackdrop}
    >
      <BottomSheetView
        style={[
          styles.sheetContent,
          { paddingBottom: responsiveSize(16, 18, 20) + insets.bottom },
        ]}
      >
        <View style={styles.sheetHeaderContainer}>
          <View style={styles.sheetHeaderSpacer} />
          <View style={styles.sheetHeaderTitleContainer}>
            <Text
              style={styles.sheetTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t("onboarding.language")}
            </Text>
            <Text style={styles.sheetSubtitle} numberOfLines={2}>
              {t("SettingsModal.settings.changeLanguage.subtitle")}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.sheetCloseButton}
            onPress={handleClose}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[
            styles.modalOptionButton,
            i18n.language === "es" && styles.modalOptionButtonActive,
          ]}
          onPress={() => handleLanguageSelect("es")}
        >
          <Text
            style={[
              styles.modalOptionText,
              i18n.language === "es" && styles.modalOptionTextActive,
            ]}
          >
            Español
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.modalOptionButton,
            i18n.language === "en" && styles.modalOptionButtonActive,
          ]}
          onPress={() => handleLanguageSelect("en")}
        >
          <Text
            style={[
              styles.modalOptionText,
              i18n.language === "en" && styles.modalOptionTextActive,
            ]}
          >
            English
          </Text>
        </TouchableOpacity>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

export default function OnboardingScreen({
  onComplete,
}: OnboardingScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const heroImage = ONBOARDING_IMAGES.hero[colors.mode];
  const familyImageSize = Image.resolveAssetSource(
    FAMILY_IMAGE.family[colors.mode],
  );
  const nameImageWidth = width - 40;
  const nameImageHeight = familyImageSize.width
    ? (nameImageWidth * familyImageSize.height) / familyImageSize.width
    : undefined;
  const insets = useSafeAreaInsets();
  const buttonScale = useRef(new Animated.Value(1)).current;
  const revealAnimation = useRef(new Animated.Value(0)).current;
  const slideAnimation = useRef(new Animated.Value(0)).current;
  const [currentStep, setCurrentStep] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);

  const inputOutlineColor = withAlpha(colors.textPrimary, 0.2);
  const inputTheme = {
    colors: {
      onSurfaceVariant: colors.textSecondary, // color de la etiqueta
      error: colors.danger,
    },
  };

  const languageModalRef = useRef<LanguageSelectorRef>(null);

  const { measurementSystem, setMeasurementSystem } = usePreferences();

  const openLanguageModal = () => {
    languageModalRef.current?.present();
  };

  const handleMeasurementChange = async (system: MeasurementSystem) => {
    if (system === measurementSystem) return;

    let newWeight = formData.weight;
    let newHeight = formData.height;

    if (formData.weight && formData.height) {
      if (system === "imperial" && measurementSystem === "metric") {
        newWeight = kgToLb(parseFloat(formData.weight)).toFixed(1);
        newHeight = cmToIn(parseFloat(formData.height)).toFixed(1);
      } else if (system === "metric" && measurementSystem === "imperial") {
        newWeight = lbToKg(parseFloat(formData.weight)).toFixed(1);
        newHeight = inToCm(parseFloat(formData.height)).toFixed(1);
      }
    }

    setMeasurementSystem(system);

    setFormData((prev) => ({
      ...prev,
      weight: newWeight,
      height: newHeight,
    }));
  };

  const [formData, setFormData] = useState({
    name: "",
    age: "",
    weight: "",
    height: "",
    mode: "balance",
  });

  const [errors, setErrors] = useState({
    name: "",
    age: "",
    weight: "",
    height: "",
  });

  const modes = [
    { key: "volumen", label: t("onboarding.mode1") },
    { key: "definicion", label: t("onboarding.mode2") },
    { key: "balance", label: t("onboarding.mode3") },
  ];

  const validateName = (name: string) => {
    if (name.trim() === "") {
      return t("onboarding.errors.nameRequired");
    }
    if (name.length > 15) {
      return t("onboarding.errors.nameTooLong");
    }
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(name)) {
      return t("onboarding.errors.onlyLetters");
    }
    return "";
  };

  const validateAge = (age: string) => {
    if (age === "") {
      return t("onboarding.errors.ageRequired");
    }
    const ageNum = parseInt(age, 10);
    if (isNaN(ageNum)) {
      return t("onboarding.errors.onlyNumbers");
    }
    if (ageNum < 14 || ageNum > 80) {
      return t("onboarding.errors.ageRange");
    }
    return "";
  };

  const validateWeight = (weight: string) => {
    if (weight === "") return t("onboarding.errors.weightRequired");
    const weightNum = parseFloat(weight);
    if (isNaN(weightNum)) return t("onboarding.errors.onlyNumbers");

    if (measurementSystem === "metric") {
      if (weightNum < 30 || weightNum > 130)
        return t("onboarding.errors.weightRangeKG");
    } else {
      if (weightNum < 66 || weightNum > 286)
        return t("onboarding.errors.weightRangeLBS");
    }
    return "";
  };

  const validateHeight = (height: string) => {
    if (height === "") return t("onboarding.errors.heightRequired");
    const heightNum = parseFloat(height);
    if (isNaN(heightNum)) return t("onboarding.errors.onlyNumbers");

    if (measurementSystem === "metric") {
      if (heightNum < 140 || heightNum > 220)
        return t("onboarding.errors.heightRangeCM");
    } else {
      if (heightNum < 55 || heightNum > 87)
        return t("onboarding.errors.heightRangeINCH");
    }
    return "";
  };

  const isFormComplete = () => {
    return (
      formData.name.trim() !== "" &&
      formData.age !== "" &&
      formData.weight !== "" &&
      formData.height !== "" &&
      errors.name === "" &&
      errors.age === "" &&
      errors.weight === "" &&
      errors.height === ""
    );
  };

  useEffect(() => {
    const setOnboardingNavigationBar = async () => {
      if (Platform.OS === "android") {
        try {
          await NavigationBar.setBackgroundColorAsync(colors.background);
        } catch (error) {
          logger.warn("Error setting navigation bar color:", error);
        }
      }
    };

    setOnboardingNavigationBar();

    return () => {
      if (Platform.OS === "android") {
        NavigationBar.setBackgroundColorAsync(colors.background).catch(
          (error) => {
            logger.warn("Error restoring navigation bar color:", error);
          },
        );
      }
    };
  }, [colors.background]);

  const animateButton = () => {
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.97,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleNext = () => {
    animateButton();
    if (currentStep === 1) {
      setIsAnimating(true);
      Animated.timing(slideAnimation, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        setCurrentStep(2);
        setIsAnimating(false);
      });
    }
  };

  const handleBack = () => {
    animateButton();
    setIsAnimating(true);
    Animated.timing(slideAnimation, {
      toValue: 0,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setCurrentStep(1);
      setIsAnimating(false);
    });
  };

  const handleComplete = async () => {
    const nameError = validateName(formData.name);
    const ageError = validateAge(formData.age);
    const weightError = validateWeight(formData.weight);
    const heightError = validateHeight(formData.height);

    setErrors({
      name: nameError,
      age: ageError,
      weight: weightError,
      height: heightError,
    });

    if (nameError || ageError || weightError || heightError) {
      Alert.alert(
        t("onboarding.errors.validationTitle"),
        t("onboarding.errors.validationMessage"),
      );
      return;
    }

    if (!isFormComplete()) {
      return;
    }

    animateButton();
    setIsAnimating(true);

    try {
      let weightToSave = formData.weight;
      let heightToSave = formData.height;

      if (measurementSystem === "imperial") {
        weightToSave = lbToKg(parseFloat(formData.weight)).toFixed(1);
        heightToSave = inToCm(parseFloat(formData.height)).toFixed(1);
      }

      await AsyncStorage.setItem(
        STORAGE_KEYS.profileData,
        JSON.stringify({
          name: formData.name,
          age: formData.age,
          height: heightToSave,
          weight: weightToSave,
          targetWeight: "0",
          currentMode: formData.mode,
        }),
      );
    } catch (error) {
      logger.error("Error saving user profile:", error);
    }

    Animated.timing(revealAnimation, {
      toValue: 1,
      duration: 1000,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(async () => {
      if (Platform.OS === "android") {
        try {
          await NavigationBar.setBackgroundColorAsync(colors.background);
        } catch (error) {
          logger.warn("Error restoring navigation bar color:", error);
        }
      }
      onComplete();
    });
  };

  const updateFormData = (field: string, value: string) => {
    if (field === "name" && value.length > 15) {
      return;
    }

    if (field !== "name" && field !== "mode") {
      if (value !== "" && !/^\d+$/.test(value)) {
        return;
      }
    } else if (field === "name") {
      if (value !== "" && !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]*$/.test(value)) {
        return;
      }
    }

    setFormData((prev) => ({ ...prev, [field]: value }));

    if (field === "name") {
      setErrors((prev) => ({ ...prev, name: validateName(value) }));
    } else if (field === "age") {
      setErrors((prev) => ({ ...prev, age: validateAge(value) }));
    } else if (field === "weight") {
      setErrors((prev) => ({ ...prev, weight: validateWeight(value) }));
    } else if (field === "height") {
      setErrors((prev) => ({ ...prev, height: validateHeight(value) }));
    }
  };

  const renderFirstScreen = () => (
    <Animated.View
      style={[
        styles.screenContainer,
        {
          transform: [
            {
              translateX: slideAnimation.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -width],
              }),
            },
          ],
        },
      ]}
    >
      <TouchableOpacity
        style={styles.settingsButton}
        onPress={openLanguageModal}
        activeOpacity={0.7}
      >
        <Global color={colors.primary} variant="Bold" size={24} />
      </TouchableOpacity>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerSection}>
          <View style={styles.imageContainer}>
            <Image
              source={heroImage}
              style={{
                width: 200,
                height: 150,
                marginBottom: 20,
              }}
            />
          </View>
          <Text style={styles.subtitle}>{t("onboarding.subtitle")}</Text>
        </View>
      </ScrollView>

      <View
        style={[styles.buttonContainer, { paddingBottom: 30 + insets.bottom }]}
      >
        <Animated.View
          style={[
            {
              transform: [{ scale: buttonScale }],
            },
          ]}
        >
          <TouchableOpacity
            style={styles.button}
            onPress={handleNext}
            activeOpacity={0.8}
            disabled={isAnimating}
          >
            <Text style={[styles.buttonText, styles.buttonTextActive]}>
              {t("onboarding.buttons.start")}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );

  const renderSecondScreen = () => (
    <Animated.View
      style={[
        styles.screenContainer,
        {
          transform: [
            {
              translateX: slideAnimation.interpolate({
                inputRange: [0, 1],
                outputRange: [width, 0],
              }),
            },
          ],
        },
      ]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formSection}>
          <View style={styles.imageContainer}>
            <Image
              source={familyImageSize}
              resizeMode="contain"
              style={{
                width: nameImageWidth,
                height: nameImageHeight,
                marginBottom: 30,
              }}
            />
          </View>
          <View style={styles.inputGroup}>
            <TextInput
              left={
                <TextInput.Icon
                  icon={() => (
                    <MaterialCommunityIcons
                      name={"format-letter-case"}
                      size={20}
                      color={colors.textSecondary}
                    />
                  )}
                />
              }
              style={styles.textInput}
              outlineStyle={styles.textInput}
              activeOutlineColor="#0077FF"
              outlineColor={inputOutlineColor}
              textColor={colors.textPrimary}
              mode="outlined"
              theme={inputTheme}
              label={t("onboarding.name")}
              value={formData.name}
              onChangeText={(text) => updateFormData("name", text)}
              placeholder=""
              placeholderTextColor={colors.textTertiary}
              maxLength={15}
              error={errors.name !== ""}
            />
            {errors.name !== "" && (
              <Text style={styles.errorText}>{errors.name}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <TextInput
              left={
                <TextInput.Icon
                  icon={() => (
                    <Cake
                      color={colors.textSecondary}
                      variant="Bold"
                      size={18}
                    />
                  )}
                />
              }
              style={styles.textInput}
              outlineStyle={styles.textInput}
              activeOutlineColor="#0077FF"
              outlineColor={inputOutlineColor}
              textColor={colors.textPrimary}
              mode="outlined"
              theme={inputTheme}
              label={t("onboarding.age")}
              value={formData.age}
              onChangeText={(text) => updateFormData("age", text)}
              placeholder=""
              placeholderTextColor={colors.textTertiary}
              keyboardType="numeric"
              maxLength={2}
              error={errors.age !== ""}
            />
            {errors.age !== "" && (
              <Text style={styles.errorText}>{errors.age}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <TextInput
              left={
                <TextInput.Icon
                  icon={() => (
                    <WeightMeter
                      color={colors.textSecondary}
                      variant="Bold"
                      size={18}
                    />
                  )}
                />
              }
              style={styles.textInput}
              outlineStyle={styles.textInput}
              activeOutlineColor="#0077FF"
              outlineColor={inputOutlineColor}
              textColor={colors.textPrimary}
              mode="outlined"
              theme={inputTheme}
              label={t("onboarding.weight")}
              value={formData.weight}
              onChangeText={(text) => updateFormData("weight", text)}
              placeholder={measurementSystem === "metric" ? "kg" : "lb"}
              placeholderTextColor={colors.textTertiary}
              keyboardType="numeric"
              maxLength={3}
              error={errors.weight !== ""}
            />
            {errors.weight !== "" && (
              <Text style={styles.errorText}>{errors.weight}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <TextInput
              left={
                <TextInput.Icon
                  icon={() => (
                    <Ruler
                      color={colors.textSecondary}
                      variant="Bold"
                      size={18}
                    />
                  )}
                />
              }
              style={styles.textInput}
              outlineStyle={styles.textInput}
              activeOutlineColor="#0077FF"
              outlineColor={inputOutlineColor}
              textColor={colors.textPrimary}
              mode="outlined"
              theme={inputTheme}
              label={t("onboarding.height")}
              value={formData.height}
              onChangeText={(text) => updateFormData("height", text)}
              placeholder={measurementSystem === "metric" ? "cm" : "in"}
              placeholderTextColor={colors.textTertiary}
              keyboardType="numeric"
              maxLength={3}
              error={errors.height !== ""}
            />
            {errors.height !== "" && (
              <Text style={styles.errorText}>{errors.height}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.headerTitle}>
              <Text style={styles.inputLabel}>
                {t("onboarding.currentGoal")}
              </Text>
            </View>
            <View style={styles.modeContainer}>
              {modes.map((mode) => (
                <TouchableOpacity
                  key={mode.key}
                  style={[
                    styles.modeButton,
                    formData.mode === mode.key && styles.modeButtonActive,
                  ]}
                  onPress={() => updateFormData("mode", mode.key)}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      formData.mode === mode.key && styles.modeButtonTextActive,
                    ]}
                  >
                    {mode.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.headerTitle}>
              <RulerPen color={colors.textSecondary} variant="Bold" size={18} />
              <Text style={styles.inputLabel}>
                {t("onboarding.measureSystem")}
              </Text>
            </View>
            <View style={styles.modeContainer}>
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  measurementSystem === "metric" && styles.modeButtonActive,
                ]}
                onPress={() => handleMeasurementChange("metric")}
              >
                <Text
                  style={[
                    styles.modeButtonText,
                    measurementSystem === "metric" &&
                      styles.modeButtonTextActive,
                  ]}
                >
                  {t("SettingsModal.settings.changeMetric.metric")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeButton,
                  measurementSystem === "imperial" && styles.modeButtonActive,
                ]}
                onPress={() => handleMeasurementChange("imperial")}
              >
                <Text
                  style={[
                    styles.modeButtonText,
                    measurementSystem === "imperial" &&
                      styles.modeButtonTextActive,
                  ]}
                >
                  {t("SettingsModal.settings.changeMetric.imperial")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        style={[styles.buttonContainer, { paddingBottom: 30 + insets.bottom }]}
      >
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            activeOpacity={0.8}
            disabled={isAnimating}
          >
            <Text style={styles.backButtonText}>
              {t("onboarding.buttons.back")}
            </Text>
          </TouchableOpacity>

          <Animated.View
            style={[
              styles.completeButtonContainer,
              {
                transform: [{ scale: buttonScale }],
              },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.buttonFinal,
                !isFormComplete() && styles.buttonDisabled,
              ]}
              onPress={handleComplete}
              activeOpacity={isFormComplete() ? 0.8 : 1}
              disabled={isAnimating || !isFormComplete()}
            >
              <Text
                style={[
                  styles.buttonText,
                  isFormComplete()
                    ? styles.buttonTextActive
                    : styles.buttonTextDisabled,
                ]}
              >
                {t("onboarding.buttons.complete")}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View style={styles.container}>
          <StatusBar
            style={colors.mode === "dark" ? "light" : "dark"}
            backgroundColor="rgba(129, 67, 67, 0)"
          />

          {renderFirstScreen()}
          {currentStep === 2 && renderSecondScreen()}

          <Animated.View
            style={[
              styles.revealOverlay,
              {
                transform: [
                  {
                    scale: revealAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, diagonal / 50],
                    }),
                  },
                ],
                opacity: revealAnimation.interpolate({
                  inputRange: [0, 0.8, 1],
                  outputRange: [0, 1, 1],
                }),
              },
            ]}
            pointerEvents={isAnimating ? "auto" : "none"}
          />

          <LanguageSelector ref={languageModalRef} />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    screenContainer: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      flex: 1,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    headerSection: {
      alignItems: "center",
      paddingTop: 100,
      paddingBottom: 50,
    },
    subtitle: {
      fontSize: 16,
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
      textAlign: "center",
      lineHeight: 22,
      paddingHorizontal: 20,
    },
    formSection: {
      width: "100%",
      paddingTop: 60,
    },
    formTitle: {
      fontSize: 28,
      color: c.textPrimary,
      fontFamily: "Manrope-Bold",
      textAlign: "center",
      marginBottom: 8,
    },
    formSubtitle: {
      fontSize: 16,
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 40,
      paddingHorizontal: 20,
    },
    inputGroup: {
      marginBottom: 24,
    },
    headerTitle: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 8,
    },
    inputLabel: {
      fontSize: 16,
      color: c.textPrimary,
      fontFamily: "Manrope-Medium",
    },
    textInput: {
      fontSize: 16,
      borderRadius: 12,
      backgroundColor: c.border,
    },
    modeContainer: {
      flexDirection: "row",
      gap: 8,
    },
    modeButton: {
      flex: 1,
      backgroundColor: c.surfaceMuted,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    modeButtonActive: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    modeButtonText: {
      fontSize: 14,
      color: c.textSecondary,
      fontFamily: "Manrope-Medium",
    },
    modeButtonTextActive: {
      color: c.primaryContrast,
      fontFamily: "Manrope-SemiBold",
    },
    buttonContainer: {
      paddingHorizontal: 24,
      paddingTop: 20,
    },
    buttonRow: {
      flexDirection: "row",
      gap: 16,
      alignItems: "center",
    },
    backButton: {
      paddingVertical: 16,
      paddingHorizontal: 24,
    },
    backButtonText: {
      color: c.textSecondary,
      fontSize: 16,
      fontFamily: "Manrope-Medium",
    },
    completeButtonContainer: {
      flex: 1,
    },
    button: {
      borderRadius: 50,
      overflow: "hidden",
      backgroundColor: c.primary,
      paddingVertical: 16,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonFinal: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 50,
      paddingVertical: 16,
      paddingHorizontal: 12,
      overflow: "hidden",
      backgroundColor: c.primary,
    },
    buttonDisabled: {
      backgroundColor: c.surfaceMuted,
    },
    buttonText: {
      color: c.primaryContrast,
      fontSize: 18,
      fontFamily: "Manrope-SemiBold",
    },
    buttonTextActive: {
      color: c.primaryContrast,
      fontFamily: "Manrope-SemiBold",
    },
    buttonTextDisabled: {
      color: c.textTertiary,
      fontFamily: "Manrope-SemiBold",
    },
    imageContainer: {
      width: "auto",
      height: "auto",
    },
    revealOverlay: {
      position: "absolute",
      top: height / 2,
      left: width / 2,
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: c.background,
      transform: [{ translateX: -50 }, { translateY: -50 }],
      zIndex: 1000,
    },
    errorText: {
      color: "#ff6b6b",
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      marginTop: 4,
      marginLeft: 4,
    },
    settingsButton: {
      position: "absolute",
      top: Platform.OS === "android" ? 45 : 60,
      right: 24,
      zIndex: 10,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: c.shadow,
      elevation: 10,
      alignItems: "center",
      justifyContent: "center",
      width: 42,
      height: 42,
      borderRadius: 50,
    },
    modalOptionButton: {
      backgroundColor: "rgba(255, 255, 255, 0.1)",
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.2)",
      marginBottom: 12,
    },
    modalOptionButtonActive: {
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      borderColor: "rgba(255, 255, 255, 0.9)",
    },
    modalOptionText: {
      fontSize: 16,
      color: "#aaaaaa",
      fontFamily: "Manrope-Medium",
    },
    modalOptionTextActive: {
      color: "#000000",
      fontFamily: "Manrope-SemiBold",
    },
    sheetContent: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      paddingTop: responsiveSize(30, 35, 35),
    },
    sheetHeaderContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
    },
    sheetHeaderSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    sheetHeaderTitleContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: responsiveSize(6, 8, 10),
    },
    sheetTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    sheetSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 16, 18),
      textAlign: "center",
      marginTop: 2,
    },
    sheetCloseButton: {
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
  });
