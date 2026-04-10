Color System
Token	Value + Usage
primary	#1E40AF — Brand, primary CTAs, active sidebar items, focus rings
primary-light	#DBEAFE — Info backgrounds, selected table rows, hover states
primary-accent	#3B82F6 — Links, secondary buttons, focus ring color
success	#065F46 — Approved, active, complete, positive states
success-light	#D1FAE5 — Success badge backgrounds
warning	#92400E — Pending, due soon, draft states
warning-light	#FEF3C7 — Warning badge backgrounds, caution callouts
danger	#991B1B — Rejected, overdue, destructive actions, errors
danger-light	#FEE2E2 — Error badge backgrounds, danger callouts
text-primary	#111827 — Headings, labels, high-emphasis text
text-secondary	#374151 — Body text, descriptions
text-tertiary	#6B7280 — Captions, placeholders, timestamps
border	#E2E8F0 — All borders, dividers
surface	#F8FAFC — Page background, alternating table rows, sidebar bg
white	#FFFFFF — Card backgrounds, modal backgrounds

Status Badge Color Map
Active       → bg: #D1FAE5  text: #065F46  (green)
Inactive     → bg: #F3F4F6  text: #6B7280  (gray)
Pending      → bg: #FEF3C7  text: #92400E  (amber)
Approved     → bg: #D1FAE5  text: #065F46  (green)
Rejected     → bg: #FEE2E2  text: #991B1B  (red)
Draft        → bg: #F3F4F6  text: #374151  (gray)
Published    → bg: #DBEAFE  text: #1E40AF  (blue)
Closed       → bg: #F3F4F6  text: #6B7280  (gray)
Terminated   → bg: #FEE2E2  text: #991B1B  (red)
On Leave     → bg: #FEF3C7  text: #92400E  (amber)
Signed       → bg: #D1FAE5  text: #065F46  (green)
Sent         → bg: #DBEAFE  text: #1E40AF  (blue)
Overdue      → bg: #FEE2E2  text: #991B1B  (red)
Complete     → bg: #D1FAE5  text: #065F46  (green)
In Progress  → bg: #DBEAFE  text: #1E40AF  (blue)

Typography
Font family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif
Monospace:   'JetBrains Mono', 'Fira Code', monospace  (IDs, codes, timestamps)

Scale:
  Page title:        text-2xl (24px)  font-semibold  tracking-tight
  Section heading:   text-lg  (18px)  font-medium
  Card title:        text-sm  (15px)  font-medium
  Body:              text-sm  (14px)  font-normal   leading-relaxed
  Caption/label:     text-xs  (12px)  font-normal   text-tertiary
  Table header:      text-xs  (12px)  font-medium   uppercase   tracking-wide
  Monospace inline:  text-xs  (12px)  font-mono

Rules:
  Never font-bold (700) on body text — use font-medium (500) max
  Never font-size below 12px
  Page titles: always sentence case, never ALL CAPS

Spacing & Layout
Sidebar width:     240px expanded  |  64px collapsed
Top bar height:    56px
Page padding:      px-6 py-6 (desktop)  |  px-4 py-4 (mobile)
Content max-w:     max-w-screen-xl  (centered)
Card padding:      p-5 (1.25rem)
Table cell:        py-3 px-4
Form field gap:    gap-y-4 between rows, gap-x-6 between columns
Section spacing:   space-y-8 between major sections
Cards grid gap:    gap-4
Stat cards:        grid-cols-4 → grid-cols-2 (md) → grid-cols-1 (sm)
Form grid:         grid-cols-2 → grid-cols-1 (sm)

Component Patterns
Stat Card
<div className='bg-white rounded-xl border border-border p-5 flex flex-col gap-2'>
  <span className='text-xs font-medium text-tertiary uppercase tracking-wide'>Total Headcount</span>
  <div className='flex items-baseline gap-2'>
    <span className='text-3xl font-semibold text-primary-text'>248</span>
    <span className='text-sm text-success flex items-center gap-0.5'>
      <TrendingUp size={14} /> +12 this month
    </span>
  </div>
