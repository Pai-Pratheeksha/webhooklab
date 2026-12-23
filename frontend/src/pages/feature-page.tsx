
import { Construction } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";

interface FeaturePageProps {
  title: string;
  description: string;
}

export function FeaturePage({
  title,
  description,
}: FeaturePageProps) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
      />

      <Card>
        <CardContent className="flex min-h-80 flex-col items-center justify-center text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-xl bg-accent">
            <Construction className="size-7 text-accent-foreground" />
          </div>

          <h2 className="text-lg font-semibold">
            {title}
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            This feature is currently under development.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
