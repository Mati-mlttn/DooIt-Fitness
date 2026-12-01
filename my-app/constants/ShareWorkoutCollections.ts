import { ImageSourcePropType } from "react-native";

export interface ShareCardData {
  image: ImageSourcePropType;
  backgroundColor: string;
  textColor: string;
  logoVariant: "dark" | "light";
}

export interface ShareCardCollection {
  id: string;
  nameKey: string;
  cards: ShareCardData[];
}

const createCard = (
  image: ImageSourcePropType,
  backgroundColor: string,
  logoVariant: ShareCardData["logoVariant"] = "dark",
  textColor = logoVariant === "light" ? "#FFFFFF" : "#141414",
): ShareCardData => ({
  image,
  backgroundColor,
  textColor,
  logoVariant,
});

// Public snapshot: neutral placeholders replace the commissioned artwork.
export const SHARE_WORKOUT_COLLECTIONS: ShareCardCollection[] = [
  {
    id: "original",
    nameKey: "ShareWorkoutScreen.collections.original",
    cards: [
      createCard(
        require("@/assets/images/share/placeholder/placeholder-1.png"),
        "#FDFF20",
      ),
      createCard(
        require("@/assets/images/share/placeholder/placeholder-2.png"),
        "#3071FF",
        "light",
      ),
      createCard(
        require("@/assets/images/share/placeholder/placeholder-3.png"),
        "#78AFFF",
        "light",
      ),
    ],
  },
];
