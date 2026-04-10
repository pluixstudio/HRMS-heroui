"use client";

import * as React from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { Camera } from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import {
  employmentTypeLabel,
  employeeStatusLabel,
} from "@/lib/employee-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { cn } from "@/lib/utils";
import type { PayFrequency } from "@prisma/client";

const editSchema = z.object({
  preferredName: z.string().max(120).optional(),
  phone: z.string().optional(),
  personalEmail: z.union([z.string().email(), z.literal("")]).optional(),
  avatarUrl: z.string().max(4096).optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  emergencyRelationship: z.string().optional(),
});

type EditForm = z.infer<typeof editSchema>;

function payFrequencyLabel(p: PayFrequency): string {
  switch (p) {
    case "MONTHLY":
      return "Monthly";
    case "WEEKLY":
      return "Weekly";
    case "BIWEEKLY":
      return "Bi-weekly";
    default:
      return p;
  }
}

function ReadRow({
  label,
  value,
  monospace,
}: {
  label: string;
  value: React.ReactNode;
  monospace?: boolean;
}) {
  return (
    <div className="space-y-1 py-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p
        className={cn(
          "text-sm text-foreground",
          monospace && "font-mono tabular-nums"
        )}
      >
        {value ?? "—"}
      </p>
    </div>
  );
}

