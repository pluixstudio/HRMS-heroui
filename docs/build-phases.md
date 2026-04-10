
Cursor Prompt Template — Use This Every Session
Copy this pattern for every Cursor session
  Replace [MODULE] with what you're building.
  Always include @rules.md and @design-system.md.
  Add the relevant module file for that session.
  End every prompt with the Deliverables section.

Using @rules.md, @design-system.md, and @data-model.md:

Build [MODULE].

Requirements:
[paste the relevant section from the module file here]

Use only existing components from src/components/ui/.
Do not create new base components — extend existing ones.
All data fetching goes in hooks under src/hooks/.
Every page needs loading.tsx and error.tsx siblings.

Deliverables:
1. The main page component
2. All sub-components used
3. The tRPC router for this module
4. Zod input schemas
5. The custom hook(s)
6. loading.tsx skeleton
7. error.tsx error state
8. Empty state component

Build Phase Sequence
Phase	What to Build — Cursor Sessions
Phase 1 Foundation	Project init: Next.js 14, TypeScript strict, Tailwind, shadcn/ui setup. Base component library: Button, Input, Select, Textarea, Checkbox, DatePicker, FileUpload, Badge, Avatar, Modal, Table, Card, EmptyState, Skeleton, Toast, Stepper. Root layout: sidebar shell, top bar, route groups. Auth: NextAuth v5, login page, middleware, RBAC helpers. Files: @rules.md + @design-system.md + @auth.md
Phase 2 Data Layer	Database: Prisma schema for all 16 entities from @data-model.md. tRPC setup: router structure, all procedure stubs. Zod schemas: input validators for every mutation. Seed data: 2 departments, 10 employees, 3 jobs, 5 candidates. Files: @data-model.md
Phase 3 Employee Module	Employee list page: table + card view + filters + export. Employee profile: all 6 tabs. Add/Edit: 4-step stepper. Org chart: react-org-chart or d3-hierarchy tree. Departments CRUD. Files: @module-employees.md + @data-model.md
Phase 4 Admin Dashboard	6 KPI stat cards (with real data from seed). Pending actions feed. Headcount LineChart (Recharts). Leave PieChart. Recruitment funnel bar. Recent activity feed. Files: @design-system.md + @module-employees.md
Phase 5 Recruitment ATS	Job listings table + job creation form (TipTap rich text). Kanban pipeline: @dnd-kit/core, 6 columns, drag-and-drop. Candidate profile: PDF viewer (react-pdf), interview notes, audit timeline. Conversion flow: modal + pre-fill employee form. Files: @module-recruitment.md + @user-flows.md
Phase 6 Documents	Template library: upload + placeholder editor. 4-step generation wizard: picker → employee → preview panel → send. DocuSign embedded signing integration + webhook handler. Document log table. Files: @module-documents.md + @auth.md
Phase 7 Leave & Time	Admin leave requests table + bulk approve. Team calendar (react-big-calendar): colour by leave type. Attendance log + manual entry. Employee leave request form: balance cards + date picker blocking. Leave type configuration (admin settings). Files: @module-leave.md + @user-flows.md
Phase 8 Onboarding	Workflow builder: drag-to-reorder tasks (dnd-kit/sortable). Active onboarding table: progress bars. Employee onboarding portal: task list with dynamic CTAs. Confetti on 100% completion (canvas-confetti). Files: @module-onboarding.md
Phase 9 Performance	Probation list: urgency states (overdue=red, soon=amber). Review form: competency ratings + recommendation radio. Appraisal cycle builder. Goals tracker: progress slider + auto status. Employee self-assessment form. Files: @module-performance.md
Phase 10 Portals	Manager dashboard: team KPIs + approval queue. Manager team view: scoped employee list. Employee portal: dashboard, profile (edit own fields), leave, docs, performance. Candidate portal: application form + status tracker (magic link auth). Files: @user-flows.md + @auth.md
Phase 11 Notifications	SSE stream endpoint for real-time delivery. Notification bell UI with unread count. Email templates for all 18 triggers (use react-email). Notification preferences page (employee can toggle channels). Files: @notifications.md
Phase 12 Analytics & Polish	All 11 report charts in Recharts. CSV export (react-csv) + PDF export (html2canvas + @react-pdf). Accessibility audit: run through @accessibility.md checklist per module. Mobile pass: verify all employee-facing screens on 375px. Performance: add React.lazy + Suspense on heavy components. Files: @analytics.md + @accessibility.md

