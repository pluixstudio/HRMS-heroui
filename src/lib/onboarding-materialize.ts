import { Prisma } from "@prisma/client";
import {
  EmployeeOnboardingTaskStatus,
  OnboardingTaskType,
} from "@prisma/client";

export async function resolveOnboardingWorkflowId(
  tx: Prisma.TransactionClient,
  departmentId: string,
  explicitWorkflowId?: string | null
): Promise<string | null> {
  if (explicitWorkflowId) {
    const w = await tx.onboardingWorkflow.findFirst({
      where: { id: explicitWorkflowId, active: true },
    });
    if (w) return w.id;
  }
  const deptWorkflow = await tx.onboardingWorkflow.findFirst({
    where: { active: true, departmentId },
    orderBy: { updatedAt: "desc" },
  });
  if (deptWorkflow) return deptWorkflow.id;
  const defaultWf = await tx.onboardingWorkflow.findFirst({
    where: { active: true, isDefault: true },
  });
  return defaultWf?.id ?? null;
}

/** Creates per-employee task rows from a workflow template (idempotent). */
export async function materializeEmployeeOnboardingTasks(
  tx: Prisma.TransactionClient,
  employeeId: string,
  workflowId: string
): Promise<void> {
  const existing = await tx.employeeOnboardingTask.count({
    where: { employeeId },
  });
  if (existing > 0) return;

  const tasks = await tx.onboardingTask.findMany({
    where: { workflowId },
    orderBy: { sortOrder: "asc" },
  });

  const now = new Date();
  for (const t of tasks) {
    const isSystem = t.taskType === OnboardingTaskType.SYSTEM;
    await tx.employeeOnboardingTask.create({
      data: {
        employeeId,
        workflowTaskId: t.id,
        sortOrder: t.sortOrder,
        taskName: t.taskName,
        description: t.description,
        assigneeType: t.assigneeType,
        dueDayOffset: t.dueDayOffset,
        taskType: t.taskType,
        required: t.required,
        reminderDays: t.reminderDays,
        meta: t.meta === null ? Prisma.JsonNull : (t.meta as Prisma.InputJsonValue),
        status: isSystem
          ? EmployeeOnboardingTaskStatus.COMPLETE
          : EmployeeOnboardingTaskStatus.PENDING,
        completedAt: isSystem ? now : null,
      },
    });
  }
}
