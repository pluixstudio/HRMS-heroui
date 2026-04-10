/**
 * Domain types aligned with `prisma/schema.prisma`.
 * Enums use the same member names as Prisma (UPPER_SNAKE) for 1:1 mapping.
 * Prefer `import type { User, … } from "@prisma/client"` when using Prisma Client directly.
 */

// ——— JSON value shapes (stored as Json in DB) ———

export interface Address {
  line1: string;
  line2: string | null;
  city: string;
  postcode: string;
  country: string;
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface BankDetails {
  accountName: string;
  iban: string;
  sortCode: string | null;
}

/** competency key → score (e.g. 1–5) */
export type PerformanceScores = Record<string, number>;

/** `Application.tags` — string tags stored as JSON array */
export type ApplicationTags = string[];

/** `DocumentTemplate.placeholders` */
export type TemplatePlaceholders = string[];

/** Per–onboarding-task completion state keyed by onboarding task id */
export type EmployeeOnboardingProgress = Record<
  string,
  "PENDING" | "IN_PROGRESS" | "COMPLETE" | "SKIPPED"
>;

export type AuditMetadata = Record<string, unknown>;

// ——— Enums (match Prisma enums) ———

export type UserRole = "ADMIN" | "MANAGER" | "EMPLOYEE";
export type UserStatus = "ACTIVE" | "INACTIVE";

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACTOR"
  | "INTERN";

export type PayFrequency = "MONTHLY" | "WEEKLY" | "BIWEEKLY";

export type EmployeeWorkLocation = "OFFICE" | "REMOTE" | "HYBRID";

export type ProbationDays = "ZERO" | "THIRTY" | "SIXTY" | "NINETY";

export type EmployeeStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "TERMINATED"
  | "ON_LEAVE";

export type JobStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type PipelineStage =
  | "APPLIED"
  | "SCREENING"
  | "INTERVIEW"
  | "OFFER"
  | "HIRED"
  | "REJECTED";

export type CandidateSource =
  | "LINKEDIN"
  | "INDEED"
  | "REFERRAL"
  | "DIRECT"
  | "OTHER";

export type LeaveRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type DocumentTemplateCategory =
  | "CONTRACT"
  | "NDA"
  | "OFFER_LETTER"
  | "POLICY"
  | "CUSTOM";

export type DocumentFileFormat = "DOCX" | "PDF";

export type SignatureStatus =
  | "NONE"
  | "PENDING"
  | "SIGNED"
  | "VOIDED"
  | "EXPIRED";

export type SignatureProvider = "DOCUSIGN" | "DROPBOX_SIGN" | "NATIVE";

export type PerformanceReviewType =
  | "PROBATION_30"
  | "PROBATION_60"
  | "PROBATION_90"
  | "APPRAISAL";

export type PerformanceRecommendation =
  | "CONFIRM"
  | "EXTEND"
  | "TERMINATE";

export type PerformanceReviewStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETE";

export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETE";

export type GoalVisibility = "PRIVATE" | "MANAGER" | "TEAM";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "LOGIN"
  | "LOGOUT"
  | "EXPORT"
  | "APPROVE"
  | "REJECT"
  | "SEND"
  | "OTHER";

export type OnboardingTaskAssigneeType =
  | "EMPLOYEE"
  | "MANAGER"
  | "HR_ADMIN"
  | "IT";

export type OnboardingTaskType =
  | "FORM_FILL"
  | "DOC_SIGN"
  | "FILE_UPLOAD"
  | "MANUAL"
  | "SYSTEM";

// ——— Model interfaces (mirror Prisma models; decimals as number for forms/API) ———

export interface Department {
  id: string;
  name: string;
  code: string | null;
  headEmployeeId: string | null;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  twoFaEnabled: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Employee {
  id: string;
  userId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  email: string;
  personalEmail: string | null;
  phone: string | null;
  dateOfBirth: Date | null;
  gender: string | null;
  address: Address | null;
  emergencyContact: EmergencyContact | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelationship: string | null;
  nationalId: string | null;
  ppsNumber: string | null;
  bankDetails: BankDetails | null;
  bankAccountNumber: string | null;
  bankSortCode: string | null;
  visaType: string | null;
  visaExpiry: Date | null;
  jobTitle: string;
  departmentId: string;
  managerId: string | null;
  startDate: Date;
  contractEndDate: Date | null;
  employmentType: EmploymentType;
  hoursPerWeek: number;
  salary: number | null;
  payFrequency: PayFrequency;
  workLocation: EmployeeWorkLocation;
  probationDays: ProbationDays;
  noticePeriod: string | null;
  status: EmployeeStatus;
  avatarUrl: string | null;
  onboardingProgress: EmployeeOnboardingProgress | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Job {
  id: string;
  title: string;
  departmentId: string;
  hiringManagerId: string | null;
  description: string;
  requirements: string;
  benefits: string | null;
  locationLabel: string;
  employmentType: EmploymentType;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  salaryCompetitive: boolean;
  deadline: Date | null;
  status: JobStatus;
  postLinkedIn: boolean;
  postIndeed: boolean;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  cvUrl: string;
  coverLetter: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  source: CandidateSource | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Application {
  id: string;
  candidateId: string;
  jobId: string;
  stage: PipelineStage;
  rating: number | null;
  tags: ApplicationTags;
  appliedAt: Date;
  updatedAt: Date;
}

export interface InterviewNote {
  id: string;
  applicationId: string;
  round: string;
  notes: string;
  rating: number | null;
  reviewerId: string;
  date: Date;
}

export interface LeaveType {
  id: string;
  name: string;
  annualAllowance: number;
  carryoverLimit: number;
  requiresApproval: boolean;
  requiresCert: boolean;
  paid: boolean;
  colorHex: string;
  visibleToEmployee: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: Date;
  endDate: Date;
  workingDays: number;
  reason: string | null;
  certUrl: string | null;
  status: LeaveRequestStatus;
  approvedById: string | null;
  approverNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  category: DocumentTemplateCategory;
  fileUrl: string;
  format: DocumentFileFormat;
  placeholders: TemplatePlaceholders;
  createdBy: string;
  updatedAt: Date;
  createdAt: Date;
}

export interface GeneratedDocument {
  id: string;
  employeeId: string;
  templateId: string | null;
  name: string;
  category: string;
  fileUrl: string;
  signatureStatus: SignatureStatus;
  signatureProvider: SignatureProvider | null;
  envelopeId: string | null;
  signedAt: Date | null;
  generatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PerformanceReview {
  id: string;
  employeeId: string;
  reviewerId: string;
  type: PerformanceReviewType;
  periodStart: Date;
  periodEnd: Date;
  scores: PerformanceScores;
  overallScore: number;
  recommendation: PerformanceRecommendation | null;
  managerComments: string | null;
  employeeResponse: string | null;
  status: PerformanceReviewStatus;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Goal {
  id: string;
  employeeId: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  progress: number;
  status: GoalStatus;
  visibility: GoalVisibility;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  metadata: AuditMetadata | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface OnboardingWorkflow {
  id: string;
  name: string;
  departmentId: string | null;
  isDefault: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface OnboardingTask {
  id: string;
  workflowId: string;
  sortOrder: number;
  taskName: string;
  description: string | null;
  assigneeType: OnboardingTaskAssigneeType;
  dueDayOffset: number;
  taskType: OnboardingTaskType;
  required: boolean;
  reminderDays: number;
  createdAt: Date;
  updatedAt: Date;
}
