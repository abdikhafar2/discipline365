import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Flame, ListChecks, Lock } from "lucide-react";

import { Brand } from "@/components/discipline/brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Discipline365 — Become the person you promised yourself you'd be" },
      {
        name: "description",
        content:
          "Review 10 daily rules every night, keep your streak alive and watch your discipline grow. Private to you.",
      },
      { property: "og:title", content: "Discipline365 — Personal discipline tracker" },
      {
        property: "og:description",
        content:
          "Review 10 daily rules every night, keep your streak alive and watch your discipline grow. Private to you.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const POINTS = [
  {
    icon: ListChecks,
    title: "10 daily rules",
    text: "Tick what you kept. Two minutes each night.",
  },
  {
    icon: Flame,
    title: "Streaks that mean it",
    text: "Every reviewed day counts. A missed day resets.",
  },
  { icon: CalendarDays, title: "See your history", text: "Calendar, weekly and monthly reports." },
  {
    icon: Lock,
    title: "Yours alone",
    text: "No feeds, no sharing. Only you can see your records.",
  },
];

function Index() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
      />
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Brand />
        <Button asChild variant="ghost" size="sm">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-10">
        <p className="animate-rise text-xs font-semibold tracking-[0.22em] text-primary uppercase">
          Personal discipline tracker
        </p>
        <h1 className="mt-4 max-w-3xl animate-rise text-4xl leading-[1.08] font-semibold text-balance sm:text-6xl">
          Become the person you promised yourself you'd be.
        </h1>
        <p className="mt-5 max-w-xl animate-rise text-base text-muted-foreground sm:text-lg">
          A private nightly review of the 10 rules you live by. Don't count the days. Make the days
          count.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 rounded-xl px-7 text-base font-semibold">
            <Link to="/auth" search={{ mode: "signup" }}>
              Start tonight
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 rounded-xl px-7 text-base">
            <Link to="/dashboard">Open my dashboard</Link>
          </Button>
        </div>

        <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map((point) => (
            <li key={point.title} className="rounded-2xl border border-border bg-card p-5">
              <point.icon className="size-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold">{point.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{point.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
