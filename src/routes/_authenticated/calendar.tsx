import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReflectionFields, type Reflections } from "@/components/discipline/reflection-fields";
import { RuleChecklist } from "@/components/discipline/rule-checklist";
import { PageHeader, Panel, STATUS_BG, STATUS_LABEL } from "@/components/discipline/ui";
import { Button } from "@/components/ui/button";
import { reviewsQueryOptions, saveReview } from "@/lib/data";
import {
  addMonths,
  completionPercentage,
  daysInMonth,
  dayStatus,
  isDateKey,
  isMonthKey,
  keyToLocalDate,
  monthKey,
  RULES,
  toDateKey,
  type DayStatus,
  type Review,
  type Rule,
  type RuleStates,
} from "@/lib/discipline";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/calendar")({
  validateSearch: (s: Record<string, unknown>): { month?: string; day?: string } => {
    const month = s["month"];
    const day = s["day"];
    return {
      ...(isMonthKey(month) ? { month } : {}),
      ...(isDateKey(day) ? { day } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Calendar — Discipline365" },
      { name: "description", content: "Your daily review history, day by day." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Calendar — Discipline365" },
      { property: "og:description", content: "Your daily review history, day by day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CalendarPage,
});

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEGEND: DayStatus[] = ["full", "high", "mid", "low", "none"];
const ON_STATUS: Record<DayStatus, string> = {
  full: "text-primary-foreground",
  high: "text-primary-foreground",
  mid: "text-primary-foreground",
  low: "text-destructive-foreground",
  none: "text-muted-foreground",
};

function CalendarPage() {
  const search = Route.useSearch();
  const { user } = Route.useRouteContext();
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const today = toDateKey(new Date());
  const month = search.month ?? monthKey(search.day ?? today);
  const selected = search.day ?? (monthKey(today) === month ? today : null);
  const byDate = new Map(reviews.map((r) => [r.date, r]));
  const days = daysInMonth(month);
  const lead = (keyToLocalDate(`${month}-01`).getDay() + 6) % 7;

  return (
    <div>
      <PageHeader
        title="Calendar"
        description="Tap a day to see what you kept and what you missed."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
        <Panel>
          <div className="mb-4 flex items-center justify-between">
            <Button asChild variant="outline" size="icon" aria-label="Previous month">
              <Link to="/calendar" search={{ month: addMonths(month, -1) }}>
                <ChevronLeft />
              </Link>
            </Button>
            <h2 className="text-lg font-semibold">
              {format(keyToLocalDate(`${month}-01`), "MMMM yyyy")}
            </h2>
            <Button asChild variant="outline" size="icon" aria-label="Next month">
              <Link to="/calendar" search={{ month: addMonths(month, 1) }}>
                <ChevronRight />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[0.7rem] font-medium text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {Array.from({ length: lead }, (_, i) => (
              <div key={`lead-${i}`} />
            ))}
            {days.map((date) => {
              const review = byDate.get(date);
              const status = dayStatus(review?.percentage);
              return (
                <Link
                  key={date}
                  to="/calendar"
                  search={{ month, day: date }}
                  aria-label={`${format(keyToLocalDate(date), "d MMMM")}: ${
                    review ? `${review.percentage}%` : "no review"
                  }`}
                  aria-current={date === selected ? "date" : undefined}
                  className={cn(
                    "flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-semibold transition-transform hover:scale-105",
                    STATUS_BG[status],
                    ON_STATUS[status],
                    date > today && "opacity-40",
                    date === selected && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                    date === today && date !== selected && "ring-1 ring-primary",
                  )}
                >
                  {Number(date.slice(8))}
                  {review ? (
                    <span className="text-[0.6rem] font-medium opacity-80">
                      {review.percentage}%
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {LEGEND.map((status) => (
              <li key={status} className="flex items-center gap-1.5">
                <span className={cn("size-3 rounded-sm", STATUS_BG[status])} aria-hidden="true" />
                {STATUS_LABEL[status]}
              </li>
            ))}
          </ul>
        </Panel>

        {selected ? (
          <DayDetail
            key={`${selected}-${byDate.get(selected)?.updatedAt ?? "none"}`}
            date={selected}
            review={byDate.get(selected) ?? null}
            userId={user.id}
            isFuture={selected > today}
            isToday={selected === today}
          />
        ) : (
          <Panel>
            <p className="text-sm text-muted-foreground">Pick a day to see its review.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}

function DayDetail({
  date,
  review,
  userId,
  isFuture,
  isToday,
}: {
  date: string;
  review: Review | null;
  userId: string;
  isFuture: boolean;
  isToday: boolean;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [states, setStates] = useState<RuleStates | null>(review?.states ?? null);
  const [reflections, setReflections] = useState<Reflections>({
    well: review?.reflectionWell ?? "",
    improvement: review?.reflectionImprovement ?? "",
    gratitude: review?.reflectionGratitude ?? "",
  });
  const mutation = useMutation({
    mutationFn: saveReview,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reviewsQueryOptions.queryKey });
      toast.success("Review updated");
    },
    onError: (error) => toast.error(error.message),
  });

  const title = format(keyToLocalDate(date), "EEEE, d MMMM yyyy");

  if (!review || !states) {
    return (
      <Panel>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          {isFuture
            ? "This day hasn't happened yet."
            : isToday
              ? "You haven't submitted today's review yet."
              : "No review was submitted for this day."}
        </p>
        {isToday ? (
          <Button asChild className="mt-4">
            <Link to="/dashboard">Go to tonight's checklist</Link>
          </Button>
        ) : null}
      </Panel>
    );
  }

  const percentage = editing ? completionPercentage(states) : review.percentage;
  const done = RULES.filter((r) => states[r.id]);
  const missed = RULES.filter((r) => !states[r.id]);

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Submitted {format(new Date(review.submittedAt), "d MMM yyyy 'at' h:mm a")}
          </p>
        </div>
        <p className="font-display text-3xl font-semibold text-primary">{percentage}%</p>
      </div>

      {editing ? (
        <div className="mt-5 space-y-6">
          <RuleChecklist
            states={states}
            disabled={mutation.isPending}
            onToggle={(id) => setStates((prev) => (prev ? { ...prev, [id]: !prev[id] } : prev))}
          />
          <ReflectionFields
            idPrefix={`edit-${date}`}
            values={reflections}
            onChange={(key, value) => setReflections((prev) => ({ ...prev, [key]: value }))}
          />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  userId,
                  date,
                  states,
                  reflectionWell: reflections.well,
                  reflectionImprovement: reflections.improvement,
                  reflectionGratitude: reflections.gratitude,
                })
              }
            >
              {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Save changes
            </Button>
            <Button
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => {
                setStates(review.states);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <RuleList title={`Completed (${done.length})`} rules={done} done />
          <RuleList title={`Missed (${missed.length})`} rules={missed} />
          <div>
            <h3 className="mb-3 text-sm font-semibold">Reflection</h3>
            <ReflectionFields
              idPrefix={`view-${date}`}
              values={reflections}
              disabled
              onChange={() => {}}
            />
          </div>
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil aria-hidden="true" />
            Edit this review
          </Button>
        </div>
      )}
    </Panel>
  );
}

function RuleList({
  title,
  rules,
  done = false,
}: {
  title: string;
  rules: readonly Rule[];
  done?: boolean;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">None.</p>
      ) : (
        <ul className="space-y-1.5">
          {rules.map((rule) => (
            <li key={rule.id} className="flex items-center gap-2 text-sm">
              {done ? (
                <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <X className="size-4 shrink-0 text-destructive" aria-hidden="true" />
              )}
              <span className={done ? "" : "text-muted-foreground"}>
                {rule.number}. {rule.title}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
