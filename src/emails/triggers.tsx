/**
 * React Email templates for all notification triggers (notifications.md).
 * Props are minimal strings for merge fields; callers supply real values.
 */
import { Link, Text } from "@react-email/components";
import * as React from "react";
import { HrmsEmailLayout } from "@/emails/hrms-layout";

const p = { fontSize: "15px", lineHeight: "1.6", color: "#374151" };

export type EmailTriggerId =
  | "leave_request_submitted"
  | "leave_approved"
  | "leave_rejected"
  | "leave_cancelled"
  | "document_sent_for_signature"
  | "document_signed"
  | "document_signature_overdue"
  | "new_application_received"
  | "candidate_stage_advanced"
  | "probation_review_due"
  | "probation_review_overdue"
  | "onboarding_task_overdue"
  | "appraisal_cycle_launched"
  | "appraisal_submitted"
  | "contract_end_approaching"
  | "new_employee_created"
  | "employee_deactivated"
  | "leave_balance_low"
  | "onboarding_welcome";

export function LeaveRequestSubmittedEmail({
  employeeName,
  dates,
  portalUrl,
}: {
  employeeName: string;
  dates: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`${employeeName} requested leave ${dates}`}
      title="Leave request submitted"
    >
      <Text style={p}>
        {employeeName} has submitted a leave request for {dates}. Please review
        it in approvals.
      </Text>
      <Link href={portalUrl}>Open approvals</Link>
    </HrmsEmailLayout>
  );
}

export function LeaveApprovedEmail({
  dates,
  portalUrl,
}: {
  dates: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Your leave for ${dates} was approved`}
      title="Leave approved"
    >
      <Text style={p}>Your leave request for {dates} has been approved.</Text>
      <Link href={portalUrl}>View in portal</Link>
    </HrmsEmailLayout>
  );
}

export function LeaveRejectedEmail({
  dates,
  reason,
  portalUrl,
}: {
  dates: string;
  reason?: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Update on your leave request (${dates})`}
      title="Leave request update"
    >
      <Text style={p}>
        Your leave request for {dates} was not approved.
        {reason ? ` Reason: ${reason}` : ""}
      </Text>
      <Link href={portalUrl}>View details</Link>
    </HrmsEmailLayout>
  );
}

export function LeaveCancelledEmail({
  employeeName,
  dates,
}: {
  employeeName: string;
  dates: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`${employeeName} cancelled leave`}
      title="Leave cancelled"
    >
      <Text style={p}>
        {employeeName} cancelled their leave request for {dates}.
      </Text>
    </HrmsEmailLayout>
  );
}

export function DocumentSentForSignatureEmail({
  docName,
  signUrl,
}: {
  docName: string;
  signUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Please sign: ${docName}`}
      title="Document ready for signature"
    >
      <Text style={p}>
        You have a document waiting for your signature: <strong>{docName}</strong>.
      </Text>
      <Link href={signUrl}>Review and sign</Link>
    </HrmsEmailLayout>
  );
}

export function DocumentSignedEmail({
  employeeName,
  docName,
  portalUrl,
}: {
  employeeName: string;
  docName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`${employeeName} signed ${docName}`}
      title="Document signed"
    >
      <Text style={p}>
        {employeeName} has signed {docName}.
      </Text>
      <Link href={portalUrl}>Open document log</Link>
    </HrmsEmailLayout>
  );
}

export function DocumentSignatureOverdueEmail({
  docName,
  signUrl,
}: {
  docName: string;
  signUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Reminder: ${docName} is still unsigned`}
      title="Signature reminder"
    >
      <Text style={p}>
        Your signature is still required on {docName}. Please complete it to
        avoid delays.
      </Text>
      <Link href={signUrl}>Sign now</Link>
    </HrmsEmailLayout>
  );
}

export function NewApplicationReceivedEmail({
  candidateName,
  jobTitle,
  portalUrl,
}: {
  candidateName: string;
  jobTitle: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`New applicant for ${jobTitle}`}
      title="New application received"
    >
      <Text style={p}>
        {candidateName} applied for <strong>{jobTitle}</strong>.
      </Text>
      <Link href={portalUrl}>View pipeline</Link>
    </HrmsEmailLayout>
  );
}

