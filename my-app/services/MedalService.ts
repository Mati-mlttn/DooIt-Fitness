import { STORAGE_KEYS } from "@/constants/storageKeys";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Medal, MedalCategory, medalCategories } from "../types/medals";
import { logger } from "@/utils/logger";

export interface UserStats {
  totalMinutes: number;
  monthsUsing: number;
  uniqueMuscles: number;
  totalRoutines: number;
  totalSets: number;
}

interface StoredWorkoutExercise {
  sets?: unknown[];
  primaryMuscles?: string[];
}

interface StoredWorkout {
  duration?: number;
  exercises?: StoredWorkoutExercise[];
  date?: { year: number; month: number; day: number };
}

export class MedalService {
  static async getUserStats(): Promise<UserStats> {
    try {
      const historyData = await AsyncStorage.getItem(
        STORAGE_KEYS.workoutHistory,
      );
      const history: StoredWorkout[] = historyData
        ? JSON.parse(historyData)
        : [];

      const cardioHistoryData = await AsyncStorage.getItem(
        STORAGE_KEYS.cardioWorkoutHistory,
      );
      const cardioHistory: StoredWorkout[] = cardioHistoryData
        ? JSON.parse(cardioHistoryData)
        : [];

      let totalMinutes = 0;
      let totalSets = 0;
      const musclesWorked = new Set<string>();

      history.forEach((workout) => {
        // Total minutes.
        if (workout.duration) {
          totalMinutes += Math.floor(workout.duration / 60);
        }

        // Sets and muscles.
        if (workout.exercises) {
          workout.exercises.forEach((exercise) => {
            if (exercise.sets) {
              totalSets += exercise.sets.length;
            }
            if (
              exercise.primaryMuscles &&
              Array.isArray(exercise.primaryMuscles)
            ) {
              exercise.primaryMuscles.forEach((muscle) => {
                musclesWorked.add(muscle);
              });
            }
          });
        }
      });

      cardioHistory.forEach((workout) => {
        // Total cardio minutes.
        if (workout.duration) {
          totalMinutes += Math.floor(workout.duration / 60);
        }

        if (workout.exercises) {
          workout.exercises.forEach((exercise) => {
            if (
              exercise.primaryMuscles &&
              Array.isArray(exercise.primaryMuscles)
            ) {
              exercise.primaryMuscles.forEach((muscle) => {
                musclesWorked.add(muscle);
              });
            }
          });
        }
      });

      let monthsUsing = 0;
      const allWorkouts = [...history, ...cardioHistory];

      if (allWorkouts.length > 0) {
        // Find the oldest date across both workout types.
        const workoutTimes = allWorkouts.flatMap((workout) => {
          if (!workout.date) return [];
          return [
            new Date(
              workout.date.year,
              workout.date.month - 1,
              workout.date.day,
            ).getTime(),
          ];
        });

        if (workoutTimes.length > 0) {
          const earliestTime = Math.min(...workoutTimes);
          const now = new Date();
          const diffTime = Math.abs(now.getTime() - earliestTime);
          monthsUsing = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 30));
        }
      }

      return {
        totalMinutes,
        monthsUsing,
        uniqueMuscles: musclesWorked.size,
        totalRoutines: history.length + cardioHistory.length, // Sumar ambos tipos de rutinas
        totalSets,
      };
    } catch (error) {
      logger.error("Error calculating user stats:", error);
      return {
        totalMinutes: 0,
        monthsUsing: 0,
        uniqueMuscles: 0,
        totalRoutines: 0,
        totalSets: 0,
      };
    }
  }

  static async getUnlockedMedals(): Promise<{ [key: string]: Medal }> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.unlockedMedals);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  static async saveMedal(medal: Medal): Promise<void> {
    try {
      const unlockedMedals = await this.getUnlockedMedals();
      medal.unlocked = true;
      medal.unlockedAt = new Date().toISOString();
      unlockedMedals[medal.id] = medal;
      await AsyncStorage.setItem(
        STORAGE_KEYS.unlockedMedals,
        JSON.stringify(unlockedMedals),
      );
    } catch (error) {
      logger.error("Error saving medal:", error);
    }
  }

  static async checkAndUnlockMedals(): Promise<Medal[]> {
    try {
      const stats = await this.getUserStats();
      const unlockedMedals = await this.getUnlockedMedals();
      const newUnlocks: Medal[] = [];

      for (const category of medalCategories) {
        for (const medal of category.medals) {
          const alreadyUnlocked = !!unlockedMedals[medal.id];
          const meetsRequirement = this.checkMedalRequirement(medal, stats);

          if (!alreadyUnlocked && meetsRequirement) {
            await this.saveMedal(medal);
            newUnlocks.push(medal);
          }
        }
      }

      return newUnlocks;
    } catch (error) {
      logger.error("Error checking medals:", error);
      return [];
    }
  }

  static getStatValue(category: string, stats: UserStats): number {
    switch (category) {
      case "minutes":
        return stats.totalMinutes;
      case "months":
        return stats.monthsUsing;
      case "muscles":
        return stats.uniqueMuscles;
      case "routines":
        return stats.totalRoutines;
      case "sets":
        return stats.totalSets;
      default:
        return 0;
    }
  }

  static checkMedalRequirement(medal: Medal, stats: UserStats): boolean {
    switch (medal.category) {
      case "minutes":
        return stats.totalMinutes >= medal.requirement;
      case "months":
        return stats.monthsUsing >= medal.requirement;
      case "muscles":
        return stats.uniqueMuscles >= medal.requirement;
      case "routines":
        return stats.totalRoutines >= medal.requirement;
      case "sets":
        return stats.totalSets >= medal.requirement;
      default:
        return false;
    }
  }

  static async getMedalsWithProgress(): Promise<MedalCategory[]> {
    try {
      const stats = await this.getUserStats();
      const unlockedMedals = await this.getUnlockedMedals();

      return medalCategories.map((category) => ({
        ...category,
        medals: category.medals.map((medal) => {
          const unlocked = !!unlockedMedals[medal.id];
          let progress = 0;

          switch (medal.category) {
            case "minutes":
              progress = Math.min(stats.totalMinutes / medal.requirement, 1);
              break;
            case "months":
              progress = Math.min(stats.monthsUsing / medal.requirement, 1);
              break;
            case "muscles":
              progress = Math.min(stats.uniqueMuscles / medal.requirement, 1);
              break;
            case "routines":
              progress = Math.min(stats.totalRoutines / medal.requirement, 1);
              break;
            case "sets":
              progress = Math.min(stats.totalSets / medal.requirement, 1);
              break;
          }

          return {
            ...medal,
            unlocked,
            unlockedAt: unlockedMedals[medal.id]?.unlockedAt,
            progress,
          };
        }),
      }));
    } catch (error) {
      logger.error("Error getting medals with progress:", error);
      return medalCategories;
    }
  }
}
