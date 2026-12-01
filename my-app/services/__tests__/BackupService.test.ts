import { STORAGE_KEYS } from "@/constants/storageKeys";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  BackupError,
  BackupPreview,
  createBackup,
  createCategorySelection,
  exportBackup,
  importBackup,
  pickBackup,
} from "../BackupService";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(),
}));
jest.mock("expo-file-system", () => ({
  cacheDirectory: "file:///cache/",
  documentDirectory: "file:///documents/",
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(),
}));

const allCategories = createCategorySelection(true);

const createPreview = (
  data: BackupPreview["backup"]["data"],
): BackupPreview => ({
  fileName: "dooit-backup.json",
  backup: {
    format: "dooit-backup",
    version: 1,
    exportedAt: "2026-08-30T12:00:00.000Z",
    data,
  },
  available: {
    strengthRoutines: data.strengthRoutines !== undefined,
    cardioRoutines: data.cardioRoutines !== undefined,
    workoutHistory: data.workoutHistory !== undefined,
    bodyWeight: data.bodyWeight !== undefined,
  },
  counts: {
    strengthRoutines: data.strengthRoutines?.length ?? 0,
    cardioRoutines: data.cardioRoutines?.length ?? 0,
    workoutHistory:
      (data.workoutHistory?.strength.length ?? 0) +
      (data.workoutHistory?.cardio.length ?? 0),
    bodyWeight: data.bodyWeight?.entries.length ?? 0,
  },
});

