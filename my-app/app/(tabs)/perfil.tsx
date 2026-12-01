import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  Image,
  Dimensions,
  BackHandler,
} from "react-native";
import { Feather, FontAwesome6 } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import WeightSelector, { WeightSelectorRef } from "@/components/WeightSelector";
import AgeSelector, { AgeSelectorRef } from "@/components/AgeSelector";
import HeightSelector, { HeightSelectorRef } from "@/components/HeightSelector";
import HeightSelectorImperial, {
  HeightSelectorImperialRef,
} from "@/components/HeightSelectorImperial";
import CustomWeightObjective, {
  CustomWeightObjectiveRef,
} from "@/components/WeightObjective";
import CustomWeightObjectiveImperial, {
  CustomWeightObjectiveImperialRef,
} from "@/components/WeightObjectiveImperial";
import BMIVisualSection from "@/components/IMCSelector";
import WeightSelectorImperial, {
  WeightSelectorImperialRef,
} from "@/components/WeightSelectorImperial";
import SettingsModal, { SettingsModalRef } from "@/components/settingMenu";
import { usePreferences } from "@/components/MeasureSystem";
import { useTranslation } from "react-i18next";
import React from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Award,
  Cake,
  Flash,
  Ruler,
  Setting2,
  WeightMeter,
} from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import WeightProgressCard from "@/components/WeightProgressCard";
import {
  ensureInitialWeight,
  recordWeight,
  WeightEntry,
} from "@/services/WeightTrackingService";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";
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

