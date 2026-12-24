import { LoaderCircle, Webhook } from "lucide-react";

export function AuthLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
      <div className="flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <Webhook className="size-8" />
      </div>

      <h1 className="text-2xl font-semibold tracking-tight">
        WebhookLab
      </h1>

      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" />
        Restoring your session...
      </div>
    </div>
  );
}