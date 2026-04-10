import { z } from "zod";
import {
  type EmailTriggerId,
  EMAIL_TEMPLATE_REGISTRY,
} from "@/emails/triggers";
import { sendTriggerEmail } from "@/lib/email/send-transactional";

export const runtime = "nodejs";

function isEmailTriggerId(s: string): s is EmailTriggerId {
  return Object.prototype.hasOwnProperty.call(EMAIL_TEMPLATE_REGISTRY, s);
}

const bodySchema = z.object({
  trigger: z
    .string()
    .refine(isEmailTriggerId, "Invalid or unknown trigger id"),
  to: z.string().email(),
  props: z.record(z.string(), z.string()),
  subject: z.string().optional(),
});

export async function POST(req: Request) {
  const secret = process.env.EMAIL_SEND_SECRET;
  if (!secret) {
    return Response.json(
      { error: "EMAIL_SEND_SECRET is not configured" },
      { status: 503 }
    );
  }

  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { trigger, to, props, subject } = parsed.data;
  if (!EMAIL_TEMPLATE_REGISTRY[trigger]) {
    return Response.json({ error: "Unknown trigger" }, { status: 400 });
  }

  const result = await sendTriggerEmail({ trigger, to, props, subject });
  if (!result.ok && !result.skipped) {
    return Response.json({ error: result.error ?? "Send failed" }, { status: 502 });
  }

  return Response.json({ ok: true, skipped: result.skipped ?? false });
}
