import React from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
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

type MeasurementSelectorLayoutProps = {
  modalRef: React.RefObject<BottomSheetModal | null>;
  topInset: number;
  bottomInset: number;
  onSheetChange: (index: number) => void;
  title: string;
  subtitle: string;
  selectorContent: React.ReactNode;
  rangeLabel: string;
  rangeValue: string;
  updateLabel: string;
  cancelLabel: string;
  onUpdate: () => void;
  onCancel: () => void;
};

export default function MeasurementSelectorLayout({
  modalRef,
  topInset,
  bottomInset,
  onSheetChange,
  title,
  subtitle,
  selectorContent,
  rangeLabel,
  rangeValue,
  updateLabel,
  cancelLabel,
  onUpdate,
  onCancel,
}: MeasurementSelectorLayoutProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <BottomSheetModal
      ref={modalRef}
      index={0}
      topInset={topInset}
      handleComponent={null}
      enablePanDownToClose
      onChange={onSheetChange}
      backdropComponent={(props) => (
        <BottomSheetBackdrop
          {...props}
          disappearsOnIndex={-1}
          appearsOnIndex={0}
          opacity={0.6}
        />
      )}
      backgroundStyle={styles.sheetBackground}
    >
      <BottomSheetScrollView
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingBottom: responsiveSize(16, 18, 20) + bottomInset,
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
              {title}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerActionButton}
            onPress={onCancel}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.selectorCard}>
            {selectorContent}

            <View style={styles.settingDivider} />

            <View style={styles.rangeRow}>
              <View style={styles.rangeIconContainer}>
                <Ionicons
                  name="information-circle-outline"
                  size={responsiveSize(18, 20, 21)}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.rangeLabel}>{rangeLabel}</Text>
              <Text style={styles.rangeValue}>{rangeValue}</Text>
            </View>
          </View>
        </View>

        <View style={styles.buttonsContainer}>
          <TouchableOpacity
            style={styles.updateButton}
            onPress={onUpdate}
            activeOpacity={0.8}
          >
            <Text style={styles.updateButtonText}>{updateLabel}</Text>
          </TouchableOpacity>
          {/*
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancel}
            activeOpacity={0.75}
          >
            <Text style={styles.cancelButtonText}>{cancelLabel}</Text>
          </TouchableOpacity>
          */}
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    sheetBackground: {
      backgroundColor: c.background,
      borderTopWidth: 0.3,
      borderTopColor: c.border,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
    handleIndicator: {
      backgroundColor: c.borderStrong,
      marginVertical: 5,
    },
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
    compactSelectorRow: {
      minHeight: responsiveSize(84, 92, 100),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: responsiveSize(14, 20, 26),
      paddingVertical: responsiveSize(12, 14, 16),
    },
    innerDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.borderStrong,
      marginHorizontal: responsiveSize(12, 14, 16),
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
    valueDisplay: {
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
    compactDisplayValue: {
      fontSize: responsiveSize(36, 42, 46),
      fontFamily: "Manrope-Bold",
      color: c.textPrimary,
      includeFontPadding: false,
    },
    unitSymbol: {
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
      backgroundColor: c.surface,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    cancelButtonText: {
      color: c.textSecondary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    hiddenDigit: {
      opacity: 0,
    },
  });

export { makeStyles as makeMeasurementSelectorStyles };