export function CandidateStageAdvancedEmail({
  stage,
  jobTitle,
  portalUrl,
}: {
  stage: string;
  jobTitle: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Your application moved to ${stage}`}
      title="Application update"
    >
      <Text style={p}>
        Your application for {jobTitle} has moved to stage: <strong>{stage}</strong>.
      </Text>
      <Link href={portalUrl}>View status</Link>
    </HrmsEmailLayout>
  );
}

export function ProbationReviewDueEmail({
  employeeName,
  dueDate,
  portalUrl,
}: {
  employeeName: string;
  dueDate: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Probation review due ${dueDate}`}
      title="Probation review due"
    >
      <Text style={p}>
        A probation review for {employeeName} is due by {dueDate}.
      </Text>
      <Link href={portalUrl}>Open performance</Link>
    </HrmsEmailLayout>
  );
}

export function ProbationReviewOverdueEmail({
  employeeName,
  portalUrl,
}: {
  employeeName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview="Probation review overdue"
      title="Probation review overdue"
    >
      <Text style={p}>
        Probation review for {employeeName} is overdue. Please follow up in HR.
      </Text>
      <Link href={portalUrl}>Open performance</Link>
    </HrmsEmailLayout>
  );
}

export function OnboardingTaskOverdueEmail({
  taskName,
  portalUrl,
}: {
  taskName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Overdue onboarding task: ${taskName}`}
      title="Onboarding task overdue"
    >
      <Text style={p}>
        The onboarding task &ldquo;{taskName}&rdquo; is overdue.
      </Text>
      <Link href={portalUrl}>Open onboarding</Link>
    </HrmsEmailLayout>
  );
}

export function AppraisalCycleLaunchedEmail({
  cycleName,
  portalUrl,
}: {
  cycleName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Appraisal cycle: ${cycleName}`}
      title="Appraisal cycle launched"
    >
      <Text style={p}>
        The appraisal cycle <strong>{cycleName}</strong> is now open. Complete
        your self-assessment where required.
      </Text>
      <Link href={portalUrl}>Go to performance</Link>
    </HrmsEmailLayout>
  );
}

export function AppraisalSubmittedEmail({
  employeeName,
  portalUrl,
}: {
  employeeName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`${employeeName} submitted an appraisal`}
      title="Appraisal submitted"
    >
      <Text style={p}>
        {employeeName} has submitted their appraisal / self-assessment.
      </Text>
      <Link href={portalUrl}>Review in HR</Link>
    </HrmsEmailLayout>
  );
}

export function ContractEndApproachingEmail({
  employeeName,
  endDate,
  portalUrl,
}: {
  employeeName: string;
  endDate: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Contract ending ${endDate}`}
      title="Contract end approaching"
    >
      <Text style={p}>
        {employeeName}&apos;s contract is approaching its end date ({endDate}).
      </Text>
      <Link href={portalUrl}>View employee</Link>
    </HrmsEmailLayout>
  );
}

export function OnboardingWelcomeEmail({
  firstName,
  startDate,
  onboardingUrl,
}: {
  firstName: string;
  startDate: string;
  onboardingUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Welcome to the team, ${firstName}`}
      title="Your onboarding checklist"
    >
      <Text style={p}>
        Hi {firstName}, welcome aboard! Your start date is <strong>{startDate}</strong>.
        Complete your onboarding tasks in the portal when you are ready.
      </Text>
      <Link href={onboardingUrl}>Open onboarding portal</Link>
    </HrmsEmailLayout>
  );
}

export function NewEmployeeCreatedEmail({
  employeeName,
  startDate,
  portalUrl,
}: {
  employeeName: string;
  startDate: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`New hire: ${employeeName}`}
      title="New employee created"
    >
      <Text style={p}>
        A new employee profile was created: {employeeName}, start date{" "}
        {startDate}. IT may need to provision access.
      </Text>
      <Link href={portalUrl}>Open profile</Link>
    </HrmsEmailLayout>
  );
}

export function EmployeeDeactivatedEmail({
  employeeName,
  portalUrl,
}: {
  employeeName: string;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`${employeeName} deactivated`}
      title="Employee deactivated"
    >
      <Text style={p}>
        The employee record for {employeeName} has been deactivated.
      </Text>
      <Link href={portalUrl}>View directory</Link>
    </HrmsEmailLayout>
  );
}

