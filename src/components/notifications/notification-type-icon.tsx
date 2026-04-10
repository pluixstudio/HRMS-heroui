"use client";

import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  FileText,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";

export function notificationVisual(type: string): {
  Icon: LucideIcon;
  iconClass: string;
} {
  if (type.startsWith("LEAVE_")) {
    return { Icon: CalendarDays, iconClass: "text-[#2563EB]" };
  }
  if (type.startsWith("DOC_")) {
    return { Icon: FileText, iconClass: "text-[#7C3AED]" };
  }
  if (
    type === NOTIFICATION_TYPES.APPLICATION_RECEIVED ||
    type === NOTIFICATION_TYPES.CANDIDATE_STAGE_CHANGED
  ) {
    return { Icon: Briefcase, iconClass: "text-[#0D9488]" };
  }
  if (
    type === NOTIFICATION_TYPES.PROBATION_DUE ||
    type === NOTIFICATION_TYPES.PROBATION_OVERDUE ||
    type === NOTIFICATION_TYPES.ONBOARDING_TASK_OVERDUE ||
    type === NOTIFICATION_TYPES.APPRAISAL_LAUNCHED ||
    type === NOTIFICATION_TYPES.APPRAISAL_SUBMITTED
  ) {
    return { Icon: ClipboardCheck, iconClass: "text-[#D97706]" };
  }
  if (type === NOTIFICATION_TYPES.CONTRACT_EXPIRING) {
    return { Icon: AlertTriangle, iconClass: "text-[#B45309]" };
  }
  if (type === NOTIFICATION_TYPES.EMPLOYEE_CREATED) {
    return { Icon: UserPlus, iconClass: "text-[#059669]" };
  }
  if (type === NOTIFICATION_TYPES.EMPLOYEE_DEACTIVATED) {
    return { Icon: UserMinus, iconClass: "text-[#991B1B]" };
  }
  return { Icon: Users, iconClass: "text-[#64748B]" };
}

export function NotificationTypeGlyph({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const { Icon, iconClass } = notificationVisual(type);
  return (
    <span
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9]",
        className
      )}
    >
      <Icon className={cn("h-[18px] w-[18px]", iconClass)} aria-hidden />
    </span>
  );
}
