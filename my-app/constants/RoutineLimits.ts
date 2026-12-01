export const MIN_REPS = 5;
export const MAX_REPS = 20;
export const DEFAULT_REPS = 8;
export const MAX_SETS_PER_EXERCISE = 10;
export const MAX_ROUTINE_NAME_LENGTH = 20;
export const MAX_CUSTOM_EXERCISE_NAME_LENGTH = 30;

export type ExerciseSetValueUpdate =
  | number
  | ((currentValue: number) => number);
