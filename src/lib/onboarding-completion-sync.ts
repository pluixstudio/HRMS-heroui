import { EmployeeOnboardingTaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Marks one template task’s completion row complete for an employee (if it exists). */
export async function markOnboardingCompletionComplete(
  employeeId: string,
  workflowTaskId: string | null
) {
  if (!workflowTaskId) return;
  await prisma.onboardingTaskCompletion.updateMany({
    where: { employeeId, taskId: workflowTaskId },
    data: { completed: true, completedAt: new Date() },
  });
}

/** Marks template-task completion rows for any snapshot rows already COMPLETE (e.g. SYSTEM tasks). */
export async function markOnboardingCompletionsForCompletedSnapshots(
  employeeId: string
) {
  const rows = await prisma.employeeOnboardingTask.findMany({
    where: {
      employeeId,
      status: EmployeeOnboardingTaskStatus.COMPLETE,
      workflowTaskId: { not: null },
    },
    select: { workflowTaskId: true },
  });
  for (const row of rows) {
    await markOnboardingCompletionComplete(employeeId, row.workflowTaskId);
  }
}
