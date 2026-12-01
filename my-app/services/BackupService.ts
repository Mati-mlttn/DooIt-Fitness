import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { STORAGE_KEYS as GLOBAL_STORAGE_KEYS } from "@/constants/storageKeys";

export const BACKUP_CATEGORIES = [
  "strengthRoutines",
  "cardioRoutines",
  "workoutHistory",
  "bodyWeight",
] as const;

export type BackupCategory = (typeof BACKUP_CATEGORIES)[number];
export type ImportMode = "merge" | "replace";
export type CategorySelection = Record<BackupCategory, boolean>;

type JsonRecord = Record<string, unknown>;

type WeightEntry = {
  id: string;
  weightKg: number;
  recordedAt: string;
};

type BodyWeightBackup = {
  entries: WeightEntry[];
  currentWeightKg: number | null;
  targetWeightKg: number | null;
};

type WorkoutHistoryBackup = {
  strength: JsonRecord[];
  cardio: JsonRecord[];
};

type BackupData = {
  strengthRoutines?: JsonRecord[];
  cardioRoutines?: JsonRecord[];
  workoutHistory?: WorkoutHistoryBackup;
  bodyWeight?: BodyWeightBackup;
};

export type DooitBackup = {
  format: "dooit-backup";
  version: 1;
  exportedAt: string;
  data: BackupData;
};

export type BackupPreview = {
  fileName: string;
  backup: DooitBackup;
  available: CategorySelection;
  counts: Record<BackupCategory, number>;
};

export type BackupErrorCode =
  | "invalid-file"
  | "unsupported-version"
  | "file-too-large"
  | "sharing-unavailable"
  | "no-selection";

export class BackupError extends Error {
  constructor(public readonly code: BackupErrorCode) {
    super(code);
  }
}

const STORAGE_KEYS = {
  strengthRoutines: GLOBAL_STORAGE_KEYS.fitnessRoutines,
  cardioRoutines: GLOBAL_STORAGE_KEYS.savedCardioWorkouts,
  strengthHistory: GLOBAL_STORAGE_KEYS.workoutHistory,
  cardioHistory: GLOBAL_STORAGE_KEYS.cardioWorkoutHistory,
  bodyWeight: GLOBAL_STORAGE_KEYS.weightHistory,
  profile: GLOBAL_STORAGE_KEYS.profileData,
} as const;

const MAX_BACKUP_FILE_SIZE = 10 * 1024 * 1024;

export const createCategorySelection = (
  selected = false,
): CategorySelection => ({
  strengthRoutines: selected,
  cardioRoutines: selected,
  workoutHistory: selected,
  bodyWeight: selected,
});

const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const asObjectArray = (value: unknown): JsonRecord[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

const parseStoredObject = (value: string | null): JsonRecord => {
  if (!value) return {};

  try {
    const parsed = JSON.parse(value) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const parseStoredValue = (value: string | null): unknown => {
  if (!value) return null;

  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
};

const parseStoredArray = (value: string | null): JsonRecord[] => {
  if (!value) return [];

  try {
    return asObjectArray(JSON.parse(value) as unknown);
  } catch {
    return [];
  }
};

const asPositiveNumber = (value: unknown): number | null => {
  const parsed =
    typeof value === "number" ? value : Number.parseFloat(`${value}`);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const sanitizeWeightEntries = (value: unknown): WeightEntry[] => {
  if (!Array.isArray(value)) return [];

  const validEntries = value
    .filter((entry): entry is JsonRecord => isRecord(entry))
    .map((entry) => ({
      id: typeof entry.id === "string" ? entry.id : "",
      weightKg: asPositiveNumber(entry.weightKg) ?? 0,
      recordedAt: typeof entry.recordedAt === "string" ? entry.recordedAt : "",
    }))
    .filter(
      (entry) =>
        entry.id.length > 0 &&
        entry.weightKg > 0 &&
        !Number.isNaN(new Date(entry.recordedAt).getTime()),
    )
    .sort(
      (first, second) =>
        new Date(first.recordedAt).getTime() -
        new Date(second.recordedAt).getTime(),
    );

  const entriesByDay = new Map<string, WeightEntry>();
  validEntries.forEach((entry) => {
    const date = new Date(entry.recordedAt);
    const dayKey = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    entriesByDay.set(dayKey, entry);
  });
  return [...entriesByDay.values()];
};

const readArray = async (key: string) =>
  parseStoredArray(await AsyncStorage.getItem(key));

const getBodyWeightBackup = async (): Promise<BodyWeightBackup> => {
  const [storedEntries, storedProfile] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.bodyWeight),
    AsyncStorage.getItem(STORAGE_KEYS.profile),
  ]);
  const profile = parseStoredObject(storedProfile);

  return {
    entries: sanitizeWeightEntries(parseStoredValue(storedEntries)),
    currentWeightKg: asPositiveNumber(profile.weight),
    targetWeightKg: asPositiveNumber(profile.targetWeight),
  };
};

export const createBackup = async (
  selection: CategorySelection,
): Promise<DooitBackup> => {
  if (!BACKUP_CATEGORIES.some((category) => selection[category])) {
    throw new BackupError("no-selection");
  }

  const data: BackupData = {};

  if (selection.strengthRoutines) {
    data.strengthRoutines = await readArray(STORAGE_KEYS.strengthRoutines);
  }

  if (selection.cardioRoutines) {
    data.cardioRoutines = await readArray(STORAGE_KEYS.cardioRoutines);
  }

  if (selection.workoutHistory) {
    const [strength, cardio] = await Promise.all([
      readArray(STORAGE_KEYS.strengthHistory),
      readArray(STORAGE_KEYS.cardioHistory),
    ]);
    data.workoutHistory = { strength, cardio };
  }

  if (selection.bodyWeight) {
    data.bodyWeight = await getBodyWeightBackup();
  }

  return {
    format: "dooit-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
};

export const exportBackup = async (selection: CategorySelection) => {
  const backup = await createBackup(selection);
  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!directory) throw new BackupError("sharing-unavailable");

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) throw new BackupError("sharing-unavailable");

  const timestamp = backup.exportedAt
    .replace(/[:.]/g, "-")
    .replace("T", "-")
    .replace("Z", "");
  const fileUri = `${directory}dooit-backup-${timestamp}.json`;

  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(backup, null, 2));

  try {
    await Sharing.shareAsync(fileUri, {
      dialogTitle: "doit backup",
      mimeType: "application/json",
      UTI: "public.json",
    });
  } finally {
    await FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {});
  }
};

