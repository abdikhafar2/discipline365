import { Check } from "lucide-react";

import { RULE_ICONS } from "@/components/discipline/rule-icons";
import { RULE_CATEGORIES, RULES, type RuleId, type RuleStates } from "@/lib/discipline";
import { cn } from "@/lib/utils";

interface RuleChecklistProps {
  states: RuleStates;
  disabled?: boolean;
  onToggle: (id: RuleId) => void;
}

export function RuleChecklist({ states, disabled = false, onToggle }: RuleChecklistProps) {
  return (
    <div className="space-y-6">
      {RULE_CATEGORIES.map((category) => (
        <section key={category.id} aria-label={category.label}>
          <h3 className="mb-2.5 text-[0.7rem] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            {category.label}
          </h3>
          <ul className="space-y-2">
            {RULES.filter((rule) => rule.category === category.id).map((rule) => {
              const checked = states[rule.id];
              const Icon = RULE_ICONS[rule.id];
              return (
                <li key={rule.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`${rule.number}. ${rule.title}`}
                    disabled={disabled}
                    onClick={() => onToggle(rule.id)}
                    className={cn(
                      "grid w-full grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                      checked
                        ? "border-primary/40 bg-primary/10"
                        : "border-border bg-background/40",
                      disabled
                        ? "cursor-default"
                        : "cursor-pointer hover:border-primary/50 active:scale-[0.99]",
                    )}
                  >
                    <span className="w-5 text-center font-display text-xs font-semibold text-muted-foreground tabular-nums">
                      {rule.number}
                    </span>
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                        checked ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <span
                      className={cn(
                        "min-w-0 text-sm font-medium sm:text-[0.95rem]",
                        checked ? "text-foreground" : "text-foreground/90",
                      )}
                    >
                      {rule.title}
                    </span>
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-transparent text-transparent",
                      )}
                    >
                      <Check className="size-4" strokeWidth={3.5} aria-hidden="true" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
