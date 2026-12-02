import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Percent,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader, Panel, STATUS_COLOR, StatCard } from "@/components/discipline/ui";
import { Button } from "@/components/ui/button";
import { reviewsQueryOptions } from "@/lib/data";
import {
  addDays,
  dayStatus,
  isDateKey,
  keyToLocalDate,
  startOfWeek,
  toDateKey,
  weeklySummary,
  weekStats,
} from "@/lib/discipline";

export const Route = createFileRoute("/_authenticated/weekly")({
  validateSearch: (s: Record<string, unknown>): { week?: string } => {
    const week = s["week"];
    return isDateKey(week) ? { week } : {};
  },
  head: () => ({
    meta: [
      { title: "Weekly reports — Discipline365" },
      { name: "description", content: "Your discipline week by week." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Weekly reports — Discipline365" },
      { property: "og:description", content: "Your discipline week by week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WeeklyPage,
});

const TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

function WeeklyPage() {
  const search = Route.useSearch();
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const today = toDateKey(new Date());
  const thisWeek = startOfWeek(today);
  const start = startOfWeek(search.week ?? today);
  const week = weekStats(reviews, start, today);
  const previous = weekStats(reviews, addDays(start, -7), today);
  const diff = week.percentage - previous.percentage;
  const hasPrevious = previous.reviews.length > 0;

  const chart = week.days.map((d) => ({
    day: format(keyToLocalDate(d.date), "EEE"),
    score: d.review?.percentage ?? 0,
    status: dayStatus(d.review?.percentage),
    reviewed: d.review !== null,
  }));

  return (
    <div>
      <PageHeader
        title="Weekly report"
        description={`${format(keyToLocalDate(week.start), "d MMM")} – ${format(keyToLocalDate(week.end), "d MMM yyyy")}`}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="icon" aria-label="Previous week">
              <Link to="/weekly" search={{ week: addDays(start, -7) }}>
                <ChevronLeft />
              </Link>
            </Button>
            {start < thisWeek ? (
              <Button asChild variant="outline" size="icon" aria-label="Next week">
                <Link to="/weekly" search={{ week: addDays(start, 7) }}>
                  <ChevronRight />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="icon" aria-label="Next week" disabled>
                <ChevronRight />
              </Button>
            )}
          </div>
        }
      />

      <Panel className="mb-6 border-primary/30 bg-primary/5">
        <p className="text-sm leading-relaxed sm:text-base" data-testid="weekly-summary">
          {weeklySummary(week, previous)}
        </p>
      </Panel>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Weekly completion"
          value={`${week.percentage}%`}
          hint={`${week.reviews.length} of ${week.countedDays} days reviewed`}
          icon={Percent}
          accent
        />
        <StatCard
          label="Rules completed"
          value={week.completedRules}
          hint={`out of ${week.possibleRules} possible`}
          icon={ListChecks}
        />
        <StatCard
          label="Most consistent rule"
          value={
            <span className="text-base sm:text-lg">{week.mostConsistent?.rule.title ?? "—"}</span>
          }
          hint={
            week.mostConsistent
              ? `${week.mostConsistent.completed} of ${week.mostConsistent.total} reviewed days`
              : "No data yet"
          }
          icon={ShieldCheck}
        />
        <StatCard
          label="Most missed rule"
          value={<span className="text-base sm:text-lg">{week.mostMissed?.rule.title ?? "—"}</span>}
          hint={
            week.mostMissed
              ? `missed ${week.mostMissed.total - week.mostMissed.completed} of ${week.mostMissed.total} reviewed days`
              : week.reviews.length > 0
                ? "Nothing missed"
                : "No data yet"
          }
          icon={Target}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel>
          <h2 className="mb-4 text-lg font-semibold">Daily performance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={TICK} />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={TICK}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--popover-foreground)",
                    fontSize: 12,
                  }}
                  formatter={(value, _name, item) => [
                    (item.payload as { reviewed: boolean }).reviewed
                      ? `${String(value)}%`
                      : "No review",
                    "Score",
                  ]}
                />
                <Bar dataKey="score" radius={[8, 8, 0, 0]} minPointSize={3}>
                  {chart.map((d) => (
                    <Cell key={d.day} fill={STATUS_COLOR[d.status]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-semibold">Compared with last week</h2>
          <div className="space-y-4">
            <CompareRow label="This week" value={week.percentage} />
            <CompareRow label="Last week" value={previous.percentage} muted />
          </div>
          <p className="mt-5 flex items-center gap-2 text-sm">
            {!hasPrevious ? (
              <span className="text-muted-foreground">No reviews last week to compare with.</span>
            ) : diff >= 0 ? (
              <>
                <TrendingUp className="size-4 text-primary" aria-hidden="true" />
                <span>{diff === 0 ? "Level with last week" : `Up ${diff} points`}</span>
              </>
            ) : (
              <>
                <TrendingDown className="size-4 text-destructive" aria-hidden="true" />
                <span>Down {Math.abs(diff)} points</span>
              </>
            )}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {week.completedRules} rules this week, {previous.completedRules} last week.
          </p>
        </Panel>
      </div>
    </div>
  );
}

function CompareRow({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: number;
  muted?: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{value}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
        <div
          className={
            muted ? "h-full rounded-full bg-muted-foreground/50" : "h-full rounded-full bg-primary"
          }
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