const hasOwn = (value: object, key: PropertyKey) =>
  Object.prototype.hasOwnProperty.call(value, key);

const parseBackup = (contents: string): DooitBackup => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(contents) as unknown;
  } catch {
    throw new BackupError("invalid-file");
  }

  if (!isRecord(parsed) || parsed.format !== "dooit-backup") {
    throw new BackupError("invalid-file");
  }

  if (parsed.version !== 1) {
    throw new BackupError("unsupported-version");
  }

  if (!isRecord(parsed.data)) throw new BackupError("invalid-file");
  const rawData = parsed.data;
  const data: BackupData = {};

  if (hasOwn(rawData, "strengthRoutines")) {
    if (!Array.isArray(rawData.strengthRoutines)) {
      throw new BackupError("invalid-file");
    }
    data.strengthRoutines = asObjectArray(rawData.strengthRoutines);
  }

  if (hasOwn(rawData, "cardioRoutines")) {
    if (!Array.isArray(rawData.cardioRoutines)) {
      throw new BackupError("invalid-file");
    }
    data.cardioRoutines = asObjectArray(rawData.cardioRoutines);
  }

  if (hasOwn(rawData, "workoutHistory")) {
    if (!isRecord(rawData.workoutHistory)) {
      throw new BackupError("invalid-file");
    }
    const rawHistory = rawData.workoutHistory;
    if (
      !Array.isArray(rawHistory.strength) ||
      !Array.isArray(rawHistory.cardio)
    ) {
      throw new BackupError("invalid-file");
    }
    data.workoutHistory = {
      strength: asObjectArray(rawHistory.strength),
      cardio: asObjectArray(rawHistory.cardio),
    };
  }

  if (hasOwn(rawData, "bodyWeight")) {
    if (!isRecord(rawData.bodyWeight)) {
      throw new BackupError("invalid-file");
    }
    const rawWeight = rawData.bodyWeight;
    if (!Array.isArray(rawWeight.entries)) {
      throw new BackupError("invalid-file");
    }
    data.bodyWeight = {
      entries: sanitizeWeightEntries(rawWeight.entries),
      currentWeightKg: asPositiveNumber(rawWeight.currentWeightKg),
      targetWeightKg: asPositiveNumber(rawWeight.targetWeightKg),
    };
  }

  if (Object.keys(data).length === 0) {
    throw new BackupError("invalid-file");
  }

  return {
    format: "dooit-backup",
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === "string"
        ? parsed.exportedAt
        : new Date(0).toISOString(),
    data,
  };
};

export const pickBackup = async (): Promise<BackupPreview | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/json", "text/plain"],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) throw new BackupError("invalid-file");
  if (asset.size && asset.size > MAX_BACKUP_FILE_SIZE) {
    throw new BackupError("file-too-large");
  }

  const contents = asset.file
    ? await asset.file.text()
    : await FileSystem.readAsStringAsync(asset.uri);
  if (contents.length > MAX_BACKUP_FILE_SIZE) {
    throw new BackupError("file-too-large");
  }

  const backup = parseBackup(contents);
  const available = createCategorySelection(false);
  available.strengthRoutines = backup.data.strengthRoutines !== undefined;
  available.cardioRoutines = backup.data.cardioRoutines !== undefined;
  available.workoutHistory = backup.data.workoutHistory !== undefined;
  available.bodyWeight = backup.data.bodyWeight !== undefined;

  return {
    fileName: asset.name,
    backup,
    available,
    counts: {
      strengthRoutines: backup.data.strengthRoutines?.length ?? 0,
      cardioRoutines: backup.data.cardioRoutines?.length ?? 0,
      workoutHistory:
        (backup.data.workoutHistory?.strength.length ?? 0) +
        (backup.data.workoutHistory?.cardio.length ?? 0),
      bodyWeight: backup.data.bodyWeight?.entries.length ?? 0,
    },
  };
};

