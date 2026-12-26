
import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { eventTypeSchema } from "../endpoint.schema";

interface EventTypesInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  onDraftChange?: (draft: string) => void;
  disabled?: boolean;
}

export function EventTypesInput({
  value,
  onChange,
  onDraftChange,
  disabled = false,
}: EventTypesInputProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function addEventType() {
    const result = eventTypeSchema.safeParse(draft);

    if (!result.success) {
      setError(
        result.error.issues[0]?.message ??
          "Invalid event type"
      );
      return;
    }

    if (value.includes(result.data)) {
      setError("This event type is already subscribed");
      return;
    }

    if (value.length >= 50) {
      setError("A maximum of 50 event types is allowed");
      return;
    }

    onChange([...value, result.data]);
    setDraft("");
    onDraftChange?.("");
    setError(null);
  }

  function removeEventType(eventType: string) {
    onChange(
      value.filter((type) => type !== eventType)
    );

    setError(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          aria-label="Event type"
          placeholder="e.g. order.created"
          value={draft}
          maxLength={150}
          disabled={disabled || value.length >= 50}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setDraft(event.target.value);
            onDraftChange?.(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();

              if (draft.trim()) {
                addEventType();
              }
            }
          }}
        />

        <Button
          type="button"
          variant="outline"
          disabled={
            disabled ||
            !draft.trim() ||
            value.length >= 50
          }
          onClick={addEventType}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      {value.length > 0 ? (
        <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-lg border p-3">
          {value.map((eventType) => (
            <Badge
              key={eventType}
              variant="secondary"
              className="max-w-full gap-1.5 whitespace-normal"
            >
              <span className="min-w-0 wrap-break-word font-mono text-xs">
                {eventType}
              </span>

              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove ${eventType}`}
                onClick={() => removeEventType(eventType)}
                className="shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <X className="size-3.5" />
              </button>
            </Badge>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">
            No event types selected. This endpoint will
            receive all event types published to the project.
          </p>
        </div>
      )}

      {draft.trim() && (
        <p className="text-xs text-muted-foreground">
          Press Enter or Add to include the typed event type.
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Event types are case-sensitive.
        </p>

        <span className="shrink-0 text-xs text-muted-foreground">
          {value.length}/50
        </span>
      </div>
    </div>
  );
}
