import * as dotenv from 'dotenv'
dotenv.config()

import { prisma } from '../src/lib/prisma'

/** Default password for seeded accounts (plain text; auth compares with === for now). */
const SEED_PASSWORD = 'Password123!'

async function main() {
  console.log('Seeding...')

  const passwordHash = SEED_PASSWORD
  console.log(`Seeded users use password: ${SEED_PASSWORD}`)

  const eng = await prisma.department.create({ data: { name: 'Engineering', code: 'ENG' } })
  const sales = await prisma.department.create({ data: { name: 'Sales', code: 'SAL' } })
  const hr = await prisma.department.create({ data: { name: 'HR', code: 'HR' } })

  const adminUser = await prisma.user.create({
    data: { email: 'admin@hrportal.com', role: 'ADMIN', status: 'ACTIVE', passwordHash }
  })
  const managerUser = await prisma.user.create({
    data: { email: 'manager@hrportal.com', role: 'MANAGER', status: 'ACTIVE', passwordHash }
  })
  const employeeUser = await prisma.user.create({
    data: { email: 'employee@hrportal.com', role: 'EMPLOYEE', status: 'ACTIVE', passwordHash }
  })

  await prisma.employee.create({
    data: { userId: adminUser.id, employeeCode: 'EMP-001', firstName: 'Sarah', lastName: 'Admin', email: 'admin@hrportal.com', jobTitle: 'HR Director', departmentId: hr.id, startDate: new Date('2022-01-01'), employmentType: 'FULL_TIME', hoursPerWeek: 40, payFrequency: 'MONTHLY', workLocation: 'OFFICE', probationDays: 'ZERO', status: 'ACTIVE' }
  })
  await prisma.employee.create({
    data: { userId: managerUser.id, employeeCode: 'EMP-002', firstName: 'James', lastName: 'Manager', email: 'manager@hrportal.com', jobTitle: 'Engineering Manager', departmentId: eng.id, startDate: new Date('2022-06-01'), employmentType: 'FULL_TIME', hoursPerWeek: 40, payFrequency: 'MONTHLY', workLocation: 'HYBRID', probationDays: 'ZERO', status: 'ACTIVE' }
  })
  await prisma.employee.create({
    data: { userId: employeeUser.id, employeeCode: 'EMP-003', firstName: 'Priya', lastName: 'Dev', email: 'employee@hrportal.com', jobTitle: 'Software Engineer', departmentId: eng.id, startDate: new Date('2023-03-01'), employmentType: 'FULL_TIME', hoursPerWeek: 40, payFrequency: 'MONTHLY', workLocation: 'REMOTE', probationDays: 'NINETY', status: 'ACTIVE' }
  })

  await prisma.leaveType.create({
    data: { name: 'Annual Leave', annualAllowance: 25, carryoverLimit: 5, requiresApproval: true, requiresCert: false, paid: true, colorHex: '#3B82F6', visibleToEmployee: true }
  })
  await prisma.leaveType.create({
    data: { name: 'Sick Leave', annualAllowance: 10, carryoverLimit: 0, requiresApproval: true, requiresCert: true, paid: true, colorHex: '#EF4444', visibleToEmployee: true }
  })

  await prisma.publicHoliday.createMany({
    data: [
      { date: new Date('2026-01-01'), name: "New Year's Day" },
      { date: new Date('2026-12-25'), name: 'Christmas Day' },
      { date: new Date('2026-12-26'), name: 'Boxing Day' },
    ],
    skipDuplicates: true,
  })

  const job1 = await prisma.job.create({
    data: { title: 'Senior Frontend Engineer', departmentId: eng.id, hiringManagerId: adminUser.id, description: 'Looking for a senior frontend engineer.', requirements: 'React, TypeScript, 5+ years.', locationLabel: 'Remote', employmentType: 'FULL_TIME', status: 'PUBLISHED' }
  })
  await prisma.job.create({
    data: { title: 'Sales Executive', departmentId: sales.id, hiringManagerId: adminUser.id, description: 'Join our growing sales team.', requirements: '3+ years B2B sales.', locationLabel: 'Dublin', employmentType: 'FULL_TIME', status: 'PUBLISHED' }
  })

  const names = [
    { first: 'Alice', last: 'Brown', email: 'alice@example.com' },
    { first: 'Bob', last: 'Smith', email: 'bob@example.com' },
    { first: 'Clara', last: 'Jones', email: 'clara@example.com' },
    { first: 'David', last: 'Lee', email: 'david@example.com' },
    { first: 'Emma', last: 'Wilson', email: 'emma@example.com' },
  ]
  const stages = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED'] as const

  for (let i = 0; i < 5; i++) {
    const candidate = await prisma.candidate.create({
      data: { firstName: names[i].first, lastName: names[i].last, email: names[i].email, cvUrl: `https://example.com/cv/${names[i].last.toLowerCase()}.pdf`, source: 'LINKEDIN' }
    })
    await prisma.application.create({
      data: { candidateId: candidate.id, jobId: job1.id, stage: stages[i], rating: i + 1 }
    })
  }

  const workflow = await prisma.onboardingWorkflow.create({
    data: { name: 'Default Onboarding', isDefault: true, active: true }
  })
  await prisma.onboardingTask.createMany({
    data: [
      { workflowId: workflow.id, sortOrder: 1, taskName: 'Complete personal information', assigneeType: 'EMPLOYEE', dueDayOffset: 0, taskType: 'FORM_FILL', required: true },
      { workflowId: workflow.id, sortOrder: 2, taskName: 'Sign employment contract', assigneeType: 'EMPLOYEE', dueDayOffset: 1, taskType: 'DOC_SIGN', required: true },
      { workflowId: workflow.id, sortOrder: 3, taskName: 'Upload ID document', assigneeType: 'EMPLOYEE', dueDayOffset: 2, taskType: 'FILE_UPLOAD', required: true },
    ]
  })

  console.log('Seed complete!')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
