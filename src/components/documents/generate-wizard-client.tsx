"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import {
  AlertTriangle,
  Check,
  ChevronsUpDown,
  FileText,
  Search,
} from "lucide-react";
import type { DocumentTemplateCategory } from "@prisma/client";
import { applyPlaceholders } from "@/lib/document-placeholders";
import { companyDisplayName } from "@/lib/resolve-placeholders";
import { docCategoryLabel, docFormatLabel } from "@/lib/document-ui";
import {
  useGenerateDocument,
  useResolveForEmployee,
  useTemplatesList,
} from "@/hooks/useDocuments";
import { useDebounce } from "@/hooks/use-debounce";
import { useEmployees } from "@/hooks/useEmployees";
import { trpc } from "@/lib/trpc/react";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

const STEP_LABELS = [
  "Select template",
  "Select employee",
  "Review document",
  "Send document",
] as const;

type SigMode = "NONE" | "DOCUSIGN";

const CATEGORY_TABS: { id: string; label: string; value?: DocumentTemplateCategory }[] = [
  { id: "all", label: "All" },
  { id: "contracts", label: "Contracts", value: "CONTRACT" },
  { id: "offers", label: "Offer letters", value: "OFFER_LETTER" },
  { id: "ndas", label: "NDAs", value: "NDA" },
  { id: "policies", label: "Policies", value: "POLICY" },
  { id: "custom", label: "Custom", value: "CUSTOM" },
];

