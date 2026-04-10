
docs/module-performance.md
Performance reviews, probation tracking, appraisal cycles, and goals.

Review Form — Rating Component
// Competency rating — 5-star or 1-5 scale per category:
<CompetencyRating
  label='Quality of Work'
  description='Accuracy, thoroughness, and attention to detail'
  value={scores['quality_of_work']}
  onChange={(v) => setScore('quality_of_work', v)}
/>

// Visual: 5 clickable circles (1–5), selected = filled blue
// Show label under each number: 1=Poor, 3=Meets expectations, 5=Exceptional

// Probation review competencies:
const PROBATION_COMPETENCIES = [
  { key:'attendance',    label:'Attendance & Reliability' },
  { key:'quality',       label:'Quality of Work' },
  { key:'communication', label:'Communication & Teamwork' },
  { key:'initiative',    label:'Initiative & Problem Solving' },
];

// Auto-calculate overall score:
const overallScore = Object.values(scores).reduce((a,b)=>a+b,0) / Object.keys(scores).length;

// Recommendation radio — bottom of form:
<RadioGroup
  label='Recommendation'
  options={[
    { value:'confirm',   label:'Confirm Employment',  color:'success' },
    { value:'extend',    label:'Extend Probation',    color:'warning' },
    { value:'terminate', label:'Terminate',           color:'danger' },
  ]}
/>

// Probation urgency — overdue reviews:
// Due today or past due: red border on card + 'OVERDUE' badge
// Due within 7 days:    amber border + 'Due soon' badge
// Complete:             green checkmark, no border accent

Goals Tracker
// Progress slider with status auto-update:
<GoalCard>
  <div className='flex justify-between items-start mb-3'>
    <h4 className='font-medium'>{goal.title}</h4>
    <StatusBadge status={goal.status} />
  </div>
  <p className='text-sm text-tertiary mb-4'>{goal.description}</p>
  <div className='flex items-center gap-3'>
    <input
      type='range' min={0} max={100} step={5}
      value={goal.progress}
      onChange={(e) => {
        const progress = Number(e.target.value);
        // Auto-update status based on progress:
        const status = progress === 0 ? 'not_started'
                     : progress === 100 ? 'complete'
                     : 'in_progress';
        updateGoal({ id: goal.id, progress, status });
      }}
      className='flex-1'
    />
    <span className='text-sm font-medium w-10 text-right'>{goal.progress}%</span>
  </div>
  {goal.dueDate && (
    <p className={`text-xs mt-2 ${isPast(goal.dueDate) ? 'text-danger' : 'text-tertiary'}`}>
      Due {format(goal.dueDate, 'dd MMM yyyy')}
    </p>
  )}
</GoalCard>
 
