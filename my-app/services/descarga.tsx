import { STORAGE_KEYS } from "@/constants/storageKeys";
import { useEffect } from "react";
import * as FileSystem from "expo-file-system";
import AsyncStorage from "@react-native-async-storage/async-storage";
import exercises from "../assets/exercises_es.json";
import { logger } from "@/utils/logger";

const BASE_URL = "https://example.com/exercises/";

const cacheImage = async (imageUrl: string, localFileName: string) => {
  const fileUri = `${FileSystem.documentDirectory}${localFileName}`;
  const fileInfo = await FileSystem.getInfoAsync(fileUri);

  if (!fileInfo.exists) {
    try {
      await FileSystem.downloadAsync(imageUrl, fileUri);

      const downloadedImages =
        JSON.parse(
          (await AsyncStorage.getItem(STORAGE_KEYS.downloadedImages)) || "[]",
        ) || [];
      downloadedImages.push(localFileName);
      await AsyncStorage.setItem(
        STORAGE_KEYS.downloadedImages,
        JSON.stringify(downloadedImages),
      );
    } catch (error) {
      logger.error(`Failed to download ${imageUrl}:`, error);
    }
  }
};

const usePreloadImages = () => {
  useEffect(() => {
    const downloadAllImages = async () => {
      const downloadedImages =
        JSON.parse(
          (await AsyncStorage.getItem(STORAGE_KEYS.downloadedImages)) || "[]",
        ) || [];

      for (const exercise of exercises) {
        for (let i = 0; i < 2; i++) {
          const fileName = `${exercise.id}-${i}.jpg`;

          // Only download if the image is not already in the list.
          if (!downloadedImages.includes(fileName)) {
            const imageUrl = `${BASE_URL}${exercise.id}/${i}.jpg`;
            await cacheImage(imageUrl, fileName);
          }
        }
      }
    };

    downloadAllImages();
  }, []);
};

export default usePreloadImages;
