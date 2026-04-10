import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { CandidateSource, JobStatus, PipelineStage } from "@prisma/client";
import { createTRPCRouter, publicProcedure } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";
import { activeAdminUserIds } from "@/lib/notify-recipients";

const COMPANY =
  process.env.COMPANY_DISPLAY_NAME?.trim() || "HRMS Core";

export const candidatesRouter = createTRPCRouter({
  jobPreview: publicProcedure
    .input(z.object({ jobId: z.string().uuid() }))
    .query(async ({ input }) => {
      const job = await prisma.job.findUnique({
        where: { id: input.jobId },
        select: {
          id: true,
          title: true,
          status: true,
          department: { select: { name: true } },
        },
      });
      if (!job || job.status !== JobStatus.PUBLISHED) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Job not found or not accepting applications.",
        });
      }
      return {
        jobId: job.id,
        title: job.title,
        companyName: COMPANY,
        departmentName: job.department.name,
      };
    }),

  applicationStatus: publicProcedure
    .input(z.object({ applicationId: z.string().uuid() }))
    .query(async ({ input }) => {
      const row = await prisma.application.findUnique({
        where: { id: input.applicationId },
        select: { stage: true, updatedAt: true },
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found." });
      }
      return row;
    }),

  /** Public application submit (name avoids tRPC reserved procedure key `apply`). */
  submitApplication: publicProcedure
    .input(
      z.object({
        jobId: z.string().uuid(),
        firstName: z.string().min(1).max(80),
        lastName: z.string().min(1).max(80),
        email: z.string().email(),
        phone: z.string().max(40).optional().nullable(),
        linkedinUrl: z.union([z.string().url(), z.literal("")]).optional().nullable(),
        portfolioUrl: z.union([z.string().url(), z.literal("")]).optional().nullable(),
        cvUrl: z.string().min(1),
        coverLetter: z.string().max(20000).optional().nullable(),
        source: z.nativeEnum(CandidateSource),
        rightToWorkConfirmed: z.literal(true),
        gdprConsent: z.literal(true),
      })
    )
    .mutation(async ({ input }) => {
      const job = await prisma.job.findUnique({
        where: { id: input.jobId },
        select: {
          id: true,
          status: true,
          title: true,
          hiringManagerId: true,
        },
      });
      if (!job || job.status !== JobStatus.PUBLISHED) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Job not found or not accepting applications.",
        });
      }

      const email = input.email.trim().toLowerCase();

      const existingApp = await prisma.application.findFirst({
        where: {
          jobId: input.jobId,
          candidate: { email },
        },
        select: { id: true },
      });
      if (existingApp) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "You have already applied for this role with this email.",
        });
      }

      let candidate = await prisma.candidate.findFirst({
        where: { email },
      });

      const cvUrl = input.cvUrl.trim();
      const coverLetter =
        input.coverLetter?.trim() || null;
      const phone = input.phone?.trim() || null;
      const linkedinUrl =
        input.linkedinUrl?.trim() || null;
      const portfolioUrl =
        input.portfolioUrl?.trim() || null;

      if (candidate) {
        candidate = await prisma.candidate.update({
          where: { id: candidate.id },
          data: {
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            phone,
            cvUrl,
            coverLetter,
            linkedinUrl,
            portfolioUrl,
            source: input.source,
          },
        });
      } else {
        candidate = await prisma.candidate.create({
          data: {
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            email,
            phone,
            cvUrl,
            coverLetter,
            linkedinUrl,
            portfolioUrl,
            source: input.source,
          },
        });
      }

      const application = await prisma.application.create({
        data: {
          candidateId: candidate.id,
          jobId: input.jobId,
          stage: PipelineStage.APPLIED,
          tags: {
            rightToWorkConfirmed: true,
            gdprConsent: true,
            appliedAt: new Date().toISOString(),
          } as object,
        },
      });

      const adminIds = await activeAdminUserIds();
      const targets = new Set<string>([
        ...adminIds,
        ...(job.hiringManagerId ? [job.hiringManagerId] : []),
      ]);
      const applicantName = `${input.firstName.trim()} ${input.lastName.trim()}`;
      for (const uid of targets) {
        await createNotification({
          userId: uid,
          type: NOTIFICATION_TYPES.APPLICATION_RECEIVED,
          title: "New application received",
          message: `${applicantName} applied for ${job.title}.`,
          linkUrl: "/recruitment/applications",
          entityType: "Application",
          entityId: application.id,
          actorId: null,
        });
      }

      return {
        applicationId: application.id,
        candidateId: candidate.id,
      };
    }),
});
