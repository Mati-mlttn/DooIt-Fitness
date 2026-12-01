import type { ImageSourcePropType } from "react-native";

export interface Medal {
  id: string;
  name: string;
  description: string;
  category: "minutes" | "months" | "muscles" | "routines" | "sets";
  tier: "bronze" | "silver" | "gold";
  requirement: number;
  image: ImageSourcePropType;
  unlocked: boolean;
  unlockedAt?: string;
  progress?: number;
}

export interface MedalCategory {
  id: string;
  nameKey: string;
  descriptionKey: string;
  icon: string;
  color: string;
  medals: Medal[];
}

export const medalCategories: MedalCategory[] = [
  {
    id: "minutes",
    nameKey: "medals.categories.minutes.name",
    descriptionKey: "medals.categories.minutes.description",
    icon: "timer-outline",
    color: "#FF6B6B",
    medals: [
      {
        id: "minutes_60",
        name: "medals.minutes.beginner.name",
        description: "medals.minutes.beginner.description",
        category: "minutes",
        tier: "bronze",
        requirement: 1000,
        image: require("../assets/medals/minutes/bronze.png"),
        unlocked: false,
      },
      {
        id: "minutes_300",
        name: "medals.minutes.dedicated.name",
        description: "medals.minutes.dedicated.description",
        category: "minutes",
        tier: "silver",
        requirement: 10000,
        image: require("../assets/medals/minutes/silver.png"),
        unlocked: false,
      },
      {
        id: "minutes_600",
        name: "medals.minutes.committed.name",
        description: "medals.minutes.committed.description",
        category: "minutes",
        tier: "gold",
        requirement: 100000,
        image: require("../assets/medals/minutes/gold.png"),
        unlocked: false,
      },
    ],
  },
  {
    id: "muscles",
    nameKey: "medals.categories.muscles.name",
    descriptionKey: "medals.categories.muscles.description",
    icon: "fitness-outline",
    color: "#45B7D1",
    medals: [
      {
        id: "muscles_3",
        name: "medals.muscles.explorer.name",
        description: "medals.muscles.explorer.description",
        category: "muscles",
        tier: "bronze",
        requirement: 4,
        image: require("../assets/medals/muscles/bronze.png"),
        unlocked: false,
      },
      {
        id: "muscles_5",
        name: "medals.muscles.diverse.name",
        description: "medals.muscles.diverse.description",
        category: "muscles",
        tier: "silver",
        requirement: 8,
        image: require("../assets/medals/muscles/silver.png"),
        unlocked: false,
      },
      {
        id: "muscles_8",
        name: "medals.muscles.balanced.name",
        description: "medals.muscles.balanced.description",
        category: "muscles",
        tier: "gold",
        requirement: 16,
        image: require("../assets/medals/muscles/gold.png"),
        unlocked: false,
      },
    ],
  },
  {
    id: "routines",
    nameKey: "medals.categories.routines.name",
    descriptionKey: "medals.categories.routines.description",
    icon: "list-outline",
    color: "#96CEB4",
    medals: [
      {
        id: "routines_5",
        name: "medals.routines.beginner.name",
        description: "medals.routines.beginner.description",
        category: "routines",
        tier: "bronze",
        requirement: 20,
        image: require("../assets/medals/routines/bronze.png"),
        unlocked: false,
      },
      {
        id: "routines_25",
        name: "medals.routines.active.name",
        description: "medals.routines.active.description",
        category: "routines",
        tier: "silver",
        requirement: 100,
        image: require("../assets/medals/routines/silver.png"),
        unlocked: false,
      },
      {
        id: "routines_50",
        name: "medals.routines.dedicated.name",
        description: "medals.routines.dedicated.description",
        category: "routines",
        tier: "gold",
        requirement: 700,
        image: require("../assets/medals/routines/gold.png"),
        unlocked: false,
      },
    ],
  },
  {
    id: "sets",
    nameKey: "medals.categories.sets.name",
    descriptionKey: "medals.categories.sets.description",
    icon: "barbell-outline",
    color: "#FFEAA7",
    medals: [
      {
        id: "sets_50",
        name: "medals.sets.starter.name",
        description: "medals.sets.starter.description",
        category: "sets",
        tier: "bronze",
        requirement: 1000,
        image: require("../assets/medals/sets/bronze.png"),
        unlocked: false,
      },
      {
        id: "sets_200",
        name: "medals.sets.strong.name",
        description: "medals.sets.strong.description",
        category: "sets",
        tier: "silver",
        requirement: 2500,
        image: require("../assets/medals/sets/silver.png"),
        unlocked: false,
      },
      {
        id: "sets_500",
        name: "medals.sets.powerful.name",
        description: "medals.sets.powerful.description",
        category: "sets",
        tier: "gold",
        requirement: 5000,
        image: require("../assets/medals/sets/gold.png"),
        unlocked: false,
      },
    ],
  },
];
