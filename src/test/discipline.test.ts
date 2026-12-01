import { describe, expect, it } from "vitest";

import {
  completionPercentage,
  computeStreaks,
  dayStatus,
  emptyRuleStates,
  parseRuleStates,
  RULES,
  weekStats,
  type Review,
  type RuleId,
} from "@/lib/discipline";

function review(date: string, done: number): Review {
  const states = emptyRuleStates();
  RULES.slice(0, done).forEach((r) => (states[r.id] = true));
  return {
    id: date,
    date,
    states,
    completed: done,
    percentage: done * 10,
    reflectionWell: "",
    reflectionImprovement: "",
    reflectionGratitude: "",
    submittedAt: `${date}T21:00:00Z`,
    updatedAt: `${date}T21:00:00Z`,
  };
}

describe("daily rules", () => {
  it("has exactly 10 fixed rules numbered 1 to 10", () => {
    expect(RULES.map((r) => r.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("scores 8 of 10 completed rules as 80%", () => {
    const states = emptyRuleStates();
    RULES.slice(0, 8).forEach((r) => (states[r.id] = true));
    expect(completionPercentage(states)).toBe(80);
  });

  it("treats anything but a stored true as missed", () => {
    const states = parseRuleStates({ read_quran: true, drink_water: "yes", bogus: true });
    expect(states.read_quran).toBe(true);
    expect(states.drink_water).toBe(false);
    expect(Object.keys(states)).toHaveLength(10);
  });
});

describe("calendar colour bands", () => {
  it.each([
    [100, "full"],
    [99, "high"],
    [70, "high"],
    [69, "mid"],
    [40, "mid"],
    [39, "low"],
    [10, "low"],
    [null, "none"],
  ] as const)("%s%% is %s", (pct, status) => {
    expect(dayStatus(pct)).toBe(status);
  });
});

describe("streaks", () => {
  it("counts consecutive reviewed days ending today", () => {
    const s = computeStreaks(["2026-03-01", "2026-03-02", "2026-03-03"], "2026-03-03");
    expect(s).toEqual({ current: 3, longest: 3 });
  });

  it("keeps the streak alive while today is not reviewed yet", () => {
    expect(computeStreaks(["2026-03-01", "2026-03-02"], "2026-03-03").current).toBe(2);
  });

  it("breaks the current streak after a missed day but keeps the longest", () => {
    const s = computeStreaks(
      ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-05"],
      "2026-03-05",
    );
    expect(s).toEqual({ current: 1, longest: 3 });
  });

  it("is zero when the last review was two or more days ago", () => {
    expect(computeStreaks(["2026-03-01"], "2026-03-03").current).toBe(0);
  });

  it("counts a low-score day as a reviewed day", () => {
    const reviews = [review("2026-03-02", 0), review("2026-03-03", 10)];
    expect(
      computeStreaks(
        reviews.map((r) => r.date),
        "2026-03-03",
      ).current,
    ).toBe(2);
  });
});

describe("weekly score", () => {
  it("counts a past day without a review as zero and ignores future days", () => {
    // Week of Mon 2 Mar 2026; today is Wed 4 Mar, not yet reviewed.
    const week = weekStats([review("2026-03-02", 10)], "2026-03-02", "2026-03-04");
    expect(week.countedDays).toBe(2);
    expect(week.completedRules).toBe(10);
    expect(week.percentage).toBe(50);
  });

  it("names the most missed and most consistent rules", () => {
    const a = review("2026-03-02", 10);
    const b = review("2026-03-03", 10);
    const missed: RuleId = "read_quran";
    b.states[missed] = false;
    const week = weekStats([a, b], "2026-03-02", "2026-03-08");
    expect(week.mostMissed?.rule.id).toBe(missed);
    expect(week.mostConsistent?.rule.id).toBe("no_pornography");
  });
});
