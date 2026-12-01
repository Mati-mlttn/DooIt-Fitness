import { STORAGE_KEYS } from "@/constants/storageKeys";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "@/i18n";
import { logger } from "@/utils/logger";

export type Day =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface NotificationConfig {
  routineId: string;
  routineName: string;
  days: Day[];
  hour: string;
}

const STORAGE_KEY = STORAGE_KEYS.routineNotifications;

export const useNotifications = () => {
  // Request permissions and report the result.
  const requestPermissions = async (): Promise<boolean> => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      return false;
    }
    return true;
  };

  // Cancel previous notifications for a routine.
  const cancelRoutineNotifications = async (routineId: string) => {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    const all = data ? JSON.parse(data) : {};
    if (all[routineId]) {
      await Promise.all(
        all[routineId].map((id: string) =>
          Notifications.cancelScheduledNotificationAsync(id),
        ),
      );
      delete all[routineId];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    }
  };

  // Schedule recurring notifications.
  const scheduleRoutineNotifications = async (config: NotificationConfig) => {
    await cancelRoutineNotifications(config.routineId);

    const notificationIds: string[] = [];
    for (const day of config.days) {
      const triggerHour = parseInt(config.hour.split(":")[0]);
      const triggerMinute = parseInt(config.hour.split(":")[1]);
      const weekdayNumber = getWeekdayNumber(day);

      const weeklyTrigger: Notifications.WeeklyTriggerInput = {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: weekdayNumber,
        hour: triggerHour,
        minute: triggerMinute,
        channelId: "routine-reminders",
      };

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: i18n.t("notifications.routineTitle", {
            routineName: config.routineName,
          }),
          body: i18n.t("notifications.routineBody"),
          sound: "reminder_chime.wav",
        },
        trigger: weeklyTrigger,
      });

      notificationIds.push(notificationId);
    }

    // Store the IDs in AsyncStorage.
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    const all = data ? JSON.parse(data) : {};
    all[config.routineId] = notificationIds;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  };

  // Foreground/background listener.
  const setNotificationListeners = (
    onReceive: (notification: Notifications.Notification) => void,
    onResponse?: (response: Notifications.NotificationResponse) => void,
  ) => {
    Notifications.addNotificationReceivedListener(onReceive);
    if (onResponse) {
      Notifications.addNotificationResponseReceivedListener(onResponse);
    }
  };

  const getPushToken = async (): Promise<string | null> => {
    try {
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") {
        return null;
      }
      const tokenData = await Notifications.getExpoPushTokenAsync();
      return tokenData.data;
    } catch (e) {
      logger.log("Failed to get push token:", e);
      return null;
    }
  };

  // Send a test push notification via the Expo Push API.
  const sendTestPushNotification = async (
    expoPushToken: string,
    title = i18n.t("notifications.testTitle"),
    body = i18n.t("notifications.testBody"),
  ) => {
    try {
      const message = {
        to: expoPushToken,
        sound: "default",
        title,
        body,
        data: { test: true },
      };
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
      });
      const data = await response.json();
      logger.log("Push response:", data);
      return data;
    } catch (e) {
      logger.log("Failed to send push notification:", e);
      return null;
    }
  };

  return {
    requestPermissions,
    scheduleRoutineNotifications,
    cancelRoutineNotifications,
    setNotificationListeners,
    getPushToken,
    sendTestPushNotification,
  };
};

// Helper to convert a day to a number (Expo: 1=Sunday, 2=Monday, ...).
const getWeekdayNumber = (day: Day): number => {
  const map: Record<Day, number> = {
    Sunday: 1,
    Monday: 2,
    Tuesday: 3,
    Wednesday: 4,
    Thursday: 5,
    Friday: 6,
    Saturday: 7,
  };
  return map[day];
};
