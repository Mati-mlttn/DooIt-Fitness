import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  BackHandler,
  Dimensions,
} from "react-native";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  useCallback,
  forwardRef,
  useImperativeHandle,
  useRef as useRefHook,
} from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Danger, Trash } from "iconsax-react-native";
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

interface CardInfoProps {
  onClose: () => void;
  routineName?: string;
  onDelete: () => void;
}

export type CardInfoRef = {
  present: () => void;
  dismiss: () => void;
};

const CardInfo = forwardRef<CardInfoRef, CardInfoProps>(
  ({ onClose, routineName = "Rutina", onDelete }, ref) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const isVisibleRef = useRefHook(false);

    // Expose present and dismiss through the ref.
    useImperativeHandle(ref, () => ({
      present: () => {
        bottomSheetModalRef.current?.present();
        isVisibleRef.current = true;
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
        isVisibleRef.current = false;
      },
    }));

    // Handle the Android back button.
    useFocusEffect(
      useCallback(() => {
        const backHandler = BackHandler.addEventListener(
          "hardwareBackPress",
          () => {
            if (isVisibleRef.current) {
              bottomSheetModalRef.current?.dismiss();
              isVisibleRef.current = false;
              return true;
            }
            return false;
          },
        );

        return () => backHandler.remove();
      }, [isVisibleRef]),
    );

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
          isVisibleRef.current = false;
        }
      },
      [onClose, isVisibleRef],
    );

    const handleDelete = () => {
      bottomSheetModalRef.current?.dismiss();
      isVisibleRef.current = false;
      onDelete();
    };

    const handleClose = () => {
      bottomSheetModalRef.current?.dismiss();
      isVisibleRef.current = false;
    };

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
          nestedScrollEnabled={true}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerContainer}>
            <View style={styles.headerSpacer} />

            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {t("InfoModal.deleteConfirmTitle")}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {routineName}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={handleClose}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t("InfoModal.buttons.cancel")}
            >
              <Ionicons
                name="close"
                size={responsiveSize(18, 20, 22)}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.warningSummary}>
            <View style={styles.warningIconContainer}>
              <Danger
                size={responsiveSize(22, 24, 26)}
                color="#E74C3C"
                variant="Bold"
              />
            </View>
            <View style={styles.warningTextContainer}>
              <Text style={styles.warningDescription}>
                {t("InfoModal.deleteConfirmMessage")}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("InfoModal.details")}</Text>

            <View style={styles.detailsGroup}>
              <View style={styles.detailRow}>
                <View style={styles.destructiveIconContainer}>
                  <Ionicons
                    name="notifications-off-outline"
                    color="#E74C3C"
                    size={responsiveSize(18, 19, 20)}
                  />
                </View>
                <Text style={styles.detailText}>
                  {t("InfoModal.deleteWarning")}
                </Text>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.detailRow}>
                <View style={styles.neutralIconContainer}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    color={colors.textSecondary}
                    size={responsiveSize(18, 19, 20)}
                  />
                </View>
                <Text style={styles.detailText}>
                  {t("InfoModal.deleteWarning2")}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.buttonsContainer}>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
              activeOpacity={0.8}
            >
              <Trash
                color="#ffffff"
                variant="Bold"
                size={responsiveSize(17, 18, 19)}
              />
              <Text style={styles.deleteButtonText}>
                {t("InfoModal.buttons.delete")}
              </Text>
            </TouchableOpacity>

            {/*
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleClose}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>
                {t("InfoModal.buttons.cancel")}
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
      paddingHorizontal: 8,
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
      marginTop: 2,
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
      elevation: 10,
    },
    warningSummary: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: responsiveSize(12, 14, 16),
    },
    warningIconContainer: {
      width: responsiveSize(42, 46, 50),
      height: responsiveSize(42, 46, 50),
      borderRadius: responsiveSize(13, 14, 15),
      backgroundColor: "rgba(231, 76, 60, 0.12)",
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(11, 13, 15),
    },
    warningTextContainer: {
      flex: 1,
    },
    warningDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(17, 19, 21),
    },
    section: {
      marginTop: responsiveSize(18, 22, 26),
    },
    sectionTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(13, 14, 15),
      fontFamily: "Manrope-SemiBold",
      marginLeft: 4,
      marginBottom: responsiveSize(8, 10, 12),
      letterSpacing: 0.2,
    },
    detailsGroup: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    detailRow: {
      minHeight: responsiveSize(62, 68, 74),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(10, 12, 14),
    },
    destructiveIconContainer: {
      width: responsiveSize(34, 38, 40),
      height: responsiveSize(34, 38, 40),
      borderRadius: 12,
      backgroundColor: "rgba(231, 76, 60, 0.12)",
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    neutralIconContainer: {
      width: responsiveSize(34, 38, 40),
      height: responsiveSize(34, 38, 40),
      borderRadius: 12,
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    detailText: {
      flex: 1,
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(17, 19, 21),
    },
    settingDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.border,
      marginLeft: responsiveSize(56, 64, 70),
    },
    buttonsContainer: {
      marginTop: responsiveSize(18, 22, 26),
      gap: responsiveSize(8, 10, 12),
    },
    deleteButton: {
      minHeight: responsiveSize(48, 52, 56),
      flexDirection: "row",
      justifyContent: "center",
      backgroundColor: "#E74C3C",
      borderRadius: 30,
      alignItems: "center",
      gap: 8,
    },
    deleteButtonText: {
      color: "#fff",
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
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

export default CardInfo;
