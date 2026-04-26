"use client";

import * as React from "react";
import Link from "next/link";
import { CandidateSource } from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FileUpload } from "@/components/ui/file-upload";
import { toast } from "sonner";

const SOURCE_OPTIONS: { value: CandidateSource; label: string }[] = [
  { value: CandidateSource.LINKEDIN, label: "LinkedIn" },
  { value: CandidateSource.INDEED, label: "Indeed" },
  { value: CandidateSource.REFERRAL, label: "Referral" },
  { value: CandidateSource.DIRECT, label: "Company website / direct" },
  { value: CandidateSource.OTHER, label: "Other" },
];

export function CandidateApplyClient({ jobId }: { jobId: string }) {
  const { data: job, isLoading, error } = trpc.candidates.jobPreview.useQuery({
    jobId,
  });

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [linkedinUrl, setLinkedinUrl] = React.useState("");
  const [portfolioUrl, setPortfolioUrl] = React.useState("");
  const [cvUrl, setCvUrl] = React.useState<string | null>(null);
  const [cvFile, setCvFile] = React.useState<File | null>(null);
  const [cvUploading, setCvUploading] = React.useState(false);
  const [coverMode, setCoverMode] = React.useState<"text" | "file">("text");
  const [coverLetter, setCoverLetter] = React.useState("");
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [source, setSource] = React.useState<CandidateSource | "">("");
  const [rightToWork, setRightToWork] = React.useState(false);
  const [gdpr, setGdpr] = React.useState(false);
  const [done, setDone] = React.useState<{
    applicationId: string;
  } | null>(null);

  const apply = trpc.candidates.submitApplication.useMutation({
    onSuccess: (r) => {
      setDone({ applicationId: r.applicationId });
    },
    onError: (e) => toast.error(e.message ?? "Could not submit"),
  });

  const MAX_CV_BYTES = 10 * 1024 * 1024;

  async function uploadCv(f: File) {
    if (f.size > MAX_CV_BYTES) {
      toast.error("CV must be 10MB or smaller");
      return;
    }
    setCvUploading(true);
    try {
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/public/candidate-cv", {
        method: "POST",
        body,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Upload failed");
      }
      setCvUrl(json.url ?? null);
      toast.success("CV uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setCvUrl(null);
    } finally {
      setCvUploading(false);
    }
  }

  async function uploadCover(f: File) {
    if (f.size > MAX_CV_BYTES) {
      toast.error("Cover letter file must be 10MB or smaller");
      return;
    }
    setCoverUploading(true);
    try {
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/public/candidate-cv", {
        method: "POST",
        body,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Upload failed");
      }
      setCoverUrl(json.url ?? null);
      toast.success("Cover letter uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setCoverUrl(null);
    } finally {
      setCoverUploading(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cvUrl?.trim()) {
      toast.error("Please upload your CV");
      return;
    }
    if (!source) {
      toast.error("Please tell us how you heard about this role");
      return;
    }
    if (!rightToWork || !gdpr) {
      toast.error("Please confirm the required checkboxes");
      return;
    }

    let cover: string | null = null;
    if (coverMode === "text") {
      cover = coverLetter.trim() || null;
    } else if (coverUrl?.trim()) {
      cover = `[Attachment: ${coverUrl}]`;
    }

    apply.mutate({
      jobId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      linkedinUrl: linkedinUrl.trim() || null,
      portfolioUrl: portfolioUrl.trim() || null,
      cvUrl: cvUrl.trim(),
      coverLetter: cover,
      source,
      rightToWorkConfirmed: true,
      gdprConsent: true,
    });
  }

  if (isLoading) {
    return <Skeleton className="h-[520px] w-full rounded-xl" />;
  }

  if (error || !job) {
    return (
      <Card>
        <CardBody className="pt-6 text-sm text-destructive">
          {error?.message ?? "This job is not open for applications."}
        </CardBody>
      </Card>
    );
  }

  if (done) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Application submitted!</h3>
        </CardHeader>
        <CardBody className="space-y-4 text-sm">
          <p>We&apos;ll be in touch.</p>
          <Link
            href={`/apply/status?id=${done.applicationId}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "md" }),
              "font-semibold inline-flex"
            )}
          >
            Track application status
          </Link>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{job.companyName}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {job.departmentName}
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold leading-tight tracking-tight">Your details</h3>
          </CardHeader>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fn">First name</Label>
              <Input
                id="fn"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                autoComplete="given-name"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ln">Last name</Label>
              <Input
                id="ln"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                autoComplete="family-name"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="em">Email</Label>
              <Input
                id="em"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="ph">Phone (optional)</Label>
              <Input
                id="ph"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="li">LinkedIn URL (optional)</Label>
              <Input
                id="li"
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="pf">Portfolio URL (optional)</Label>
              <Input
                id="pf"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://"
                className="min-h-11"
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold leading-tight tracking-tight">CV (required)</h3>
            <p className="text-sm text-muted-foreground">
              PDF or Word, max 10MB.
            </p>
          </CardHeader>
          <CardBody>
            <FileUpload
              id="cv"
              label="Upload CV"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={cvUploading}
              progress={cvUploading ? 50 : null}
              value={cvFile}
              onFileChange={(f) => {
                setCvFile(f);
                if (f) void uploadCv(f);
              }}
            />
            {cvUrl ? (
              <p className="mt-2 text-xs text-emerald-700">File attached</p>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold leading-tight tracking-tight">Cover letter (optional)</h3>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="flex gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="cover"
                  checked={coverMode === "text"}
                  onChange={() => setCoverMode("text")}
                  className="size-4 shrink-0 accent-[#2E7D32]"
                />
                Text
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="cover"
                  checked={coverMode === "file"}
                  onChange={() => setCoverMode("file")}
                  className="size-4 shrink-0 accent-[#2E7D32]"
                />
                File upload
              </label>
            </div>
            {coverMode === "text" ? (
              <Textarea
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                rows={6}
                placeholder="Introduce yourself…"
              />
            ) : (
              <FileUpload
                id="cover"
                label="Upload cover letter"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                disabled={coverUploading}
                progress={coverUploading ? 50 : null}
                value={coverFile}
                onFileChange={(f) => {
                  setCoverFile(f);
                  if (f) void uploadCover(f);
                }}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label>How did you hear about us?</Label>
              <Select
                value={source}
                onValueChange={(v) => setSource(v as CandidateSource)}
              >
                <SelectTrigger className="min-h-11">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox
                checked={rightToWork}
                onCheckedChange={(c) => setRightToWork(c === true)}
                className="mt-0.5"
              />
              <span>
                I confirm I have the legal right to work in this location
                (required).
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox
                checked={gdpr}
                onCheckedChange={(c) => setGdpr(c === true)}
                className="mt-0.5"
              />
              <span>
                I agree to the processing of my data for recruitment purposes
                (required).
              </span>
            </label>
          </CardBody>
        </Card>

        <Button
          type="submit"
          className="min-h-11 w-full sm:w-auto"
          isDisabled={apply.isPending || cvUploading}
        >
          Submit application
        </Button>
      </form>
    </div>
  );
}
