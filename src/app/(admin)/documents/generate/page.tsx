import { Suspense } from "react";
import { GenerateWizardClient } from "@/components/documents/generate-wizard-client";

export default function DocumentGeneratePage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground" aria-busy="true">
          Loading generator…
        </div>
      }
    >
      <GenerateWizardClient />
    </Suspense>
  );
}