export function EmployeeSelfProfileClient() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.employee.profile.useQuery();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [avatarBusy, setAvatarBusy] = React.useState(false);

  const form = useForm<EditForm>({
    resolver: zodResolver(editSchema) as Resolver<EditForm>,
    defaultValues: {},
  });

  React.useEffect(() => {
    if (!data) return;
    const addr =
      data.address && typeof data.address === "object"
        ? (data.address as Record<string, string>)
        : {};
    const em =
      data.emergencyContact && typeof data.emergencyContact === "object"
        ? (data.emergencyContact as Record<string, string>)
        : {};
    form.reset({
      preferredName: data.preferredName ?? "",
      phone: data.phone ?? "",
      personalEmail: data.personalEmail ?? "",
      avatarUrl: data.avatarUrl ?? "",
      addressLine1: addr.line1 ?? "",
      addressLine2: addr.line2 ?? "",
      city: addr.city ?? "",
      region: addr.region ?? "",
      postalCode: addr.postalCode ?? "",
      country: addr.country ?? "",
      emergencyName: em.name ?? "",
      emergencyPhone: em.phone ?? "",
      emergencyRelationship: em.relationship ?? "",
    });
  }, [data, form]);

  const update = trpc.employee.updateProfile.useMutation({
    onSuccess: () => {
      toast.success("Profile updated");
      void utils.employee.profile.invalidate();
      void utils.employees.getMyProfile.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  async function onAvatarFile(f: File | null) {
    if (!f) return;
    setAvatarBusy(true);
    try {
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/employee/avatar", {
        method: "POST",
        body,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Upload failed");
      }
      if (json.url) {
        form.setValue("avatarUrl", json.url);
        toast.success("Avatar updated — save to keep changes");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setAvatarBusy(false);
    }
  }

  function onSubmit(values: EditForm) {
    update.mutate({
      preferredName: values.preferredName?.trim() || null,
      phone: values.phone?.trim() || null,
      personalEmail: values.personalEmail?.trim() || null,
      avatarUrl: values.avatarUrl?.trim() || null,
      address: {
        line1: values.addressLine1?.trim() || undefined,
        line2: values.addressLine2?.trim() || undefined,
        city: values.city?.trim() || undefined,
        region: values.region?.trim() || undefined,
        postalCode: values.postalCode?.trim() || undefined,
        country: values.country?.trim() || undefined,
      },
      emergencyContact: {
        name: values.emergencyName?.trim() || undefined,
        phone: values.emergencyPhone?.trim() || undefined,
        relationship: values.emergencyRelationship?.trim() || undefined,
      },
    });
  }

  if (isLoading || !data) {
    return <Skeleton className="h-[480px] w-full rounded-xl" />;
  }

  const displayName =
    data.preferredName?.trim() ||
    `${data.firstName} ${data.lastName}`;

  const inputClass = "h-9 px-3 text-sm";

  return (
    <div className="mx-auto min-w-0 max-w-2xl space-y-8 px-6">
      <PageHeader
        title="My profile"
        description="View and update your personal information."
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader className="mb-4 border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-semibold">
                Personal information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                aria-hidden
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  void onAvatarFile(f);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <button
                  type="button"
                  title="Upload a new photo (max 2MB)"
                  className="group relative cursor-pointer rounded-full border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                  onClick={() => fileRef.current?.click()}
                  disabled={avatarBusy}
                  aria-label="Change profile photo — max 2MB"
                >
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={form.watch("avatarUrl") || undefined} />
                    <AvatarFallback className="text-lg">
                      {data.firstName[0]}
                      {data.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <Camera className="h-5 w-5 text-white" aria-hidden />
                  </div>
                </button>
                <p className="text-sm font-medium text-foreground">
                  {displayName}
                </p>
              </div>

              <div className="divide-y divide-gray-100">
                <ReadRow
                  label="Legal name"
                  value={`${data.firstName} ${data.lastName}`}
                />
                <ReadRow label="Work email" value={data.email} />
                <ReadRow
                  label="Employee code"
                  value={data.employeeCode}
                  monospace
                />
                <ReadRow
                  label="Date of birth"
                  value={
                    data.dateOfBirth
                      ? format(data.dateOfBirth, "d MMMM yyyy")
                      : "—"
                  }
                />
                <ReadRow label="Gender" value={data.gender} />
              </div>

              <FormField
                control={form.control}
                name="preferredName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Preferred name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="nickname"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="personalEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Personal email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        autoComplete="email"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        autoComplete="tel"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="mb-4 border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-semibold">Address</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Line 1</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="street-address"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressLine2"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Line 2</FormLabel>
                    <FormControl>
                      <Input {...field} className={inputClass} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="address-level2"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="region"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Region / state</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="address-level1"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="postalCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Postal code</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="postal-code"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="country-name"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="mb-4 border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-semibold">
                Emergency contact
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="emergencyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} className={inputClass} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="emergencyPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        className={inputClass}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="emergencyRelationship"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Relationship</FormLabel>
                    <FormControl>
                      <Input {...field} className={inputClass} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="sticky bottom-0 z-10 -mx-6 border-t border-gray-200 bg-[var(--portal-canvas,#F8FAFC)]/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-[var(--portal-canvas,#F8FAFC)]/80">
            <Button
              type="submit"
              className="h-9 rounded-lg bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-700"
              disabled={update.isPending}
            >
              Save changes
            </Button>
          </div>
        </form>
      </Form>

      <Card>
        <CardHeader className="mb-4 space-y-1 border-b border-gray-100 pb-3">
          <CardTitle className="text-base font-semibold">
            Employment information
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Read-only reference. Salary is not shown in the employee portal.
          </p>
        </CardHeader>
        <CardContent className="divide-y divide-gray-100">
          <ReadRow label="Job title" value={data.jobTitle} />
          <ReadRow label="Department" value={data.department.name} />
          <ReadRow
            label="Manager"
            value={
              data.manager
                ? `${data.manager.firstName} ${data.manager.lastName}`
                : "—"
            }
          />
          <ReadRow
            label="Employment type"
            value={employmentTypeLabel(data.employmentType)}
          />
          <ReadRow
            label="Start date"
            value={format(data.startDate, "d MMMM yyyy")}
          />
          <ReadRow label="Work location" value={data.workLocation.replace(/_/g, " ")} />
          <ReadRow
            label="Hours per week"
            value={Number(data.hoursPerWeek).toString()}
          />
          <ReadRow
            label="Pay frequency"
            value={payFrequencyLabel(data.payFrequency)}
          />
          <ReadRow
            label="Status"
            value={employeeStatusLabel(data.status)}
          />
        </CardContent>
        <CardContent className="border-t border-border pt-4">
          <p className="text-center text-xs text-muted-foreground">
            Contact HR to update employment details.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
