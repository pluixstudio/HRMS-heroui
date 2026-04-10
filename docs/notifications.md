
docs/notifications.md
In-app notification system, email templates, and real-time delivery.

In-App Notification Bell
// Real-time delivery: use Pusher or Server-Sent Events (SSE)
// SSE is simpler for MVP — no extra service needed:

// Server: app/api/notifications/stream/route.ts
export async function GET(req: Request) {
  const stream = new ReadableStream({
    start(controller) {
      // Subscribe user to their notification channel
      // Push new notifications as SSE events
      notificationEmitter.on(`user:${userId}`, (notification) => {
        controller.enqueue(`data: ${JSON.stringify(notification)}\n\n`);
      });
    }
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }
  });
}

// Notification Bell UI:
<NotificationBell count={unreadCount}>
  <DropdownPanel>
    <div className='flex justify-between p-3'>
      <h3 className='font-medium'>Notifications</h3>
      <Button variant='ghost' size='sm' onClick={markAllRead}>Mark all read</Button>
    </div>
    <NotificationList>
      {notifications.map(n => (
        <NotificationItem key={n.id} unread={!n.readAt}>
          <NotificationIcon type={n.type} />
          <div>
            <p className='text-sm'>{n.message}</p>
            <p className='text-xs text-tertiary'>{formatRelative(n.createdAt)}</p>
          </div>
        </NotificationItem>
      ))}
    </NotificationList>
  </DropdownPanel>
</NotificationBell>

All Notification Triggers
Event	Recipient	Channel
Leave request submitted	Manager	Email + In-app
Leave approved	Employee	Email + In-app
Leave rejected (with reason)	Employee	Email + In-app
Leave cancelled by employee	Manager	In-app
Document sent for signature	Employee	Email
Document signed	HR Admin	Email + In-app
Document sig overdue (day 3)	Employee	Email
New application received	HR Admin + Hiring Manager	Email + In-app
Candidate stage advanced	Candidate (external email)	Email
Probation review due (7 days)	Manager + Employee	Email + In-app
Probation review overdue	HR Admin	Email + In-app
Onboarding task overdue	Employee + HR Admin	Email + In-app
Appraisal cycle launched	All participants	Email + In-app
Appraisal submitted	Manager + HR Admin	In-app
Contract end approaching (30d)	HR Admin	Email + In-app
New employee created	HR Admin + IT	Email
Employee deactivated	HR Admin	In-app
Leave balance low (<3 days)	Employee	In-app
 
