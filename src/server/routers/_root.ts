import {
  createTRPCRouter,
  publicProcedure,
  protectedProcedure,
  adminProcedure,
  managerProcedure,
} from "@/server/trpc";
import { employeesRouter } from "@/server/routers/employees";
import { departmentsRouter } from "@/server/routers/departments";
import { dashboardRouter } from "@/server/routers/dashboard";
import { recruitmentRouter } from "@/server/routers/recruitment";
import { documentsRouter } from "@/server/routers/documents";
import { leaveRouter } from "@/server/routers/leave";
import { performanceRouter } from "@/server/routers/performance";
import { onboardingRouter } from "@/server/routers/onboarding";
import { managerRouter } from "@/server/routers/manager";
import { notificationsRouter } from "@/server/routers/notifications";
import { analyticsRouter } from "@/server/routers/analytics";
import { employeePortalRouter } from "@/server/routers/employee";
import { candidatesRouter } from "@/server/routers/candidates";
import { employeeDocumentsRouter } from "@/server/routers/employee-documents";
import { contractsRouter } from "@/server/routers/contracts";

export const appRouter = createTRPCRouter({
  health: publicProcedure.query(() => ({ ok: true as const })),

  employees: employeesRouter,
  departments: departmentsRouter,
  dashboard: dashboardRouter,
  recruitment: recruitmentRouter,
  documents: documentsRouter,
  leave: leaveRouter,
  performance: performanceRouter,
  onboarding: onboardingRouter,
  manager: managerRouter,
  notifications: notificationsRouter,
  analytics: analyticsRouter,
  employee: employeePortalRouter,
  candidates: candidatesRouter,
  employeeDocuments: employeeDocumentsRouter,
  contracts: contractsRouter,

  whoami: protectedProcedure.query(({ ctx }) => ({
    id: ctx.user.id,
    email: ctx.user.email,
    role: ctx.user.role,
  })),

  adminPing: adminProcedure.query(() => ({ scope: "admin" as const })),

  managerPing: managerProcedure.query(() => ({
    scope: "manager_or_admin" as const,
  })),
});

export type AppRouter = typeof appRouter;
