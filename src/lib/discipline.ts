// Pure rules and calculations for Discipline365. No I/O here so it stays unit-testable.

export type RuleCategoryId = "mental" | "physical" | "spiritual" | "personal";

export const RULE_CATEGORIES: ReadonlyArray<{ id: RuleCategoryId; label: string }> = [
  { id: "mental", label: "Mental Discipline" },
  { id: "physical", label: "Physical Discipline" },
  { id: "spiritual", label: "Spiritual Discipline" },
  { id: "personal", label: "Personal Development" },
];

// The 10 fixed rules. The ids are also the keys stored in daily_reviews.completed_rules
// and checked by the database trigger: never rename one without a migration.
export const RULES = [
  { id: "no_pornography", number: 1, title: "No pornography", category: "mental" },
  { id: "no_masturbation", number: 2, title: "No masturbation", category: "mental" },
  {
    id: "no_social_scrolling",
    number: 3,
    title: "No unnecessary social media scrolling",
    category: "mental",
  },
  { id: "daily_exercise", number: 4, title: "Daily exercise", category: "physical" },
  { id: "walk_30_min", number: 5, title: "Walk for at least 30 minutes", category: "physical" },
  { id: "drink_water", number: 6, title: "Drink enough water", category: "physical" },
  { id: "eat_healthy", number: 7, title: "Eat healthy meals", category: "physical" },
  { id: "daily_prayers", number: 8, title: "Complete all daily prayers", category: "spiritual" },
  { id: "read_quran", number: 9, title: "Read Quran", category: "spiritual" },
  { id: "read_20_min", number: 10, title: "Read at least 20 minutes", category: "personal" },
] as const satisfies ReadonlyArray<{
  id: string;
  number: number;
  title: string;
  category: RuleCategoryId;
}>;

export type Rule = (typeof RULES)[number];
export type RuleId = Rule["id"];
export type RuleStates = Record<RuleId, boolean>;

export const TOTAL_RULES = RULES.length;

export function emptyRuleStates(): RuleStates {
  const states = {} as RuleStates;
  for (const rule of RULES) states[rule.id] = false;
  return states;
}

/** Reads stored rule states defensively: anything that is not literally `true` counts as missed. */
export function parseRuleStates(value: unknown): RuleStates {
  const states = emptyRuleStates();
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const rule of RULES) states[rule.id] = record[rule.id] === true;
  }
  return states;
}

export function countCompleted(states: RuleStates): number {
  return RULES.reduce((sum, rule) => sum + (states[rule.id] ? 1 : 0), 0);
}

/** Completion percentage = (completed rules / 10) × 100. */
export function completionPercentage(states: RuleStates): number {
  return Math.round((countCompleted(states) / TOTAL_RULES) * 100);
}

export type DayStatus = "full" | "high" | "mid" | "low" | "none";

/**
 * Calendar colour bands: 100 green, 70–99 light green, 40–69 yellow, below 40 red,
 * no review grey. A submitted 0% day is red: grey is reserved for days with no review.
 */
export function dayStatus(percentage: number | null | undefined): DayStatus {
  if (percentage == null) return "none";
  if (percentage >= 100) return "full";
  if (percentage >= 70) return "high";
  if (percentage >= 40) return "mid";
  return "low";
}

