import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, { useCallback, forwardRef, useImperativeHandle } from "react";
import { useTranslation } from "react-i18next";
import { Medal } from "@/types/medals";
import { Gyroscope } from "expo-sensors";
import ReanimatedAnimated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Calendar2 } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import { logger } from "@/utils/logger";

const { width } = Dimensions.get("window");
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

interface MedalBottomSheetProps {
  onClose: () => void;
  selectedMedal: Medal | null;
}

export type MedalBottomSheetRef = {
  present: () => void;
  dismiss: () => void;
};

const MedalBottomSheet = forwardRef<MedalBottomSheetRef, MedalBottomSheetProps>(
  ({ onClose, selectedMedal }, ref) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    // Values for the medal's 3D effect
    const rotateX = useSharedValue(0);
    const rotateY = useSharedValue(0);

    // Values for the animated sparkles
    const sparkle1X = useSharedValue(0);
    const sparkle1Y = useSharedValue(0);
    const sparkle2X = useSharedValue(0);
    const sparkle2Y = useSharedValue(0);
    const sparkle3X = useSharedValue(0);
    const sparkle3Y = useSharedValue(0);

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
          stopGyroscope();
        } else if (index === 0 && selectedMedal) {
          // Reset rotation when the bottom sheet opens
          rotateX.value = 0;
          rotateY.value = 0;
          // Start the gyroscope sensor
          startGyroscope();
        }
      },
      // Gyroscope helpers and shared values are stable for this component.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [onClose, selectedMedal],
    );

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      present: () => {
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    const formatUnlockDate = (dateString?: string) => {
      if (!dateString) return "";

      try {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat("es-ES", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(date);
      } catch (error) {
        logger.error("Error formatting date:", error);
        return dateString;
      }
    };

    const startGyroscope = async () => {
      const { status } = await Gyroscope.requestPermissionsAsync();
      if (status !== "granted") {
        logger.log("Gyroscope permission not granted");
        return;
      }

      const isAvailable = await Gyroscope.isAvailableAsync();
      if (!isAvailable) {
        logger.log("Gyroscope not available");
        return;
      }

      Gyroscope.setUpdateInterval(16); // ~60fps
      Gyroscope.addListener((gyroscopeData) => {
        const { x, y } = gyroscopeData;
        const newRotateX = Math.max(-45, Math.min(45, rotateX.value - x * 8)); // Movimiento vertical del dispositivo -> rotación X
        const newRotateY = Math.max(-45, Math.min(45, rotateY.value - y * 8)); // Movimiento horizontal del dispositivo -> rotación Y

        rotateX.value = withSpring(newRotateX, {
          damping: 12,
          stiffness: 100,
        });
        rotateY.value = withSpring(newRotateY, {
          damping: 12,
          stiffness: 100,
        });

        // Animate the sparkles with different motions
        sparkle1X.value = withSpring(x * 15, { damping: 20, stiffness: 90 });
        sparkle1Y.value = withSpring(y * 15, { damping: 20, stiffness: 90 });
        sparkle2X.value = withSpring(-x * 20, { damping: 25, stiffness: 80 });
        sparkle2Y.value = withSpring(-y * 20, { damping: 25, stiffness: 80 });
        sparkle3X.value = withSpring(y * 10, { damping: 15, stiffness: 100 });
        sparkle3Y.value = withSpring(-x * 10, { damping: 15, stiffness: 100 });
      });
    };

    const stopGyroscope = () => {
      Gyroscope.removeAllListeners();
      // Return to the neutral position
      rotateX.value = withSpring(0);
      rotateY.value = withSpring(0);
      // Reset the sparkles
      sparkle1X.value = withSpring(0);
      sparkle1Y.value = withSpring(0);
      sparkle2X.value = withSpring(0);
      sparkle2Y.value = withSpring(0);
      sparkle3X.value = withSpring(0);
      sparkle3Y.value = withSpring(0);
    };

    const getSparkleColor = () => {
      if (!selectedMedal) return "#2d2d2d"; // color por defecto
      switch (selectedMedal.tier) {
        case "gold":
          return "#d80176";
        case "silver":
          return "#c39955";
        case "bronze":
          return "#2d2d2d";
        default:
          return "#2d2d2d";
      }
    };

    // Animated style for the 3D card
    const animatedCardStyle = useAnimatedStyle(() => ({
      transform: [
        { perspective: 800 },
        { rotateX: `${rotateX.value}deg` },
        { rotateY: `${rotateY.value}deg` },
      ],
    }));

    const sparkle1Style = useAnimatedStyle(() => {
      const isGoldOrSilver =
        selectedMedal &&
        (selectedMedal.tier === "gold" || selectedMedal.tier === "silver");
      const baseLeft = isGoldOrSilver ? 20 : 30;
      const baseTop = isGoldOrSilver ? 40 : 60;

      return {
        position: "absolute",
        left: baseLeft + rotateY.value * 0.5,
        top: baseTop + rotateX.value * 0.5,
        opacity: 0.6 + Math.abs(rotateX.value + rotateY.value) / 100,
      };
    });

    const sparkle2Style = useAnimatedStyle(() => {
      const isGoldOrSilver =
        selectedMedal &&
        (selectedMedal.tier === "gold" || selectedMedal.tier === "silver");
      const baseRight = isGoldOrSilver ? 20 : 40;
      const baseTop = isGoldOrSilver ? 160 : 180;

      return {
        position: "absolute",
        right: baseRight + rotateY.value * 0.8,
        top: baseTop + rotateX.value * 0.8,
        opacity: 0.6 + Math.abs(rotateX.value + rotateY.value) / 100,
      };
    });

    const sparkle3Style = useAnimatedStyle(() => {
      const isGoldOrSilver =
        selectedMedal &&
        (selectedMedal.tier === "gold" || selectedMedal.tier === "silver");
      const baseRight = isGoldOrSilver ? 10 : 20;
      const baseTop = isGoldOrSilver ? 60 : 80;

      return {
        position: "absolute",
        right: baseRight + rotateY.value * 0.3,
        top: baseTop + rotateX.value * 0.3,
        opacity: 0.6 + Math.abs(rotateX.value + rotateY.value) / 100,
      };
    });

    const sparkle4Style = useAnimatedStyle(() => {
      const isGoldOrSilver =
        selectedMedal &&
        (selectedMedal.tier === "gold" || selectedMedal.tier === "silver");
      const baseLeft = isGoldOrSilver ? 60 : 80;
      const baseTop = isGoldOrSilver ? 240 : 260;

      return {
        left: baseLeft + rotateY.value * 0.6,
        top: baseTop + rotateX.value * 0.6,
        opacity: 0.5 + Math.abs(rotateX.value + rotateY.value) / 120,
      };
    });

    const sparkle5Style = useAnimatedStyle(() => {
      const isGoldOrSilver =
        selectedMedal &&
        (selectedMedal.tier === "gold" || selectedMedal.tier === "silver");
      const baseLeft = isGoldOrSilver ? 40 : 60;
      const baseBottom = isGoldOrSilver ? 20 : 40;

      return {
        position: "absolute",
        left: baseLeft + rotateY.value * 0.6,
        bottom: baseBottom + rotateX.value * 0.6,
        opacity: 0.6 + Math.abs(rotateX.value + rotateY.value) / 100,
      };
    });

    // Remove gyroscope listeners on unmount
    React.useEffect(() => {
      return () => {
        Gyroscope.removeAllListeners();
      };
    }, []);

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        handleComponent={null}
        enablePanDownToClose={true}
        onChange={handleSheetChanges}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.8}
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
            { paddingBottom: 30 + insets.bottom },
          ]}
          nestedScrollEnabled={true}
        >
          <View style={styles.headerContainer}>
            <View style={styles.headerSpacer} />
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => bottomSheetModalRef.current?.dismiss()}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {selectedMedal && (
            <>
              {/* Tarjeta 3D con destellos */}
              <ReanimatedAnimated.View
                style={[styles.medalCard3D, animatedCardStyle]}
              >
                <Image
                  source={selectedMedal.image}
                  style={styles.enlargedMedalImage}
                  resizeMode="contain"
                />

                {/* Destellos animados con formas de diamante redondeadas */}
                <ReanimatedAnimated.View style={sparkle1Style}>
                  <View
                    style={[
                      styles.sparkleShape,
                      { backgroundColor: getSparkleColor() },
                    ]}
                  />
                </ReanimatedAnimated.View>
                <ReanimatedAnimated.View style={sparkle2Style}>
                  <View
                    style={[
                      styles.sparkleShape,
                      { backgroundColor: getSparkleColor() },
                    ]}
                  />
                </ReanimatedAnimated.View>
                <ReanimatedAnimated.View style={sparkle3Style}>
                  <View
                    style={[
                      styles.sparkleShape,
                      { backgroundColor: getSparkleColor() },
                    ]}
                  />
                </ReanimatedAnimated.View>
                <ReanimatedAnimated.View style={sparkle4Style}>
                  <View
                    style={[
                      styles.sparkleShape,
                      { backgroundColor: getSparkleColor() },
                    ]}
                  />
                </ReanimatedAnimated.View>
                <ReanimatedAnimated.View style={sparkle5Style}>
                  <View
                    style={[
                      styles.sparkleShape,
                      { backgroundColor: getSparkleColor() },
                    ]}
                  />
                </ReanimatedAnimated.View>
              </ReanimatedAnimated.View>

              <Text style={styles.enlargedMedalName}>
                {t(selectedMedal.name)}
              </Text>
              <Text style={styles.enlargedMedalDescription}>
                {t(selectedMedal.description)}
              </Text>

              {selectedMedal.unlockedAt && (
                <View style={styles.unlockDateContainer}>
                  <Calendar2
                    color={colors.textSecondary}
                    variant="Bold"
                    size={16}
                    style={styles.calendarIcon}
                  />
                  <Text style={styles.unlockDateText}>
                    {t("MedalModal.unlockedOn")}{" "}
                    {formatUnlockDate(selectedMedal.unlockedAt)}
                  </Text>
                </View>
              )}
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    contentContainer: {
      padding: 16,
      alignItems: "center",
      paddingBottom: 30,
    },
    headerContainer: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 16, 16),
      marginTop: responsiveSize(30, 30, 35),
    },
    headerSpacer: {
      flex: 1,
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
    medalCard3D: {
      width: 280,
      height: 260,
      borderRadius: 25,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      marginBottom: 20,
    },
    sparkleShape: {
      width: 18,
      height: 18,
      borderRadius: 3,
      transform: [{ rotate: "45deg" }],
      shadowColor: "rgba(255, 255, 255, 0.8)",
      shadowOpacity: 1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 0 },
      elevation: 8,
    },
    enlargedMedalImage: {
      width: "85%",
      height: "85%",
      borderRadius: 20,
    },
    enlargedMedalName: {
      color: c.textPrimary,
      fontSize: 24,
      fontFamily: "Manrope-Bold",
      textAlign: "center",
      marginBottom: 10,
    },
    enlargedMedalDescription: {
      color: c.textSecondary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      textAlign: "center",
      lineHeight: 22,
      paddingHorizontal: 20,
      marginBottom: 30,
    },
    unlockDateContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 24,
      backgroundColor: c.surfaceMuted,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    calendarIcon: {
      marginRight: 8,
    },
    unlockDateText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
    },
  });

export default MedalBottomSheet;
