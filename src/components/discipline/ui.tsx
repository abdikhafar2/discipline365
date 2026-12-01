import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { dayStatus, type DayStatus } from "@/lib/discipline";
import { cn } from "@/lib/utils";

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-5 sm:p-6", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {Icon ? (
          <Icon
            className={cn("size-4 shrink-0", accent ? "text-primary" : "text-muted-foreground")}
            aria-hidden="true"
          />
        ) : null}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="h-3 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full rounded-full bg-primary shadow-glow transition-[width] duration-500 ease-out"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export const STATUS_BG: Record<DayStatus, string> = {
  full: "bg-status-full",
  high: "bg-status-high",
  mid: "bg-status-mid",
  low: "bg-status-low",
  none: "bg-status-none",
};

export const STATUS_COLOR: Record<DayStatus, string> = {
  full: "var(--status-full)",
  high: "var(--status-high)",
  mid: "var(--status-mid)",
  low: "var(--status-low)",
  none: "var(--status-none)",
};

export const STATUS_LABEL: Record<DayStatus, string> = {
  full: "100% completed",
  high: "70–99%",
  mid: "40–69%",
  low: "Below 40%",
  none: "No review",
};

export function StatusDot({ percentage }: { percentage: number | null }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 rounded-full", STATUS_BG[dayStatus(percentage)])}
    />
  );
}
