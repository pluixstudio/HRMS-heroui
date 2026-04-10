# HR Portal — Cursor Global Rules
# Read this before every response. These rules are non-negotiable.

## Tech Stack
Framework:     Next.js 14 — App Router only. No Pages Router.
Language:      TypeScript. Strict mode. No implicit `any` ever.
Styling:       Tailwind CSS + shadcn/ui. No inline styles. No CSS modules.
State:         Zustand (global UI state). TanStack Query v5 (server/async state).
Forms:         React Hook Form + Zod. Every form field has a Zod schema.
Tables:        TanStack Table v8. Never build custom table logic.
Charts:        Recharts with ResponsiveContainer on every chart.
Icons:         Lucide React. 24px default. 16px inline. aria-hidden on decorative.
Drag-drop:     @dnd-kit/core only. Never react-beautiful-dnd (deprecated).
Rich text:     TipTap. Never Quill, never Draft.js.
PDF viewer:    react-pdf. Never iframe for PDF.
Dates:         date-fns. Never moment.js. Never dayjs.
Auth:          NextAuth.js v5.
API:           tRPC with Zod input schemas on every procedure.
E-signature:   DocuSign SDK (embedded signing, not redirect).
Animation:     Framer Motion for page transitions. CSS for micro-interactions.

## File Structure Rules
app/(admin)/           → Admin-only pages
app/(manager)/         → Manager pages
app/(employee)/        → Employee self-service
app/(auth)/            → Login, forgot-password, onboarding portal
src/components/ui/     → Base primitives (Button, Input, Table, Modal...)
src/components/        → Feature components (EmployeeTable, LeaveForm...)
src/hooks/             → All data fetching hooks (useEmployees, useLeave...)
src/server/routers/    → tRPC routers, one file per module
src/lib/               → Utilities, formatters, validators
src/types/             → All TypeScript interfaces and types
src/store/             → Zustand stores

## Naming Conventions
Pages:         page.tsx (Next.js convention)
Components:    PascalCase.tsx — EmployeeTable.tsx, LeaveRequestForm.tsx
Hooks:         camelCase starting with 'use' — useEmployees.ts
Utils:         kebab-case — format-date.ts, calculate-leave.ts
Types:         PascalCase interfaces — Employee, LeaveRequest
Constants:     SCREAMING_SNAKE — LEAVE_STATUSES, EMPLOYEE_ROLES
No default exports on utils or hooks. Named exports only.

## Component Rules — ALWAYS follow these
1. Every page gets a sibling loading.tsx (skeleton) and error.tsx
2. Every list/table gets an EmptyState component when data = []
3. Every async button gets a loading spinner + disabled state
4. Every mutation (create/update/delete) gets a confirmation modal
5. Every destructive action: red confirm button + warning message
6. Salary/sensitive fields: only render if user.role === 'admin'
7. Never fetch data inside a component — always use a hook
8. Never use useEffect for data fetching — use TanStack Query
9. All form inputs must have aria-label or paired <label>
10. All status values must map to a Badge component with semantic color

## Skeleton Loader Rules
Table: render 6 ghost rows at exact same height as real rows
Cards: render 4 ghost cards at same aspect ratio
Profile: ghost avatar circle + 3 ghost text lines
Use Tailwind animate-pulse class. Never show spinner for table data.

## API & Data Rules
All tRPC procedures have typed input (z.object) and typed output
Use select() to only fetch columns you need — never SELECT *
Pagination: cursor-based, return { items, nextCursor, total }
Mutations: always invalidate affected queries on success
Optimistic updates: use for toggle/status changes
Audit log: every mutation creates an audit_log entry

## UX Rules — Non-negotiable
Search inputs: debounce 300ms before triggering query
Filter state: persist in URL search params (useSearchParams)
Pagination: always show 'Showing X–Y of Z records'
Toast success: green, 4s auto-dismiss
Toast error: red, 6s, with retry button if applicable
Modal close: Escape key + click outside + X button
Mobile <768px: modals become bottom sheets
Tables: sticky header on scroll, row click navigates to detail
Date display: always show relative time in tooltip on hover
Long text: truncate with ellipsis, show full in tooltip

## Accessibility Rules
WCAG 2.1 AA minimum on every component
Tab order: logical, matching visual flow
Focus rings: visible on all interactive elements (ring-2 ring-blue-500)
aria-live: on status changes, form errors, toast messages
Color: never the sole differentiator — always add icon or text
Keyboard: Tab, Shift+Tab, Enter, Space, Escape all functional

## Forbidden Patterns
❌ No any types
❌ No useEffect for fetching
❌ No inline styles
❌ No default exports from utils/hooks
❌ No react-beautiful-dnd
❌ No moment.js or dayjs
❌ No Quill or Draft.js
❌ No custom table logic (use TanStack Table)
❌ No fetch() directly in components
❌ No missing loading/error states
