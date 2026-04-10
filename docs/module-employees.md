Pages in this Module
Page	Route
Employee List	/people/employees
Employee Profile	/people/employees/[id]
Add Employee	/people/employees/new
Edit Employee	/people/employees/[id]/edit
Org Chart	/people/org-chart
Departments	/people/departments

Employee List Page
Toolbar (required elements)
<SearchInput placeholder='Search by name, email, title...' debounce={300} />
<FilterDropdown label='Department' options={departments} />
<FilterDropdown label='Type' options={['Full-time','Part-time','Contractor','Intern']} />
<FilterDropdown label='Status' options={['Active','Inactive','On Leave','Terminated']} />
<ViewToggle value={view} onChange={setView} options={['table','cards']} />
<Button variant='outline' onClick={exportCSV}><Download size={16}/> Export</Button>
<Button onClick={() => router.push('/people/employees/new')}>+ Add Employee</Button>

// Active filter count badge — show when any filter is applied:
<Badge variant='blue'>{activeFilterCount} filters active</Badge>
<Button variant='ghost' onClick={clearFilters}>Clear all</Button>

Table Columns (TanStack Table)
columnHelper.display({ id:'select', header:CheckboxHeader, cell:CheckboxCell }),
columnHelper.accessor('avatar', { header:'', cell:AvatarCell, size:48 }),
columnHelper.accessor('name', {
  header:'Employee', size:220,
  cell:({row}) => <Link href={`/people/employees/${row.original.id}`}>{row.original.fullName}</Link>
}),
columnHelper.accessor('jobTitle',   { header:'Job Title',   size:180 }),
columnHelper.accessor('department', { header:'Department',  size:140 }),
columnHelper.accessor('manager',    { header:'Manager',     size:160, cell:ManagerCell }),
columnHelper.accessor('type',       { header:'Type',        size:100, cell:BadgeCell }),
columnHelper.accessor('startDate',  { header:'Start Date',  size:120, cell:DateCell }),
columnHelper.accessor('status',     { header:'Status',      size:100, cell:StatusBadgeCell }),
columnHelper.display({ id:'actions', header:'', size:48, cell:ActionsMenuCell }),

// ActionsMenuCell items:
['View Profile', 'Edit', 'Generate Document', 'Deactivate', 'Terminate']

Card View (alternate)
// Grid layout: grid-cols-4 xl / grid-cols-3 lg / grid-cols-2 md / grid-cols-1 sm
<EmployeeCard>
  <Avatar size='lg' src={employee.avatarUrl} fallback={initials} />
  <h3>{employee.fullName}</h3>
  <p className='text-sm text-tertiary'>{employee.jobTitle}</p>
  <Badge>{employee.department}</Badge>
  <StatusBadge status={employee.status} />
</EmployeeCard>

Employee Profile Page
Header (sticky)
<ProfileHeader>
  <AvatarUpload size='xl' />           // clickable — opens file picker
  <div>
    <h1>{employee.fullName}</h1>
    <p>{employee.jobTitle} · {employee.department}</p>
    <p className='text-xs text-tertiary'>EMP-{employee.employeeCode}</p>
  </div>
  <StatusBadge status={employee.status} size='lg' />
  <div className='ml-auto flex gap-2'>
    <Button onClick={editEmployee}>Edit Profile</Button>
    <Button onClick={generateDocument}>Generate Doc</Button>
    <DropdownMenu>  // More actions: Deactivate | Terminate | View audit log  </DropdownMenu>
  </div>
</ProfileHeader>

Tab Structure
Tabs: ['Personal Info', 'Employment', 'History', 'Documents', 'Leave & Attendance', 'Performance']

// Personal Info tab — all fields in 2-column grid:
Full Name | Preferred Name
Date of Birth | Gender (optional)
Work Email | Personal Email
Phone | Visa Type + Expiry
Address (full, spanning 2 cols)
Emergency Contact Name | Emergency Contact Phone | Relationship
──── ADMIN ONLY (hidden for non-admin) ────
National ID (masked: show last 4 only, reveal button)
Bank Account Details (masked, reveal button)

// Employment tab — all fields in 2-column grid:
Job Title | Department
Reporting Manager | Employment Type
Start Date | Contract End Date (conditional)
Hours/Week | Pay Frequency
Salary (ADMIN ONLY) | Location
Probation Period | Notice Period

// History tab — timeline component:
Each event: { date, type, changedBy, description, oldValue, newValue }
Types: role_change, salary_change, department_transfer, promotion, status_change
Render as vertical timeline — newest first

// Documents tab:
Upload zone (drag + click) → modal to select category
Tabs by category: All | Contracts | ID & Visas | Policies | Payroll | Other
Each doc: icon, name, category badge, date, status badge, download btn, delete btn

// Leave & Attendance tab:
Leave balance cards: one per leave type (remaining/total days)
Leave history table: type, dates, days, status, approved by
Attendance log table: date, clock-in, clock-out, hours — with manual edit for admin

Add Employee — Stepper Form
Steps: ['Personal Info', 'Employment Details', 'Role & Access', 'Review & Send']

// Step 1 validation (Zod):
z.object({
  firstName:    z.string().min(1),
  lastName:     z.string().min(1),
  email:        z.string().email(),
  phone:        z.string().optional(),
  dateOfBirth:  z.date().optional(),
  address:      AddressSchema.optional(),
})

// Step 2 validation:
z.object({
  jobTitle:       z.string().min(1),
  departmentId:   z.string().uuid(),
  managerId:      z.string().uuid().optional(),
  startDate:      z.date(),
  employmentType: z.enum(['full_time','part_time','contractor','intern']),
  salary:         z.number().positive().optional(),
  probationDays:  z.enum([0,30,60,90]),
})

// Step 3:
System role: Admin | Manager | Employee (radio)
Send invite email: toggle (on by default)
Onboarding workflow: dropdown (select template to auto-assign)

// Step 4 — read-only summary:
Show all data in SummaryCard components
Edit button on each section → jumps back to that step
Submit button → creates employee + sends invite if toggled
