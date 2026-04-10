/*
  Warnings:

  - A unique constraint covering the columns `[appraisalCycleId,employeeId]` on the table `performance_reviews` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "AppraisalCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "AppraisalScopeType" AS ENUM ('ALL', 'DEPARTMENTS', 'SPECIFIC_EMPLOYEES');

-- CreateEnum
CREATE TYPE "EmployeeOnboardingTaskStatus" AS ENUM ('PENDING', 'COMPLETE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PerformanceReviewStatus" ADD VALUE 'AWAITING_MANAGER';
ALTER TYPE "PerformanceReviewStatus" ADD VALUE 'AWAITING_EMPLOYEE';

-- AlterTable
ALTER TABLE "document_templates" ADD COLUMN     "sourceText" TEXT;

-- AlterTable
ALTER TABLE "generated_documents" ADD COLUMN     "ccAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "customMessage" TEXT,
ADD COLUMN     "lastSentAt" TIMESTAMP(3),
ADD COLUMN     "recipientEmail" TEXT,
ADD COLUMN     "resolvedPlaceholders" JSONB;

-- AlterTable
ALTER TABLE "onboarding_tasks" ADD COLUMN     "meta" JSONB;

-- AlterTable
ALTER TABLE "performance_reviews" ADD COLUMN     "appraisalCycleId" TEXT,
ADD COLUMN     "competencyComments" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "employeeCompetencyComments" JSONB,
ADD COLUMN     "employeeOverallScore" DECIMAL(4,2),
ADD COLUMN     "employeeScores" JSONB,
ADD COLUMN     "employeeSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "managerSubmittedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "linkUrl" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "actorUserId" TEXT,
    "readAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public_holidays" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "public_holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "clockIn" TIMESTAMP(3),
    "clockOut" TIMESTAMP(3),
    "hoursWorked" DECIMAL(6,2),
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisal_cycles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "scopeType" "AppraisalScopeType" NOT NULL,
    "departmentIds" JSONB NOT NULL DEFAULT '[]',
    "targetEmployeeIds" JSONB NOT NULL DEFAULT '[]',
    "selfAssessmentEnabled" BOOLEAN NOT NULL DEFAULT true,
    "managerReviewEnabled" BOOLEAN NOT NULL DEFAULT true,
    "status" "AppraisalCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "launchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appraisal_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_onboarding_tasks" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "workflowTaskId" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "taskName" TEXT NOT NULL,
    "description" TEXT,
    "assigneeType" "OnboardingTaskAssigneeType" NOT NULL,
    "dueDayOffset" INTEGER NOT NULL,
    "taskType" "OnboardingTaskType" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "reminderDays" INTEGER NOT NULL DEFAULT 0,
    "meta" JSONB,
    "status" "EmployeeOnboardingTaskStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMP(3),
    "resultData" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_onboarding_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "notifications_entityType_entityId_idx" ON "notifications"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "public_holidays_date_key" ON "public_holidays"("date");

-- CreateIndex
CREATE INDEX "attendance_records_date_idx" ON "attendance_records"("date");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_employeeId_date_key" ON "attendance_records"("employeeId", "date");

-- CreateIndex
CREATE INDEX "employee_onboarding_tasks_employeeId_sortOrder_idx" ON "employee_onboarding_tasks"("employeeId", "sortOrder");

-- CreateIndex
CREATE INDEX "employee_onboarding_tasks_employeeId_status_idx" ON "employee_onboarding_tasks"("employeeId", "status");

-- CreateIndex
CREATE INDEX "performance_reviews_appraisalCycleId_idx" ON "performance_reviews"("appraisalCycleId");

-- CreateIndex
CREATE UNIQUE INDEX "performance_reviews_appraisalCycleId_employeeId_key" ON "performance_reviews"("appraisalCycleId", "employeeId");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_appraisalCycleId_fkey" FOREIGN KEY ("appraisalCycleId") REFERENCES "appraisal_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_onboarding_tasks" ADD CONSTRAINT "employee_onboarding_tasks_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_onboarding_tasks" ADD CONSTRAINT "employee_onboarding_tasks_workflowTaskId_fkey" FOREIGN KEY ("workflowTaskId") REFERENCES "onboarding_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
