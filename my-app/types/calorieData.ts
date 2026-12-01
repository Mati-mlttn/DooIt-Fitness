export const intensityMETValues: {
  [key: string]: { low: number; medium: number; high: number };
} = {
  H1PESYI: { low: 6.0, medium: 8.0, high: 10.0 },
  f9lVSSI: { low: 5.5, medium: 7.5, high: 9.5 },
  oLrKqDH: { low: 6.0, medium: 8.0, high: 10.0 },
  CcWEoWV: { low: 6.0, medium: 8.0, high: 10.0 },
  y5p0H8a: { low: 6.0, medium: 8.0, high: 10.0 },
  PrQbjvB: { low: 5.0, medium: 7.0, high: 9.0 },
  "6FMU51h": { low: 5.5, medium: 7.5, high: 9.5 },
  j9Q5crt: { low: 4.5, medium: 6.5, high: 8.5 },
  zfNHMN9: { low: 5.0, medium: 7.0, high: 9.0 },
  mr7pkqP: { low: 8.5, medium: 10.5, high: 12.5 },
  ealLwvX: { low: 4.0, medium: 6.0, high: 8.0 },
  rjiM4L3: { low: 4.0, medium: 6.0, high: 8.0 },
  RJgzwny: { low: 5.0, medium: 7.0, high: 9.0 },
  dK9394r: { low: 8.5, medium: 10.5, high: 12.5 },
  Eh2v5Iu: { low: 5.5, medium: 7.5, high: 9.5 },
  e1e76I2: { low: 7.0, medium: 9.0, high: 11.0 },
  "0Yz8WdV": { low: 4.0, medium: 6.0, high: 8.0 },
  km2Ljzj: { low: 3.0, medium: 5.0, high: 7.0 },
  "0JtKWum": { low: 8.5, medium: 10.5, high: 12.5 },
  ia6kIIl: { low: 2.5, medium: 3.5, high: 4.5 },
  fNGumX0: { low: 3.5, medium: 5.5, high: 7.5 },
  a8VDgLw: { low: 3.0, medium: 5.0, high: 7.0 },
  rjtuP6X: { low: 4.0, medium: 6.0, high: 8.0 },
  HtfCpfi: { low: 5.5, medium: 7.5, high: 9.5 },
  J9zIWig: { low: 3.5, medium: 5.5, high: 7.5 },
  gTGciXz: { low: 4.0, medium: 6.0, high: 8.0 },
  ZMB001: { low: 6.0, medium: 8.0, high: 10.0 },
};

// Keep compatibility with existing code.
export const cardioMETValues: { [key: string]: number } = Object.fromEntries(
  Object.entries(intensityMETValues).map(([key, values]) => [
    key,
    values.medium,
  ]),
);

export type CardioIntensity = "low" | "medium" | "high";

export const getIntensityMET = (
  exerciseId: string,
  intensity: CardioIntensity = "medium",
): number => {
  const intensities = intensityMETValues[exerciseId];
  if (!intensities) return 5; // Default value.

  return intensities[intensity] || intensities.medium;
};

export const calculateCalories = (
  met: number,
  weightKg: number,
  minutes: number,
): number => {
  return Math.round(met * weightKg * (minutes / 60));
};
