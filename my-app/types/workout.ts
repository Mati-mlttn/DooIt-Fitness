export type CardioIntensity = "low" | "medium" | "high";

export interface CardioExercise {
  exerciseId: string;
  name: string;
  gifUrl: string;
  targetMuscles: string[];
  bodyParts: string[];
  equipments: string[];
  instructions?: string[];
  primaryMuscles: string[];
}

export interface RoutineSet {
  reps: number;
  weight?: number;
  [field: string]: number | undefined;
}

export interface RoutineExercise {
  id: string;
  name: string;
  primaryMuscles?: string[];
  targetMuscles?: string[];
  sets: RoutineSet[];
  restTime?: number;
}

export interface ExerciseInput {
  id: string;
  name: string;
  muscle?: string;
  primaryMuscles?: string[];
  targetMuscles?: string[];
  restTime?: number;
  sets?: RoutineSet[];
}

export interface Routine {
  id: string;
  name: string;
  exercises: RoutineExercise[];
  createdAt?: string;
}

export interface SavedCardioExercise {
  exerciseId: string;
  duration: number;
  intensity?: CardioIntensity;
  targetMuscles: string[];
  equipments: string[];
  primaryMuscles?: string[];
  calories?: number;
}

export interface WorkoutDate {
  day: number;
  month: number;
  year: number;
}

export interface WorkoutHistoryExercise {
  name?: string;
  duration?: number;
  calories?: number;
  primaryMuscles?: string[];
  sets?: RoutineSet[];
}

export interface WorkoutHistoryEntry {
  routineName?: string;
  routineId?: string;
  type?: string;
  duration?: number;
  caloriesBurned?: number;
  startTime?: string;
  date: WorkoutDate;
  exercises?: WorkoutHistoryExercise[];
}

export interface CardioHistoryEntry {
  routineName: string;
  routineId?: string;
  type?: "cardio";
  exercises: SavedCardioExercise[];
  date: WorkoutDate;
  duration: number;
  startTime?: string;
  completed?: boolean;
  caloriesBurned?: number;
}

export interface SavedCardioWorkout {
  id: string;
  type: "cardio";
  name: string;
  exercises: SavedCardioExercise[];
  createdAt: string;
  totalDuration: number;
  totalCalories: number;
}
