import { useMemo, useState } from "react";

import {
  Braces,
  Check,
  Copy,
  Minimize2,
  Maximize2,
} from "lucide-react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type {
  EventPayload,
} from "../event.types";

interface EventPayloadViewerProps {
  payload: EventPayload;
}

export function EventPayloadViewer({
  payload,
}: EventPayloadViewerProps) {
  const [formatted, setFormatted] = useState(true);
  const [copied, setCopied] = useState(false);

  const compactJson = useMemo(
    () => JSON.stringify(payload),
    [payload]
  );

  const formattedJson = useMemo(
    () => JSON.stringify(payload, null, 2),
    [payload]
  );

  const displayedJson = formatted
    ? formattedJson
    : compactJson;

  const payloadSize = useMemo(
    () => new TextEncoder().encode(compactJson).length,
    [compactJson]
  );

  const fieldCount = Object.keys(payload).length;

  function formatSize(bytes: number) {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    return `${(bytes / 1024).toFixed(2)} KB`;
  }

  async function copyPayload() {
    try {
      await navigator.clipboard.writeText(displayedJson);

      setCopied(true);

      toast.success("Event payload copied");
    } catch {
      setCopied(false);

      toast.error("Unable to copy event payload");
    }
  }

  function toggleFormatting() {
    setFormatted((current) => !current);
    setCopied(false);
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Braces className="size-5 text-primary" />

              <CardTitle>
                Event payload
              </CardTitle>
            </div>

            <CardDescription>
              Inspect the JSON data stored with this event.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleFormatting}
            >
              {formatted ? (
                <Minimize2 className="size-4" />
              ) : (
                <Maximize2 className="size-4" />
              )}

              {formatted ? "Compact" : "Format JSON"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyPayload()}
            >
              {copied ? (
                <Check className="size-4 text-emerald-500" />
              ) : (
                <Copy className="size-4" />
              )}

              {copied ? "Copied" : "Copy JSON"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-3">
        {/* Payload metadata */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            JSON
          </Badge>

          <Badge variant="outline">
            {formatSize(payloadSize)}
          </Badge>

          <Badge variant="outline">
            {fieldCount}{" "}
            {fieldCount === 1 ? "field" : "fields"}
          </Badge>

          <Badge variant="outline">
            Read-only
          </Badge>
        </div>

        {/* JSON viewer */}
        <div className="min-w-0 overflow-hidden rounded-lg border bg-muted/30">
          <div className="flex items-center justify-between gap-2 border-b bg-muted/50 px-4 py-2">
            <span className="font-mono text-xs text-muted-foreground">
              payload.json
            </span>

            <span className="text-xs text-muted-foreground">
              {formatted ? "Formatted" : "Compact"}
            </span>
          </div>

          <pre
            tabIndex={0}
            aria-label="Event JSON payload"
            className="max-h-120 overflow-auto p-4 font-mono text-sm leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <code>{displayedJson}</code>
          </pre>
        </div>

        <p className="text-xs text-muted-foreground">
          This is the stored event payload, not the complete
          outgoing webhook request body. Formatting does not
          modify the original event.
        </p>
      </CardContent>
    </Card>
  );
}