// ---- Date keys (yyyy-MM-dd in the user's local calendar) ----

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function keyToUtc(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function utcToKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const DAY_MS = 86_400_000;

export function addDays(key: string, days: number): string {
  return utcToKey(keyToUtc(key) + days * DAY_MS);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((keyToUtc(toKey) - keyToUtc(fromKey)) / DAY_MS);
}

/** Monday of the week containing the given day. */
export function startOfWeek(key: string): string {
  const dow = (new Date(keyToUtc(key)).getUTCDay() + 6) % 7;
  return addDays(key, -dow);
}

export function monthKey(key: string): string {
  return key.slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function daysInMonth(month: string): string[] {
  const first = `${month}-01`;
  const next = `${addMonths(month, 1)}-01`;
  const total = daysBetween(first, next);
  return Array.from({ length: total }, (_, i) => addDays(first, i));
}

/** A local Date at noon for formatting a date key without timezone drift. */
export function keyToLocalDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
}

export function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isMonthKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

// ---- Reviews ----

export interface Review {
  id: string;
  date: string;
  states: RuleStates;
  completed: number;
  percentage: number;
  reflectionWell: string;
  reflectionImprovement: string;
  reflectionGratitude: string;
  submittedAt: string;
  updatedAt: string;
}

/**
 * Streaks count consecutive calendar days with a submitted review, whatever the score.
 * The current streak stays alive during a day that has not been reviewed yet, and ends
 * once a full day passes with no review.
 */
export function computeStreaks(
  reviewDates: readonly string[],
  todayKey: string,
): { current: number; longest: number } {
  const dates = new Set(reviewDates);

  let current = 0;
  let cursor = dates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  while (dates.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of [...dates].sort()) {
    run = previous !== null && daysBetween(previous, date) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    previous = date;
  }

  return { current, longest };
}

export interface OverallStats {
  currentStreak: number;
  longestStreak: number;
  totalDaysReviewed: number;
  totalCompletedRules: number;
  averagePercentage: number;
}

export function overallStats(reviews: readonly Review[], todayKey: string): OverallStats {
  const streaks = computeStreaks(
    reviews.map((r) => r.date),
    todayKey,
  );
  const totalCompletedRules = reviews.reduce((sum, r) => sum + r.completed, 0);
  return {
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    totalDaysReviewed: reviews.length,
    totalCompletedRules,
    averagePercentage: averagePercentage(reviews),
  };
}

export function averagePercentage(reviews: readonly Review[]): number {
  if (reviews.length === 0) return 0;
  return Math.round(reviews.reduce((sum, r) => sum + r.percentage, 0) / reviews.length);
}

export interface RuleRate {
  rule: Rule;
  completed: number;
  total: number;
  rate: number;
}

/** How often each rule was completed across the given reviews. */
export function ruleRates(reviews: readonly Review[]): RuleRate[] {
  return RULES.map((rule) => {
    const completed = reviews.reduce((sum, r) => sum + (r.states[rule.id] ? 1 : 0), 0);
    return {
      rule,
      completed,
      total: reviews.length,
      rate: reviews.length === 0 ? 0 : Math.round((completed / reviews.length) * 100),
    };
  });
}

export function reviewsInRange(
  reviews: readonly Review[],
  fromKey: string,
  toKey: string,
): Review[] {
  return reviews.filter((r) => r.date >= fromKey && r.date <= toKey);
}

export interface WeekStats {
  start: string;
  end: string;
  days: Array<{ date: string; review: Review | null }>;
  reviews: Review[];
  /** Days of the week that count toward the score so far. */
  countedDays: number;
  completedRules: number;
  possibleRules: number;
  percentage: number;
  mostConsistent: RuleRate | null;
  mostMissed: RuleRate | null;
}

/**
 * Weekly score = completed rules ÷ (10 × days counted). A past day with no review counts
 * as zero; future days never count, and today counts only once it has been reviewed.
 */
export function weekStats(
  reviews: readonly Review[],
  weekStart: string,
  todayKey: string,
): WeekStats {
  const end = addDays(weekStart, 6);
  const byDate = new Map(reviews.map((r) => [r.date, r]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return { date, review: byDate.get(date) ?? null };
  });
  const inWeek = days.flatMap((d) => (d.review ? [d.review] : []));
  const countedDays = days.filter(
    (d) => d.date < todayKey || (d.date === todayKey && d.review !== null),
  ).length;
  const completedRules = inWeek.reduce((sum, r) => sum + r.completed, 0);
  const possibleRules = countedDays * TOTAL_RULES;
  const rates = ruleRates(inWeek);

  let mostConsistent: RuleRate | null = null;
  let mostMissed: RuleRate | null = null;
  if (inWeek.length > 0) {
    for (const rate of rates) {
      if (!mostConsistent || rate.completed > mostConsistent.completed) mostConsistent = rate;
      if (!mostMissed || rate.completed < mostMissed.completed) mostMissed = rate;
    }
    // Nothing was missed when even the weakest rule was completed every reviewed day.
    if (mostMissed && mostMissed.completed === mostMissed.total) mostMissed = null;
    if (mostConsistent && mostConsistent.completed === 0) mostConsistent = null;
  }

  return {
    start: weekStart,
    end,
    days,
    reviews: inWeek,
    countedDays,
    completedRules,
    possibleRules,
    percentage: possibleRules === 0 ? 0 : Math.round((completedRules / possibleRules) * 100),
    mostConsistent,
    mostMissed,
  };
}

/** A short, honest summary of the week, written only from the saved numbers. */
export function weeklySummary(week: WeekStats, previous: WeekStats): string {
  if (week.reviews.length === 0) {
    return week.countedDays === 0
      ? "This week is a blank page. Complete tonight's review to start it strong."
      : "No reviews were submitted this week. One honest review tonight puts you back on track.";
  }
  const parts: string[] = [];
  if (week.percentage >= 90) {
    parts.push(`An outstanding week: ${week.percentage}% of your rules kept.`);
  } else if (week.percentage >= 70) {
    parts.push(`A strong week at ${week.percentage}%. You are building real consistency.`);
  } else if (week.percentage >= 40) {
    parts.push(`A mixed week at ${week.percentage}%. The foundation is there to build on.`);
  } else {
    parts.push(`A hard week at ${week.percentage}%. Showing up to review it still counts.`);
  }
  if (previous.reviews.length > 0) {
    const diff = week.percentage - previous.percentage;
    if (diff > 0) parts.push(`That is ${diff} points up on last week.`);
    else if (diff < 0) parts.push(`That is ${Math.abs(diff)} points down on last week.`);
    else parts.push("That matches last week exactly.");
  }
  const missedDays = week.countedDays - week.reviews.length;
  if (missedDays > 0) {
    parts.push(
      `${missedDays} ${missedDays === 1 ? "day went" : "days went"} without a review, which costs the most.`,
    );
  }
  if (week.mostMissed) {
    parts.push(`Focus next on "${week.mostMissed.rule.title}".`);
  } else {
    parts.push("Not a single rule was missed on the days you reviewed.");
  }
  return parts.join(" ");
}

export interface MonthStats {
  month: string;
  days: Array<{ date: string; review: Review | null }>;
  reviews: Review[];
  averagePercentage: number;
  best: Review | null;
  lowest: Review | null;
  rates: RuleRate[];
}

export function monthStats(reviews: readonly Review[], month: string): MonthStats {
  const byDate = new Map(reviews.map((r) => [r.date, r]));
  const days = daysInMonth(month).map((date) => ({ date, review: byDate.get(date) ?? null }));
  const inMonth = days.flatMap((d) => (d.review ? [d.review] : []));
  let best: Review | null = null;
  let lowest: Review | null = null;
  for (const review of inMonth) {
    if (!best || review.percentage > best.percentage) best = review;
    if (!lowest || review.percentage < lowest.percentage) lowest = review;
  }
  return {
    month,
    days,
    reviews: inMonth,
    averagePercentage: averagePercentage(inMonth),
    best,
    lowest,
    rates: ruleRates(inMonth),
  };
}

const MESSAGES = [
  "Don't count the days. Make the days count.",
  "Discipline is choosing what you want most over what you want now.",
  "Small promises kept daily become the person you are.",
  "You do not rise to your goals. You fall to your habits.",
  "Be honest tonight, and tomorrow gets easier.",
  "One more day of keeping your word to yourself.",
  "Consistency beats intensity. Show up again.",
];

/** One message per calendar day, stable for the whole day. */
export function messageForDay(key: string): string {
  const index = Math.abs(daysBetween("2024-01-01", key)) % MESSAGES.length;
  return MESSAGES[index] ?? MESSAGES[0]!;
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return "Good evening!";
  if (hour < 12) return "Good morning!";
  if (hour < 17) return "Good afternoon!";
  return "Good evening!";
}
