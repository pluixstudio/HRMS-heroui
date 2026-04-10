
docs/module-onboarding.md
Onboarding workflow builder, progress tracking, and employee onboarding portal.

Employee Onboarding Portal
// Welcome banner — personalised:
<WelcomeBanner>
  <h1>Welcome, {employee.preferredName ?? employee.firstName}! 👋</h1>
  <p>Your start date is {format(employee.startDate, 'EEEE, dd MMMM yyyy')}.</p>
  <p>{company.onboardingMessage}</p>  // configurable by admin
</WelcomeBanner>

// Overall progress bar:
<ProgressHeader>
  <ProgressBar value={completionPercent} />
  <span>{completedTasks}/{totalTasks} tasks complete</span>
  {completionPercent === 100 && (
    <Badge variant='success'>Onboarding complete!</Badge>
    // trigger confetti: import confetti from 'canvas-confetti'
  )}
</ProgressHeader>

// Task list — ordered by due_day_offset:
{tasks.map(task => (
  <TaskCard key={task.id} status={task.status}>
    <StatusIcon status={task.status} />  // ✓ done, ○ todo, → in progress
    <div>
      <h3>{task.taskName}</h3>
      <p className='text-sm text-tertiary'>{task.description}</p>
      {task.dueLabel && <p className='text-xs'>Due: {task.dueLabel}</p>}
    </div>
    <TaskCTA task={task} />  // dynamic based on task.type:
  </TaskCard>
))}

// TaskCTA by task.type:
// 'form_fill'    → <Button onClick={openForm}>Fill out form</Button>
// 'doc_sign'     → <Button onClick={openDocuSign}>Sign document</Button>
// 'file_upload'  → <FileUpload onUpload={markComplete} />
// 'manual'       → <Checkbox onChange={markComplete}>Mark as done</Checkbox>
// 'system'       → <Badge>Handled automatically</Badge>

Workflow Builder — Admin
// Drag to reorder tasks — use @dnd-kit/sortable:
<SortableContext items={tasks.map(t=>t.id)} strategy={verticalListSortingStrategy}>
  {tasks.map(task => (
    <SortableTaskItem key={task.id} task={task}
      onEdit={openEditModal}
      onDelete={deleteTask}
    />
  ))}
</SortableContext>

// Add task modal fields:
taskName:        string (required)
description:     string (optional)
assigneeType:    'employee'|'manager'|'hr_admin'|'it'
dueDayOffset:    number  (0=start date, 1=day after, 7=end of first week)
taskType:        'form_fill'|'doc_sign'|'file_upload'|'manual'|'system'
required:        boolean (blocks onboarding completion if true)
reminderDays:    number (send reminder N days before due)

// Auto-trigger: assign workflow to employee on creation:
// Match workflow to employee.departmentId
// If no dept match → use default workflow
// Create OnboardingTask records for each workflow task
