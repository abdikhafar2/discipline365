import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, Download, Loader2, LogOut, Moon, Sun } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader, Panel } from "@/components/discipline/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { notificationsSupported } from "@/hooks/use-review-reminder";
import { useSignOut } from "@/hooks/use-sign-out";
import { supabase } from "@/integrations/supabase/client";
import {
  profileQueryOptions,
  reviewsQueryOptions,
  updateProfile,
  type ProfileUpdate,
} from "@/lib/data";
import { RULES, type Review } from "@/lib/discipline";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Discipline365" },
      { name: "description", content: "Profile, password, theme, reminders and data export." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Settings — Discipline365" },
      {
        property: "og:description",
        content: "Profile, password, theme, reminders and data export.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

function toCsv(reviews: readonly Review[]): string {
  const head = [
    "date",
    "completed",
    "percentage",
    ...RULES.map((r) => r.title),
    "did_well",
    "improve_tomorrow",
    "grateful_for",
    "submitted_at",
  ];
  const rows = reviews.map((r) => [
    r.date,
    r.completed,
    r.percentage,
    ...RULES.map((rule) => (r.states[rule.id] ? "yes" : "no")),
    r.reflectionWell,
    r.reflectionImprovement,
    r.reflectionGratitude,
    r.submittedAt,
  ]);
  return [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQueryOptions);
  const { data: reviews } = useSuspenseQuery(reviewsQueryOptions);
  const signOut = useSignOut();

  const [name, setName] = useState(profile.full_name);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => {
    setPermission(notificationsSupported() ? Notification.permission : "unsupported");
  }, []);

  const save = useMutation({
    mutationFn: (changes: ProfileUpdate) => updateProfile(user.id, changes),
    onSuccess: (updated) => {
      queryClient.setQueryData(profileQueryOptions.queryKey, updated);
      toast.success("Saved");
    },
    onError: (error) => toast.error(error.message),
  });

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <div className="space-y-6">
        <Panel>
          <h2 className="text-lg font-semibold">Profile</h2>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate({ full_name: name.trim() });
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Full name</Label>
              <Input
                id="profile-name"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <Input id="profile-email" value={profile.email} readOnly disabled />
            </div>
            <Button type="submit" disabled={save.isPending || name.trim() === profile.full_name}>
              Save profile
            </Button>
          </form>
        </Panel>

        <PasswordPanel />

        <Panel>
          <h2 className="text-lg font-semibold">Appearance</h2>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {profile.theme === "light" ? (
                <Sun className="size-5 text-primary" aria-hidden="true" />
              ) : (
                <Moon className="size-5 text-primary" aria-hidden="true" />
              )}
              <Label htmlFor="theme-switch">Dark theme</Label>
            </div>
            <Switch
              id="theme-switch"
              checked={profile.theme !== "light"}
              onCheckedChange={(dark) => save.mutate({ theme: dark ? "dark" : "light" })}
            />
          </div>
        </Panel>

        <Panel>
          <h2 className="text-lg font-semibold">Daily review reminder</h2>
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="reminder-switch">Remind me to do my review</Label>
              <Switch
                id="reminder-switch"
                checked={profile.reminder_enabled}
                onCheckedChange={(on) => save.mutate({ reminder_enabled: on })}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="reminder-time">Reminder time</Label>
              <Input
                id="reminder-time"
                type="time"
                className="w-36"
                disabled={!profile.reminder_enabled}
                value={profile.reminder_time.slice(0, 5)}
                onChange={(e) => {
                  if (e.target.value) save.mutate({ reminder_time: e.target.value });
                }}
              />
            </div>
            <div className="rounded-xl bg-muted p-3.5 text-sm text-muted-foreground">
              {permission === "granted" ? (
                <p>Browser notifications are allowed on this device.</p>
              ) : permission === "unsupported" ? (
                <p>
                  This browser doesn't support notifications, so the reminder shows as a message
                  inside Discipline365 instead.
                </p>
              ) : permission === "denied" ? (
                <p>
                  Notifications are blocked for this site. Allow them in your browser's site
                  settings, or rely on the in-app reminder message.
                </p>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void Notification.requestPermission().then(setPermission)}
                >
                  <Bell aria-hidden="true" />
                  Allow browser notifications
                </Button>
              )}
              <p className="mt-2">
                Reminders only appear while Discipline365 is open in your browser. Nothing is sent
                when it is closed, so consider a phone alarm at the same time as a backup.
              </p>
            </div>
          </div>
        </Panel>

        <Panel>
          <h2 className="text-lg font-semibold">Export your data</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {reviews.length} {reviews.length === 1 ? "review" : "reviews"} saved.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                download(`discipline365-${stamp}.csv`, toCsv(reviews), "text/csv;charset=utf-8")
              }
            >
              <Download aria-hidden="true" />
              Download spreadsheet (CSV)
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                download(
                  `discipline365-${stamp}.json`,
                  JSON.stringify(
                    { exportedAt: new Date().toISOString(), rules: RULES, reviews },
                    null,
                    2,
                  ),
                  "application/json",
                )
              }
            >
              <Download aria-hidden="true" />
              Download backup (JSON)
            </Button>
          </div>
        </Panel>

        <Panel>
          <h2 className="text-lg font-semibold">Account</h2>
          <Button variant="destructive" className="mt-4" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </Panel>
      </div>
    </div>
  );
}

function PasswordPanel() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({
      password: next,
      current_password: current,
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCurrent("");
    setNext("");
    toast.success("Password changed");
  }

  return (
    <Panel>
      <h2 className="text-lg font-semibold">Change password</h2>
      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="current-password">Current password</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="next-password">New password</Label>
          <Input
            id="next-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          Change password
        </Button>
      </form>
    </Panel>
  );
}
