import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  CalendarCheck,
  CheckCircle2,
  Flame,
  ListChecks,
  Loader2,
  Lock,
  Pencil,
  Percent,
  Trophy,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ReflectionFields, type Reflections } from "@/components/discipline/reflection-fields";
import { RuleChecklist } from "@/components/discipline/rule-checklist";
import { Panel, ProgressBar, StatCard } from "@/components/discipline/ui";
import { Button } from "@/components/ui/button";
import { profileQueryOptions, reviewsQueryOptions, saveReview } from "@/lib/data";
import {
  completionPercentage,
  countCompleted,
  emptyRuleStates,
  greetingForHour,
  keyToLocalDate,
  messageForDay,
  overallStats,
  toDateKey,
  TOTAL_RULES,
  type Review,
  type RuleStates,
} from "@/lib/discipline";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Discipline365" },
      { name: "description", content: "Tonight's checklist, your progress and your streak." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Dashboard — Discipline365" },
      {
        property: "og:description",
        content: "Tonight's checklist, your progress and your streak.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const { data: profile } = useSuspenseQuery(profileQueryOptions);
  const now = useNow();
  const today = toDateKey(now);
  const todayReview = reviews.find((r) => r.date === today) ?? null;
  const stats = overallStats(reviews, today);
  const firstName = profile.full_name.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {format(keyToLocalDate(today), "EEEE, d MMMM yyyy")}
          </p>
          <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">
            {greetingForHour(now.getHours())}
            {firstName ? <span className="text-muted-foreground"> {firstName}</span> : null}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
            {messageForDay(today)}
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3">
          <Flame className="size-7 text-primary" aria-hidden="true" />
          <div>
            <p
              className="font-display text-2xl leading-none font-semibold"
              data-testid="current-streak"
            >
              {stats.currentStreak} {stats.currentStreak === 1 ? "day" : "days"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Current streak</p>
          </div>
        </div>
      </header>

      <TodayReview key={today} today={today} review={todayReview} userId={user.id} />

      <section aria-label="Streak tracker">
        <h2 className="mb-3 text-lg font-semibold">Streak tracker</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard
            label="Current streak"
            value={stats.currentStreak}
            hint="days in a row"
            icon={Flame}
            accent
          />
          <StatCard
            label="Longest streak"
            value={stats.longestStreak}
            hint="days in a row"
            icon={Trophy}
          />
          <StatCard
            label="Days reviewed"
            value={stats.totalDaysReviewed}
            hint="in total"
            icon={CalendarCheck}
          />
          <StatCard
            label="Rules completed"
            value={stats.totalCompletedRules}
            hint="in total"
            icon={ListChecks}
          />
          <StatCard
            label="Average score"
            value={`${stats.averagePercentage}%`}
            hint="per reviewed day"
            icon={Percent}
          />
        </div>
      </section>
    </div>
  );
}

function reflectionsOf(review: Review | null): Reflections {
  return {
    well: review?.reflectionWell ?? "",
    improvement: review?.reflectionImprovement ?? "",
    gratitude: review?.reflectionGratitude ?? "",
  };
}

function TodayReview({
  today,
  review,
  userId,
}: {
  today: string;
  review: Review | null;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const [states, setStates] = useState<RuleStates>(() => review?.states ?? emptyRuleStates());
  const [reflections, setReflections] = useState<Reflections>(() => reflectionsOf(review));
  const [editing, setEditing] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  const locked = review !== null && !editing;
  const completed = countCompleted(states);
  const percentage = completionPercentage(states);
  const remaining = TOTAL_RULES - completed;

  const mutation = useMutation({
    mutationFn: saveReview,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reviewsQueryOptions.queryKey });
      setEditing(false);
      setCelebrate(true);
    },
    onError: (error) => toast.error(error.message),
  });

  const cancelEdit = () => {
    setStates(review?.states ?? emptyRuleStates());
    setReflections(reflectionsOf(review));
    setEditing(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
      <Panel>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Tonight's checklist</h2>
          {locked ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCelebrate(false);
                setEditing(true);
              }}
            >
              <Pencil aria-hidden="true" />
              Edit review
            </Button>
          ) : null}
        </div>
        {locked ? (
          <p className="mb-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            Today's review is saved and locked. Use Edit review to change it.
          </p>
        ) : null}
        <RuleChecklist
          states={states}
          disabled={locked || mutation.isPending}
          onToggle={(id) => setStates((prev) => ({ ...prev, [id]: !prev[id] }))}
        />
      </Panel>

      <div className="space-y-6 lg:sticky lg:top-6">
        <Panel>
          <h2 className="text-lg font-semibold">Daily progress</h2>
          <div className="mt-4 flex items-end justify-between gap-3">
            <p
              className="font-display text-4xl font-semibold tracking-tight"
              data-testid="completed-count"
            >
              {completed}/{TOTAL_RULES}
              <span className="ml-2 text-base font-medium text-muted-foreground">completed</span>
            </p>
            <p
              className="font-display text-2xl font-semibold text-primary"
              data-testid="daily-percentage"
            >
              {percentage}%
            </p>
          </div>
          <div className="mt-4">
            <ProgressBar value={percentage} label="Daily discipline" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {percentage}% daily discipline ·{" "}
            {remaining === 0
              ? "nothing left"
              : `${remaining} ${remaining === 1 ? "rule" : "rules"} remaining`}
          </p>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-semibold">Daily reflection</h2>
          <ReflectionFields
            idPrefix="today"
            values={reflections}
            disabled={locked}
            onChange={(key, value) => setReflections((prev) => ({ ...prev, [key]: value }))}
          />
        </Panel>

        {celebrate ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4"
          >
            <CheckCircle2
              className="size-9 shrink-0 animate-pop-in text-primary"
              aria-hidden="true"
            />
            <div className="animate-rise">
              <p className="font-semibold">Another day of discipline completed!</p>
              <p className="text-sm text-muted-foreground">
                {percentage}% today. Rest well and come back tomorrow.
              </p>
            </div>
          </div>
        ) : null}

        {locked ? null : (
          <div className="flex flex-col gap-2">
            <Button
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  userId,
                  date: today,
                  states,
                  reflectionWell: reflections.well,
                  reflectionImprovement: reflections.improvement,
                  reflectionGratitude: reflections.gratitude,
                })
              }
              className="h-14 w-full rounded-2xl text-sm font-bold tracking-[0.12em] shadow-glow"
            >
              {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {review ? "SAVE CHANGES" : "COMPLETE TODAY'S REVIEW"}
            </Button>
            {review ? (
              <Button variant="ghost" disabled={mutation.isPending} onClick={cancelEdit}>
                Cancel
              </Button>
            ) : (
              <p className="text-center text-xs text-muted-foreground">
                You can submit with rules missed. Honesty counts more than a perfect score.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
