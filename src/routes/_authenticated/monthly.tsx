import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  Percent,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { RULE_ICONS } from "@/components/discipline/rule-icons";
import { PageHeader, Panel, StatCard } from "@/components/discipline/ui";
import { Button } from "@/components/ui/button";
import { reviewsQueryOptions } from "@/lib/data";
import {
  addMonths,
  computeStreaks,
  isMonthKey,
  keyToLocalDate,
  monthKey,
  monthStats,
  toDateKey,
  type Review,
} from "@/lib/discipline";

export const Route = createFileRoute("/_authenticated/monthly")({
  validateSearch: (s: Record<string, unknown>): { month?: string } => {
    const month = s["month"];
    return isMonthKey(month) ? { month } : {};
  },
  head: () => ({
    meta: [
      { title: "Monthly reports — Discipline365" },
      { name: "description", content: "Your discipline month by month." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Monthly reports — Discipline365" },
      { property: "og:description", content: "Your discipline month by month." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MonthlyPage,
});

const TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
const dayLabel = (review: Review | null) =>
  review ? format(keyToLocalDate(review.date), "EEE d MMM") : "No reviews yet";

function MonthlyPage() {
  const search = Route.useSearch();
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const today = toDateKey(new Date());
  const month = search.month ?? monthKey(today);
  const stats = monthStats(reviews, month);
  const streaks = computeStreaks(
    reviews.map((r) => r.date),
    today,
  );
  const chart = stats.days.map((d) => ({
    day: Number(d.date.slice(8)),
    score: d.review ? d.review.percentage : null,
  }));
  const empty = stats.reviews.length === 0;

  return (
    <div>
      <PageHeader
        title="Monthly report"
        description={format(keyToLocalDate(`${month}-01`), "MMMM yyyy")}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="icon" aria-label="Previous month">
              <Link to="/monthly" search={{ month: addMonths(month, -1) }}>
                <ChevronLeft />
              </Link>
            </Button>
            {month < monthKey(today) ? (
              <Button asChild variant="outline" size="icon" aria-label="Next month">
                <Link to="/monthly" search={{ month: addMonths(month, 1) }}>
                  <ChevronRight />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="icon" aria-label="Next month" disabled>
                <ChevronRight />
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Average discipline score"
          value={empty ? "—" : `${stats.averagePercentage}%`}
          hint="across reviewed days"
          icon={Percent}
          accent
        />
        <StatCard
          label="Days reviewed"
          value={stats.reviews.length}
          hint={`of ${stats.days.length} days this month`}
          icon={CalendarCheck}
        />
        <StatCard
          label="Current streak"
          value={streaks.current}
          hint="days in a row"
          icon={Flame}
          accent
        />
        <StatCard
          label="Longest streak"
          value={streaks.longest}
          hint="days in a row, all time"
          icon={Trophy}
        />
        <StatCard
          label="Best day"
          value={stats.best ? `${stats.best.percentage}%` : "—"}
          hint={dayLabel(stats.best)}
          icon={ArrowUp}
        />
        <StatCard
          label="Lowest day"
          value={stats.lowest ? `${stats.lowest.percentage}%` : "—"}
          hint={dayLabel(stats.lowest)}
          icon={ArrowDown}
        />
      </div>

      <Panel className="mt-6">
        <h2 className="mb-4 text-lg font-semibold">Monthly progress</h2>
        {empty ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No reviews were submitted this month.
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="monthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} interval={2} tick={TICK} />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={TICK}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--popover-foreground)",
                    fontSize: 12,
                  }}
                  labelFormatter={(day) => `Day ${String(day)}`}
                  formatter={(value) => [`${String(value)}%`, "Score"]}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  fill="url(#monthFill)"
                  dot={{ r: 3, fill: "var(--primary)", strokeWidth: 0 }}
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel className="mt-6">
        <h2 className="mb-4 text-lg font-semibold">Rule completion rates</h2>
        {empty ? (
          <p className="text-sm text-muted-foreground">Rates appear once a review is submitted.</p>
        ) : (
          <ul className="space-y-3.5">
            {stats.rates.map((rate) => {
              const Icon = RULE_ICONS[rate.rule.id];
              return (
                <li key={rate.rule.id}>
                  <div className="mb-1.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 text-sm">
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">
                      {rate.rule.number}. {rate.rule.title}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {rate.rate}%{" "}
                      <span className="font-normal text-muted-foreground">
                        ({rate.completed}/{rate.total})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500"
                      style={{ width: `${rate.rate}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
