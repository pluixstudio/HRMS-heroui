import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { AppRole } from "@/types/next-auth";

export type TRPCContext = {
  session: Session | null;
  user: Session["user"] | null;
  prisma: typeof prisma;
};

export async function createTRPCContext(): Promise<TRPCContext> {
  const session = await auth();
  return {
    session,
    user: session?.user ?? null,
    prisma,
  };
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

const enforceUser = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user?.id) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      session: ctx.session,
      user: ctx.session.user,
      prisma: ctx.prisma,
    },
  });
});

const enforceAdmin = t.middleware(({ ctx, next }) => {
  const user = ctx.user;
  if (!user || user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  return next();
});

const enforceManagerOrAdmin = t.middleware(({ ctx, next }) => {
  const user = ctx.user;
  const r = user?.role as AppRole | undefined;
  if (!user || (r !== "admin" && r !== "manager")) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  return next();
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = publicProcedure.use(enforceUser);
export const adminProcedure = protectedProcedure.use(enforceAdmin);
export const managerProcedure =
  protectedProcedure.use(enforceManagerOrAdmin);

const enforceEmployee = t.middleware(({ ctx, next }) => {
  const user = ctx.user;
  if (!user || user.role !== "employee") {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  return next();
});

/** Logged-in users with the employee role (self-service). */
export const employeeProcedure = protectedProcedure.use(enforceEmployee);
