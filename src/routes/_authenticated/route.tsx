import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  LineChart,
  LogOut,
  Settings,
} from "lucide-react";
import { useEffect } from "react";

import { Brand } from "@/components/discipline/brand";
import { Button } from "@/components/ui/button";
import { useReviewReminder } from "@/hooks/use-review-reminder";
import { useSignOut } from "@/hooks/use-sign-out";
import { supabase } from "@/integrations/supabase/client";
import { profileQueryOptions, reviewsQueryOptions } from "@/lib/data";
import { applyTheme } from "@/lib/theme";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQueryOptions),
      context.queryClient.ensureQueryData(reviewsQueryOptions),
    ]);
  },
  pendingComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
      Loading your records…
    </div>
  ),
  errorComponent: LayoutError,
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <p className="text-muted-foreground">That page doesn't exist.</p>
      <Button asChild>
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  ),
  component: AppLayout,
});

function LayoutError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
      <h1 className="text-xl font-semibold">Your records didn't load</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

const NAV = [
  { to: "/dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { to: "/calendar", label: "Calendar", short: "Calendar", icon: CalendarDays },
  { to: "/weekly", label: "Weekly Reports", short: "Weekly", icon: BarChart3 },
  { to: "/monthly", label: "Monthly Reports", short: "Monthly", icon: LineChart },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
] as const;

function AppLayout() {
  const { data: profile } = useSuspenseQuery(profileQueryOptions);
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const signOut = useSignOut();

  useEffect(() => {
    applyTheme(profile.theme === "light" ? "light" : "dark");
  }, [profile.theme]);

  useReviewReminder({
    enabled: profile.reminder_enabled,
    time: profile.reminder_time,
    reviewDates: reviews.map((r) => r.date),
  });

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar p-5 lg:flex">
        <Link to="/dashboard" className="mb-8 px-2">
          <Brand />
        </Link>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-accent !text-sidebar-accent-foreground" }}
            >
              <item.icon className="size-4.5" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-sidebar-border pt-4">
          <p className="truncate px-2 text-sm font-medium">{profile.full_name || "Your account"}</p>
          <p className="truncate px-2 text-xs text-muted-foreground">{profile.email}</p>
          <Button
            variant="ghost"
            className="mt-2 w-full justify-start text-muted-foreground"
            onClick={() => void signOut()}
          >
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </div>
      </aside>

      <header className="flex items-center justify-between border-b border-border px-4 py-3 lg:hidden">
        <Brand />
      </header>

      <main className="px-4 pt-6 pb-28 sm:px-6 lg:ml-64 lg:px-10 lg:pt-10 lg:pb-12">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex flex-col items-center gap-1 py-2.5 text-[0.68rem] font-medium text-muted-foreground transition-colors"
            activeProps={{ className: "!text-primary" }}
          >
            <item.icon className="size-5" aria-hidden="true" />
            {item.short}
          </Link>
        ))}
      </nav>
    </div>
  );
}
