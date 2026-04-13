import { Suspense } from "react";
import { PipelineBoard } from "@/components/recruitment/pipeline-board";

export default function RecruitmentPipelinePage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-gray-500" aria-busy="true">
          Loading pipeline…
        </div>
      }
    >
      <PipelineBoard />
    </Suspense>
  );
}
