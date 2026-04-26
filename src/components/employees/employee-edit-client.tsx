"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Controller, useForm } from "react-hook-form";
import {
  EmploymentType,
  PayFrequency,
  EmployeeWorkLocation,
  ProbationDays,
  EmployeeStatus,
} from "@prisma/client";
import { useEmployee } from "@/hooks/useEmployee";
import { useUpdateEmployee } from "@/hooks/useUpdateEmployee";
import { useDepartments } from "@/hooks/useDepartments";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import {
  employmentTypeLabel,
  employeeStatusLabel,
  payFrequencyLabel,
  workLocationLabel,
  probationDaysLabel,
} from "@/lib/employee-format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { format } from "date-fns";
import type { inferRouterInputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";

type EmployeeUpdateData = inferRouterInputs<AppRouter>["employees"]["update"]["data"];

type FormValues = {
  firstName: string;
  lastName: string;
  preferredName: string;
  email: string;
  personalEmail: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  addressLine1: string;
  addressCity: string;
  addressCountry: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelation: string;
  nationalId: string;
  ppsNumber: string;
  bankAccountNumber: string;
  bankSortCode: string;
  visaType: string;
  visaExpiry: string;
  jobTitle: string;
  departmentId: string;
  managerId: string;
  startDate: string;
  contractEndDate: string;
  employmentType: EmploymentType;
  hoursPerWeek: number;
  salary: string;
  payFrequency: PayFrequency;
  workLocation: EmployeeWorkLocation;
  probationDays: ProbationDays;
  noticePeriod: string;
  status: EmployeeStatus;
};

export function EmployeeEditClient({ id }: { id: string }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const { data: e, isLoading, error } = useEmployee(id);
  const { data: departments } = useDepartments();
  const { data: managers } = trpc.employees.managersForSelect.useQuery();
  const update = useUpdateEmployee();

  const form = useForm<FormValues>({
    defaultValues: {
      firstName: "",
      lastName: "",
      preferredName: "",
      email: "",
      personalEmail: "",
      phone: "",
      dateOfBirth: "",
      gender: "",
      addressLine1: "",
      addressCity: "",
      addressCountry: "",
      emergencyName: "",
      emergencyPhone: "",
      emergencyRelation: "",
      nationalId: "",
      ppsNumber: "",
      bankAccountNumber: "",
      bankSortCode: "",
      visaType: "",
      visaExpiry: "",
      jobTitle: "",
      departmentId: "",
      managerId: "",
      startDate: "",
      contractEndDate: "",
      employmentType: "FULL_TIME",
      hoursPerWeek: 40,
      salary: "",
      payFrequency: "MONTHLY",
      workLocation: "OFFICE",
      probationDays: "NINETY",
      noticePeriod: "",
      status: "ACTIVE",
    },
  });

  React.useEffect(() => {
    if (!e) return;
    const addr = e.address as Record<string, string> | null;
    const emerg = e.emergencyContact as Record<string, string> | null;
    form.reset({
      firstName: e.firstName,
      lastName: e.lastName,
      preferredName: e.preferredName ?? "",
      email: e.email,
      personalEmail: e.personalEmail ?? "",
      phone: e.phone ?? "",
      dateOfBirth: e.dateOfBirth
        ? format(e.dateOfBirth, "yyyy-MM-dd")
        : "",
      gender: e.gender ?? "",
      addressLine1: addr?.line1 ?? "",
      addressCity: addr?.city ?? "",
      addressCountry: addr?.country ?? "",
      emergencyName:
        e.emergencyContactName ?? emerg?.name ?? "",
      emergencyPhone:
        e.emergencyContactPhone ?? emerg?.phone ?? "",
      emergencyRelation:
        e.emergencyContactRelationship ?? emerg?.relationship ?? "",
      nationalId: e.nationalId ?? "",
      ppsNumber: e.ppsNumber ?? "",
      bankAccountNumber: e.bankAccountNumber ?? "",
      bankSortCode: e.bankSortCode ?? "",
      visaType: e.visaType ?? "",
      visaExpiry: e.visaExpiry
        ? format(e.visaExpiry, "yyyy-MM-dd")
        : "",
      jobTitle: e.jobTitle,
      departmentId: e.departmentId,
      managerId: e.managerId ?? "",
      startDate: format(e.startDate, "yyyy-MM-dd"),
      contractEndDate: e.contractEndDate
        ? format(e.contractEndDate, "yyyy-MM-dd")
        : "",
      employmentType: e.employmentType,
      hoursPerWeek: Number(e.hoursPerWeek),
      salary:
        e.salary != null && isAdmin ? String(Number(e.salary)) : "",
      payFrequency: e.payFrequency,
      workLocation: e.workLocation,
      probationDays: e.probationDays,
      noticePeriod: e.noticePeriod ?? "",
      status: e.status,
    });
  }, [e, form, isAdmin]);

  function onSubmit(values: FormValues) {
    if (!e) return;
    if (!values.firstName.trim() || !values.lastName.trim()) {
      toast.error("First and last name are required");
      return;
    }
    if (!values.email.trim()) {
      toast.error("Work email is required");
      return;
    }
    if (!values.jobTitle.trim()) {
      toast.error("Job title is required");
      return;
    }
    if (!values.departmentId) {
      toast.error("Department is required");
      return;
    }
    if (!values.startDate) {
      toast.error("Start date is required");
      return;
    }

    const address =
      values.addressLine1 || values.addressCity || values.addressCountry
        ? {
            line1: values.addressLine1 || undefined,
            city: values.addressCity || undefined,
            country: values.addressCountry || undefined,
          }
        : null;

    const data: EmployeeUpdateData = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      preferredName: values.preferredName.trim() || null,
      email: values.email.trim(),
      personalEmail: values.personalEmail.trim() || null,
      phone: values.phone.trim() || null,
      dateOfBirth: values.dateOfBirth
        ? new Date(`${values.dateOfBirth}T12:00:00`)
        : null,
      gender: values.gender.trim() || null,
      address,
      emergencyContactName: values.emergencyName.trim() || null,
      emergencyContactPhone: values.emergencyPhone.trim() || null,
      emergencyContactRelationship: values.emergencyRelation.trim() || null,
      visaType: values.visaType.trim() || null,
      visaExpiry: values.visaExpiry
        ? new Date(`${values.visaExpiry}T12:00:00`)
        : null,
      jobTitle: values.jobTitle.trim(),
      departmentId: values.departmentId,
      managerId: values.managerId.trim() || null,
      startDate: new Date(`${values.startDate}T12:00:00`),
      contractEndDate: values.contractEndDate
        ? new Date(`${values.contractEndDate}T12:00:00`)
        : null,
      employmentType: values.employmentType,
      hoursPerWeek: values.hoursPerWeek,
      payFrequency: values.payFrequency,
      workLocation: values.workLocation,
      probationDays: values.probationDays,
      noticePeriod: values.noticePeriod.trim() || null,
      status: values.status,
    };

    if (isAdmin) {
      data.nationalId = values.nationalId.trim() || null;
      data.ppsNumber = values.ppsNumber.trim() || null;
      data.bankAccountNumber = values.bankAccountNumber.trim() || null;
      data.bankSortCode = values.bankSortCode.trim() || null;
      const sal = values.salary.trim();
      data.salary = sal === "" ? null : Number(sal);
    }

    update.mutate(
      { id, data },
      {
        onSuccess: () => {
          toast.success("Employee updated");
          router.push(`/people/employees/${id}`);
        },
        onError: (err) => toast.error(err.message ?? "Update failed"),
      }
    );
  }

  if (isLoading) {
    return (
      <div className="w-full min-w-0 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !e) {
    return (
      <div>
        <p className="text-sm text-destructive">Could not load employee.</p>
        <Link
          href="/people/employees"
          className={cn(
            buttonVariants({ variant: "outline", size: "md" }),
            "font-semibold mt-4 inline-flex"
          )}
        >
          Back to list
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            Edit employee
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {e.firstName} {e.lastName} · {e.employeeCode}
          </p>
        </div>
        <Link
          href={`/people/employees/${id}`}
          className={cn(
            buttonVariants({ variant: "outline", size: "md" }),
            "font-semibold inline-flex"
          )}
        >
          Cancel
        </Link>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Personal information</h3>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="efn">First name *</Label>
              <Input id="efn" {...form.register("firstName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eln">Last name *</Label>
              <Input id="eln" {...form.register("lastName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="epref">Preferred name</Label>
              <Input id="epref" {...form.register("preferredName")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="eemail">Work email *</Label>
              <Input id="eemail" type="email" {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ephone">Phone</Label>
              <Input id="ephone" {...form.register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="epers">Personal email</Label>
              <Input
                id="epers"
                type="email"
                {...form.register("personalEmail")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edob">Date of birth</Label>
              <Controller
                name="dateOfBirth"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    id="edob"
                    placeholder="Date of birth"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="egender">Gender</Label>
              <Input id="egender" {...form.register("gender")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="eline1">Address line 1</Label>
              <Input id="eline1" {...form.register("addressLine1")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ecity">City</Label>
              <Input id="ecity" {...form.register("addressCity")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ecountry">Country</Label>
              <Input id="ecountry" {...form.register("addressCountry")} />
            </div>
            <Separator className="md:col-span-2" />
            <div className="space-y-2">
              <Label htmlFor="eemName">Emergency Contact Name</Label>
              <Input id="eemName" {...form.register("emergencyName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eemPhone">Emergency Contact Phone</Label>
              <Input id="eemPhone" {...form.register("emergencyPhone")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="eemRel">Relationship</Label>
              <Input id="eemRel" {...form.register("emergencyRelation")} />
            </div>
            {isAdmin ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="epps">PPS Number</Label>
                  <Input id="epps" {...form.register("ppsNumber")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ebank">Bank Account</Label>
                  <Input id="ebank" {...form.register("bankAccountNumber")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="esort">Sort Code</Label>
                  <Input id="esort" {...form.register("bankSortCode")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="enid">National ID</Label>
                  <Input id="enid" {...form.register("nationalId")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="evisa">Visa type</Label>
                  <Input id="evisa" {...form.register("visaType")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="evexp">Visa expiry</Label>
                  <Controller
                    name="visaExpiry"
                    control={form.control}
                    render={({ field }) => (
                      <DatePickerString
                        id="evexp"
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

        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-tight tracking-tight">Employment</h3>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="ejt">Job title *</Label>
              <Input id="ejt" {...form.register("jobTitle")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Department *</Label>
              <Select
                value={form.watch("departmentId")}
                onValueChange={(v) => form.setValue("departmentId", v)}
              >
                <SelectTrigger id="edept">
                  <SelectValue placeholder="Department" />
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
                value={form.watch("managerId") || "none"}
                onValueChange={(v) =>
                  form.setValue("managerId", v === "none" ? "" : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {(managers ?? [])
                    .filter((m) => m.id !== id)
                    .map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.firstName} {m.lastName} — {m.jobTitle}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Start date *</Label>
              <Controller
                name="startDate"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    placeholder="Start date"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Contract end</Label>
              <Controller
                name="contractEndDate"
                control={form.control}
                render={({ field }) => (
                  <DatePickerString
                    placeholder="Optional"
                    className="max-w-xs"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Employment type</Label>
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
              <Label htmlFor="ehpw">Hours / week</Label>
              <Input
                id="ehpw"
                type="number"
                step="0.5"
                {...form.register("hoursPerWeek", { valueAsNumber: true })}
              />
            </div>
            {isAdmin ? (
              <div className="space-y-2">
                <Label htmlFor="esal">Salary</Label>
                <Input id="esal" type="number" {...form.register("salary")} />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Pay frequency</Label>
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
              <Label>Work location</Label>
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
              <Label>Probation</Label>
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
              <Label htmlFor="enotice">Notice period</Label>
              <Input id="enotice" {...form.register("noticePeriod")} />
            </div>
            {isAdmin ? (
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.watch("status")}
                  onValueChange={(v) =>
                    form.setValue("status", v as EmployeeStatus)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(EmployeeStatus).map((s) => (
                      <SelectItem key={s} value={s}>
                        {employeeStatusLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </CardBody>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="primary" isDisabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save changes"}
          </Button>
          <Link
            href={`/people/employees/${id}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "md" }),
              "font-semibold inline-flex"
            )}
          >
            Discard
          </Link>
        </div>
      </form>
    </div>
  );
}
