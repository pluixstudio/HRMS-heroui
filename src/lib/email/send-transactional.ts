import { render } from "@react-email/render";
import { Resend } from "resend";
import {
  type EmailTriggerId,
  EMAIL_TEMPLATE_REGISTRY,
} from "@/emails/triggers";

const resendClient = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const defaultFrom =
  process.env.EMAIL_FROM?.trim() || "HRMS <onboarding@resend.dev>";

export const EMAIL_SUBJECTS: Record<EmailTriggerId, string> = {
  leave_request_submitted: "Leave request submitted",
  leave_approved: "Your leave was approved",
  leave_rejected: "Leave request update",
  leave_cancelled: "Leave request cancelled",
  document_sent_for_signature: "Document ready for your signature",
  document_signed: "Document signed",
  document_signature_overdue: "Reminder: signature needed",
  new_application_received: "New job application",
  candidate_stage_advanced: "Your application status changed",
  probation_review_due: "Probation review due soon",
  probation_review_overdue: "Probation review overdue",
  onboarding_task_overdue: "Onboarding task overdue",
  appraisal_cycle_launched: "Appraisal cycle launched",
  appraisal_submitted: "Appraisal submitted",
  contract_end_approaching: "Contract end approaching",
  new_employee_created: "New employee created",
  employee_deactivated: "Employee deactivated",
  leave_balance_low: "Leave balance running low",
  onboarding_welcome: "Welcome — complete your onboarding",
};

export async function sendTriggerEmail(input: {
  trigger: EmailTriggerId;
  to: string;
  props: Record<string, string>;
  subject?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const Template = EMAIL_TEMPLATE_REGISTRY[input.trigger];
  if (!Template) {
    return { ok: false, error: "Unknown trigger" };
  }

  const html = await render(Template(input.props));
  const subject = input.subject ?? EMAIL_SUBJECTS[input.trigger];

  if (resendClient) {
    const { error } = await resendClient.emails.send({
      from: defaultFrom,
      to: input.to,
      subject,
      html,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }

  console.warn(
    "[email] RESEND_API_KEY not set — transactional email skipped:",
    subject,
    "→",
    input.to
  );
  return { ok: false, skipped: true };
}
