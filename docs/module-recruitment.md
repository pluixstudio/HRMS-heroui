Kanban Pipeline — Critical Implementation Notes
Use @dnd-kit/core — not react-beautiful-dnd
  @dnd-kit/core is maintained and React 18 compatible.
  react-beautiful-dnd is deprecated and breaks with React strict mode.
  Use DndContext + SortableContext + useSortable hook.
  Drag handle: entire card is draggable. Cursor: grab → grabbing.

// Pipeline Kanban implementation pattern:
const STAGES: PipelineStage[] = ['applied','screening','interview','offer','hired','rejected'];

<DndContext onDragEnd={handleDragEnd} sensors={sensors} collisionDetection={closestCorner}>
  <div className='flex gap-4 overflow-x-auto pb-4'>
    {STAGES.map(stage => (
      <KanbanColumn
        key={stage}
        stage={stage}
        candidates={candidatesByStage[stage]}
        count={candidatesByStage[stage].length}
      />
    ))}
  </div>
</DndContext>

// Column header shows stage name + count badge
// 'Rejected' column has red header accent
// 'Hired' column has green header accent

// On drag end — update stage + create audit log:
async function handleDragEnd(event) {
  const { active, over } = event;
  if (!over) return;
  await updateApplicationStage({
    applicationId: active.id,
    newStage: over.id,
    previousStage: active.data.current.stage,
  });
}

Candidate Card
<SortableItem id={application.id}>
  <div className='bg-white rounded-lg border border-border p-3 cursor-grab active:cursor-grabbing'>
    <div className='flex items-center gap-2 mb-2'>
      <Avatar size='sm' fallback={initials} />
      <div>
        <p className='text-sm font-medium'>{candidate.fullName}</p>
        <p className='text-xs text-tertiary'>{formatRelative(application.appliedAt)}</p>
      </div>
    </div>
    <StarRating value={application.rating} readOnly />
    <TagList tags={application.tags} />
    <div className='flex gap-1 mt-2'>
      <IconButton icon={Eye} onClick={viewProfile} tooltip='View profile' />
      <IconButton icon={Mail} onClick={sendEmail} tooltip='Send email' />
      <IconButton icon={X} onClick={reject} tooltip='Reject' className='text-danger' />
    </div>
  </div>
</SortableItem>

Job Creation Form
// Rich text editor — use TipTap:
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

// Required toolbar: Bold, Italic, BulletList, OrderedList, Heading (H2/H3)

// Salary range — dual slider:
<SalaryRangeSlider
  min={0} max={500000} step={5000}
  value={[salaryMin, salaryMax]}
  onChange={([min, max]) => { setSalaryMin(min); setSalaryMax(max); }}
  disabled={salaryCompetitive}
/>
<Checkbox label='Show as Competitive (hide exact range)' checked={salaryCompetitive} />

// External posting status indicators:
LinkedIn: <ConnectionBadge status={linkedinConnected ? 'connected' : 'disconnected'} />
Indeed:   <ConnectionBadge status={indeedConnected ? 'connected' : 'disconnected'} />

// Preview mode toggle:
<Tabs>
  <Tab label='Edit' />
  <Tab label='Preview (Candidate view)' />  // renders job as candidates will see it
</Tabs>

Candidate → Employee Conversion
// Triggered when stage changes to 'hired'
// Show conversion modal immediately:

<ConversionModal>
  <p>Convert {candidate.name} to an employee?</p>
  <p className='text-sm text-tertiary'>
    Their CV and application data will be transferred to the employee profile.
  </p>
  <Button onClick={convertToEmployee} variant='primary'>Convert to Employee</Button>
  <Button onClick={closeModal} variant='outline'>Keep as Candidate</Button>
</ConversionModal>

// Pre-fill employee form with candidate data:
const employeeDefaults = {
  firstName:     candidate.firstName,
  lastName:      candidate.lastName,
  email:         candidate.email,
  phone:         candidate.phone,
  // Documents — transfer CV:
  documents: [{ name:'CV', url: candidate.cvUrl, category:'application_documents' }],
  // Link:
  convertedFromCandidateId: candidate.id,
};

// After conversion:
// 1. Archive candidate record (link to employee ID)
// 2. Trigger onboarding workflow
// 3. Send welcome email to employee
// 4. Redirect admin to new employee profile
 
