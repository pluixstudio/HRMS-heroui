"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { z } from "zod";
import {
  EmploymentType,
  PayFrequency,
  EmployeeWorkLocation,
  ProbationDays,
  UserRole,
} from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { useCreateEmployee } from "@/hooks/useCreateEmployee";
import { useDepartments } from "@/hooks/useDepartments";
import { Stepper } from "@/components/ui/stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DatePickerString } from "@/components/ui/date-picker";
import { toast } from "sonner";
import {
  employmentTypeLabel,
  payFrequencyLabel,
  workLocationLabel,
  probationDaysLabel,
  userRoleLabel,
} from "@/lib/employee-format";

const step1Schema = z.object({
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  email: z.string().email(),
  phone: z.string().optional(),
  personalEmail: z.union([z.string().email(), z.literal("")]).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  addressLine1: z.string().optional(),
  addressCity: z.string().optional(),
  addressCountry: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  emergencyRelation: z.string().optional(),
  nationalId: z.string().optional(),
  ppsNumber: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankSortCode: z.string().optional(),
  visaType: z.string().optional(),
  visaExpiry: z.string().optional(),
});

const step2Schema = z.object({
  jobTitle: z.string().min(1, "Required"),
  departmentId: z.string().uuid("Pick a department"),
  managerId: z.string().optional(),
  startDate: z.string().min(1, "Required"),
  contractEndDate: z.string().optional(),
  employmentType: z.nativeEnum(EmploymentType),
  hoursPerWeek: z.coerce.number().positive(),
  salary: z
    .string()
    .optional()
    .refine(
      (s) => {
        const t = (s ?? "").trim();
        if (!t) return true;
        const n = parseFloat(t);
        return !Number.isNaN(n) && n >= 0;
      },
      "Salary must be a valid non-negative number"
    ),
  payFrequency: z.nativeEnum(PayFrequency),
  workLocation: z.nativeEnum(EmployeeWorkLocation),
  probationDays: z.nativeEnum(ProbationDays),
  noticePeriod: z.string().optional(),
});

const step3Schema = z.object({
  userRole: z.nativeEnum(UserRole),
  sendInvite: z.boolean(),
  onboardingWorkflowId: z.string().optional(),
});

const fullSchema = step1Schema.merge(step2Schema).merge(step3Schema);
type FormValues = z.infer<typeof fullSchema>;

const STEPS = [
  { id: "1", label: "Personal Info" },
  { id: "2", label: "Employment" },
  { id: "3", label: "Role & Access" },
  { id: "4", label: "Review" },
];

const defaultValues: Partial<FormValues> = {
  firstName: "",
  lastName: "",
  email: "",
  sendInvite: true,
  employmentType: "FULL_TIME",
  hoursPerWeek: 40,
  payFrequency: "MONTHLY",
  workLocation: "OFFICE",
  probationDays: "NINETY",
  userRole: "EMPLOYEE",
  salary: "",
};

