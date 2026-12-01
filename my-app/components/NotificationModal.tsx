import {
  STORAGE_KEYS,
  routineNotificationConfigKey,
} from "@/constants/storageKeys";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  BackHandler,
  Dimensions,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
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
} from "react";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import {
  useNotifications,
  NotificationConfig,
  Day,
} from "@/services/useNotifications";
import { Clock, Global, RepeatCircle } from "iconsax-react-native";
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

interface NotificationModalProps {
  onClose: () => void;
  routineName?: string;
  onNotificationSaved?: () => void;
  onShowToast?: (message: string) => void;
}

export type NotificationModalRef = {
  present: () => void;
  dismiss: () => void;
};

const NotificationModal = forwardRef<
  NotificationModalRef,
  NotificationModalProps
>(
  (
    { onClose, routineName = "Rutina", onNotificationSaved, onShowToast },
    ref,
  ) => {
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const isVisibleRef = useRef(false);
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);

    const [selectedDays, setSelectedDays] = useState<string[]>([]);
    const [selectedTime, setSelectedTime] = useState<string>("");
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [showTimePicker, setShowTimePicker] = useState(false);

    const [hasExistingNotification, setHasExistingNotification] =
      useState(false);
    const isSaveDisabled = !selectedDays.length || !selectedTime;
    const timezoneOffset = -new Date().getTimezoneOffset();
    const timezoneHours = Math.floor(Math.abs(timezoneOffset) / 60);
    const timezoneMinutes = Math.abs(timezoneOffset) % 60;
    const timezoneLabel = `GMT${timezoneOffset >= 0 ? "+" : "-"}${timezoneHours}${
      timezoneMinutes ? `:${timezoneMinutes.toString().padStart(2, "0")}` : ""
    }`;
    const timezoneCity =
      Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone.split("/")
        .pop()
        ?.replace(/_/g, " ") ?? "Local";

    const isLoading = useRef(false);
    const {
      requestPermissions,
      scheduleRoutineNotifications,
      cancelRoutineNotifications,
    } = useNotifications();
    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
          isVisibleRef.current = false;
        }
      },
      [onClose],
    );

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
      }, []),
    );

    // Days of the week.
    const daysOfWeek = [
      { key: "monday", label: t("NotificationModal.daysOfWeek.monday") },
      { key: "tuesday", label: t("NotificationModal.daysOfWeek.tuesday") },
      { key: "wednesday", label: t("NotificationModal.daysOfWeek.wednesday") },
      { key: "thursday", label: t("NotificationModal.daysOfWeek.thursday") },
      { key: "friday", label: t("NotificationModal.daysOfWeek.friday") },
      { key: "saturday", label: t("NotificationModal.daysOfWeek.saturday") },
      { key: "sunday", label: t("NotificationModal.daysOfWeek.sunday") },
    ];

    const toggleDay = (dayKey: string) => {
      setSelectedDays((prev) =>
        prev.includes(dayKey)
          ? prev.filter((day) => day !== dayKey)
          : [...prev, dayKey],
      );
    };

    const onTimeChange = (event: DateTimePickerEvent, selectedTime?: Date) => {
      if (Platform.OS === "android") {
        setShowTimePicker(false);
      }

      if (selectedTime) {
        setSelectedDate(selectedTime);
        const timeString = selectedTime.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });
        setSelectedTime(timeString);
      }
    };

    const showTimePickerModal = () => {
      setShowTimePicker(true);
    };

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      present: async () => {
        // Load the saved notification when the modal opens (if any).
        if (isLoading.current) return;
        isLoading.current = true;
        try {
          const data = await AsyncStorage.getItem(
            STORAGE_KEYS.routineNotifications,
          );
          const all = data ? JSON.parse(data) : {};
          const notifIds = all[routineName];
          if (notifIds && notifIds.length > 0) {
            setHasExistingNotification(true);
            const configData = await AsyncStorage.getItem(
              routineNotificationConfigKey(routineName),
            );
            if (configData) {
              const config = JSON.parse(configData);
              setSelectedDays(config.selectedDays || []);
              const savedTime = config.selectedTime || "";
              setSelectedTime(savedTime);

              // Build a Date from the saved time (12h format)
              if (savedTime) {
                // Parsear formato "HH:MM AM/PM"
                const [timePart, period] = savedTime.split(" ");
                const [hours, minutes] = timePart.split(":").map(Number);

                let hour24 = hours;
                if (period === "PM" && hours < 12) hour24 = hours + 12;
                if (period === "AM" && hours === 12) hour24 = 0;

                const date = new Date();
                date.setHours(hour24, minutes, 0, 0);
                setSelectedDate(date);
              }
            }
          } else {
            setHasExistingNotification(false);
            setSelectedDays([]);
            setSelectedTime("");
          }
        } catch {
          setHasExistingNotification(false);
          setSelectedDays([]);
          setSelectedTime("");
        }
        isLoading.current = false;
        isVisibleRef.current = true;
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        isVisibleRef.current = false;
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    const handleSave = async () => {
      if (!selectedDays.length || !selectedTime) {
        return;
      }
      const convertTo24h = (time12h: string): string => {
        const [timePart, period] = time12h.split(" ");
        const [hours, minutes] = timePart.split(":").map(Number);

        let hour24 = hours;
        if (period === "PM" && hours < 12) hour24 = hours + 12;
        if (period === "AM" && hours === 12) hour24 = 0;

        return `${hour24.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
      };

      const time24h = convertTo24h(selectedTime);

      const hasPermission = await requestPermissions();
      if (!hasPermission) {
        // Muestra feedback de permisos denegados
        return;
      }

      // Map selected days to the values expected by the service.
      const dayMap: Record<string, Day> = {
        monday: "Monday",
        tuesday: "Tuesday",
        wednesday: "Wednesday",
        thursday: "Thursday",
        friday: "Friday",
        saturday: "Saturday",
        sunday: "Sunday",
      };

      const days: Day[] = selectedDays.map((d) => dayMap[d]).filter(Boolean);

      const config: NotificationConfig = {
        routineId: routineName,
        routineName: routineName || "",
        days,
        hour: time24h, // Usar formato 24h para el servicio
      };

      await scheduleRoutineNotifications(config);
      await AsyncStorage.setItem(
        routineNotificationConfigKey(routineName),
        JSON.stringify({ selectedDays, selectedTime }), // Mantener formato 12h
      );

      if (onShowToast) {
        onShowToast(t("NotificationModal.toastSaved") || "Notification saved");
      }

      // Notify the parent that the notification was saved.
      if (onNotificationSaved) {
        onNotificationSaved();
      }

      onClose();
    };

    const handleDelete = async () => {
      await cancelRoutineNotifications(routineName);

      await AsyncStorage.removeItem(routineNotificationConfigKey(routineName));

      // Reset state
      setSelectedDays([]);
      setSelectedTime("");
      setHasExistingNotification(false);

      if (onShowToast) {
        onShowToast(
          t("NotificationModal.toastDeleted") || "Notification deleted",
        );
      }

      // Notify the parent that the notification was deleted.
      if (onNotificationSaved) {
        onNotificationSaved();
      }

      onClose();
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
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {t("NotificationModal.title")}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {routineName}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t("NotificationModal.scheduleTitle")}
            </Text>
            <View style={styles.settingsGroup}>
              <TouchableOpacity
                style={styles.timeRow}
                onPress={showTimePickerModal}
                activeOpacity={0.7}
              >
                <View style={styles.rowIconContainer}>
                  <Clock
                    size={responsiveSize(18, 20, 21)}
                    color={colors.primary}
                    variant="Bold"
                  />
                </View>
                <View style={styles.rowTextContainer}>
                  <Text style={styles.rowTitle}>
                    {t("NotificationModal.timeLabel")}
                  </Text>
                  <Text style={styles.rowDescription}>
                    {t("NotificationModal.editTime")}
                  </Text>
                </View>
                <View style={styles.timeValueContainer}>
                  <Text
                    style={[
                      styles.timeValue,
                      !selectedTime && styles.timeValueEmpty,
                    ]}
                  >
                    {selectedTime || t("NotificationModal.notConfigured")}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textSecondary}
                  />
                </View>
              </TouchableOpacity>

              <View style={styles.settingDivider} />

              <View style={styles.daysSection}>
                <View style={styles.daysHeadingRow}>
                  <Text style={styles.rowTitle}>
                    {t("NotificationModal.daysLabel")}
                  </Text>
                  <Text style={styles.daysCount}>
                    {t("NotificationModal.selectedDays", {
                      count: selectedDays.length,
                    })}
                  </Text>
                </View>
                <View style={styles.daysContainer}>
                  {daysOfWeek.map((day) => (
                    <TouchableOpacity
                      key={day.key}
                      style={[
                        styles.dayButton,
                        selectedDays.includes(day.key) &&
                          styles.dayButtonSelected,
                      ]}
                      onPress={() => toggleDay(day.key)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.dayButtonText,
                          selectedDays.includes(day.key) &&
                            styles.dayButtonTextSelected,
                        ]}
                      >
                        {day.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </View>

          {showTimePicker && (
            <View>
              <DateTimePicker
                testID="timePicker"
                value={selectedDate}
                mode="time"
                is24Hour={false}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onTimeChange}
                textColor="#ffffff"
                accentColor="#ffffff"
                style={styles.timePicker}
              />

              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={styles.timePickerCloseButton}
                  onPress={() => setShowTimePicker(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.timePickerCloseButtonText}>
                    {t("NotificationModal.buttons.done")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t("NotificationModal.detailsTitle")}
            </Text>
            <View style={styles.settingsGroup}>
              <View style={styles.detailRow}>
                <View style={styles.rowIconContainer}>
                  <Global
                    size={responsiveSize(18, 20, 21)}
                    color={colors.primary}
                    variant="Bold"
                  />
                </View>
                <View style={styles.rowTextContainer}>
                  <Text style={styles.rowTitle}>
                    {t("NotificationModal.timeZoneLabel")}
                  </Text>
                  <Text style={styles.rowDescription}>{timezoneCity}</Text>
                </View>
                <Text style={styles.detailValue}>{timezoneLabel}</Text>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.detailRow}>
                <View style={styles.rowIconContainer}>
                  <RepeatCircle
                    size={responsiveSize(18, 20, 21)}
                    color={colors.primary}
                    variant="Bold"
                  />
                </View>
                <View style={styles.rowTextContainer}>
                  <Text style={styles.rowTitle}>
                    {t("NotificationModal.repeatLabel")}
                  </Text>
                  <Text style={styles.rowDescription}>
                    {t("NotificationModal.everyWeek")}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.buttonsContainer}>
            <TouchableOpacity
              style={[
                styles.saveButton,
                isSaveDisabled && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={isSaveDisabled}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="bell-check-outline"
                size={18}
                color={colors.primaryContrast}
              />
              <Text style={styles.saveButtonText}>
                {t("NotificationModal.buttons.save")}
              </Text>
            </TouchableOpacity>

            <View style={styles.secondaryActions}>
              {hasExistingNotification && (
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={handleDelete}
                  activeOpacity={0.75}
                >
                  <Text style={styles.deleteButtonText}>
                    {t("NotificationModal.buttons.delete")}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                activeOpacity={0.75}
              >
                <Text style={styles.cancelButtonText}>
                  {t("NotificationModal.buttons.cancel")}
                </Text>
              </TouchableOpacity>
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
      color: c.primary,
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
      elevation: 10,
    },
    section: {
      marginTop: responsiveSize(14, 16, 20),
    },
    sectionTitle: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-SemiBold",
      marginLeft: responsiveSize(4, 5, 6),
      marginBottom: responsiveSize(7, 8, 9),
      letterSpacing: 0.25,
    },
    settingsGroup: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    settingDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.border,
      marginLeft: responsiveSize(60, 66, 72),
    },
    timeRow: {
      minHeight: responsiveSize(62, 66, 70),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(9, 10, 11),
    },
    detailRow: {
      minHeight: responsiveSize(58, 62, 66),
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(9, 10, 11),
    },
    rowIconContainer: {
      width: responsiveSize(36, 38, 40),
      height: responsiveSize(36, 38, 40),
      borderRadius: responsiveSize(10, 11, 12),
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    rowTextContainer: {
      flex: 1,
      paddingRight: responsiveSize(6, 8, 10),
    },
    rowTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    rowDescription: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    timeValueContainer: {
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
    },
    timeValue: {
      color: c.textPrimary,
      fontSize: responsiveSize(13, 14, 15),
      fontFamily: "Manrope-SemiBold",
      marginRight: responsiveSize(5, 6, 8),
    },
    timeValueEmpty: {
      color: c.textSecondary,
      fontFamily: "Manrope-Regular",
      fontSize: responsiveSize(11, 12, 13),
    },
    daysSection: {
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingTop: responsiveSize(12, 14, 16),
      paddingBottom: responsiveSize(14, 16, 18),
    },
    daysHeadingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: responsiveSize(12, 14, 16),
    },
    daysCount: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
    },
    daysContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    dayButton: {
      width: responsiveSize(36, 40, 42),
      height: responsiveSize(36, 40, 42),
      borderRadius: responsiveSize(18, 20, 21),
      backgroundColor: c.surfaceMuted,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "center",
      alignItems: "center",
    },
    dayButtonSelected: {
      backgroundColor: c.primary,
      borderColor: c.primaryContrast,
    },
    dayButtonText: {
      color: c.textSecondary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    dayButtonTextSelected: {
      color: c.primaryContrast,
    },
    timePicker: {
      width: "100%",
    },
    timePickerCloseButton: {
      backgroundColor: "#fff",
      borderRadius: 30,
      paddingVertical: responsiveSize(11, 12, 13),
      alignItems: "center",
      marginTop: responsiveSize(4, 6, 8),
    },
    timePickerCloseButtonText: {
      color: "#000",
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    detailValue: {
      color: c.textSecondary,
      fontSize: responsiveSize(11, 12, 13),
      fontFamily: "Manrope-Medium",
    },
    buttonsContainer: {
      marginTop: responsiveSize(18, 22, 26),
    },
    saveButton: {
      minHeight: responsiveSize(48, 52, 56),
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      alignItems: "center",
    },
    saveButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
    },
    saveButtonDisabled: {
      opacity: 0.7,
    },
    secondaryActions: {
      flexDirection: "row",
      gap: responsiveSize(8, 10, 12),
      marginTop: responsiveSize(8, 10, 12),
    },
    deleteButton: {
      flex: 1,
      minHeight: responsiveSize(48, 52, 56),
      backgroundColor: "#E74C3C",
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteButtonText: {
      color: "#fff",
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    cancelButton: {
      flex: 1,
      minHeight: responsiveSize(48, 52, 56),
      backgroundColor: c.surface,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    cancelButtonText: {
      color: c.primary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
  });

export default NotificationModal;
