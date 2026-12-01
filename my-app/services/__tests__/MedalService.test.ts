import { MedalService, type UserStats } from "../MedalService";
import type { Medal } from "../../types/medals";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const stats: UserStats = {
  totalMinutes: 120,
  monthsUsing: 3,
  uniqueMuscles: 5,
  totalRoutines: 4,
  totalSets: 40,
};

const medal = (category: Medal["category"], requirement: number): Medal => ({
  id: `${category}-${requirement}`,
  name: "",
  description: "",
  category,
  tier: "bronze",
  requirement,
  image: 0,
  unlocked: false,
});

describe("MedalService.getStatValue", () => {
  it("maps each category to its stat", () => {
    expect(MedalService.getStatValue("minutes", stats)).toBe(120);
    expect(MedalService.getStatValue("months", stats)).toBe(3);
    expect(MedalService.getStatValue("muscles", stats)).toBe(5);
    expect(MedalService.getStatValue("routines", stats)).toBe(4);
    expect(MedalService.getStatValue("sets", stats)).toBe(40);
  });

  it("returns 0 for unknown categories", () => {
    expect(MedalService.getStatValue("unknown", stats)).toBe(0);
  });
});

describe("MedalService.checkMedalRequirement", () => {
  it("unlocks when the stat reaches the requirement", () => {
    expect(
      MedalService.checkMedalRequirement(medal("minutes", 120), stats),
    ).toBe(true);
    expect(MedalService.checkMedalRequirement(medal("sets", 40), stats)).toBe(
      true,
    );
  });

  it("stays locked below the requirement", () => {
    expect(
      MedalService.checkMedalRequirement(medal("minutes", 121), stats),
    ).toBe(false);
  });

  it("returns false for unknown categories", () => {
    const unknown = { ...medal("minutes", 0), category: "unknown" as never };
    expect(MedalService.checkMedalRequirement(unknown, stats)).toBe(false);
  });
});
