
import { useState } from "react";

import {
  Braces,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Copy,
  FileText,
  Terminal,
} from "lucide-react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import type { DeliveryAttempt } from "../delivery.types";

interface AttemptResponseViewerProps {
  attempt: DeliveryAttempt;
}

function formatResponse(value: string) {
  try {
    return {
      content: JSON.stringify(
        JSON.parse(value),
        null,
        2
      ),
      isJson: true,
    };
  } catch {
    return {
      content: value,
      isJson: false,
    };
  }
}

async function copyContent(
  content: string,
  label: string
) {
  try {
    await navigator.clipboard.writeText(content);

    toast.success(`${label} copied`);
  } catch {
    toast.error(`Unable to copy ${label.toLowerCase()}`);
  }
}

export function AttemptResponseViewer({
  attempt,
}: AttemptResponseViewerProps) {
  const [expanded, setExpanded] = useState(false);

  const [formatted, setFormatted] = useState(true);

  const responseBody = attempt.responseBody;

  const errorMessage = attempt.errorMessage;

  const hasResponse =
    responseBody !== null &&
    responseBody.length > 0;

  const hasError =
    errorMessage !== null &&
    errorMessage.length > 0;

  const response = formatResponse(
    responseBody ?? ""
  );

  const responseSize = new TextEncoder().encode(
    responseBody ?? ""
  ).length;

  return (
    <div className="min-w-0 space-y-3 border-t pt-3">
      {/* Expandable inspector */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() =>
          setExpanded((current) => !current)
        }
        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-md p-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          {expanded ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}

          <Terminal className="size-4 text-muted-foreground" />

          Response and diagnostics
        </span>

        <span className="flex flex-wrap items-center gap-2">
          {hasError && (
            <Badge
              variant="outline"
              className="border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
            >
              Error recorded
            </Badge>
          )}

          {hasResponse && (
            <Badge variant="secondary">
              Response available
            </Badge>
          )}
        </span>
      </button>

      {expanded && (
        <div className="min-w-0 space-y-4">
          {/* Error information */}
          {hasError && (
            <div className="min-w-0 space-y-3 rounded-lg border border-red-500/30 bg-red-500/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-medium text-red-600 dark:text-red-400">
                  <CircleAlert className="size-4" />
                  Execution error
                </h4>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void copyContent(
                      errorMessage,
                      "Error message"
                    )
                  }
                >
                  <Copy className="size-3.5" />
                  Copy
                </Button>
              </div>

              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-background/60 p-3 font-mono text-xs leading-relaxed">
                {errorMessage}
              </pre>
            </div>
          )}

          {/* Response body */}
          <div className="min-w-0 space-y-3 rounded-lg border bg-background/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="flex items-center gap-2 text-sm font-medium">
                <FileText className="size-4 text-muted-foreground" />
                Response body
              </h4>

              {hasResponse && (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {response.isJson
                      ? "JSON"
                      : "Plain text"}
                  </Badge>

                  <Badge variant="outline">
                    {responseSize.toLocaleString()} B
                  </Badge>

                  {response.isJson && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setFormatted(
                          (current) => !current
                        )
                      }
                    >
                      <Braces className="size-3.5" />

                      {formatted
                        ? "Raw"
                        : "Format"}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void copyContent(
                        responseBody,
                        "Response body"
                      )
                    }
                  >
                    <Copy className="size-3.5" />
                    Copy
                  </Button>
                </div>
              )}
            </div>

            {hasResponse ? (
              <pre className="max-h-80 min-w-0 overflow-auto whitespace-pre-wrap break-all rounded-md border bg-muted/30 p-4 font-mono text-xs leading-relaxed">
                {formatted
                  ? response.content
                  : responseBody}
              </pre>
            ) : (
              <div className="rounded-md border border-dashed p-5 text-center">
                <p className="text-sm text-muted-foreground">
                  {attempt.status === "STARTED"
                    ? "Execution is still in progress."
                    : "No response body was recorded."}
                </p>
              </div>
            )}
          </div>

          {!hasError &&
            attempt.status !== "STARTED" && (
              <p className="text-xs text-muted-foreground">
                No execution error message recorded.
              </p>
            )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            Showing stored execution diagnostics.
            Response bodies may be truncated by the
            delivery worker. Copy returns the original
            stored content, regardless of formatting.
          </p>
        </div>
      )}
    </div>
  );
}