export function GenerateWizardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectTemplate = searchParams.get("templateId");
  const preselectEmployeeId = searchParams.get("employeeId");

  const [step, setStep] = React.useState(0);
  const [complete, setComplete] = React.useState(false);
  const confettiDone = React.useRef(false);

  const [templateSearch, setTemplateSearch] = React.useState("");
  const debouncedTplSearch = useDebounce(templateSearch, 300);
  const [categoryTab, setCategoryTab] = React.useState("all");
  const categoryFilter = CATEGORY_TABS.find((t) => t.id === categoryTab)?.value;

  const [selectedTemplateId, setSelectedTemplateId] = React.useState<
    string | null
  >(preselectTemplate);

  const [empOpen, setEmpOpen] = React.useState(false);
  const [empSearch, setEmpSearch] = React.useState("");
  const debouncedEmp = useDebounce(empSearch, 300);
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<
    string | null
  >(() =>
    preselectEmployeeId && /^[0-9a-f-]{36}$/i.test(preselectEmployeeId)
      ? preselectEmployeeId
      : null
  );
  const [selectedEmployeeLabel, setSelectedEmployeeLabel] = React.useState<
    string | null
  >(null);

  const [resolved, setResolved] = React.useState<Record<string, string>>({});
  const baselineRef = React.useRef<Record<string, string>>({});
  const syncKey = React.useRef<string>("");

  const [docName, setDocName] = React.useState("");
  const [sigMode, setSigMode] = React.useState<SigMode>("NONE");
  const [recipientEmail, setRecipientEmail] = React.useState("");
  const [customMessage, setCustomMessage] = React.useState("");
  const [ccAdmin, setCcAdmin] = React.useState(false);

  const utils = trpc.useUtils();
  const { data: templates = [], isLoading: tplLoading } = useTemplatesList({
    search: debouncedTplSearch.trim() || undefined,
    category: categoryFilter,
  });
  const { data: empData } = useEmployees({
    search: debouncedEmp.trim() || undefined,
    page: 1,
    pageSize: 40,
  });
  const employees = empData?.items ?? [];

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);
  const keys = selectedTemplate?.placeholders ?? [];

  const { data: autoResolved } = useResolveForEmployee(
    selectedEmployeeId ?? undefined,
    keys
  );

  React.useEffect(() => {
    const k = `${selectedTemplateId ?? ""}:${selectedEmployeeId ?? ""}`;
    if (autoResolved && syncKey.current !== k) {
      syncKey.current = k;
      setResolved({ ...autoResolved });
      baselineRef.current = { ...autoResolved };
    }
  }, [autoResolved, selectedTemplateId, selectedEmployeeId]);

  React.useEffect(() => {
    if (!selectedEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedEmployeeId);
    if (emp) {
      setSelectedEmployeeLabel(`${emp.firstName} ${emp.lastName}`);
    }
  }, [employees, selectedEmployeeId]);

  React.useEffect(() => {
    if (selectedTemplate && selectedEmployeeId) {
      const emp = employees.find((e) => e.id === selectedEmployeeId);
      if (emp) {
        setDocName(
          `${selectedTemplate.name} – ${emp.firstName} ${emp.lastName}`
        );
        setRecipientEmail(emp.email);
        setSelectedEmployeeLabel(
          `${emp.firstName} ${emp.lastName} · ${emp.email}`
        );
      }
    }
  }, [selectedTemplate, selectedEmployeeId, employees]);

  React.useEffect(() => {
    if (complete && !confettiDone.current && typeof window !== "undefined") {
      confettiDone.current = true;
      void import("canvas-confetti").then((mod) => {
        mod.default({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      });
    }
  }, [complete]);

  React.useEffect(() => {
    if (
      preselectTemplate &&
      templates.some((t) => t.id === preselectTemplate)
    ) {
      setSelectedTemplateId(preselectTemplate);
    }
  }, [preselectTemplate, templates]);

  const previewInnerHtml = React.useMemo(() => {
    if (!selectedTemplate) return "";
    const raw = selectedTemplate.sourceText ?? "";
    const merged = raw
      ? applyPlaceholders(raw, resolved)
      : `<p class="text-[#6B7280]">No template body — values will still be stored on the generated record.</p>`;
    return DOMPurify.sanitize(merged);
  }, [selectedTemplate, resolved]);

  const createGen = useGenerateDocument();

  async function send() {
    if (!selectedTemplateId || !selectedEmployeeId || !docName.trim()) {
      toast.error("Complete all steps");
      return;
    }
    try {
      await createGen.mutateAsync({
        templateId: selectedTemplateId,
        employeeId: selectedEmployeeId,
        name: docName.trim(),
        resolvedPlaceholders: resolved,
        signatureMode: sigMode,
        recipientEmail: recipientEmail.trim() || "hr@example.com",
        customMessage: customMessage.trim() || undefined,
        ccAdmin,
      });
      toast.success("Document sent");
      await utils.documents.listGeneratedDocuments.invalidate();
      setComplete(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }

  function resetWizard() {
    setComplete(false);
    confettiDone.current = false;
    setStep(0);
    setSelectedTemplateId(null);
    setSelectedEmployeeId(null);
    setSelectedEmployeeLabel(null);
    setResolved({});
    baselineRef.current = {};
    syncKey.current = "";
    setDocName("");
    setSigMode("NONE");
    setRecipientEmail("");
    setCustomMessage("");
    setCcAdmin(false);
  }

  if (complete) {
    return (
      <div className="w-full min-w-0 space-y-6 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#D1FAE5] text-[#065F46]">
          <Check className="size-8" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Document sent
        </h1>
        <p className="text-sm text-[#6B7280]">
          The document was generated and queued for delivery. Track status in
          the document log.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/documents/log"
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "font-semibold inline-flex h-10 items-center justify-center px-4"
            )}
          >
            Open document log
          </Link>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={resetWizard}
          >
            Generate another
          </Button>
        </div>
      </div>
    );
  }

  const nextDisabled = step === 0 && !selectedTemplateId;

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title="Generate document"
        description="Four-step wizard with preview and optional e-signature."
      />

      <nav aria-label="Wizard progress" className="w-full overflow-x-auto pb-2">
        <ol className="flex min-w-[min(100%,720px)] items-center">
          {STEP_LABELS.map((label, i) => {
            const isDone = i < step;
            const isCurrent = i === step;
            const isFuture = i > step;
            return (
              <li key={label} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-2">
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all duration-200",
                      isDone &&
                        "border-green-600 bg-green-600 text-white",
                      isCurrent &&
                        "border-green-600 bg-green-600 text-white",
                      isFuture &&
                        "border-gray-300 bg-white text-gray-400"
                    )}
                  >
                    {isDone ? (
                      <Check className="size-4 stroke-[2.5]" aria-hidden />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      "max-w-[6rem] text-center text-xs sm:max-w-[7rem]",
                      isCurrent
                        ? "font-semibold text-gray-900"
                        : "text-gray-500"
                    )}
                  >
                    {label}
                  </span>
                </div>
                {i < STEP_LABELS.length - 1 ? (
                  <div
                    className={cn(
                      "mx-1 sm:mx-2 h-0.5 min-h-[2px] flex-1 rounded-full transition-colors duration-200",
                      i < step ? "bg-green-600" : "bg-gray-200"
                    )}
                    aria-hidden
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 0 && (
        <section className="space-y-4">
          <div className={cn("relative max-w-md", formControlIconSvg)}>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7280]" />
            <Input
              className="h-10 pl-9"
              placeholder="Search templates…"
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              aria-label="Search templates"
            />
          </div>
          <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
            {CATEGORY_TABS.map((t) => {
              const active = categoryTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategoryTab(t.id)}
                  className={cn(
                    "h-8 rounded-full border px-4 text-sm transition-colors",
                    active
                      ? "border-green-600 bg-green-600 text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          {tplLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-36 animate-pulse rounded-xl bg-[#F8FAFC]" />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FileText className="mb-3 h-10 w-10 text-gray-300" aria-hidden />
              <p className="text-sm text-gray-500">No templates found</p>
              <Link
                href="/documents/templates"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "font-semibold mt-3 inline-flex"
                )}
              >
                Upload a template first
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(t.id)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    selectedTemplateId === t.id
                      ? "border-[#2E7D32] bg-[#E8F5E9]/40 ring-2 ring-[#4CAF50]/40"
                      : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="size-5 text-[#2E7D32]" />
                    <span className="font-medium text-[#111827]">{t.name}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[10px] text-[#374151]">
                      {docCategoryLabel(t.category)}
                    </span>
                    <span className="rounded bg-[#E8F5E9] px-2 py-0.5 text-[10px] text-[#2E7D32]">
                      {docFormatLabel(t.format)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#6B7280]">
                    {t.placeholders.length} placeholders
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {step === 1 && (
        <section className="space-y-4">
          <Label>Employee</Label>
          <Popover modal={true} open={empOpen} onOpenChange={setEmpOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full max-w-md justify-between font-normal"
                aria-expanded={empOpen}
              >
                {selectedEmployeeId && selectedEmployeeLabel
                  ? selectedEmployeeLabel
                  : "Search and select employee…"}
                <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[var(--radix-popover-trigger-width)] max-w-md p-0"
              align="start"
              onOpenAutoFocus={(ev) => ev.preventDefault()}
            >
              <Command>
                <CommandInput
                  placeholder="Search name or email…"
                  value={empSearch}
                  onValueChange={setEmpSearch}
                />
                <CommandList>
                  <CommandEmpty>No employees found.</CommandEmpty>
                  <CommandGroup>
                    {employees.map((e) => (
                      <CommandItem
                        key={e.id}
                        value={`${e.firstName} ${e.lastName} ${e.email} ${e.id}`}
                        keywords={[e.id, e.email, e.firstName, e.lastName]}
                        data-disabled="false"
                        onSelect={() => {
                          setSelectedEmployeeId(e.id);
                          setSelectedEmployeeLabel(
                            `${e.firstName} ${e.lastName} · ${e.email}`
                          );
                          setEmpOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 size-4",
                            selectedEmployeeId === e.id
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        {e.firstName} {e.lastName}
                        <span className="ml-2 text-xs text-[#6B7280]">
                          {e.email}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {keys.length ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">
                Placeholder resolution
              </p>
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                {keys.map((k) => {
                  const val = resolved[k] ?? "";
                  const missing = !val.trim();
                  return (
                    <div
                      key={k}
                      className={cn(
                        "flex flex-col gap-1 rounded-lg border px-3 py-2 sm:flex-row sm:items-center sm:gap-3",
                        missing
                          ? "border-amber-200 bg-[#FFFBEB]"
                          : "border-transparent bg-[#F8FAFC]"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2 font-mono text-xs text-[#374151]">
                        {missing ? (
                          <AlertTriangle
                            className="size-4 shrink-0 text-amber-600"
                            aria-hidden
                          />
                        ) : null}
                        <span>{`{{${k}}}`}</span>
                      </div>
                      <Input
                        className="h-9 sm:max-w-md"
                        value={val}
                        onChange={(e) =>
                          setResolved((r) => ({ ...r, [k]: e.target.value }))
                        }
                        aria-label={`Value for ${k}`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {step === 2 && (
        <section className="grid gap-6 lg:grid-cols-[3fr_2fr] lg:items-start">
          <div className="min-w-0">
            <Label className="mb-2 block">Document preview</Label>
            <div className="h-[min(640px,72vh)] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm leading-relaxed shadow-inner">
              <div className="border-b-2 border-[#2E7D32] pb-4">
                <div className="text-lg font-semibold text-[#2E7D32]">
                  {companyDisplayName()}
                </div>
                <div className="mt-1 text-xs text-[#6B7280]">Official document</div>
              </div>
              <div
                className="prose-doc mt-6 max-w-none text-[#111827] [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                dangerouslySetInnerHTML={{ __html: previewInnerHtml }}
              />
            </div>
          </div>
          <div className="min-w-0">
            <Label className="mb-2 block">Editable fields</Label>
            <div className="max-h-[min(640px,72vh)] space-y-3 overflow-y-auto pr-1">
              {keys.map((k) => (
                <div key={k} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={`ph-${k}`} className="font-mono text-xs">
                      {`{{${k}}}`}
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-[#2E7D32]"
                      onClick={() =>
                        setResolved((r) => ({
                          ...r,
                          [k]: baselineRef.current[k] ?? "",
                        }))
                      }
                    >
                      Reset to employee data
                    </Button>
                  </div>
                  <Input
                    id={`ph-${k}`}
                    value={resolved[k] ?? ""}
                    onChange={(e) =>
                      setResolved((r) => ({ ...r, [k]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              <Label htmlFor="docname">Document title</Label>
              <Input
                id="docname"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
              />
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="mx-auto max-w-lg space-y-5">
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-[#111827]">
              Signature provider
            </legend>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E2E8F0] p-3 has-[:checked]:border-[#2E7D32] has-[:checked]:bg-[#E8F5E9]">
              <input
                type="radio"
                name="sig"
                className="size-4 accent-[#2E7D32]"
                checked={sigMode === "DOCUSIGN"}
                onChange={() => setSigMode("DOCUSIGN")}
              />
              <span className="text-sm text-[#111827]">DocuSign</span>
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E2E8F0] p-3 has-[:checked]:border-[#2E7D32] has-[:checked]:bg-[#E8F5E9]">
              <input
                type="radio"
                name="sig"
                className="size-4 accent-[#2E7D32]"
                checked={sigMode === "NONE"}
                onChange={() => setSigMode("NONE")}
              />
              <span className="text-sm text-[#111827]">No signature required</span>
            </label>
          </fieldset>
          <p className="text-xs text-[#6B7280]">
            DocuSign marks the envelope as pending; embedded signing can be wired
            to your account later.
          </p>
          <div className="space-y-2">
            <Label htmlFor="recip">Recipient email</Label>
            <Input
              id="recip"
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="cc"
              checked={ccAdmin}
              onCheckedChange={(c) => setCcAdmin(c === true)}
            />
            <Label htmlFor="cc" className="font-normal">
              CC HR admin
            </Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="msg">Custom email message (optional)</Label>
            <Textarea
              id="msg"
              rows={4}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Optional note to include with the send…"
            />
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">
            <p className="font-medium text-[#111827]">Summary</p>
            <ul className="mt-2 space-y-1 text-[#6B7280]">
              <li>
                Template:{" "}
                <span className="text-[#111827]">{selectedTemplate?.name}</span>
              </li>
              <li>
                Employee:{" "}
                <span className="text-[#111827]">{selectedEmployeeLabel}</span>
              </li>
              <li>
                Signature:{" "}
                <span className="text-[#111827]">
                  {sigMode === "DOCUSIGN" ? "DocuSign" : "None"}
                </span>
              </li>
            </ul>
          </div>
          <Button
            type="button"
            variant="primary"
            className="h-11 w-full"
            isPending={createGen.isPending}
            onClick={() => void send()}
          >
            Send document
          </Button>
        </section>
      )}

      <div className="flex justify-between border-t border-[#E2E8F0] pt-4">
        <Button
          type="button"
          variant="outline"
          isDisabled={step === 0}
          className="h-9 rounded-lg border-gray-200 px-4 text-sm text-gray-600 hover:bg-gray-50"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Back
        </Button>
        {step < STEP_LABELS.length - 1 ? (
          <Button
            type="button"
            variant="primary"
            isDisabled={nextDisabled}
            className={cn(
              "h-9 px-4 text-sm",
              nextDisabled &&
                "cursor-not-allowed bg-gray-100 text-gray-400 opacity-100 hover:bg-gray-100"
            )}
            onClick={() =>
              setStep((s) => Math.min(STEP_LABELS.length - 1, s + 1))
            }
          >
            Next
          </Button>
        ) : null}
      </div>
    </div>
  );
}