</div>

Data Table
Required structure for EVERY table:

1. Toolbar row:    search input + filter dropdowns + sort + actions + export
2. Column headers: sortable (click to toggle asc/desc), sticky on scroll
3. Loading state:  6 skeleton rows, exact same height as real rows
4. Empty state:    illustration + message + CTA button (not just text)
5. Row hover:      bg-blue-50 transition
6. Row click:      navigate to detail page (whole row is a link)
7. Actions column: rightmost, fixed 48px, '...' DropdownMenu
8. Bulk select:    leftmost checkbox column, floating bulk action bar
9. Pagination:     'Showing X–Y of Z' + prev/next + page numbers
10. Status column: always Badge component, never raw text

Column width rules:
  Name/title:  flex grow (min-w-[200px])
  Date fields: w-[120px] fixed
  Status:      w-[100px] fixed
  Actions:     w-[48px]  fixed
  Avatar+name: w-[220px] fixed

Form Patterns
Validation: validate on blur (not on keystroke — too noisy)
Error:      red border + error message below field + error icon
Success:    green checkmark on valid field after blur
Required:   asterisk (*) in label — never in placeholder
Disabled:   gray bg + cursor-not-allowed + reduced opacity
Read-only:  no border, plain text (employee viewing own record)

Input states (Tailwind classes):
  Default:  border-border focus:ring-2 focus:ring-primary/30 focus:border-primary
  Error:    border-danger focus:ring-2 focus:ring-danger/30
  Disabled: bg-surface cursor-not-allowed opacity-60

Multi-step stepper:
  Step indicator: numbered circles at top — completed=filled, current=ring, future=gray
  Validate current step before allowing Next (show errors inline)
  Never lose data on Back — persist in form state (React Hook Form defaultValues)
  Final step: read-only summary cards — user must click Back to edit
  Progress %: show in step indicator subtitle

Modal / Dialog
Close triggers: Escape key, click backdrop, X button (all three required)
Mobile:        full-screen bottom sheet (<768px) — not floating modal
Confirm modal: show what will happen, not just 'Are you sure?'
Danger modal:  red confirm button + warning icon + describe consequence
Loading state: show spinner in confirm button, disable all buttons

Standard structure:
  <Dialog>
    <DialogHeader>  title + optional subtitle  </DialogHeader>
    <DialogBody>    content                    </DialogBody>
    <DialogFooter>  cancel + confirm buttons   </DialogFooter>
  </Dialog>

Motion & Animation
Page transitions:    opacity 0→1 + translateY(4px)→0, 150ms ease-out
Sidebar collapse:    width transition 200ms ease-in-out
Modal open:          scale(0.97)→scale(1) + opacity 0→1, 150ms ease-out
Toast slide:         translateX(110%)→0, 200ms ease-out (slide from right)
Row hover:           bg transition 100ms
Button press:        scale(0.98) active state
Skeleton:            animate-pulse (Tailwind built-in)
Kanban drag ghost:   opacity-50 + rotate-1 on dragged card
Kanban drop target:  dashed border + bg-blue-50 on valid drop zone
Progress bar fill:   width transition 600ms ease-out (celebration feel)
Onboarding 100%:     confetti via canvas-confetti npm package

Rule: only animate transform + opacity. Never animate width/height/top/left.
Rule: respect prefers-reduced-motion — all animations must have @media override.

Responsive Breakpoints
sm:   640px   Mobile landscape / small tablet
md:   768px   Tablet — sidebar collapses, modals → bottom sheets
lg:   1024px  Small desktop — full sidebar visible
xl:   1280px  Standard desktop — full layout
2xl:  1536px  Wide desktop — content max-w kicks in

Mobile-first rules for employee-facing screens:
  - Bottom navigation bar replaces sidebar
  - Tables become card lists (one card per record)
  - Modals become full-screen bottom sheets
  - Date pickers use native <input type='date'> on mobile
  - Form grids collapse to single column

Admin screens: desktop-first (HR admins work on desktop)
Employee screens: mobile-first (employees check leave on phones)