const getValueKey = (value: JsonRecord, fields: string[]) => {
  const id = value.id;
  if (typeof id === "string" || typeof id === "number") return `id:${id}`;
  return fields.map((field) => JSON.stringify(value[field] ?? null)).join("|");
};

const mergePreferExisting = (
  existing: JsonRecord[],
  incoming: JsonRecord[],
  keyFields: string[],
) => {
  const keys = new Set(existing.map((value) => getValueKey(value, keyFields)));
  const merged = [...existing];

  incoming.forEach((value) => {
    const key = getValueKey(value, keyFields);
    if (!keys.has(key)) {
      keys.add(key);
      merged.push(value);
    }
  });

  return merged;
};

const getWeightDayKey = (entry: WeightEntry) => {
  const date = new Date(entry.recordedAt);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
};

const mergeWeightEntries = (
  existing: WeightEntry[],
  incoming: WeightEntry[],
) => {
  const existingDays = new Set(existing.map(getWeightDayKey));
  return [
    ...existing,
    ...incoming.filter((entry) => !existingDays.has(getWeightDayKey(entry))),
  ].sort(
    (first, second) =>
      new Date(first.recordedAt).getTime() -
      new Date(second.recordedAt).getTime(),
  );
};

export const importBackup = async (
  preview: BackupPreview,
  selection: CategorySelection,
  mode: ImportMode,
) => {
  const selectedCategories = BACKUP_CATEGORIES.filter(
    (category) => selection[category] && preview.available[category],
  );
  if (selectedCategories.length === 0) {
    throw new BackupError("no-selection");
  }

  const writes: [string, string][] = [];
  const { data } = preview.backup;

  if (selection.strengthRoutines && data.strengthRoutines) {
    const next =
      mode === "replace"
        ? data.strengthRoutines
        : mergePreferExisting(
            await readArray(STORAGE_KEYS.strengthRoutines),
            data.strengthRoutines,
            ["name", "createdAt"],
          );
    writes.push([STORAGE_KEYS.strengthRoutines, JSON.stringify(next)]);
  }

  if (selection.cardioRoutines && data.cardioRoutines) {
    const next =
      mode === "replace"
        ? data.cardioRoutines
        : mergePreferExisting(
            await readArray(STORAGE_KEYS.cardioRoutines),
            data.cardioRoutines,
            ["name", "createdAt"],
          );
    writes.push([STORAGE_KEYS.cardioRoutines, JSON.stringify(next)]);
  }

  if (selection.workoutHistory && data.workoutHistory) {
    const strength =
      mode === "replace"
        ? data.workoutHistory.strength
        : mergePreferExisting(
            await readArray(STORAGE_KEYS.strengthHistory),
            data.workoutHistory.strength,
            ["routineId", "routineName", "date", "startTime"],
          );
    const cardio =
      mode === "replace"
        ? data.workoutHistory.cardio
        : mergePreferExisting(
            await readArray(STORAGE_KEYS.cardioHistory),
            data.workoutHistory.cardio,
            ["routineName", "date", "startTime"],
          );
    writes.push(
      [STORAGE_KEYS.strengthHistory, JSON.stringify(strength)],
      [STORAGE_KEYS.cardioHistory, JSON.stringify(cardio)],
    );
  }

  if (selection.bodyWeight && data.bodyWeight) {
    const [storedEntries, storedProfile] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.bodyWeight),
      AsyncStorage.getItem(STORAGE_KEYS.profile),
    ]);
    const existingEntries = sanitizeWeightEntries(
      parseStoredValue(storedEntries),
    );
    const entries =
      mode === "replace"
        ? data.bodyWeight.entries
        : mergeWeightEntries(existingEntries, data.bodyWeight.entries);
    const profile = parseStoredObject(storedProfile);
    const latestWeight = entries[entries.length - 1]?.weightKg ?? null;

    const currentWeight =
      mode === "replace"
        ? (data.bodyWeight.currentWeightKg ?? latestWeight)
        : (latestWeight ??
          asPositiveNumber(profile.weight) ??
          data.bodyWeight.currentWeightKg);
    const targetWeight =
      mode === "replace"
        ? data.bodyWeight.targetWeightKg
        : (asPositiveNumber(profile.targetWeight) ??
          data.bodyWeight.targetWeightKg);

    writes.push(
      [STORAGE_KEYS.bodyWeight, JSON.stringify(entries)],
      [
        STORAGE_KEYS.profile,
        JSON.stringify({
          ...profile,
          weight: currentWeight?.toString() ?? "0",
          targetWeight: targetWeight?.toString() ?? "0",
        }),
      ],
    );
  }

  await AsyncStorage.multiSet(writes);
};
