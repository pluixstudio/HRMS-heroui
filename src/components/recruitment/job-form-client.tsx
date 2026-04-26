"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import DOMPurify from "isomorphic-dompurify";
import { EmploymentType, JobStatus } from "@prisma/client";
import { ExternalLink } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type JobDetail = RouterOutputs["recruitment"]["getJob"];
import { useDepartments } from "@/hooks/useDepartments";
import { useCreateJob, useHiringManagers, useJob, useUpdateJob } from "@/hooks/useJobs";
import { employmentTypeLabel } from "@/lib/employee-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectSearchable } from "@/components/ui/select-searchable";
import { RichTextEditor } from "@/components/recruitment/rich-text-editor";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";

const schema = z.object({
  title: z.string().min(1, "Title is required"),
  departmentId: z.string().uuid("Select department"),
  hiringManagerId: z.union([z.string().uuid(), z.literal("")]).optional(),
  locationLabel: z.string().min(1, "Location is required"),
  employmentType: z.nativeEnum(EmploymentType),
  salaryMin: z.number().nonnegative().nullable(),
  salaryMax: z.number().nonnegative().nullable(),
  salaryCompetitive: z.boolean(),
  currency: z.string(),
  description: z.string().min(1, "Description is required"),
  requirements: z.string().min(1, "Requirements are required"),
  benefits: z.string().optional().nullable(),
  internalNotes: z.string().optional(),
  deadline: z.string().optional(),
  postLinkedIn: z.boolean(),
  postIndeed: z.boolean(),
  published: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const FORM_LABEL = "mb-1.5 block text-sm font-medium text-gray-700";
const FIELD_CLASS =
  "rounded-lg border-gray-200 focus-visible:border-green-500 focus-visible:ring-1 focus-visible:ring-green-500 focus-visible:ring-offset-0";

const defaults: FormValues = {
  title: "",
  departmentId: "",
  hiringManagerId: undefined,
  locationLabel: "",
  employmentType: "FULL_TIME",
  salaryMin: 60_000,
  salaryMax: 120_000,
  salaryCompetitive: false,
  currency: "USD",
  description: "<p></p>",
  requirements: "<p></p>",
  benefits: "<p></p>",
  internalNotes: "",
  deadline: "",
  postLinkedIn: false,
  postIndeed: false,
  published: false,
};

function jobToForm(j: JobDetail): FormValues {
  return {
    title: j.title,
    departmentId: j.departmentId,
    hiringManagerId: j.hiringManagerId ?? undefined,
    locationLabel: j.locationLabel,
    employmentType: j.employmentType,
    salaryMin: j.salaryMin != null ? Number(j.salaryMin) : null,
    salaryMax: j.salaryMax != null ? Number(j.salaryMax) : null,
    salaryCompetitive: j.salaryCompetitive,
    currency: j.currency,
    description: j.description || "<p></p>",
    requirements: j.requirements || "<p></p>",
    benefits: j.benefits?.trim() ? j.benefits : "<p></p>",
    internalNotes: j.internalNotes ?? "",
    deadline: j.deadline ? j.deadline.toISOString().slice(0, 10) : "",
    postLinkedIn: j.postLinkedIn,
    postIndeed: j.postIndeed,
    published: j.status === JobStatus.PUBLISHED,
  };
}

export function JobFormClient({ jobId }: { jobId?: string }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const utils = trpc.useUtils();

  const { data: job, isLoading: jobLoading } = useJob(jobId);
  const { data: departments } = useDepartments();
  const { data: hiringManagers } = useHiringManagers();
  const createMut = useCreateJob();
  const updateMut = useUpdateJob();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
    mode: "onBlur",
  });

  const salaryCompetitive = form.watch("salaryCompetitive");
  const watched = form.watch();

  const hmOptions = React.useMemo(
    () => [
      { value: "", label: "Not assigned" },
      ...(hiringManagers ?? []).map((u) => ({
        value: u.id,
        label: u.label,
      })),
    ],
    [hiringManagers]
  );

  function benefitsToPayload(html: string | null | undefined) {
    if (!html) return null;
    const text = html.replace(/<[^>]*>/g, "").trim();
    return text.length ? html : null;
  }

  React.useEffect(() => {
    if (job) {
      form.reset(jobToForm(job));
    }
  }, [job, form]);

  async function save(statusOverride?: JobStatus) {
    const ok = await form.trigger();
    if (!ok) {
      toast.error("Fix validation errors");
      return;
    }
    const v = form.getValues();
    const status =
      statusOverride ??
      (v.published ? JobStatus.PUBLISHED : JobStatus.DRAFT);

    const formData = {
      title: v.title,
      departmentId: v.departmentId,
      hiringManagerId:
        v.hiringManagerId === "" || v.hiringManagerId === undefined
          ? undefined
          : v.hiringManagerId,
      locationLabel: v.locationLabel,
      employmentType: v.employmentType,
      salaryMin: v.salaryCompetitive ? null : v.salaryMin,
      salaryMax: v.salaryCompetitive ? null : v.salaryMax,
      salaryCompetitive: v.salaryCompetitive,
      currency: v.currency,
      description: v.description,
      requirements: v.requirements,
      benefits: benefitsToPayload(v.benefits ?? undefined),
      internalNotes: v.internalNotes || null,
      deadline: v.deadline ? new Date(v.deadline) : null,
      status,
      postLinkedIn: v.postLinkedIn,
      postIndeed: v.postIndeed,
    };

    const cleanedData = {
      ...formData,
      hiringManagerId: formData.hiringManagerId ?? undefined,
      salaryMin: formData.salaryMin || undefined,
      salaryMax: formData.salaryMax || undefined,
      deadline: formData.deadline || undefined,
    };

    try {
      if (jobId) {
        await updateMut.mutateAsync({ id: jobId, data: cleanedData });
        toast.success(
          status === JobStatus.PUBLISHED ? "Job published" : "Job saved"
        );
        await utils.recruitment.listJobs.invalidate();
        await utils.recruitment.getJob.invalidate({ id: jobId });
      } else {
        const created = await createMut.mutateAsync(cleanedData);
        toast.success(
          status === JobStatus.PUBLISHED ? "Job published" : "Draft saved"
        );
        await utils.recruitment.listJobs.invalidate();
        router.push(`/recruitment/jobs/${created.id}/edit`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    }
  }

  if (jobId && jobLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-64 rounded bg-[#E2E8F0]" />
        <div className="h-96 rounded-xl bg-[#F8FAFC]" />
      </div>
    );
  }

  if (jobId && !job) {
    return <p className="text-sm text-gray-500">Job not found.</p>;
  }

  const deptName =
    departments?.find((d) => d.id === watched.departmentId)?.name ?? "—";

  const previewSalary = watched.salaryCompetitive ? (
    <p className="text-sm text-gray-600">Competitive salary</p>
  ) : (
    <p className="text-sm text-gray-600">
      {watched.salaryMin != null && watched.salaryMax != null
        ? `$${watched.salaryMin.toLocaleString()} – $${watched.salaryMax.toLocaleString()} ${watched.currency}`
        : "Salary not listed"}
    </p>
  );

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-gray-200 bg-white py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            {jobId ? "Edit job" : "Create job"}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Rich description, requirements, and external posting options.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 px-4 text-sm font-medium"
            isDisabled={!isAdmin || createMut.isPending || updateMut.isPending}
            onClick={() => save(JobStatus.DRAFT)}
          >
            Save as draft
          </Button>
          {job?.id && job?.status === JobStatus.PUBLISHED ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 px-4 text-sm font-medium"
              onClick={() => window.open(`/apply/${job.id}`, "_blank")}
            >
              <ExternalLink className="mr-2 h-4 w-4" aria-hidden />
              View public listing
            </Button>
          ) : null}
          <Button
            type="button"
            variant="primary"
            className="h-9 px-4 text-sm font-medium"
            isDisabled={!isAdmin || createMut.isPending || updateMut.isPending}
            onClick={() => {
              form.setValue("published", true);
              void save(JobStatus.PUBLISHED);
            }}
          >
            Publish
          </Button>
        </div>
      </div>

      {!isAdmin ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Only administrators can create or edit jobs.
        </p>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title" className={FORM_LABEL}>
                Title
              </Label>
              <Input
                id="title"
                className={FIELD_CLASS}
                {...form.register("title")}
              />
              {form.formState.errors.title ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.title.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label className={FORM_LABEL}>Department</Label>
              <Controller
                control={form.control}
                name="departmentId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      className={cn("h-9 shadow-sm", FIELD_CLASS)}
                      aria-label="Department"
                    >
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
                )}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className={FORM_LABEL}>Hiring manager</Label>
              <Controller
                control={form.control}
                name="hiringManagerId"
                render={({ field }) => (
                  <SelectSearchable
                    options={hmOptions}
                    value={field.value || undefined}
                    onValueChange={(val) =>
                      field.onChange(val === "" ? undefined : val)
                    }
                    placeholder="Search employees / managers…"
                    searchPlaceholder="Search by name or email…"
                    aria-label="Hiring manager"
                    className={FIELD_CLASS}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location" className={FORM_LABEL}>
                Location
              </Label>
              <Input
                id="location"
                className={FIELD_CLASS}
                {...form.register("locationLabel")}
              />
            </div>
            <div className="space-y-2">
              <Label className={FORM_LABEL}>Employment type</Label>
              <Controller
                control={form.control}
                name="employmentType"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      className={cn("h-9 shadow-sm", FIELD_CLASS)}
                      aria-label="Employment type"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        [
                          "FULL_TIME",
                          "PART_TIME",
                          "CONTRACTOR",
                          "INTERN",
                        ] as EmploymentType[]
                      ).map((t) => (
                        <SelectItem key={t} value={t}>
                          {employmentTypeLabel(t)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline" className={FORM_LABEL}>
                Application deadline
              </Label>
              <Controller
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <DatePicker
                    id="deadline"
                    placeholder="Optional — pick a date"
                    className={cn(
                      "border-gray-200 px-3 text-sm shadow-none hover:bg-white",
                      FIELD_CLASS
                    )}
                    value={
                      field.value
                        ? new Date(`${field.value}T12:00:00`)
                        : undefined
                    }
                    onChange={(d) =>
                      field.onChange(d ? format(d, "yyyy-MM-dd") : "")
                    }
                  />
                )}
              />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 bg-gray-50 p-3 md:col-span-2">
              <div>
                <p
                  id="published-label"
                  className="text-sm font-medium text-gray-900"
                >
                  Published
                </p>
                <p className="text-xs text-gray-500">
                  When on, job is visible as live (use Publish to save).
                </p>
              </div>
              <Controller
                control={form.control}
                name="published"
                render={({ field }) => (
                  <Switch
                    id="published"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-labelledby="published-label"
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-4 rounded-lg border border-gray-200 p-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
              <span className={cn(FORM_LABEL, "!mb-0")}>Salary</span>
              <div className="flex items-center gap-2">
                <Controller
                  control={form.control}
                  name="salaryCompetitive"
                  render={({ field }) => (
                    <>
                      <Checkbox
                        id="competitive"
                        checked={field.value}
                        onCheckedChange={(c) => field.onChange(!!c)}
                      />
                      <Label
                        htmlFor="competitive"
                        className="mb-0 text-sm font-normal"
                      >
                        Show as Competitive
                      </Label>
                    </>
                  )}
                />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="salaryMin" className={FORM_LABEL}>
                  Minimum
                </Label>
                <Input
                  id="salaryMin"
                  type="number"
                  min={0}
                  step={1000}
                  disabled={salaryCompetitive}
                  className={FIELD_CLASS}
                  {...form.register("salaryMin", { valueAsNumber: true })}
                />
              </div>
              <span className="flex-shrink-0 self-center text-sm text-gray-500 sm:self-end sm:pb-2">
                to
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="salaryMax" className={FORM_LABEL}>
                  Maximum
                </Label>
                <Input
                  id="salaryMax"
                  type="number"
                  min={0}
                  step={1000}
                  disabled={salaryCompetitive}
                  className={FIELD_CLASS}
                  {...form.register("salaryMax", { valueAsNumber: true })}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className={FORM_LABEL}>Description</Label>
            <Controller
              control={form.control}
              name="description"
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Role overview, team, impact…"
                  disabled={!isAdmin}
                  toolbar="basic"
                />
              )}
            />
          </div>

          <div className="space-y-2">
            <Label className={FORM_LABEL}>Requirements</Label>
            <Controller
              control={form.control}
              name="requirements"
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Skills, experience, education…"
                  disabled={!isAdmin}
                  toolbar="basic"
                />
              )}
            />
          </div>

          <div className="space-y-2">
            <Label className={FORM_LABEL}>Benefits (optional)</Label>
            <Controller
              control={form.control}
              name="benefits"
              render={({ field }) => (
                <RichTextEditor
                  value={field.value ?? "<p></p>"}
                  onChange={field.onChange}
                  placeholder="Perks, equity, PTO…"
                  disabled={!isAdmin}
                  toolbar="basic"
                />
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="internal" className={FORM_LABEL}>
              Internal notes
            </Label>
            <Textarea
              id="internal"
              rows={3}
              className={cn(FIELD_CLASS, "min-h-[100px] py-2 shadow-sm")}
              {...form.register("internalNotes")}
              placeholder="Not shown to candidates"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-4">
            <p className={cn(FORM_LABEL, "!mb-0 text-gray-900")}>
              External posting
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
              <Controller
                control={form.control}
                name="postLinkedIn"
                render={({ field }) => (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="li"
                      checked={field.value}
                      onCheckedChange={(c) => field.onChange(!!c)}
                    />
                    <Label htmlFor="li" className="font-normal">
                      LinkedIn
                    </Label>
                  </div>
                )}
              />
              <Controller
                control={form.control}
                name="postIndeed"
                render={({ field }) => (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="indeed"
                      checked={field.value}
                      onCheckedChange={(c) => field.onChange(!!c)}
                    />
                    <Label htmlFor="indeed" className="font-normal">
                      Indeed
                    </Label>
                  </div>
                )}
              />
            </div>
            <p className="text-xs text-gray-500">
              Connection status to ATS integrations is not configured in this
              build — flags are stored for future sync.
            </p>
          </div>
        </div>

        <aside className="lg:sticky lg:top-20 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <p className="mb-4 text-xs font-medium uppercase tracking-wide text-[#6B7280]">
            Preview — candidate view
          </p>
          <article>
            <h2 className="text-2xl font-semibold text-[#111827]">
              {watched.title || "Job title"}
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              {deptName} · {watched.locationLabel || "Location"} ·{" "}
              {employmentTypeLabel(watched.employmentType)}
            </p>
            <div className="mt-4">{previewSalary}</div>
            <div
              className="mt-6 space-y-4 text-sm leading-relaxed text-[#374151] [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-medium [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(watched.description || ""),
              }}
            />
            <h3 className="mt-8 text-base font-semibold text-[#111827]">
              Requirements
            </h3>
            <div
              className="mt-2 space-y-2 text-sm leading-relaxed text-[#374151] [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(watched.requirements || ""),
              }}
            />
            {benefitsToPayload(watched.benefits) ? (
              <>
                <h3 className="mt-8 text-base font-semibold text-[#111827]">
                  Benefits
                </h3>
                <div
                  className="mt-2 space-y-2 text-sm leading-relaxed text-[#374151] [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(watched.benefits || ""),
                  }}
                />
              </>
            ) : null}
          </article>
        </aside>
      </div>
    </div>
  );
}
