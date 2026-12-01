import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Additem, Edit, Setting4 } from "iconsax-react-native";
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

interface RoutineHelpProps {
  onClose: () => void;
  onCreateRoutine: () => void;
}

export type RoutineHelpRef = {
  present: () => void;
  dismiss: () => void;
};

const RoutineHelp = forwardRef<RoutineHelpRef, RoutineHelpProps>(
  ({ onClose, onCreateRoutine }, ref) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
        }
      },
      [onClose],
    );

    const handleClose = useCallback(() => {
      bottomSheetModalRef.current?.dismiss();
    }, []);

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      present: () => {
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    const iconSize = responsiveSize(26, 28, 30);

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
            { paddingBottom: responsiveSize(16, 18, 20) + insets.bottom },
          ]}
          nestedScrollEnabled={true}
        >
          <View style={styles.headerContainer}>
            <View style={styles.headerTextContainer}>
              <Text style={styles.eyebrow}>{t("RoutineHelp.eyebrow")}</Text>
              <Text style={styles.headerTitle}>{t("RoutineHelp.title")}</Text>
              <Text style={styles.headerSubtitle}>
                {t("RoutineHelp.tipsTitle")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={handleClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.progressContainer}>
            <View style={styles.progressStep}>
              <View style={styles.progressNumber}>
                <Text style={styles.progressNumberText}>1</Text>
              </View>
              <Text style={styles.progressLabel}>
                {t("RoutineHelp.progress.name")}
              </Text>
            </View>
            <View style={styles.progressLine} />
            <View style={styles.progressStep}>
              <View style={styles.progressNumber}>
                <Text style={styles.progressNumberText}>2</Text>
              </View>
              <Text style={styles.progressLabel}>
                {t("RoutineHelp.progress.exercises")}
              </Text>
            </View>
            <View style={styles.progressLine} />
            <View style={styles.progressStep}>
              <View style={styles.progressNumber}>
                <Text style={styles.progressNumberText}>3</Text>
              </View>
              <Text style={styles.progressLabel}>
                {t("RoutineHelp.progress.customize")}
              </Text>
            </View>
          </View>

          <View style={styles.infoSection}>
            <View style={styles.infoCard}>
              <View style={styles.iconContainer}>
                <Edit
                  size={iconSize}
                  color={colors.textPrimary}
                  variant="Bold"
                />
              </View>
              <View style={styles.infoCardContent}>
                <Text style={styles.stepLabel}>
                  {t("RoutineHelp.step", { number: "01" })}
                </Text>
                <Text style={styles.infoCardTitle}>
                  {t("RoutineHelp.cards.name.title")}
                </Text>
                <Text style={styles.infoCardDescription}>
                  {t("RoutineHelp.cards.name.description")}
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.iconContainer}>
                <Additem
                  size={iconSize}
                  color={colors.textPrimary}
                  variant="Bold"
                />
              </View>
              <View style={styles.infoCardContent}>
                <Text style={styles.stepLabel}>
                  {t("RoutineHelp.step", { number: "02" })}
                </Text>
                <Text style={styles.infoCardTitle}>
                  {t("RoutineHelp.cards.addExercises.title")}
                </Text>
                <Text style={styles.infoCardDescription}>
                  {t("RoutineHelp.cards.addExercises.description")}
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.iconContainer}>
                <Setting4
                  size={iconSize}
                  color={colors.textPrimary}
                  variant="Bold"
                />
              </View>
              <View style={styles.infoCardContent}>
                <Text style={styles.stepLabel}>
                  {t("RoutineHelp.step", { number: "03" })}
                </Text>
                <Text style={styles.infoCardTitle}>
                  {t("RoutineHelp.cards.customize.title")}
                </Text>
                <Text style={styles.infoCardDescription}>
                  {t("RoutineHelp.cards.customize.description")}
                </Text>
              </View>
            </View>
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
      marginBottom: responsiveSize(18, 22, 22),
    },
    headerTextContainer: {
      flex: 1,
      paddingRight: responsiveSize(10, 12, 14),
    },
    eyebrow: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 11),
      fontFamily: "Manrope-Bold",
      letterSpacing: 1.4,
      marginBottom: responsiveSize(5, 7, 7),
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(21, 23, 25),
      fontFamily: "Manrope-SemiBold",
      letterSpacing: -0.5,
      marginBottom: responsiveSize(5, 7, 7),
    },
    headerSubtitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(17, 19, 20),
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
    progressContainer: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: responsiveSize(18, 22, 22),
      paddingHorizontal: 4,
    },
    progressStep: {
      width: responsiveSize(62, 68, 72),
      alignItems: "center",
    },
    progressNumber: {
      width: responsiveSize(26, 28, 30),
      height: responsiveSize(26, 28, 30),
      borderRadius: responsiveSize(13, 14, 15),
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: responsiveSize(5, 7, 7),
    },
    progressNumberText: {
      color: c.textPrimary,
      fontSize: responsiveSize(11, 12, 12),
      fontFamily: "Manrope-Bold",
    },
    progressLabel: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 11),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    progressLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.borderStrong,
      marginTop: responsiveSize(13, 14, 15),
      marginHorizontal: responsiveSize(-7, -8, -9),
    },
    infoSection: {
      marginBottom: responsiveSize(12, 14, 14),
    },
    infoCard: {
      backgroundColor: c.surface,
      borderRadius: 15,
      padding: responsiveSize(12, 14, 14),
      marginBottom: responsiveSize(10, 12, 12),
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    iconContainer: {
      width: responsiveSize(32, 36, 38),
      justifyContent: "center",
      alignItems: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    infoCardContent: {
      flex: 1,
    },
    stepLabel: {
      color: c.textTertiary,
      fontSize: responsiveSize(9, 10, 10),
      fontFamily: "Manrope-Bold",
      letterSpacing: 1.1,
      marginBottom: 4,
    },
    infoCardTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
      marginBottom: 4,
    },
    infoCardDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(17, 19, 20),
    },
  });

export default RoutineHelp;
