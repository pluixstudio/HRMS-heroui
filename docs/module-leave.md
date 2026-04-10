
docs/module-leave.md
Leave requests, calendar, attendance, and leave configuration.

Leave Request Form — Employee View
// Key UX requirements:

// 1. Leave balance display — ABOVE the form, always visible:
<LeaveBalanceCards>
  {leaveTypes.map(type => (
    <BalanceCard
      key={type.id}
      label={type.name}
      remaining={balance[type.id].remaining}
      total={balance[type.id].total}
      color={type.colorHex}
    />
  ))}
</LeaveBalanceCards>

// 2. Date picker — block weekends + public holidays:
<DateRangePicker
  disabledDates={[...weekends, ...publicHolidays]}
  onDateChange={(start, end) => {
    const working = calculateWorkingDays(start, end, publicHolidays);
    setWorkingDays(working);
    // Real-time balance check:
    if (working > balance[leaveType].remaining) {
      setError('Insufficient leave balance');
    }
  }}
/>

// 3. Duration display — update in real-time as dates change:
<DurationDisplay>
  {workingDays} working day{workingDays !== 1 ? 's' : ''}
  ({format(startDate,'dd MMM')} – {format(endDate,'dd MMM yyyy')})
</DurationDisplay>

// 4. Medical cert upload — conditional on leave type:
{selectedLeaveType?.requiresCert && (
  <FileUpload
    label='Medical Certificate'
    accept='.pdf,.jpg,.jpeg,.png'
    hint='Required for sick leave exceeding 3 days'
  />
)}

// 5. Balance warning — show when balance is low:
{remainingAfter < 3 && remainingAfter > 0 && (
  <Alert variant='warning'>
    You will have {remainingAfter} day{remainingAfter !== 1 ? 's' : ''} remaining after this request.
  </Alert>
)}

// 6. Insufficient balance — block submission:
{remainingAfter < 0 && (
  <Alert variant='danger'>
    Insufficient balance. You have {balance.remaining} days remaining.
  </Alert>
)}

Team Calendar
// Use react-big-calendar:
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';

// Event coloring — use leaveType.colorHex:
const eventStyleGetter = (event) => ({
  style: {
    backgroundColor: event.leaveType.colorHex,
    borderRadius: '4px',
    border: 'none',
    color: getContrastColor(event.leaveType.colorHex),
    fontSize: '12px',
  }
});

// Click event — popover with details:
<EventPopover>
  <Avatar src={event.employee.avatarUrl} />
  <p className='font-medium'>{event.employee.fullName}</p>
  <Badge style={{ background: event.leaveType.colorHex }}>{event.leaveType.name}</Badge>
  <p className='text-sm text-tertiary'>{event.workingDays} days</p>
  <p className='text-xs text-tertiary'>Approved by {event.approver.name}</p>
</EventPopover>

// Public holidays — gray background events, not clickable
// Filter bar above calendar:
<DepartmentFilter /> <TeamFilter /> <LeaveTypeFilter />
// View switcher: Month | Week | Agenda (list)
 
