import { useSyncExternalStore } from "react";
import {
  getProfilePhoto,
  subscribeProfilePhoto,
} from "@/services/ProfilePhotoService";

export function useProfilePhoto() {
  return useSyncExternalStore(
    subscribeProfilePhoto,
    getProfilePhoto,
    getProfilePhoto,
  );
}
