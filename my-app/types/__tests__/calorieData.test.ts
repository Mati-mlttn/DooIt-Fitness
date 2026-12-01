import { calculateCalories, getIntensityMET } from "../calorieData";

describe("getIntensityMET", () => {
  it("returns the MET value for the requested intensity", () => {
    expect(getIntensityMET("H1PESYI", "low")).toBe(6);
    expect(getIntensityMET("H1PESYI", "medium")).toBe(8);
    expect(getIntensityMET("H1PESYI", "high")).toBe(10);
  });

  it("defaults to medium intensity", () => {
    expect(getIntensityMET("H1PESYI")).toBe(8);
  });

  it("returns the fallback MET for unknown exercises", () => {
    expect(getIntensityMET("unknown-id")).toBe(5);
  });
});

describe("calculateCalories", () => {
  it("scales by MET, body weight and duration", () => {
    // 8 MET * 70 kg * 0.5 h = 280 kcal
    expect(calculateCalories(8, 70, 30)).toBe(280);
  });

  it("rounds to the nearest integer", () => {
    expect(calculateCalories(5.5, 61, 20)).toBe(112);
  });

  it("returns 0 for no duration", () => {
    expect(calculateCalories(8, 70, 0)).toBe(0);
  });
});