export function EmployeeNewWizard() {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const [step, setStep] = React.useState(0);

  const { data: departments } = useDepartments();
  const { data: managers } = trpc.employees.managersForSelect.useQuery();
  const { data: workflows } = trpc.employees.onboardingWorkflows.useQuery();
  const create = useCreateEmployee();

  const form = useForm<FormValues>({
    defaultValues: defaultValues as FormValues,
    mode: "onBlur",
  });

  const values = useWatch({ control: form.control });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = sessionStorage.getItem("hrms_employee_new_prefill");
    if (!raw) return;
    try {
      const p = JSON.parse(raw) as Record<string, unknown>;
      sessionStorage.removeItem("hrms_employee_new_prefill");
      const et = p.employmentType;
      const employmentType =
        et === "PART_TIME" ||
        et === "CONTRACTOR" ||
        et === "INTERN" ||
        et === "FULL_TIME"
          ? et
          : "FULL_TIME";
      form.reset({
        ...form.getValues(),
        firstName: String(p.firstName ?? ""),
        lastName: String(p.lastName ?? ""),
        email: String(p.email ?? ""),
        phone: String(p.phone ?? ""),
        jobTitle: String(p.jobTitle ?? ""),
        departmentId: String(p.departmentId ?? ""),
        employmentType,
      });
      toast.message("Form pre-filled from candidate conversion");
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot hydration from sessionStorage
  }, []);

  async function validateStep(i: number): Promise<boolean> {
    if (i === 0) {
      const r = step1Schema.safeParse({
        firstName: form.getValues("firstName"),
        lastName: form.getValues("lastName"),
        email: form.getValues("email"),
        phone: form.getValues("phone"),
        personalEmail: form.getValues("personalEmail"),
        dateOfBirth: form.getValues("dateOfBirth"),
        gender: form.getValues("gender"),
        addressLine1: form.getValues("addressLine1"),
        addressCity: form.getValues("addressCity"),
        addressCountry: form.getValues("addressCountry"),
        emergencyName: form.getValues("emergencyName"),
        emergencyPhone: form.getValues("emergencyPhone"),
        emergencyRelation: form.getValues("emergencyRelation"),
        nationalId: form.getValues("nationalId"),
        ppsNumber: form.getValues("ppsNumber"),
        bankAccountNumber: form.getValues("bankAccountNumber"),
        bankSortCode: form.getValues("bankSortCode"),
        visaType: form.getValues("visaType"),
        visaExpiry: form.getValues("visaExpiry"),
      });
      if (!r.success) {
        r.error.issues.forEach((iss) =>
          toast.error(iss.message)
        );
        return false;
      }
      return true;
    }
    if (i === 1) {
      const r = step2Schema.safeParse({
        jobTitle: form.getValues("jobTitle"),
        departmentId: form.getValues("departmentId"),
        managerId: form.getValues("managerId") || undefined,
        startDate: form.getValues("startDate"),
        contractEndDate: form.getValues("contractEndDate"),
        employmentType: form.getValues("employmentType"),
        hoursPerWeek: form.getValues("hoursPerWeek"),
        salary: form.getValues("salary"),
        payFrequency: form.getValues("payFrequency"),
        workLocation: form.getValues("workLocation"),
        probationDays: form.getValues("probationDays"),
        noticePeriod: form.getValues("noticePeriod"),
      });
      if (!r.success) {
        r.error.issues.forEach((iss) => toast.error(iss.message));
        return false;
      }
      return true;
    }
    if (i === 2) {
      const r = step3Schema.safeParse({
        userRole: form.getValues("userRole"),
        sendInvite: form.getValues("sendInvite"),
        onboardingWorkflowId: form.getValues("onboardingWorkflowId"),
      });
      if (!r.success) {
        r.error.issues.forEach((iss) => toast.error(iss.message));
        return false;
      }
      return true;
    }
    return true;
  }

  async function next() {
    const ok = await validateStep(step);
    if (ok) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function back() {
    setStep((s) => Math.max(0, s - 1));
  }

  async function submit() {
    const all = fullSchema.safeParse(form.getValues());
    if (!all.success) {
      all.error.issues.forEach((i) => toast.error(i.message));
      return;
    }
    const v = all.data;
    const address =
      v.addressLine1 || v.addressCity || v.addressCountry
        ? {
            line1: v.addressLine1,
            city: v.addressCity,
            country: v.addressCountry,
          }
        : undefined;
    create.mutate(
      {
        firstName: v.firstName,
        lastName: v.lastName,
        email: v.email,
        phone: v.phone || undefined,
        personalEmail: v.personalEmail || undefined,
        dateOfBirth: v.dateOfBirth
          ? new Date(v.dateOfBirth)
          : undefined,
        gender: v.gender || undefined,
        address,
        emergencyContactName: v.emergencyName || undefined,
        emergencyContactPhone: v.emergencyPhone || undefined,
        emergencyContactRelationship: v.emergencyRelation || undefined,
        nationalId: isAdmin ? v.nationalId || undefined : undefined,
        ppsNumber: isAdmin ? v.ppsNumber || undefined : undefined,
        bankAccountNumber: isAdmin ? v.bankAccountNumber || undefined : undefined,
        bankSortCode: isAdmin ? v.bankSortCode || undefined : undefined,
        visaType: v.visaType || undefined,
        visaExpiry: v.visaExpiry ? new Date(v.visaExpiry) : undefined,
        jobTitle: v.jobTitle,
        departmentId: v.departmentId,
        managerId: v.managerId || null,
        startDate: new Date(v.startDate),
        contractEndDate: v.contractEndDate
          ? new Date(v.contractEndDate)
          : null,
        employmentType: v.employmentType,
        hoursPerWeek: v.hoursPerWeek,
        salary: isAdmin
          ? (() => {
              const t = (v.salary ?? "").trim();
              if (!t) return null;
              const n = parseFloat(t);
              return Number.isNaN(n) ? null : n;
            })()
          : null,
        payFrequency: v.payFrequency,
        workLocation: v.workLocation,
        probationDays: v.probationDays,
        noticePeriod: v.noticePeriod || undefined,
        userRole: v.userRole,
        sendInvite: v.sendInvite,
        onboardingWorkflowId: v.onboardingWorkflowId || undefined,
      },
      {
        onSuccess: (res) => {
          toast.success("Employee created");
          if (res.sendInvite) {
            toast.message("Invite email (connect mailer to send)", {
              description: `Account ready for ${v.email}`,
            });
          }
          router.push(`/people/employees/${res.id}`);
        },
        onError: (err) => toast.error(err.message ?? "Failed to create"),
      }
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Add employee
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete each step to create a profile and optional invite.
        </p>
      </div>

      <Stepper steps={STEPS} currentIndex={step} />

      {step === 0 ? (
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Personal information</h3>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name *</Label>
              <Input id="firstName" {...form.register("firstName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name *</Label>
              <Input id="lastName" {...form.register("lastName")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="email">Work email *</Label>
              <Input id="email" type="email" {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...form.register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="personalEmail">Personal email</Label>
              <Input
                id="personalEmail"
                type="email"
                {...form.register("personalEmail")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dob">Date of birth</Label>
              <Controller
                name="dateOfBirth"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    id="dob"
                    placeholder="Date of birth"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <Input id="gender" {...form.register("gender")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="line1">Address line 1</Label>
              <Input id="line1" {...form.register("addressLine1")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" {...form.register("addressCity")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input id="country" {...form.register("addressCountry")} />
            </div>
            <Separator className="md:col-span-2" />
            <div className="space-y-2">
              <Label htmlFor="emName">Emergency Contact Name</Label>
              <Input id="emName" {...form.register("emergencyName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emPhone">Emergency Contact Phone</Label>
              <Input id="emPhone" {...form.register("emergencyPhone")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="emRel">Relationship</Label>
              <Input id="emRel" {...form.register("emergencyRelation")} />
            </div>
            {isAdmin ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="pps">PPS Number</Label>
                  <Input id="pps" {...form.register("ppsNumber")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bankAcct">Bank Account</Label>
                  <Input id="bankAcct" {...form.register("bankAccountNumber")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sortCode">Sort Code</Label>
                  <Input id="sortCode" {...form.register("bankSortCode")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nid">National ID</Label>
                  <Input id="nid" {...form.register("nationalId")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="visa">Visa type</Label>
                  <Input id="visa" {...form.register("visaType")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vexp">Visa expiry</Label>
                  <Controller
                    name="visaExpiry"
                    control={form.control}
                    render={({ field }) => (
                      <DatePickerString
                        id="vexp"
                        placeholder="Visa expiry"
                        className="max-w-xs"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </>
            ) : null}
          </CardBody>
        </Card>
      ) : null}

      {step === 1 ? (
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Employment details</h3>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="jobTitle">Job title *</Label>
              <Input id="jobTitle" {...form.register("jobTitle")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Department *</Label>
              <Select
                value={form.watch("departmentId") ?? ""}
                onValueChange={(v) => form.setValue("departmentId", v)}
              >
                <SelectTrigger aria-label="Department">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {(departments ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Manager</Label>
              <Select
                value={form.watch("managerId") ?? "none"}
                onValueChange={(v) =>
                  form.setValue("managerId", v === "none" ? undefined : v)
                }
              >
                <SelectTrigger aria-label="Manager">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {(managers ?? []).map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.firstName} {m.lastName} — {m.jobTitle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="start">Start date *</Label>
              <Controller
                name="startDate"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    id="start"
                    placeholder="Start date"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end">Contract end</Label>
              <Controller
                name="contractEndDate"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    id="end"
                    placeholder="Contract end (optional)"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Type *</Label>
              <Select
                value={form.watch("employmentType")}
                onValueChange={(v) =>
                  form.setValue("employmentType", v as EmploymentType)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(EmploymentType).map((t) => (
                    <SelectItem key={t} value={t}>
                      {employmentTypeLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="hpw">Hours / week *</Label>
              <Input
                id="hpw"
                type="number"
                step="0.5"
                {...form.register("hoursPerWeek", { valueAsNumber: true })}
              />
            </div>
            {isAdmin ? (
              <div className="space-y-2">
                <Label htmlFor="salary">Salary</Label>
                <Input
                  id="salary"
                  type="number"
                  step="any"
                  {...form.register("salary")}
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Pay frequency *</Label>
              <Select
                value={form.watch("payFrequency")}
                onValueChange={(v) =>
                  form.setValue("payFrequency", v as PayFrequency)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(PayFrequency).map((p) => (
                    <SelectItem key={p} value={p}>
                      {payFrequencyLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Work location *</Label>
              <Select
                value={form.watch("workLocation")}
                onValueChange={(v) =>
                  form.setValue("workLocation", v as EmployeeWorkLocation)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(EmployeeWorkLocation).map((w) => (
                    <SelectItem key={w} value={w}>
                      {workLocationLabel(w)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Probation *</Label>
              <Select
                value={form.watch("probationDays")}
                onValueChange={(v) =>
                  form.setValue("probationDays", v as ProbationDays)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(ProbationDays).map((p) => (
                    <SelectItem key={p} value={p}>
                      {probationDaysLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notice">Notice period</Label>
              <Input id="notice" {...form.register("noticePeriod")} />
            </div>
          </CardBody>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Role & access</h3>
          </CardHeader>
          <CardBody className="space-y-6">
            <div className="space-y-2">
              <Label>System role *</Label>
              <Select
                value={form.watch("userRole")}
                onValueChange={(v) => form.setValue("userRole", v as UserRole)}
              >
                <SelectTrigger aria-label="System role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPLOYEE">Employee</SelectItem>
                  <SelectItem value="MANAGER">Manager</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="invite"
                checked={form.watch("sendInvite")}
                onCheckedChange={(c) =>
                  form.setValue("sendInvite", c === true)
                }
              />
              <Label htmlFor="invite" className="font-normal">
                Send invite email
              </Label>
            </div>
            <div className="space-y-2">
              <Label>Onboarding workflow</Label>
              <Select
                value={form.watch("onboardingWorkflowId") ?? "none"}
                onValueChange={(v) =>
                  form.setValue(
                    "onboardingWorkflowId",
                    v === "none" ? undefined : v
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Optional template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {(workflows ?? []).map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                      {w.isDefault ? " (default)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Review & confirm</h3>
          </CardHeader>
          <CardBody className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-medium">Personal</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {values?.firstName} {values?.lastName} · {values?.email}
                </p>
              </div>
              <Button variant="outline" size="sm" type="button" onClick={() => setStep(0)}>
                Edit
              </Button>
            </div>
            <Separator />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-medium">Employment</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {values?.jobTitle} · starts{" "}
                  {values?.startDate || "—"}
                </p>
              </div>
              <Button variant="outline" size="sm" type="button" onClick={() => setStep(1)}>
                Edit
              </Button>
            </div>
            <Separator />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-medium">Access</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Role:{" "}
                  {values?.userRole
                    ? userRoleLabel(values.userRole as UserRole)
                    : "—"}{" "}
                  · Invite: {values?.sendInvite ? "Yes" : "No"}
                </p>
              </div>
              <Button variant="outline" size="sm" type="button" onClick={() => setStep(2)}>
                Edit
              </Button>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full"
              isDisabled={create.isPending}
              onClick={submit}
            >
              {create.isPending ? "Creating…" : "Create employee"}
            </Button>
          </CardBody>
        </Card>
      ) : null}

      {step < 3 ? (
        <div className="flex justify-between">
          <Button
            type="button"
            variant="outline"
            isDisabled={step === 0}
            onClick={back}
          >
            Back
          </Button>
          <Button type="button" onClick={next}>
            Continue
          </Button>
        </div>
      ) : step === 3 ? (
        <div className="flex justify-start">
          <Button type="button" variant="outline" onClick={back}>
            Back
          </Button>
        </div>
      ) : null}
    </div>
  );
}