export function LeaveBalanceLowEmail({
  leaveType,
  remaining,
  portalUrl,
}: {
  leaveType: string;
  remaining: number;
  portalUrl: string;
}) {
  return (
    <HrmsEmailLayout
      preview={`Low ${leaveType} balance`}
      title="Leave balance low"
    >
      <Text style={p}>
        You have fewer than 3 days remaining for {leaveType} (currently{" "}
        {remaining} days). Plan ahead if you need time off.
      </Text>
      <Link href={portalUrl}>View leave</Link>
    </HrmsEmailLayout>
  );
}

export const EMAIL_TEMPLATE_REGISTRY: Record<
  EmailTriggerId,
  (props: Record<string, string>) => React.ReactElement
> = {
  leave_request_submitted: (props) => (
    <LeaveRequestSubmittedEmail
      employeeName={props.employeeName}
      dates={props.dates}
      portalUrl={props.portalUrl}
    />
  ),
  leave_approved: (props) => (
    <LeaveApprovedEmail dates={props.dates} portalUrl={props.portalUrl} />
  ),
  leave_rejected: (props) => (
    <LeaveRejectedEmail
      dates={props.dates}
      reason={props.reason}
      portalUrl={props.portalUrl}
    />
  ),
  leave_cancelled: (props) => (
    <LeaveCancelledEmail
      employeeName={props.employeeName}
      dates={props.dates}
    />
  ),
  document_sent_for_signature: (props) => (
    <DocumentSentForSignatureEmail
      docName={props.docName}
      signUrl={props.signUrl}
    />
  ),
  document_signed: (props) => (
    <DocumentSignedEmail
      employeeName={props.employeeName}
      docName={props.docName}
      portalUrl={props.portalUrl}
    />
  ),
  document_signature_overdue: (props) => (
    <DocumentSignatureOverdueEmail
      docName={props.docName}
      signUrl={props.signUrl}
    />
  ),
  new_application_received: (props) => (
    <NewApplicationReceivedEmail
      candidateName={props.candidateName}
      jobTitle={props.jobTitle}
      portalUrl={props.portalUrl}
    />
  ),
  candidate_stage_advanced: (props) => (
    <CandidateStageAdvancedEmail
      stage={props.stage}
      jobTitle={props.jobTitle}
      portalUrl={props.portalUrl}
    />
  ),
  probation_review_due: (props) => (
    <ProbationReviewDueEmail
      employeeName={props.employeeName}
      dueDate={props.dueDate}
      portalUrl={props.portalUrl}
    />
  ),
  probation_review_overdue: (props) => (
    <ProbationReviewOverdueEmail
      employeeName={props.employeeName}
      portalUrl={props.portalUrl}
    />
  ),
  onboarding_task_overdue: (props) => (
    <OnboardingTaskOverdueEmail
      taskName={props.taskName}
      portalUrl={props.portalUrl}
    />
  ),
  appraisal_cycle_launched: (props) => (
    <AppraisalCycleLaunchedEmail
      cycleName={props.cycleName}
      portalUrl={props.portalUrl}
    />
  ),
  appraisal_submitted: (props) => (
    <AppraisalSubmittedEmail
      employeeName={props.employeeName}
      portalUrl={props.portalUrl}
    />
  ),
  contract_end_approaching: (props) => (
    <ContractEndApproachingEmail
      employeeName={props.employeeName}
      endDate={props.endDate}
      portalUrl={props.portalUrl}
    />
  ),
  new_employee_created: (props) => (
    <NewEmployeeCreatedEmail
      employeeName={props.employeeName}
      startDate={props.startDate}
      portalUrl={props.portalUrl}
    />
  ),
  employee_deactivated: (props) => (
    <EmployeeDeactivatedEmail
      employeeName={props.employeeName}
      portalUrl={props.portalUrl}
    />
  ),
  leave_balance_low: (props) => (
    <LeaveBalanceLowEmail
      leaveType={props.leaveType}
      remaining={Number(props.remaining || 0)}
      portalUrl={props.portalUrl}
    />
  ),
  onboarding_welcome: (props) => (
    <OnboardingWelcomeEmail
      firstName={props.firstName}
      startDate={props.startDate}
      onboardingUrl={props.onboardingUrl}
    />
  ),
};
