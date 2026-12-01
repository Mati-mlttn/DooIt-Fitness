import { STORAGE_KEYS } from "@/constants/storageKeys";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";
import { logger } from "@/utils/logger";

const PHOTO_STORAGE_KEY = STORAGE_KEYS.profilePhotoUri;
const PHOTO_FILE_PREFIX = "profile-photo-";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
};

let photoUri: string | null = null;
let loadPromise: Promise<string | null> | null = null;
const listeners = new Set<() => void>();

const notifyListeners = () => {
  listeners.forEach((listener) => listener());
};

const setPhotoUri = (nextUri: string | null) => {
  if (photoUri === nextUri) return;
  photoUri = nextUri;
  notifyListeners();
};

const resolveExtension = (
  name?: string | null,
  mimeType?: string | null,
  uri?: string | null,
) => {
  const fromName = name?.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;

  const normalizedMime = mimeType?.toLowerCase();
  if (normalizedMime && MIME_EXTENSIONS[normalizedMime]) {
    return MIME_EXTENSIONS[normalizedMime];
  }

  const fromUri = uri?.split(".").pop()?.split("?")[0]?.toLowerCase();
  if (fromUri && /^[a-z0-9]{2,5}$/.test(fromUri)) return fromUri;

  return "jpg";
};

const removeFileIfExists = async (uri: string) => {
  if (Platform.OS === "web" || !uri.startsWith("file://")) return;

  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch (error) {
    logger.error("Failed to delete previous profile photo:", error);
  }
};

// Delete orphaned temporary files from previous photos.
const cleanUpOldPhotoFiles = async (currentUri: string | null) => {
  if (Platform.OS === "web" || !FileSystem.documentDirectory) return;

  try {
    const files = await FileSystem.readDirectoryAsync(
      FileSystem.documentDirectory,
    );
    const oldPhotos = files.filter(
      (file) =>
        file.startsWith(PHOTO_FILE_PREFIX) &&
        `${FileSystem.documentDirectory}${file}` !== currentUri,
    );

    await Promise.all(
      oldPhotos.map((file) =>
        removeFileIfExists(`${FileSystem.documentDirectory}${file}`),
      ),
    );
  } catch (error) {
    logger.error("Failed to clean up old profile photos:", error);
  }
};

const readStoredPhoto = async (): Promise<string | null> => {
  try {
    const storedUri = await AsyncStorage.getItem(PHOTO_STORAGE_KEY);
    if (!storedUri) {
      setPhotoUri(null);
      return null;
    }

    if (Platform.OS !== "web") {
      const fileInfo = await FileSystem.getInfoAsync(storedUri);
      if (!fileInfo.exists) {
        await AsyncStorage.removeItem(PHOTO_STORAGE_KEY);
        setPhotoUri(null);
        return null;
      }
    }

    setPhotoUri(storedUri);
    return storedUri;
  } catch (error) {
    logger.error("Failed to load profile photo:", error);
    return null;
  }
};

const readAsDataUrl = async (uri: string): Promise<string> => {
  const response = await fetch(uri);
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

export const ensureProfilePhotoLoaded = (): Promise<string | null> => {
  if (!loadPromise) {
    loadPromise = readStoredPhoto();
  }
  return loadPromise;
};

export const subscribeProfilePhoto = (listener: () => void) => {
  listeners.add(listener);
  void ensureProfilePhotoLoaded();

  return () => {
    listeners.delete(listener);
  };
};

export const getProfilePhoto = () => photoUri;

export const pickProfilePhoto = async (): Promise<string | null> => {
  await ensureProfilePhotoLoaded();

  const result = await DocumentPicker.getDocumentAsync({
    type: "image/*",
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) return null;

  const asset = result.assets?.[0];
  if (!asset?.uri) return null;

  const previousUri =
    photoUri ?? (await AsyncStorage.getItem(PHOTO_STORAGE_KEY));

  let nextUri: string;

  if (Platform.OS === "web") {
    nextUri = await readAsDataUrl(asset.uri);
  } else {
    const directory = FileSystem.documentDirectory;
    if (!directory) {
      throw new Error("No se pudo acceder al almacenamiento de la app.");
    }

    const extension = resolveExtension(asset.name, asset.mimeType, asset.uri);
    const targetUri = `${directory}${PHOTO_FILE_PREFIX}${Date.now()}.${extension}`;

    await FileSystem.copyAsync({ from: asset.uri, to: targetUri });
    nextUri = targetUri;
  }

  await AsyncStorage.setItem(PHOTO_STORAGE_KEY, nextUri);
  setPhotoUri(nextUri);

  if (previousUri && previousUri !== nextUri) {
    await removeFileIfExists(previousUri);
  }
  void cleanUpOldPhotoFiles(nextUri);

  return nextUri;
};

export const removeProfilePhoto = async (): Promise<void> => {
  await ensureProfilePhotoLoaded();

  const storedUri = photoUri ?? (await AsyncStorage.getItem(PHOTO_STORAGE_KEY));

  await AsyncStorage.removeItem(PHOTO_STORAGE_KEY);
  setPhotoUri(null);

  if (storedUri) {
    await removeFileIfExists(storedUri);
  }
  void cleanUpOldPhotoFiles(null);
};
