Core TypeScript Types
// types/user.ts
export interface User {
  id:            string;     // uuid
  email:         string;
  role:          'admin' | 'manager' | 'employee';
  status:        'active' | 'inactive';
  twoFaEnabled:  boolean;
  lastLoginAt:   Date | null;
  createdAt:     Date;
}

// types/employee.ts
export interface Employee {
  id:                string;
  userId:            string;
  employeeCode:      string;     // e.g. EMP-0042
  firstName:         string;
  lastName:          string;
  preferredName:     string | null;
  email:             string;     // work email
  personalEmail:     string | null;
  phone:             string | null;
  dateOfBirth:       Date | null;
  gender:            string | null;
  address:           Address | null;
  emergencyContact:  EmergencyContact | null;
  nationalId:        string | null;  // encrypted
  bankDetails:       BankDetails | null;  // encrypted
  visaType:          string | null;
  visaExpiry:        Date | null;
  // Employment
  jobTitle:          string;
  departmentId:      string;
  managerId:         string | null;
  startDate:         Date;
  contractEndDate:   Date | null;
  employmentType:    'full_time' | 'part_time' | 'contractor' | 'intern';
  hoursPerWeek:      number;
  salary:            number | null;  // admin-only field
  payFrequency:      'monthly' | 'weekly' | 'biweekly';
  location:          'office' | 'remote' | 'hybrid';
  probationDays:     0 | 30 | 60 | 90;
  noticePeriod:      string | null;
  // System
  status:            'active' | 'inactive' | 'terminated' | 'on_leave';
  avatarUrl:         string | null;
  createdAt:         Date;
  updatedAt:         Date;
}

export interface Address { line1:string; line2:string|null; city:string; postcode:string; country:string; }
export interface EmergencyContact { name:string; phone:string; relationship:string; }
export interface BankDetails { accountName:string; iban:string; sortCode:string|null; }

// types/recruitment.ts
export interface Job {
  id:              string;
  title:           string;
  departmentId:    string;
  hiringManagerId: string;
  description:     string;  // HTML from TipTap
  requirements:    string;  // HTML
  benefits:        string | null;
  location:        string;
  employmentType:  Employee['employmentType'];
  salaryMin:       number | null;
  salaryMax:       number | null;
  currency:        string;
  salaryCompetitive: boolean;
  deadline:        Date | null;
  status:          'draft' | 'published' | 'closed';
  postLinkedIn:    boolean;
  postIndeed:      boolean;
  internalNotes:   string | null;  // admin-only
  createdAt:       Date;
}

export type PipelineStage = 'applied'|'screening'|'interview'|'offer'|'hired'|'rejected';

export interface Candidate {
  id:           string;
  firstName:    string;
  lastName:     string;
  email:        string;
  phone:        string | null;
  cvUrl:        string;
  coverLetter:  string | null;  // HTML
  linkedinUrl:  string | null;
  portfolioUrl: string | null;
  source:       string | null;  // 'linkedin'|'indeed'|'referral'|'direct'
  createdAt:    Date;
}

export interface Application {
  id:          string;
  candidateId: string;
  jobId:       string;
  stage:       PipelineStage;
  rating:      1|2|3|4|5 | null;
  tags:        string[];
  appliedAt:   Date;
  updatedAt:   Date;
}

export interface InterviewNote {
  id:            string;
  applicationId: string;
  round:         string;  // 'Round 1', 'Technical', 'Final'
  notes:         string;
  rating:        number | null;
  reviewerId:    string;
  date:          Date;
}

// types/leave.ts
export interface LeaveType {
  id:                 string;
  name:               string;
  annualAllowance:    number;  // days
  carryoverLimit:     number;  // 0 = no carryover
  requiresApproval:   boolean;
  requiresCert:       boolean;
  paid:               boolean;
  colorHex:           string;  // for calendar display
  visibleToEmployee:  boolean;
}

export interface LeaveRequest {
  id:           string;
  employeeId:   string;
  leaveTypeId:  string;
  startDate:    Date;
  endDate:      Date;
  workingDays:  number;  // auto-calculated
  reason:       string | null;
  certUrl:      string | null;
  status:       'pending'|'approved'|'rejected'|'cancelled';
  approvedById: string | null;
  approverNote: string | null;
  createdAt:    Date;
}

// types/document.ts
export interface DocumentTemplate {
  id:           string;
  name:         string;
  category:     'contract'|'nda'|'offer_letter'|'policy'|'custom';
  fileUrl:      string;
  format:       'docx'|'pdf';
  placeholders: string[];  // ['employee_name','salary'...]
  createdBy:    string;
  updatedAt:    Date;
}

export interface GeneratedDocument {
  id:              string;
  employeeId:      string;
  templateId:      string | null;
  name:            string;
  category:        string;
  fileUrl:         string;
  signatureStatus: 'none'|'pending'|'signed'|'voided'|'expired';
  signatureProvider: 'docusign'|'dropbox_sign'|'native'|null;
  envelopeId:      string | null;  // DocuSign envelope ID
  signedAt:        Date | null;
  generatedBy:     string;
  createdAt:       Date;
}

// types/performance.ts
export interface PerformanceReview {
  id:               string;
  employeeId:       string;
  reviewerId:       string;
  type:             'probation_30'|'probation_60'|'probation_90'|'appraisal';
  periodStart:      Date;
  periodEnd:        Date;
  scores:           Record<string, number>;  // competency → 1-5
  overallScore:     number;
  recommendation:   'confirm'|'extend'|'terminate'|null;
  managerComments:  string | null;
  employeeResponse: string | null;
  status:           'scheduled'|'in_progress'|'complete';
  completedAt:      Date | null;
}

export interface Goal {
  id:          string;
  employeeId:  string;
  title:       string;
  description: string | null;
  dueDate:     Date | null;
  progress:    number;  // 0-100
  status:      'not_started'|'in_progress'|'complete';
  visibility:  'private'|'manager'|'team';
  createdBy:   string;
  createdAt:   Date;
}
 
