import * as dotenv from 'dotenv'
dotenv.config()

import { prisma } from '../src/lib/prisma'

/** Default password for seeded accounts (plain text; auth compares with === for now). */
const SEED_PASSWORD = 'Password123!'

/** Stable IDs so jobs / candidates / workflow tasks can be upserted across runs. */
const SEED_IDS = {
  jobSeniorFe: 'd1000001-0000-4000-8000-000000000001',
  jobSales: 'd1000002-0000-4000-8000-000000000002',
  candidates: [
    'c1000001-0000-4000-8000-000000000001',
    'c1000002-0000-4000-8000-000000000002',
    'c1000003-0000-4000-8000-000000000003',
    'c1000004-0000-4000-8000-000000000004',
    'c1000005-0000-4000-8000-000000000005',
  ] as const,
  workflowDefault: 'f1000001-0000-4000-8000-000000000001',
  onboardingTasks: [
    'b1000001-0000-4000-8000-000000000001',
    'b1000002-0000-4000-8000-000000000002',
    'b1000003-0000-4000-8000-000000000003',
  ] as const,
} as const

async function main() {
  console.log('Seeding...')

  const passwordHash = SEED_PASSWORD
  console.log(`Seeded users use password: ${SEED_PASSWORD}`)

  // Clear FK dependents so department / leaveType wipes succeed
  await prisma.interviewNote.deleteMany({})
  await prisma.application.deleteMany({})
  await prisma.job.deleteMany({})
  await prisma.candidate.deleteMany({})
  await prisma.employeeOnboardingTask.deleteMany({})
  await prisma.onboardingTask.deleteMany({})
  await prisma.onboardingWorkflow.deleteMany({})
  await prisma.generatedDocument.deleteMany({})
  await prisma.documentTemplate.deleteMany({})
  await prisma.attendanceRecord.deleteMany({})
  await prisma.leaveRequest.deleteMany({})
  await prisma.performanceReview.deleteMany({})
  await prisma.appraisalCycle.deleteMany({})
  await prisma.goal.deleteMany({})
  await prisma.notification.deleteMany({})
  await prisma.auditLog.deleteMany({})
  await prisma.department.updateMany({ data: { headEmployeeId: null } })
  await prisma.employee.updateMany({ data: { managerId: null } })
  await prisma.employee.deleteMany({})
  await prisma.user.deleteMany({})

  await prisma.department.deleteMany({})
  await prisma.leaveType.deleteMany({})

  const eng = await prisma.department.upsert({
    where: { code: 'ENG' },
    update: { name: 'Engineering' },
    create: { name: 'Engineering', code: 'ENG' },
  })
  const sales = await prisma.department.upsert({
    where: { code: 'SAL' },
    update: { name: 'Sales' },
    create: { name: 'Sales', code: 'SAL' },
  })
  const hr = await prisma.department.upsert({
    where: { code: 'HR' },
    update: { name: 'HR' },
    create: { name: 'HR', code: 'HR' },
  })

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@hrportal.com' },
    update: {},
    create: {
      email: 'admin@hrportal.com',
      role: 'ADMIN',
      status: 'ACTIVE',
      passwordHash,
    },
  })
  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@hrportal.com' },
    update: {},
    create: {
      email: 'manager@hrportal.com',
      role: 'MANAGER',
      status: 'ACTIVE',
      passwordHash,
    },
  })
  const employeeUser = await prisma.user.upsert({
    where: { email: 'employee@hrportal.com' },
    update: {},
    create: {
      email: 'employee@hrportal.com',
      role: 'EMPLOYEE',
      status: 'ACTIVE',
      passwordHash,
    },
  })

  const adminEmpData = {
    employeeCode: 'EMP-001',
    firstName: 'Sarah',
    lastName: 'Admin',
    email: 'admin@hrportal.com',
    jobTitle: 'HR Director',
    departmentId: hr.id,
    startDate: new Date('2022-01-01'),
    employmentType: 'FULL_TIME' as const,
    hoursPerWeek: 40,
    payFrequency: 'MONTHLY' as const,
    workLocation: 'OFFICE' as const,
    probationDays: 'ZERO' as const,
    status: 'ACTIVE' as const,
  }
  await prisma.employee.upsert({
    where: { userId: adminUser.id },
    update: adminEmpData,
    create: { userId: adminUser.id, ...adminEmpData },
  })

  const managerEmpData = {
    employeeCode: 'EMP-002',
    firstName: 'James',
    lastName: 'Manager',
    email: 'manager@hrportal.com',
    jobTitle: 'Engineering Manager',
    departmentId: eng.id,
    startDate: new Date('2022-06-01'),
    employmentType: 'FULL_TIME' as const,
    hoursPerWeek: 40,
    payFrequency: 'MONTHLY' as const,
    workLocation: 'HYBRID' as const,
    probationDays: 'ZERO' as const,
    status: 'ACTIVE' as const,
  }
  await prisma.employee.upsert({
    where: { userId: managerUser.id },
    update: managerEmpData,
    create: { userId: managerUser.id, ...managerEmpData },
  })

  const devEmpData = {
    employeeCode: 'EMP-003',
    firstName: 'Priya',
    lastName: 'Dev',
    email: 'employee@hrportal.com',
    jobTitle: 'Software Engineer',
    departmentId: eng.id,
    startDate: new Date('2023-03-01'),
    employmentType: 'FULL_TIME' as const,
    hoursPerWeek: 40,
    payFrequency: 'MONTHLY' as const,
    workLocation: 'REMOTE' as const,
    probationDays: 'NINETY' as const,
    status: 'ACTIVE' as const,
  }
  await prisma.employee.upsert({
    where: { userId: employeeUser.id },
    update: devEmpData,
    create: { userId: employeeUser.id, ...devEmpData },
  })

  await prisma.leaveType.upsert({
    where: { name: 'Annual Leave' },
    update: {
      annualAllowance: 25,
      carryoverLimit: 5,
      requiresApproval: true,
      requiresCert: false,
      paid: true,
      colorHex: '#3B82F6',
      visibleToEmployee: true,
    },
    create: {
      name: 'Annual Leave',
      annualAllowance: 25,
      carryoverLimit: 5,
      requiresApproval: true,
      requiresCert: false,
      paid: true,
      colorHex: '#3B82F6',
      visibleToEmployee: true,
    },
  })
  await prisma.leaveType.upsert({
    where: { name: 'Sick Leave' },
    update: {
      annualAllowance: 10,
      carryoverLimit: 0,
      requiresApproval: true,
      requiresCert: true,
      paid: true,
      colorHex: '#EF4444',
      visibleToEmployee: true,
    },
    create: {
      name: 'Sick Leave',
      annualAllowance: 10,
      carryoverLimit: 0,
      requiresApproval: true,
      requiresCert: true,
      paid: true,
      colorHex: '#EF4444',
      visibleToEmployee: true,
    },
  })

  const holidays: { date: Date; name: string }[] = [
    { date: new Date('2026-01-01'), name: "New Year's Day" },
    { date: new Date('2026-12-25'), name: 'Christmas Day' },
    { date: new Date('2026-12-26'), name: 'Boxing Day' },
  ]
  for (const h of holidays) {
    await prisma.publicHoliday.upsert({
      where: { date: h.date },
      update: { name: h.name },
      create: { date: h.date, name: h.name },
    })
  }

  const job1 = await prisma.job.upsert({
    where: { id: SEED_IDS.jobSeniorFe },
    update: {
      title: 'Senior Frontend Engineer',
      departmentId: eng.id,
      hiringManagerId: adminUser.id,
      description: 'Looking for a senior frontend engineer.',
      requirements: 'React, TypeScript, 5+ years.',
      locationLabel: 'Remote',
      employmentType: 'FULL_TIME',
      status: 'PUBLISHED',
    },
    create: {
      id: SEED_IDS.jobSeniorFe,
      title: 'Senior Frontend Engineer',
      departmentId: eng.id,
      hiringManagerId: adminUser.id,
      description: 'Looking for a senior frontend engineer.',
      requirements: 'React, TypeScript, 5+ years.',
      locationLabel: 'Remote',
      employmentType: 'FULL_TIME',
      status: 'PUBLISHED',
    },
  })
  await prisma.job.upsert({
    where: { id: SEED_IDS.jobSales },
    update: {
      title: 'Sales Executive',
      departmentId: sales.id,
      hiringManagerId: adminUser.id,
      description: 'Join our growing sales team.',
      requirements: '3+ years B2B sales.',
      locationLabel: 'Dublin',
      employmentType: 'FULL_TIME',
      status: 'PUBLISHED',
    },
    create: {
      id: SEED_IDS.jobSales,
      title: 'Sales Executive',
      departmentId: sales.id,
      hiringManagerId: adminUser.id,
      description: 'Join our growing sales team.',
      requirements: '3+ years B2B sales.',
      locationLabel: 'Dublin',
      employmentType: 'FULL_TIME',
      status: 'PUBLISHED',
    },
  })

  const names = [
    { first: 'Alice', last: 'Brown', email: 'alice@example.com' },
    { first: 'Bob', last: 'Smith', email: 'bob@example.com' },
    { first: 'Clara', last: 'Jones', email: 'clara@example.com' },
    { first: 'David', last: 'Lee', email: 'david@example.com' },
    { first: 'Emma', last: 'Wilson', email: 'emma@example.com' },
  ] as const
  const stages = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED'] as const

  for (let i = 0; i < 5; i++) {
    const candidateId = SEED_IDS.candidates[i]
    const candidate = await prisma.candidate.upsert({
      where: { id: candidateId },
      update: {
        firstName: names[i].first,
        lastName: names[i].last,
        email: names[i].email,
        cvUrl: `https://example.com/cv/${names[i].last.toLowerCase()}.pdf`,
        source: 'LINKEDIN',
      },
      create: {
        id: candidateId,
        firstName: names[i].first,
        lastName: names[i].last,
        email: names[i].email,
        cvUrl: `https://example.com/cv/${names[i].last.toLowerCase()}.pdf`,
        source: 'LINKEDIN',
      },
    })
    await prisma.application.upsert({
      where: {
        candidateId_jobId: {
          candidateId: candidate.id,
          jobId: job1.id,
        },
      },
      update: {
        stage: stages[i],
        rating: i + 1,
      },
      create: {
        candidateId: candidate.id,
        jobId: job1.id,
        stage: stages[i],
        rating: i + 1,
      },
    })
  }

  const workflow = await prisma.onboardingWorkflow.upsert({
    where: { id: SEED_IDS.workflowDefault },
    update: {
      name: 'Default Onboarding',
      isDefault: true,
      active: true,
    },
    create: {
      id: SEED_IDS.workflowDefault,
      name: 'Default Onboarding',
      isDefault: true,
      active: true,
    },
  })

  const taskDefs = [
    {
      id: SEED_IDS.onboardingTasks[0],
      sortOrder: 1,
      taskName: 'Complete personal information',
      assigneeType: 'EMPLOYEE' as const,
      dueDayOffset: 0,
      taskType: 'FORM_FILL' as const,
      required: true,
    },
    {
      id: SEED_IDS.onboardingTasks[1],
      sortOrder: 2,
      taskName: 'Sign employment contract',
      assigneeType: 'EMPLOYEE' as const,
      dueDayOffset: 1,
      taskType: 'DOC_SIGN' as const,
      required: true,
    },
    {
      id: SEED_IDS.onboardingTasks[2],
      sortOrder: 3,
      taskName: 'Upload ID document',
      assigneeType: 'EMPLOYEE' as const,
      dueDayOffset: 2,
      taskType: 'FILE_UPLOAD' as const,
      required: true,
    },
  ] as const

  for (const t of taskDefs) {
    await prisma.onboardingTask.upsert({
      where: { id: t.id },
      update: {
        workflowId: workflow.id,
        sortOrder: t.sortOrder,
        taskName: t.taskName,
        assigneeType: t.assigneeType,
        dueDayOffset: t.dueDayOffset,
        taskType: t.taskType,
        required: t.required,
      },
      create: {
        id: t.id,
        workflowId: workflow.id,
        sortOrder: t.sortOrder,
        taskName: t.taskName,
        assigneeType: t.assigneeType,
        dueDayOffset: t.dueDayOffset,
        taskType: t.taskType,
        required: t.required,
      },
    })
  }

  console.log('Seed complete!')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
