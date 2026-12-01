import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface Reflections {
  well: string;
  improvement: string;
  gratitude: string;
}

const FIELDS: ReadonlyArray<{ key: keyof Reflections; label: string }> = [
  { key: "well", label: "What did I do well today?" },
  { key: "improvement", label: "What could I improve tomorrow?" },
  { key: "gratitude", label: "What am I grateful for today?" },
];

interface ReflectionFieldsProps {
  idPrefix: string;
  values: Reflections;
  disabled?: boolean;
  onChange: (key: keyof Reflections, value: string) => void;
}

export function ReflectionFields({
  idPrefix,
  values,
  disabled = false,
  onChange,
}: ReflectionFieldsProps) {
  return (
    <div className="space-y-4">
      {FIELDS.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${field.key}`}>{field.label}</Label>
          {disabled ? (
            <p
              id={`${idPrefix}-${field.key}`}
              className="min-h-10 rounded-lg border border-border bg-background/40 px-3 py-2 text-sm whitespace-pre-wrap text-foreground/90"
            >
              {values[field.key] || <span className="text-muted-foreground">Nothing written.</span>}
            </p>
          ) : (
            <Textarea
              id={`${idPrefix}-${field.key}`}
              value={values[field.key]}
              maxLength={4000}
              rows={2}
              onChange={(event) => onChange(field.key, event.target.value)}
              className="resize-y bg-background/40"
            />
          )}
        </div>
      ))}
    </div>
  );
}
