
import {
  Braces,
  CheckCircle2,
  CircleAlert,
  FileCode2,
  WandSparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import {
  DEFAULT_EVENT_PAYLOAD,
  parseEventPayload,
} from "../event.schema";

interface JsonPayloadEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: string;
}

export function JsonPayloadEditor({
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
}: JsonPayloadEditorProps) {
  let validationError: string | null = null;

  try {
    parseEventPayload(value);
  } catch (err) {
    validationError =
      err instanceof Error
        ? err.message
        : "Invalid JSON payload";
  }

  const isValid = validationError === null;

  const byteSize = new TextEncoder().encode(value).length;

  function handleFormat() {
    if (!isValid) {
      return;
    }

    const parsed = parseEventPayload(value);

    onChange(JSON.stringify(parsed, null, 2));
  }

  function handleLoadSample() {
    onChange(DEFAULT_EVENT_PAYLOAD);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="event-payload">
          <Braces className="size-4" />
          JSON payload
        </Label>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={handleLoadSample}
          >
            <FileCode2 className="size-4" />
            Load sample
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !isValid}
            onClick={handleFormat}
          >
            <WandSparkles className="size-4" />
            Format JSON
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-lg border bg-muted/30",
          error && "border-destructive"
        )}
      >
        <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2">
          <span className="font-mono text-xs font-medium text-muted-foreground">
            payload.json
          </span>

          <span className="text-xs text-muted-foreground">
            JSON
          </span>
        </div>

        <textarea
          id="event-payload"
          name="payload"
          value={value}
          onChange={(event) =>
            onChange(event.target.value)
          }
          onBlur={onBlur}
          disabled={disabled}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-invalid={Boolean(error) || !isValid}
          aria-describedby="event-payload-status"
          placeholder={'{\n  "key": "value"\n}'}
          className={cn(
            "block min-h-64 w-full resize-y",
            "bg-transparent p-4 font-mono text-sm",
            "leading-6 text-foreground outline-none",
            "placeholder:text-muted-foreground",
            "focus-visible:ring-2 focus-visible:ring-inset",
            "focus-visible:ring-ring",
            "disabled:cursor-not-allowed disabled:opacity-50"
          )}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2">
          <div
            id="event-payload-status"
            role="status"
            className={cn(
              "flex items-center gap-1.5 text-xs",
              isValid
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive"
            )}
          >
            {isValid ? (
              <>
                <CheckCircle2 className="size-3.5" />
                Valid JSON object
              </>
            ) : (
              <>
                <CircleAlert className="size-3.5" />
                {validationError}
              </>
            )}
          </div>

          <span className="text-xs tabular-nums text-muted-foreground">
            {byteSize.toLocaleString()} bytes
          </span>
        </div>
      </div>

      {error && error !== validationError && (
        <p className="text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        Enter a JSON object containing the event data.
        Nested objects and arrays are supported.
      </p>
    </div>
  );
}
