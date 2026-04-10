
docs/user-flows.md
Step-by-step flows for every key interaction. Use these to verify the build is correct end-to-end.

Flow 1: Hire a Candidate
Step	Action & System Behaviour
1	HR creates job post → publishes → syncs to LinkedIn/Indeed via API
2	Candidate applies via careers page → Application created (stage: applied) → HR notified in-app + email
3	HR opens pipeline → drags candidate card to 'Screening' → audit log entry created
4	Interview scheduled → move to 'Interview' → add interview notes per round with ratings
5	Move to 'Offer' → system auto-prompts: 'Generate offer letter?' → triggers Document Wizard
6	Offer letter sent via DocuSign → candidate signs → HR notified → doc stored
7	Move to 'Hired' → ConversionModal shown → admin clicks 'Convert to Employee'
8	Employee profile created (pre-filled) → admin completes start date, salary, dept
9	Onboarding workflow auto-assigned (by department) → welcome email sent to new hire
10	New hire completes tasks in Onboarding Portal → HR monitors progress dashboard

Flow 2: Leave Request & Approval
Step	Action & System Behaviour
1	Employee goes to /me/leave/request → sees balance cards first → fills form
2	Date picker blocks weekends + public holidays → duration auto-calculates
3	Balance check: if insufficient → block submit with error message
4	Submit → LeaveRequest created (status: pending) → manager notified (email + in-app)
5	Manager opens /manager/approvals → sees pending request with employee details
6	Manager clicks Approve → dialog: optional comment → confirm
7	Status → approved → calendar event created → leave balance deducted → employee notified
8	If rejected: employee notified with manager's comment → request shows reason

Flow 3: Document Generation & Signing
Step	Action & System Behaviour
1	Admin goes to /documents/generate → Step 1: selects template
2	Step 2: selects employee → placeholders auto-resolved from employee data
3	Step 3: reviews preview panel → edits any placeholder values manually if needed
4	Step 4: selects DocuSign → confirms recipient email → sends
5	Employee receives email with DocuSign link → signs via embedded or link
6	DocuSign webhook fires → document status → 'signed' → PDF stored → HR notified
7	Signed doc appears in employee's /me/documents with 'Signed' badge

Flow 4: First Login (New Employee)
Step	Action & System Behaviour
1	Admin creates employee → 'Send invite email' toggled on → employee receives email
2	Email contains magic link (24h expiry) → employee clicks → lands on /onboarding
3	Prompted to set password (min 8 chars, 1 uppercase, 1 number, 1 special)
4	Password set → automatically logged in → lands on Onboarding Portal
5	Employee sees task list → works through tasks in order
6	When all required tasks complete → 'Onboarding complete' state → confetti
7	Full Employee Portal access unlocked → redirect to /me/dashboard
 
