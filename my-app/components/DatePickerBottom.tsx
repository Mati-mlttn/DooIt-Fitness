import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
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
  useState,
  useRef,
  useMemo,
} from "react";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { FontAwesome6, Ionicons } from "@expo/vector-icons";
import { Calendar } from "iconsax-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";

const { width } = Dimensions.get("window");
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

interface DatePickerBottomProps {
  onClose: () => void;
  selectedMonth: number;
  selectedYear: number;
  onConfirm: (month: number, year: number) => void;
  firstWorkoutYear?: number;
}

export type DatePickerBottomRef = {
  present: () => void;
  dismiss: () => void;
};

const PICKER_ITEM_HEIGHT = 50;

interface WheelPickerItemProps {
  index: number;
  label: string;
  scrollOffset: SharedValue<number>;
  onPress: () => void;
}

const WheelPickerItem = React.memo(
  ({ index, label, scrollOffset, onPress }: WheelPickerItemProps) => {
    const styles = useThemedStyles(makeStyles);
    const animatedStyle = useAnimatedStyle(() => {
      const distanceFromCenter =
        index * PICKER_ITEM_HEIGHT - scrollOffset.value;
      const absoluteDistance = Math.abs(distanceFromCenter);

      return {
        opacity: interpolate(
          absoluteDistance,
          [0, PICKER_ITEM_HEIGHT, PICKER_ITEM_HEIGHT * 2],
          [1, 0.48, 0.16],
          Extrapolation.CLAMP,
        ),
        transform: [
          { perspective: 700 },
          {
            translateY: interpolate(
              distanceFromCenter,
              [-PICKER_ITEM_HEIGHT * 2, 0, PICKER_ITEM_HEIGHT * 2],
              [8, 0, -8],
              Extrapolation.CLAMP,
            ),
          },
          {
            scale: interpolate(
              absoluteDistance,
              [0, PICKER_ITEM_HEIGHT, PICKER_ITEM_HEIGHT * 2],
              [1, 0.91, 0.82],
              Extrapolation.CLAMP,
            ),
          },
          {
            rotateX: `${interpolate(
              distanceFromCenter,
              [-PICKER_ITEM_HEIGHT * 2, 0, PICKER_ITEM_HEIGHT * 2],
              [32, 0, -32],
              Extrapolation.CLAMP,
            )}deg`,
          },
        ],
      };
    });

    return (
      <Animated.View style={[styles.pickerItem, animatedStyle]}>
        <TouchableOpacity
          style={styles.pickerItemTouchable}
          onPress={onPress}
          activeOpacity={0.7}
        >
          <Text style={styles.pickerItemText}>{label}</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  },
);

WheelPickerItem.displayName = "WheelPickerItem";

const DatePickerBottom = forwardRef<DatePickerBottomRef, DatePickerBottomProps>(
  (
    { onClose, selectedMonth, selectedYear, onConfirm, firstWorkoutYear },
    ref,
  ) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const arrowDisabledColor = withAlpha(colors.primary, 0.25);

    const currentYear = new Date().getFullYear();
    const minYear = firstWorkoutYear || currentYear;

    const [tempMonth, setTempMonth] = useState(selectedMonth);
    const [tempYear, setTempYear] = useState(selectedYear);

    // ScrollView refs
    const monthScrollRef =
      useRef<React.ElementRef<typeof Animated.ScrollView>>(null);
    const yearScrollRef =
      useRef<React.ElementRef<typeof Animated.ScrollView>>(null);
    const isMonthPositioningRef = useRef(false);
    const isYearPositioningRef = useRef(false);

    const months = useMemo(
      () => [
        t("months.january"),
        t("months.february"),
        t("months.march"),
        t("months.april"),
        t("months.may"),
        t("months.june"),
        t("months.july"),
        t("months.august"),
        t("months.september"),
        t("months.october"),
        t("months.november"),
        t("months.december"),
      ],
      [t],
    );

    const years = useMemo(
      () =>
        Array.from(
          { length: currentYear - minYear + 1 },
          (_, i) => minYear + i,
        ),
      [currentYear, minYear],
    );

    const [currentMonthIndex, setCurrentMonthIndex] = useState(tempMonth - 1);
    const [currentYearIndex, setCurrentYearIndex] = useState(
      years.indexOf(tempYear) >= 0 ? years.indexOf(tempYear) : 0,
    );
    const monthIndexRef = useRef(currentMonthIndex);
    const yearIndexRef = useRef(currentYearIndex);
    const monthScrollOffset = useSharedValue(
      currentMonthIndex * PICKER_ITEM_HEIGHT,
    );
    const yearScrollOffset = useSharedValue(
      currentYearIndex * PICKER_ITEM_HEIGHT,
    );

    const monthScrollHandler = useAnimatedScrollHandler({
      onScroll: (event) => {
        monthScrollOffset.value = event.contentOffset.y;
      },
    });

    const yearScrollHandler = useAnimatedScrollHandler({
      onScroll: (event) => {
        yearScrollOffset.value = event.contentOffset.y;
      },
    });

    // Sync local state when props change
    React.useEffect(() => {
      const monthIndex = Math.max(0, Math.min(11, selectedMonth - 1));
      const yearIndex = Math.max(0, years.indexOf(selectedYear));

      setTempMonth(selectedMonth);
      setTempYear(selectedYear);
      setCurrentMonthIndex(monthIndex);
      setCurrentYearIndex(yearIndex);
      monthIndexRef.current = monthIndex;
      yearIndexRef.current = yearIndex;
      monthScrollOffset.value = monthIndex * PICKER_ITEM_HEIGHT;
      yearScrollOffset.value = yearIndex * PICKER_ITEM_HEIGHT;
    }, [
      selectedMonth,
      selectedYear,
      years,
      monthScrollOffset,
      yearScrollOffset,
    ]);

    const positionMonthPicker = useCallback(
      (index: number) => {
        monthScrollOffset.value = index * PICKER_ITEM_HEIGHT;
        monthScrollRef.current?.scrollTo({
          y: index * PICKER_ITEM_HEIGHT,
          animated: false,
        });

        setTimeout(() => {
          isMonthPositioningRef.current = false;
        }, 80);
      },
      [monthScrollOffset],
    );

    const positionYearPicker = useCallback(
      (index: number) => {
        yearScrollOffset.value = index * PICKER_ITEM_HEIGHT;
        yearScrollRef.current?.scrollTo({
          y: index * PICKER_ITEM_HEIGHT,
          animated: false,
        });

        setTimeout(() => {
          isYearPositioningRef.current = false;
        }, 80);
      },
      [yearScrollOffset],
    );

    const positionPickers = useCallback(() => {
      isMonthPositioningRef.current = true;
      isYearPositioningRef.current = true;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          positionMonthPicker(monthIndexRef.current);
          positionYearPicker(yearIndexRef.current);
        });
      });
    }, [positionMonthPicker, positionYearPicker]);

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
        } else if (index === 0) {
          positionPickers();
        }
      },
      [onClose, positionPickers],
    );

    const selectMonthIndex = useCallback(
      (index: number) => {
        const nextIndex = Math.max(0, Math.min(months.length - 1, index));
        isMonthPositioningRef.current = false;
        monthIndexRef.current = nextIndex;
        setCurrentMonthIndex(nextIndex);
        setTempMonth(nextIndex + 1);
        monthScrollRef.current?.scrollTo({
          y: nextIndex * PICKER_ITEM_HEIGHT,
          animated: true,
        });
      },
      [months.length],
    );

    const selectYearIndex = useCallback(
      (index: number) => {
        const nextIndex = Math.max(0, Math.min(years.length - 1, index));
        isYearPositioningRef.current = false;
        yearIndexRef.current = nextIndex;
        setCurrentYearIndex(nextIndex);
        setTempYear(years[nextIndex]);
        yearScrollRef.current?.scrollTo({
          y: nextIndex * PICKER_ITEM_HEIGHT,
          animated: true,
        });
      },
      [years],
    );

    const updateMonthFromOffset = useCallback(
      (offsetY: number) => {
        if (isMonthPositioningRef.current) return;

        const index = Math.max(
          0,
          Math.min(months.length - 1, Math.round(offsetY / PICKER_ITEM_HEIGHT)),
        );
        if (index !== monthIndexRef.current) {
          monthIndexRef.current = index;
          setCurrentMonthIndex(index);
          setTempMonth(index + 1);
        }
      },
      [months.length],
    );

    const updateYearFromOffset = useCallback(
      (offsetY: number) => {
        if (isYearPositioningRef.current) return;

        const index = Math.max(
          0,
          Math.min(years.length - 1, Math.round(offsetY / PICKER_ITEM_HEIGHT)),
        );
        if (index !== yearIndexRef.current) {
          yearIndexRef.current = index;
          setCurrentYearIndex(index);
          setTempYear(years[index]);
        }
      },
      [years],
    );

    // Refs advance immediately, so the arrows can be pressed quickly without
    // waiting for the next React render.
    const handleMonthDecrease = () =>
      selectMonthIndex(monthIndexRef.current - 1);
    const handleMonthIncrease = () =>
      selectMonthIndex(monthIndexRef.current + 1);
    const handleYearDecrease = () => selectYearIndex(yearIndexRef.current - 1);
    const handleYearIncrease = () => selectYearIndex(yearIndexRef.current + 1);

    const handleConfirm = () => {
      onConfirm(tempMonth, tempYear);
      bottomSheetModalRef.current?.dismiss();
    };

    const handleCancel = () => {
      // Restaurar la fecha original al cancelar
      setTempMonth(selectedMonth);
      setTempYear(selectedYear);
      onClose();
      bottomSheetModalRef.current?.dismiss();
    };

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      present: () => {
        const monthIndex = Math.max(0, Math.min(11, selectedMonth - 1));
        const yearIndex = Math.max(0, years.indexOf(selectedYear));

        monthIndexRef.current = monthIndex;
        yearIndexRef.current = yearIndex;
        isMonthPositioningRef.current = true;
        isYearPositioningRef.current = true;
        setCurrentMonthIndex(monthIndex);
        setCurrentYearIndex(yearIndex);
        setTempMonth(monthIndex + 1);
        setTempYear(years[yearIndex]);
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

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
        backgroundStyle={styles.sheetBackground}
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
              <Text style={styles.headerTitle}>
                {t("DatePickerBottom.title")}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t("DatePickerBottom.subtitle")}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={handleCancel}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t("ResumeDetail.cancel")}
            >
              <Ionicons
                name="close"
                size={responsiveSize(18, 20, 22)}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.section}>
            <View style={styles.datePickerContainer}>
              <View style={styles.pickerLabelsRow}>
                <Text style={styles.pickerLabel}>
                  {t("ResumeDetail.month")}
                </Text>
                <Text style={styles.pickerLabel}>{t("ResumeDetail.year")}</Text>
              </View>

              <View style={styles.pickersRow}>
                {/* Month Picker */}
                <View style={styles.pickerColumn}>
                  {/* Botón flecha arriba */}
                  <TouchableOpacity
                    style={styles.externalArrowButton}
                    onPress={handleMonthDecrease}
                    disabled={currentMonthIndex <= 0}
                  >
                    <FontAwesome6
                      name="chevron-up"
                      size={16}
                      color={
                        currentMonthIndex <= 0
                          ? arrowDisabledColor
                          : colors.primary
                      }
                    />
                  </TouchableOpacity>

                  <View style={styles.pickerWrapper}>
                    <View
                      pointerEvents="none"
                      style={styles.centerSelectionIndicator}
                    />
                    <LinearGradient
                      colors={[colors.surface, colors.surfaceFade]}
                      style={styles.gradientTop}
                      pointerEvents="none"
                    />

                    <Animated.ScrollView
                      ref={monthScrollRef}
                      style={styles.picker}
                      contentContainerStyle={styles.pickerContent}
                      showsVerticalScrollIndicator={false}
                      snapToInterval={PICKER_ITEM_HEIGHT}
                      decelerationRate="fast"
                      scrollEventThrottle={16}
                      nestedScrollEnabled
                      bounces={false}
                      overScrollMode="never"
                      onScrollBeginDrag={() => {
                        isMonthPositioningRef.current = false;
                      }}
                      onContentSizeChange={() => {
                        if (isMonthPositioningRef.current) {
                          positionMonthPicker(monthIndexRef.current);
                        }
                      }}
                      onScroll={monthScrollHandler}
                      onMomentumScrollEnd={(event) => {
                        updateMonthFromOffset(
                          event.nativeEvent.contentOffset.y,
                        );
                      }}
                    >
                      {months.map((month, index) => (
                        <WheelPickerItem
                          key={index}
                          index={index}
                          label={month}
                          scrollOffset={monthScrollOffset}
                          onPress={() => selectMonthIndex(index)}
                        />
                      ))}
                    </Animated.ScrollView>
                    <LinearGradient
                      colors={[colors.surfaceFade, colors.surface]}
                      style={styles.gradientBottom}
                      pointerEvents="none"
                    />
                  </View>

                  {/* Botón flecha abajo */}
                  <TouchableOpacity
                    style={styles.externalArrowButton}
                    onPress={handleMonthIncrease}
                    disabled={currentMonthIndex >= months.length - 1}
                  >
                    <FontAwesome6
                      name="chevron-down"
                      size={16}
                      color={
                        currentMonthIndex >= months.length - 1
                          ? arrowDisabledColor
                          : colors.primary
                      }
                    />
                  </TouchableOpacity>
                </View>

                {/* Year Picker */}
                <View style={styles.pickerColumn}>
                  {/* Botón flecha arriba */}
                  <TouchableOpacity
                    style={styles.externalArrowButton}
                    onPress={handleYearDecrease}
                    disabled={currentYearIndex <= 0}
                  >
                    <FontAwesome6
                      name="chevron-up"
                      size={16}
                      color={
                        currentYearIndex <= 0
                          ? arrowDisabledColor
                          : colors.primary
                      }
                    />
                  </TouchableOpacity>

                  <View style={styles.pickerWrapper}>
                    <View
                      pointerEvents="none"
                      style={styles.centerSelectionIndicator}
                    />
                    <LinearGradient
                      colors={[colors.surface, colors.surfaceFade]}
                      style={styles.gradientTop}
                      pointerEvents="none"
                    />

                    <Animated.ScrollView
                      ref={yearScrollRef}
                      style={styles.picker}
                      contentContainerStyle={styles.pickerContent}
                      showsVerticalScrollIndicator={false}
                      snapToInterval={PICKER_ITEM_HEIGHT}
                      decelerationRate="fast"
                      scrollEventThrottle={16}
                      nestedScrollEnabled
                      bounces={false}
                      overScrollMode="never"
                      onScrollBeginDrag={() => {
                        isYearPositioningRef.current = false;
                      }}
                      onContentSizeChange={() => {
                        if (isYearPositioningRef.current) {
                          positionYearPicker(yearIndexRef.current);
                        }
                      }}
                      onScroll={yearScrollHandler}
                      onMomentumScrollEnd={(event) => {
                        updateYearFromOffset(event.nativeEvent.contentOffset.y);
                      }}
                    >
                      {years.map((year, index) => (
                        <WheelPickerItem
                          key={year}
                          index={index}
                          label={year.toString()}
                          scrollOffset={yearScrollOffset}
                          onPress={() => selectYearIndex(index)}
                        />
                      ))}
                    </Animated.ScrollView>
                    <LinearGradient
                      colors={[colors.surfaceFade, colors.surface]}
                      style={styles.gradientBottom}
                      pointerEvents="none"
                    />
                  </View>

                  {/* Botón flecha abajo */}
                  <TouchableOpacity
                    style={styles.externalArrowButton}
                    onPress={handleYearIncrease}
                    disabled={currentYearIndex >= years.length - 1}
                  >
                    <FontAwesome6
                      name="chevron-down"
                      size={16}
                      color={
                        currentYearIndex >= years.length - 1
                          ? arrowDisabledColor
                          : colors.primary
                      }
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.selectionRow}>
                <View style={styles.selectionIconContainer}>
                  <Calendar
                    color={colors.primary}
                    variant="Bold"
                    size={responsiveSize(18, 19, 20)}
                  />
                </View>
                <View style={styles.selectionTextContainer}>
                  <Text style={styles.selectionLabel}>
                    {t("DatePickerBottom.selectedPeriod")}
                  </Text>
                  <Text style={styles.selectionDescription}>
                    {months[currentMonthIndex]} {years[currentYearIndex]}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.buttonsContainer}>
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={handleConfirm}
            >
              <Text style={styles.confirmButtonText}>
                {t("ResumeDetail.confirm")}
              </Text>
            </TouchableOpacity>
            {/*
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
            >
              <Text style={styles.cancelButtonText}>
                {t("ResumeDetail.cancel")}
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
      elevation: 6,
    },
    section: {
      marginTop: responsiveSize(14, 16, 20),
    },
    datePickerContainer: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
      paddingTop: responsiveSize(12, 14, 16),
    },
    pickerLabelsRow: {
      flexDirection: "row",
      paddingHorizontal: responsiveSize(12, 18, 24),
      marginBottom: 2,
    },
    pickerLabel: {
      flex: 1,
      color: c.textSecondary,
      fontSize: responsiveSize(11, 12, 13),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    pickersRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      width: "100%",
      paddingHorizontal: responsiveSize(6, 10, 16),
      paddingBottom: responsiveSize(12, 14, 16),
    },
    pickerColumn: {
      flex: 1,
      marginHorizontal: responsiveSize(4, 6, 8),
      alignItems: "center",
    },
    externalArrowButton: {
      width: responsiveSize(34, 38, 40),
      height: responsiveSize(34, 38, 40),
      borderRadius: 22,
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      marginVertical: 6,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    pickerWrapper: {
      height: 150,
      width: "100%",
      position: "relative",
      backgroundColor: c.surface,
      borderRadius: 12,
      overflow: "hidden",
    },
    centerSelectionIndicator: {
      position: "absolute",
      top: PICKER_ITEM_HEIGHT,
      left: 0,
      right: 0,
      height: PICKER_ITEM_HEIGHT,
      backgroundColor: c.surfaceMuted,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    gradientTop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 70,
      zIndex: 2,
    },
    gradientBottom: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: 50,
      zIndex: 2,
    },
    picker: {
      flex: 1,
      zIndex: 1,
    },
    pickerContent: {
      paddingVertical: 50,
    },
    pickerItem: {
      height: PICKER_ITEM_HEIGHT,
      width: "100%",
    },
    pickerItemTouchable: {
      flex: 1,
      width: "100%",
      justifyContent: "center",
      alignItems: "center",
    },
    pickerItemText: {
      color: c.textPrimary,
      fontSize: responsiveSize(17, 18, 19),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    settingDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.borderStrong,
      marginHorizontal: responsiveSize(12, 14, 16),
    },
    selectionRow: {
      minHeight: responsiveSize(58, 62, 66),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(9, 10, 11),
    },
    selectionIconContainer: {
      width: responsiveSize(34, 38, 40),
      height: responsiveSize(34, 38, 40),
      borderRadius: 12,
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    selectionTextContainer: {
      flex: 1,
    },
    selectionLabel: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    selectionDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(11, 12, 13),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    buttonsContainer: {
      marginTop: responsiveSize(18, 22, 26),
      gap: responsiveSize(8, 10, 12),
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
    confirmButton: {
      minHeight: responsiveSize(48, 52, 56),
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      alignItems: "center",
    },
    confirmButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
    },
  });

export default DatePickerBottom;