export default function App() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const isDark = colors.mode === "dark";
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState(t("ProfileScreen.namePlaceholder"));

  const [age, setAge] = useState("24");
  const [height, setHeight] = useState("170");
  const [weight, setWeight] = useState("70");
  const [targetWeight, setTargetWeight] = useState("0");
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [openSheet, setOpenSheet] = useState<string | null>(null);
  const profileLoadedRef = useRef(false);

  const { measurementSystem } = usePreferences();
  const ageSelectorRef = useRef<AgeSelectorRef>(null);
  const heightSelectorRef = useRef<HeightSelectorRef>(null);
  const heightSelectorImperialRef = useRef<HeightSelectorImperialRef>(null);
  const weightSelectorMetricRef = useRef<WeightSelectorRef>(null);
  const weightSelectorImperialRef = useRef<WeightSelectorImperialRef>(null);
  const weightObjectiveMetricRef = useRef<CustomWeightObjectiveRef>(null);
  const weightObjectiveImperialRef =
    useRef<CustomWeightObjectiveImperialRef>(null);
  const settingsModalRef = useRef<SettingsModalRef>(null);

  const [currentMode, setCurrentMode] = useState("volumen");

  const openSettingsModal = () => {
    settingsModalRef.current?.present();
    setOpenSheet("settings");
  };

  const handleMedalsPress = () => {
    router.push({
      pathname: "/medals",
    });
  };

  const handleWeightTrackingPress = () => {
    router.push({ pathname: "/weight-tracking" });
  };

  const getCurrentModeText = () => {
    switch (currentMode) {
      case "volumen":
        return t("ProfileScreen.modeVolumen");
      case "definicion":
        return t("ProfileScreen.modeDefinicion");
      case "balance":
        return t("ProfileScreen.modeBalance");
      default:
        return t("ProfileScreen.modeVolumen");
    }
  };

  const getCurrentModeColor = () => {
    switch (currentMode) {
      case "volumen":
        return "#ff4500";
      case "definicion":
        return "#a1f056";
      case "balance":
        return "#2590fa";
      default:
        return "#ff4500";
    }
  };

  const [currentModeText, setCurrentModeText] = useState(
    t("ProfileScreen.modeVolumen"),
  );
  const translateAnim = useRef(new Animated.Value(0)).current;

  const toggleMode = () => {
    // 1. Exit animation (current text moves down).
    Animated.timing(translateAnim, {
      toValue: 50, // Move down.
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      // 2. Switch the mode.
      setCurrentMode((prevMode) => {
        let nextMode;
        switch (prevMode) {
          case "volumen":
            nextMode = "definicion";
            break;
          case "definicion":
            nextMode = "balance";
            break;
          case "balance":
            nextMode = "volumen";
            break;
          default:
            nextMode = "volumen";
        }
        return nextMode;
      });

      // 3. Reset position (new text starts above).
      translateAnim.setValue(-50);

      // 4. Enter animation (new text comes from above).
      Animated.timing(translateAnim, {
        toValue: 0, // Return to the original position.
        duration: 200,
        useNativeDriver: true,
      }).start();
    });
  };

  useEffect(() => {
    setCurrentModeText(getCurrentModeText());
    // getCurrentModeText derives from currentMode and t, already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMode, t]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        profileLoadedRef.current = false;
        const profile = await loadProfileData();
        const currentWeight = Number.parseFloat(profile?.weight || "0");
        const history = await ensureInitialWeight(currentWeight);

        if (isActive) setWeightHistory(history);
      };

      void loadData();
      return () => {
        isActive = false;
      };
      // loadProfileData is stable enough here; re-running would reset the load.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useEffect(() => {
    if (profileLoadedRef.current) void saveProfileData();
    // saveProfileData reads these fields; adding it would re-save every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, age, height, weight, targetWeight, currentMode]);

  const loadProfileData = async () => {
    try {
      const profileData = await AsyncStorage.getItem(STORAGE_KEYS.profileData);
      if (profileData !== null) {
        const parsedData = JSON.parse(profileData);

        setName(parsedData.name || "");
        setAge(parsedData.age || "");
        setHeight(parsedData.height || "");
        setWeight(parsedData.weight || "");
        setTargetWeight(parsedData.targetWeight || "");
        setCurrentMode(parsedData.currentMode || "volumen");
        return parsedData;
      }

      const defaultProfile = {
        name,
        age,
        height,
        weight,
        targetWeight,
        currentMode,
      };
      await AsyncStorage.setItem(
        STORAGE_KEYS.profileData,
        JSON.stringify(defaultProfile),
      );
      return defaultProfile;
    } catch (error) {
      logger.error("Failed to load profile data:", error);
    } finally {
      profileLoadedRef.current = true;
    }

    return null;
  };

  const saveProfileData = async () => {
    try {
      const profileData = {
        name,
        age,
        height,
        weight,
        targetWeight,
        currentMode,
      };
      await AsyncStorage.setItem(
        STORAGE_KEYS.profileData,
        JSON.stringify(profileData),
      );
    } catch (error) {
      logger.error("Failed to save profile data:", error);
    }
  };

  const handleBackupImported = async () => {
    profileLoadedRef.current = false;
    const profile = await loadProfileData();
    const importedWeight = Number.parseFloat(profile?.weight || "0");
    const history = await ensureInitialWeight(importedWeight);
    setWeightHistory(history);
  };

  const formatHeightImperial = (heightInCm: string) => {
    const totalInches = parseFloat(heightInCm) / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${feet}'${inches}"`;
  };

  const calculateIMC = () => {
    if (weight && height) {
      const weightNum = Number.parseFloat(weight);
      const heightNum = Number.parseFloat(height) / 100;
      return Number.parseFloat(
        (weightNum / (heightNum * heightNum)).toFixed(1),
      );
    }
    return 0;
  };

  const getImcCategory = () => {
    const imcNum = calculateIMC();
    if (imcNum === 0) return { category: "N/A", color: colors.textSecondary };
    if (imcNum < 18.5) return { category: "Bajo peso", color: "#3fb1f7" };
    if (imcNum < 25) return { category: "Normal", color: colors.success };
    if (imcNum < 30) return { category: "Sobrepeso", color: colors.warning };
    return { category: "Obesidad", color: "#b90100" };
  };

  const updateWeight = (newWeight: string) => {
    setWeight(newWeight);
    const numericWeight = Number.parseFloat(newWeight);
    if (Number.isFinite(numericWeight) && numericWeight > 0) {
      void recordWeight(numericWeight)
        .then(setWeightHistory)
        .catch((error) => logger.error("Failed to record weight:", error));
    }
  };

  const updateTargetWeight = (newWeight: string) => {
    setTargetWeight(newWeight);
  };

  const updateAge = (newAge: string) => {
    setAge(newAge);
  };

  const updateHeight = (newHeight: string) => {
    setHeight(newHeight);
  };

  const openAgeSelector = () => {
    ageSelectorRef.current?.present();
    setOpenSheet("age");
  };

  const handleOpenHeightSelector = () => {
    if (measurementSystem === "metric") {
      heightSelectorRef.current?.present();
      setOpenSheet("heightMetric");
    } else {
      heightSelectorImperialRef.current?.present();
      setOpenSheet("heightImperial");
    }
  };

  const handleOpenWeightSelector = () => {
    if (measurementSystem === "metric") {
      weightSelectorMetricRef.current?.present();
      setOpenSheet("weightMetric");
    } else {
      weightSelectorImperialRef.current?.present();
      setOpenSheet("weightImperial");
    }
  };

  const handleOpenTargetWeightSelector = () => {
    if (measurementSystem === "metric") {
      weightObjectiveMetricRef.current?.present();
      setOpenSheet("targetWeightMetric");
    } else {
      weightObjectiveImperialRef.current?.present();
      setOpenSheet("targetWeightImperial");
    }
  };

  const handleModalClose = () => {
    setOpenSheet(null);
  };

  useEffect(() => {
    const handleBackPress = () => {
      if (openSheet) {
        switch (openSheet) {
          case "settings":
            settingsModalRef.current?.dismiss();
            break;
          case "age":
            ageSelectorRef.current?.dismiss();
            break;
          case "heightMetric":
            heightSelectorRef.current?.dismiss();
            break;
          case "heightImperial":
            heightSelectorImperialRef.current?.dismiss();
            break;
          case "weightMetric":
            weightSelectorMetricRef.current?.dismiss();
            break;
          case "weightImperial":
            weightSelectorImperialRef.current?.dismiss();
            break;
          case "targetWeightMetric":
            weightObjectiveMetricRef.current?.dismiss();
            break;
          case "targetWeightImperial":
            weightObjectiveImperialRef.current?.dismiss();
            break;
        }
        setOpenSheet(null);
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBackPress,
    );

    return () => subscription.remove();
  }, [openSheet]);

  const imc = calculateIMC();
  const imcInfo = getImcCategory();
  const cardColor = getCurrentModeColor();
  const currentWeightKg = Number.parseFloat(weight) || 0;
  const targetWeightKg = Number.parseFloat(targetWeight) || 0;

  return (
    <Animated.View style={[styles.animatedContainer]}>
      <LinearGradient
        pointerEvents="none"
        colors={[colors.topGradient, withAlpha(colors.topGradient, 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { height: insets.top + 22 }]}
      />
      <ScrollView
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.container,
            { paddingBottom: responsiveSize(80, 80, 80) + insets.bottom },
          ]}
        >
          <View style={styles.titleContainer}>
            <View style={styles.logoShadow}>
              <Image
                source={
                  isDark
                    ? require("@/assets/icons/spark-dark.png")
                    : require("@/assets/icons/spark-light.png")
                }
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.titleText}>{t("ProfileScreen.title")}</Text>

            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.settingButton}
              onPress={openSettingsModal}
            >
              <Setting2 color={colors.primary} variant="Bold" size={24} />
            </TouchableOpacity>
          </View>

          <View style={styles.stackContainer}>
            <Animated.View
              style={[styles.greenCard, { backgroundColor: cardColor }]}
            >
              <View style={styles.creativeStatus}>
                <Animated.View
                  style={{
                    transform: [{ translateY: translateAnim }],
                    opacity: translateAnim.interpolate({
                      inputRange: [-50, 0, 50],
                      outputRange: [0, 1, 0],
                    }),
                  }}
                >
                  <TouchableOpacity
                    onPress={toggleMode}
                    activeOpacity={0.7}
                    style={styles.modeTextTouchable}
                  >
                    <View style={styles.flashIcon}>
                      <Flash size={20} color="#000" variant="Bold" />
                      <Text
                        style={styles.creativeText}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {currentModeText}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              </View>
            </Animated.View>

            <View style={styles.blackCard}>
              <View style={styles.header}>
                <View style={styles.occupationContainer}>
                  <Image
                    source={require("@/assets/images/pro.png")}
                    style={styles.userImage}
                    resizeMode="contain"
                  />
                </View>
              </View>

              <View style={styles.profileContainer}>
                <View style={styles.profileInfo}>
                  <Text style={styles.name}>{name}</Text>
                  <View style={styles.statusContainer}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>
                      {t("ProfileScreen.statusAvailable")}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.8}
                  onPress={handleMedalsPress}
                >
                  <Award
                    color={colors.textSecondary}
                    variant="Bold"
                    size={20}
                  />
                  <Text style={styles.actionButtonText}>
                    {t("ProfileScreen.buttonResume")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {(age || height || weight) && (
            <View style={styles.infoCardsContainer}>
              {/* Edad */}
              <TouchableOpacity
                style={styles.infoCardItem}
                onPress={openAgeSelector}
                activeOpacity={0.7}
              >
                <View style={styles.cardContent}>
                  <View style={styles.cardIconContainer}>
                    <Cake
                      size={21}
                      color={colors.textSecondary}
                      variant="Bold"
                    />
                    <Text style={styles.infoLabel}>
                      {t("ProfileScreen.infoAge")}
                    </Text>
                  </View>
                  <View style={styles.cardTextContainer}>
                    <Text style={styles.cardValue}>
                      {age}
                      <Text style={styles.cardLabel}>
                        {" "}
                        {t("ProfileScreen.yearsSuffix")}
                      </Text>
                    </Text>
                  </View>
                </View>
                <View style={styles.cardArrowContainer}>
                  <Feather
                    name="arrow-up-right"
                    size={18}
                    color={colors.textSecondary}
                  />
                </View>
              </TouchableOpacity>

              {/* Altura */}
              <TouchableOpacity
                style={styles.infoCardItem}
                onPress={handleOpenHeightSelector}
                activeOpacity={0.7}
              >
                <View style={styles.cardContent}>
                  <View style={styles.cardIconContainer}>
                    <Ruler
                      size={21}
                      color={colors.textSecondary}
                      variant="Bold"
                      style={{ transform: [{ rotate: "90deg" }] }}
                    />
                    <Text style={styles.infoLabel}>
                      {t("ProfileScreen.infoHeight")}
                    </Text>
                  </View>
                  <View style={styles.cardTextContainer}>
                    <Text style={styles.cardValue}>
                      {measurementSystem === "imperial"
                        ? formatHeightImperial(height)
                        : `${Math.round(parseFloat(height))}`}
                      <Text style={styles.cardLabel}>
                        {measurementSystem === "imperial" ? "" : " cm"}
                      </Text>
                    </Text>
                  </View>
                </View>
                <View style={styles.cardArrowContainer}>
                  <Feather
                    name="arrow-up-right"
                    size={18}
                    color={colors.textSecondary}
                  />
                </View>
              </TouchableOpacity>

              {/* Peso */}
              <TouchableOpacity
                style={styles.infoCardItem}
                onPress={handleOpenWeightSelector}
                activeOpacity={0.7}
              >
                <View style={styles.cardContent}>
                  <View style={styles.cardIconContainer}>
                    <WeightMeter
                      size={21}
                      color={colors.textSecondary}
                      variant="Bold"
                    />
                    <Text style={styles.infoLabel}>
                      {t("ProfileScreen.infoWeight")}
                    </Text>
                  </View>
                  <View style={styles.cardTextContainer}>
                    <Text style={styles.cardValue}>
                      {measurementSystem === "imperial"
                        ? `${Math.round(parseFloat(weight) * 2.20462)}`
                        : `${Math.round(parseFloat(weight))}`}
                      <Text style={styles.cardLabel}>
                        {measurementSystem === "imperial" ? " lbs" : " Kg"}
                      </Text>
                    </Text>
                  </View>
                </View>
                <View style={styles.cardArrowContainer}>
                  <Feather
                    name="arrow-up-right"
                    size={18}
                    color={colors.textSecondary}
                  />
                </View>
              </TouchableOpacity>

              {/* Meta */}
              <TouchableOpacity
                style={styles.infoCardItem}
                onPress={handleOpenTargetWeightSelector}
                activeOpacity={0.7}
              >
                <View style={styles.cardContent}>
                  <View style={styles.cardIconContainer}>
                    <FontAwesome6
                      name="bullseye"
                      size={18}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.infoLabel}>
                      {t("ProfileScreen.infoTargetWeight")}
                    </Text>
                  </View>
                  <View style={styles.cardTextContainer}>
                    <Text style={styles.cardValue}>
                      {measurementSystem === "imperial"
                        ? `${Math.round(parseFloat(targetWeight) * 2.20462)}`
                        : `${Math.round(parseFloat(targetWeight))}`}
                      <Text style={styles.cardLabel}>
                        {measurementSystem === "imperial" ? " lbs" : " Kg"}
                      </Text>
                    </Text>
                  </View>
                </View>
                <View style={styles.cardArrowContainer}>
                  <Feather
                    name="arrow-up-right"
                    size={18}
                    color={colors.textSecondary}
                  />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {currentWeightKg > 0 && (
            <WeightProgressCard
              entries={weightHistory}
              currentWeightKg={currentWeightKg}
              targetWeightKg={targetWeightKg}
              measurementSystem={measurementSystem}
              onPress={handleWeightTrackingPress}
            />
          )}

          <BMIVisualSection
            bmi={imc}
            category={imcInfo.category}
            categoryColor={imcInfo.color}
          />
        </View>
      </ScrollView>

      <AgeSelector
        ref={ageSelectorRef}
        initialValue={age}
        min={14}
        max={90}
        onUpdate={updateAge}
        onClose={handleModalClose}
      />

      <HeightSelector
        ref={heightSelectorRef}
        initialValue={height}
        min={140}
        max={220}
        onUpdate={updateHeight}
        onClose={handleModalClose}
      />

      <HeightSelectorImperial
        ref={heightSelectorImperialRef}
        initialValue={height}
        minFeet={4}
        maxFeet={7}
        onUpdate={updateHeight}
        onClose={handleModalClose}
      />

      <WeightSelector
        ref={weightSelectorMetricRef}
        initialValue={weight}
        min={30}
        max={150}
        onUpdate={updateWeight}
        onClose={handleModalClose}
      />

      <WeightSelectorImperial
        ref={weightSelectorImperialRef}
        initialValue={weight}
        min={66}
        max={286}
        onUpdate={updateWeight}
        onClose={handleModalClose}
      />

      <CustomWeightObjective
        ref={weightObjectiveMetricRef}
        initialValue={targetWeight}
        min={30}
        max={150}
        onUpdate={updateTargetWeight}
        onClose={handleModalClose}
      />

      <CustomWeightObjectiveImperial
        ref={weightObjectiveImperialRef}
        initialValue={targetWeight}
        min={110}
        max={286}
        onUpdate={updateTargetWeight}
        onClose={handleModalClose}
      />

      <SettingsModal
        ref={settingsModalRef}
        onClose={handleModalClose}
        onSave={() => void handleBackupImported()}
      />
    </Animated.View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    animatedContainer: {
      flex: 1,
      backgroundColor: c.background,
    },
    topGradient: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      elevation: 10,
    },
    scrollContainer: {
      flex: 1,
    },
    container: {
      flex: 1,
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      padding: responsiveSize(16, 16, 24),
      backgroundColor: c.background,
    },
    titleContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 5,
      marginTop: responsiveSize(30, 40, 40),
    },
    logoShadow: {
      marginBottom: responsiveSize(3, 4, 5),
      width: responsiveSize(40, 45, 50),
      height: responsiveSize(40, 45, 50),
      borderRadius: 24,
    },
    logoImage: {
      width: "100%",
      height: "100%",
    },
    userImage: {
      width: responsiveSize(40, 40, 40),
      height: responsiveSize(20, 20, 20),
    },
    titleText: {
      fontSize: responsiveSize(24, 28, 28),
      fontFamily: "Poppins-Bold",
      letterSpacing: -1,
      color: c.textPrimary,
    },
    settingButton: {
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      shadowColor: c.shadow,
      elevation: 20,
    },
    stackContainer: {
      width: "100%",
      alignItems: "center",
      marginBottom: responsiveSize(30, 30, 35),
    },
    greenCard: {
      position: "absolute",
      backgroundColor: "#2590fa",
      borderRadius: 20,
      borderBottomRightRadius: 30,
      borderBottomLeftRadius: 30,
      width: "100%",
      height: responsiveSize(220, 250, 280),
      zIndex: 1,
      overflow: "hidden",
    },
    blackCard: {
      position: "relative",
      backgroundColor: c.surface,
      borderRadius: 18,
      padding: responsiveSize(16, 20, 24),
      width: "100%",
      zIndex: 3,
      height: responsiveSize(180, 210, 240),
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: responsiveSize(14, 14, 14),
    },
    occupationContainer: {
      flex: 1,
    },
    occupation: {
      color: c.textSecondary,
      fontSize: responsiveSize(14, 16, 18),
    },
    inputOccupation: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 16, 18),
      borderBottomWidth: 0.4,
      borderBottomColor: c.textSecondary,
      paddingBottom: 2,
      width: "100%",
      marginRight: 10,
    },
    profileContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 20, 24),
    },
    profileInfo: {
      marginLeft: responsiveSize(12, 15, 18),
      flex: 1,
    },
    name: {
      color: c.textPrimary,
      fontSize: responsiveSize(20, 24, 28),
      fontFamily: "Manrope-Bold",
      marginBottom: 5,
    },
    statusContainer: {
      flexDirection: "row",
      alignItems: "center",
    },
    statusDot: {
      width: responsiveSize(6, 8, 10),
      height: responsiveSize(6, 8, 10),
      borderRadius: responsiveSize(3, 4, 5),
      backgroundColor: c.success,
      marginRight: responsiveSize(6, 8, 10),
    },
    statusText: {
      color: c.textSecondary,
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Regular",
    },
    buttonContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: responsiveSize(8, 10, 12),
    },
    actionButton: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 15,
      paddingVertical: responsiveSize(10, 12, 14),
      paddingHorizontal: responsiveSize(16, 20, 24),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      flex: 1,
    },
    actionButtonText: {
      color: c.textSecondary,
      marginLeft: responsiveSize(6, 8, 10),
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Regular",
    },
    creativeStatus: {
      position: "absolute",
      bottom: responsiveSize(8, 10, 12),
      width: "100%",
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
    },
    creativeText: {
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    flashIcon: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
    },
    modeTextTouchable: {
      paddingTop: 5,
      marginBottom: responsiveSize(4, 0, 0),
      alignItems: "center",
      width: "100%",
    },
    infoCardsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: responsiveSize(8, 12, 12),
      marginTop: responsiveSize(16, 20, 24),
      marginBottom: responsiveSize(8, 10, 12),
    },
    infoCardItem: {
      width: isSmallScreen ? "100%" : "48.3%",
      height: responsiveSize(100, 120, 140),
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      justifyContent: "space-between",
    },
    cardContent: {
      flex: 1,
      justifyContent: "center",
      alignItems: "flex-start",
    },
    cardIconContainer: {
      flexDirection: "row",
      marginBottom: responsiveSize(6, 8, 10),
      justifyContent: "center",
      alignItems: "center",
    },
    cardTextContainer: {
      alignItems: "center",
      marginTop: responsiveSize(18, 22, 26),
    },
    cardValue: {
      color: c.textPrimary,
      fontSize: responsiveSize(24, 28, 32),
      fontFamily: "Manrope-Bold",
      marginBottom: 2,
    },
    cardLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-Medium",
    },
    cardArrowContainer: {
      position: "absolute",
      bottom: responsiveSize(10, 12, 14),
      right: responsiveSize(10, 12, 14),
      width: responsiveSize(30, 34, 38),
      height: responsiveSize(30, 34, 38),
      borderRadius: 50,
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    infoLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(14, 16, 18),
      paddingHorizontal: 6,
      fontFamily: "Manrope-Medium",
    },
  });
