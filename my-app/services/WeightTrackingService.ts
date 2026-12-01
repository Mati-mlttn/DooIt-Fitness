import { STORAGE_KEYS } from "@/constants/storageKeys";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "@/utils/logger";

const WEIGHT_HISTORY_KEY = STORAGE_KEYS.weightHistory;
const PROFILE_KEY = STORAGE_KEYS.profileData;

export interface WeightEntry {
  id: string;
  weightKg: number;
  recordedAt: string;
}

const isValidWeight = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const getLocalDayKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const sanitizeEntries = (value: unknown): WeightEntry[] => {
  if (!Array.isArray(value)) return [];

  return value
    .filter((entry): entry is WeightEntry => {
      if (!entry || typeof entry !== "object") return false;
      const candidate = entry as Partial<WeightEntry>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.recordedAt === "string" &&
        !Number.isNaN(new Date(candidate.recordedAt).getTime()) &&
        isValidWeight(candidate.weightKg)
      );
    })
    .sort(
      (first, second) =>
        new Date(first.recordedAt).getTime() -
        new Date(second.recordedAt).getTime(),
    );
};

export const getWeightHistory = async (): Promise<WeightEntry[]> => {
  try {
    const storedHistory = await AsyncStorage.getItem(WEIGHT_HISTORY_KEY);
    return storedHistory ? sanitizeEntries(JSON.parse(storedHistory)) : [];
  } catch (error) {
    logger.error("Error loading weight history:", error);
    return [];
  }
};

const saveWeightHistory = async (entries: WeightEntry[]) => {
  await AsyncStorage.setItem(WEIGHT_HISTORY_KEY, JSON.stringify(entries));
};

export const recordWeight = async (
  weightKg: number,
  recordedAt = new Date(),
): Promise<WeightEntry[]> => {
  if (!isValidWeight(weightKg)) {
    throw new Error("Invalid weight");
  }

  const history = await getWeightHistory();
  const dayKey = getLocalDayKey(recordedAt);
  const existingEntry = history.find(
    (entry) => getLocalDayKey(new Date(entry.recordedAt)) === dayKey,
  );
  const roundedWeight = Math.round(weightKg * 10) / 10;

  const nextEntry: WeightEntry = {
    id: existingEntry?.id ?? `${recordedAt.getTime()}`,
    weightKg: roundedWeight,
    recordedAt: recordedAt.toISOString(),
  };

  const nextHistory = [
    ...history.filter((entry) => entry.id !== existingEntry?.id),
    nextEntry,
  ].sort(
    (first, second) =>
      new Date(first.recordedAt).getTime() -
      new Date(second.recordedAt).getTime(),
  );

  await saveWeightHistory(nextHistory);
  return nextHistory;
};

export const ensureInitialWeight = async (
  weightKg: number,
): Promise<WeightEntry[]> => {
  const history = await getWeightHistory();
  if (history.length > 0 || !isValidWeight(weightKg)) return history;
  return recordWeight(weightKg);
};

export const updateProfileWeight = async (weightKg: number) => {
  if (!isValidWeight(weightKg)) return;

  try {
    const storedProfile = await AsyncStorage.getItem(PROFILE_KEY);
    const profile = storedProfile ? JSON.parse(storedProfile) : {};
    await AsyncStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ ...profile, weight: weightKg.toString() }),
    );
  } catch (error) {
    logger.error("Error updating profile weight:", error);
    throw error;
  }
};