describe("BackupService", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("exports only the selected categories", async () => {
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.fitnessRoutines, JSON.stringify([{ id: "strength-1" }])],
      [STORAGE_KEYS.savedCardioWorkouts, JSON.stringify([{ id: "cardio-1" }])],
      [
        STORAGE_KEYS.weightHistory,
        JSON.stringify([
          {
            id: "weight-1",
            weightKg: 72.5,
            recordedAt: "2026-08-30T12:00:00.000Z",
          },
        ]),
      ],
      [
        STORAGE_KEYS.profileData,
        JSON.stringify({ weight: "72.5", targetWeight: "68", name: "Test" }),
      ],
    ]);

    const selection = createCategorySelection(false);
    selection.strengthRoutines = true;
    selection.bodyWeight = true;
    const backup = await createBackup(selection);

    expect(backup.data.strengthRoutines).toEqual([{ id: "strength-1" }]);
    expect(backup.data.bodyWeight).toMatchObject({
      currentWeightKg: 72.5,
      targetWeightKg: 68,
    });
    expect(backup.data.cardioRoutines).toBeUndefined();
    expect(backup.data.workoutHistory).toBeUndefined();
  });

  it("creates and shares the backup file", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.fitnessRoutines,
      JSON.stringify([{ id: "strength-1" }]),
    );
    const selection = createCategorySelection(false);
    selection.strengthRoutines = true;

    await exportBackup(selection);

    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      expect.stringContaining("dooit-backup-"),
      expect.stringContaining('"format": "dooit-backup"'),
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining(".json"),
      expect.objectContaining({ mimeType: "application/json" }),
    );
    expect(FileSystem.deleteAsync).toHaveBeenCalled();
  });

  it("merges without duplicating routines or body weights from the same day", async () => {
    await AsyncStorage.multiSet([
      [
        STORAGE_KEYS.fitnessRoutines,
        JSON.stringify([{ id: "routine-1", name: "Actual" }]),
      ],
      [
        STORAGE_KEYS.weightHistory,
        JSON.stringify([
          {
            id: "current-day",
            weightKg: 72,
            recordedAt: "2026-08-29T09:00:00.000Z",
          },
        ]),
      ],
      [
        STORAGE_KEYS.profileData,
        JSON.stringify({ weight: "72", targetWeight: "68", name: "Test" }),
      ],
    ]);

    const preview = createPreview({
      strengthRoutines: [
        { id: "routine-1", name: "Duplicada" },
        { id: "routine-2", name: "Nueva" },
      ],
      bodyWeight: {
        entries: [
          {
            id: "duplicate-day",
            weightKg: 73,
            recordedAt: "2026-08-29T18:00:00.000Z",
          },
          {
            id: "new-day",
            weightKg: 71.5,
            recordedAt: "2026-08-30T09:00:00.000Z",
          },
        ],
        currentWeightKg: 71.5,
        targetWeightKg: 65,
      },
    });

    await importBackup(preview, allCategories, "merge");

    const routines = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEYS.fitnessRoutines)) ?? "[]",
    );
    const weights = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEYS.weightHistory)) ?? "[]",
    );
    const profile = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEYS.profileData)) ?? "{}",
    );

    expect(routines).toHaveLength(2);
    expect(routines[0].name).toBe("Actual");
    expect(weights).toHaveLength(2);
    expect(weights[0].weightKg).toBe(72);
    expect(profile).toMatchObject({
      name: "Test",
      weight: "71.5",
      targetWeight: "68",
    });
  });

  it("replaces only selected categories", async () => {
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.fitnessRoutines, JSON.stringify([{ id: "old-strength" }])],
      [
        STORAGE_KEYS.savedCardioWorkouts,
        JSON.stringify([{ id: "keep-cardio" }]),
      ],
    ]);
    const preview = createPreview({
      strengthRoutines: [{ id: "new-strength" }],
      cardioRoutines: [{ id: "new-cardio" }],
    });
    const selection = createCategorySelection(false);
    selection.strengthRoutines = true;

    await importBackup(preview, selection, "replace");

    expect(await AsyncStorage.getItem(STORAGE_KEYS.fitnessRoutines)).toBe(
      JSON.stringify([{ id: "new-strength" }]),
    );
    expect(await AsyncStorage.getItem(STORAGE_KEYS.savedCardioWorkouts)).toBe(
      JSON.stringify([{ id: "keep-cardio" }]),
    );
  });

  it("previews a valid selected backup file", async () => {
    const backup = {
      format: "dooit-backup",
      version: 1,
      exportedAt: "2026-08-30T12:00:00.000Z",
      data: {
        strengthRoutines: [{ id: "routine-1" }],
        workoutHistory: { strength: [{ routineId: "routine-1" }], cardio: [] },
      },
    };
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: "dooit-backup.json",
          uri: "file:///cache/dooit-backup.json",
          size: 500,
          mimeType: "application/json",
        },
      ],
    });
    jest
      .mocked(FileSystem.readAsStringAsync)
      .mockResolvedValue(JSON.stringify(backup));

    const preview = await pickBackup();

    expect(preview?.available).toEqual({
      strengthRoutines: true,
      cardioRoutines: false,
      workoutHistory: true,
      bodyWeight: false,
    });
    expect(preview?.counts.strengthRoutines).toBe(1);
    expect(preview?.counts.workoutHistory).toBe(1);
  });

  it("rejects a corrupt JSON backup file", async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: "dooit-backup.json",
          uri: "file:///cache/dooit-backup.json",
          size: 500,
          mimeType: "application/json",
        },
      ],
    });
    jest
      .mocked(FileSystem.readAsStringAsync)
      .mockResolvedValue("{ this is not json");

    await expect(pickBackup()).rejects.toMatchObject<Partial<BackupError>>({
      code: "invalid-file",
    });
  });

  it("rejects an unsupported backup version", async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: "dooit-backup.json",
          uri: "file:///cache/dooit-backup.json",
          size: 500,
          mimeType: "application/json",
        },
      ],
    });
    jest.mocked(FileSystem.readAsStringAsync).mockResolvedValue(
      JSON.stringify({
        format: "dooit-backup",
        version: 2,
        exportedAt: "2026-08-30T12:00:00.000Z",
        data: {},
      }),
    );

    await expect(pickBackup()).rejects.toMatchObject<Partial<BackupError>>({
      code: "unsupported-version",
    });
  });
});
