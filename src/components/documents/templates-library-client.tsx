"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { formatDistanceToNow } from "date-fns";
import {
  Copy,
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  DocumentFileFormat,
  DocumentTemplateCategory,
} from "@prisma/client";
import {
  useCreateTemplate,
  useDeleteTemplate,
  useDuplicateTemplate,
  useTemplatesList,
  useUpdateTemplate,
} from "@/hooks/useTemplates";
import {
  extractPlaceholderKeys,
  mergePlaceholderLists,
} from "@/lib/document-placeholders";
import { docCategoryLabel, docFormatLabel } from "@/lib/document-ui";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FileUploadButton } from "@/components/ui/file-upload";
import { Progress } from "@/components/ui/progress";
import { useDebounce } from "@/hooks/use-debounce";
import { toast } from "sonner";

const CATEGORIES: DocumentTemplateCategory[] = [
  "CONTRACT",
  "NDA",
  "OFFER_LETTER",
  "POLICY",
  "CUSTOM",
];
const FORMATS: DocumentFileFormat[] = ["DOCX", "PDF"];

type TemplateRow = NonNullable<
  ReturnType<typeof useTemplatesList>["data"]
>[number];

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function exportTemplatesCsv(rows: TemplateRow[]) {
  const headers = ["Name", "Category", "Format", "Updated"];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        csvEscape(r.name),
        csvEscape(docCategoryLabel(r.category)),
        csvEscape(docFormatLabel(r.format)),
        csvEscape(
          formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })
        ),
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "templates.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function tryReadText(file: File): Promise<string> {
  const n = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  // Never decode binary formats as UTF-8 text — can yield NULs and break PostgreSQL text columns.
  if (type === "application/pdf" || n.endsWith(".pdf")) return "";
  if (
    type === "application/msword" ||
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    n.endsWith(".doc") ||
    n.endsWith(".docx")
  ) {
    return "";
  }
  if (
    file.type.startsWith("text/") ||
    n.endsWith(".html") ||
    n.endsWith(".htm") ||
    n.endsWith(".txt") ||
    n.endsWith(".md")
  ) {
    return file.text();
  }
  try {
    return await file.text();
  } catch {
    return "";
  }
}

function FormatIcon({ format }: { format: DocumentFileFormat }) {
  const isPdf = format === "PDF";
  return (
    <div
      className="flex size-10 items-center justify-center rounded-lg text-white"
      style={{ backgroundColor: isPdf ? "#DC2626" : "#388E3C" }}
      aria-hidden
    >
      <span className="text-[10px] font-semibold tracking-wide">
        {isPdf ? "PDF" : "DOC"}
      </span>
    </div>
  );
}

export function TemplatesLibraryClient() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const utils = trpc.useUtils();

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [formatFilter, setFormatFilter] = React.useState<string>("all");

  const { data: templates = [], isLoading } = useTemplatesList({
    search: debouncedSearch.trim() || undefined,
    category:
      categoryFilter === "all"
        ? undefined
        : (categoryFilter as DocumentTemplateCategory),
  });

  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [editRow, setEditRow] = React.useState<TemplateRow | null>(null);
  const [previewRow, setPreviewRow] = React.useState<TemplateRow | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const createMut = useCreateTemplate();
  const updateMut = useUpdateTemplate();
  const deleteMut = useDeleteTemplate();
  const dupMut = useDuplicateTemplate();

  const filtersActive =
    debouncedSearch.trim() !== "" ||
    categoryFilter !== "all" ||
    formatFilter !== "all";

  const filteredTemplates = React.useMemo(() => {
    if (formatFilter === "all") return templates;
    return templates.filter((t) => t.format === formatFilter);
  }, [templates, formatFilter]);

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title="Template library"
        description="Upload and manage document templates."
        actions={
          isAdmin ? (
            <Button
              type="button"
              variant="primary"
              className="h-9 whitespace-nowrap px-4 text-sm"
              onClick={() => setUploadOpen(true)}
            >
              <Plus className="mr-2 size-4" aria-hidden />
              Upload template
            </Button>
          ) : undefined
        }
      />

      {!isAdmin ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Only administrators can manage templates.
        </p>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <PageToolbar
          actions={
            <Button
              type="button"
              variant="outline"
              className="h-9 whitespace-nowrap px-4 text-sm"
              onClick={() => exportTemplatesCsv(filteredTemplates)}
              isDisabled={!filteredTemplates.length}
            >
              <Download className="mr-2 size-4 shrink-0" aria-hidden />
              Export CSV
            </Button>
          }
        >
          <SearchInput
            placeholder="Search templates…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search templates"
          />
          <FilterDropdown
            value={categoryFilter}
            onValueChange={setCategoryFilter}
            placeholder="Category"
            aria-label="Category filter"
          >
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {docCategoryLabel(c)}
              </SelectItem>
            ))}
          </FilterDropdown>
          <FilterDropdown
            value={formatFilter}
            onValueChange={setFormatFilter}
            placeholder="Format"
            aria-label="Format filter"
          >
            <SelectItem value="all">All formats</SelectItem>
            {FORMATS.map((f) => (
              <SelectItem key={f} value={f}>
                {docFormatLabel(f)}
              </SelectItem>
            ))}
          </FilterDropdown>
        </PageToolbar>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-52 animate-pulse rounded-xl bg-[#F8FAFC]"
            />
          ))}
        </div>
      ) : filteredTemplates.length === 0 && !filtersActive ? (
        <EmptyState
          icon={FileText}
          title="No templates yet"
          description="Upload your first DOCX or PDF template. We detect {{placeholders}} from the file name and body."
          action={
            isAdmin ? (
              <Button
                type="button"
                variant="primary"
                className="h-9 px-6 text-sm"
                onClick={() => setUploadOpen(true)}
              >
                Upload your first template
              </Button>
            ) : undefined
          }
        />
      ) : filteredTemplates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E2E8F0] py-12 text-center text-sm text-[#6B7280]">
          No templates match your filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((t) => (
            <div
              key={t.id}
              className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <FormatIcon format={t.format} />
                  <div className="min-w-0">
                    <h2 className="truncate font-medium text-[#111827]">
                      {t.name}
                    </h2>
                    <p className="text-xs text-[#6B7280]">
                      Updated{" "}
                      {formatDistanceToNow(t.updatedAt, { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      isIconOnly
                      className="h-8 w-8 shrink-0"
                      aria-label="More actions"
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={!isAdmin}
                      onClick={() => setEditRow(t)}
                    >
                      <Pencil className="mr-2 size-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setPreviewRow(t)}>
                      <Eye className="mr-2 size-4" />
                      Preview
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!isAdmin}
                      onClick={() =>
                        dupMut.mutate(
                          { id: t.id },
                          {
                            onSuccess: () => {
                              toast.success("Template duplicated");
                              void utils.documents.listTemplates.invalidate();
                            },
                            onError: (e) =>
                              toast.error(e.message ?? "Duplicate failed"),
                          }
                        )
                      }
                    >
                      <Copy className="mr-2 size-4" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      disabled={!isAdmin}
                      onClick={() => setDeleteId(t.id)}
                    >
                      <Trash2 className="mr-2 size-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="outline" className="font-normal">
                  {docCategoryLabel(t.category)}
                </Badge>
                <Badge status="published" className="font-normal">
                  {docFormatLabel(t.format)}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-[#6B7280]">
                {t.placeholders.length} dynamic field
                {t.placeholders.length !== 1 ? "s" : ""}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  href={`/documents/generate?templateId=${t.id}`}
                  className={cn(
                    buttonVariants({ variant: "primary", size: "md" }),
                    "font-semibold flex h-9 w-full items-center justify-center gap-2"
                  )}
                >
                  <Wand2 className="size-4 shrink-0" aria-hidden />
                  Use template
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <TemplateFormDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        mode="create"
        onSubmit={async (payload) => {
          await createMut.mutateAsync(payload);
          toast.success("Template saved");
          void utils.documents.listTemplates.invalidate();
          setUploadOpen(false);
        }}
      />

      <TemplateFormDialog
        open={Boolean(editRow)}
        onOpenChange={(o) => !o && setEditRow(null)}
        mode="edit"
        initial={editRow ?? undefined}
        onSubmit={async (payload) => {
          if (!editRow) return;
          await updateMut.mutateAsync({
            id: editRow.id,
            ...payload,
          });
          toast.success("Template updated");
          void utils.documents.listTemplates.invalidate();
          setEditRow(null);
        }}
      />

      <Dialog open={Boolean(previewRow)} onOpenChange={() => setPreviewRow(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-hidden">
          <DialogHeader>
            <DialogTitle>{previewRow?.name}</DialogTitle>
            <DialogDescription>
              Preview uses stored text/HTML when available. Binary files open in
              the browser when possible.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
            {previewRow?.format === "PDF" && previewRow.fileUrl.startsWith("data:") ? (
              <iframe
                title="Preview"
                src={previewRow.fileUrl}
                className="h-[480px] w-full"
              />
            ) : previewRow?.sourceText ? (
              <pre className="whitespace-pre-wrap p-4 text-xs text-[#374151]">
                {previewRow.sourceText.slice(0, 120_000)}
              </pre>
            ) : (
              <p className="p-6 text-sm text-[#6B7280]">
                No text preview for this file type.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteId)} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete template?</DialogTitle>
            <DialogDescription>
              Existing generated documents keep their copies; new generations
              cannot use this template.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isDisabled={deleteMut.isPending}
              onClick={() => {
                if (!deleteId) return;
                deleteMut.mutate(
                  { id: deleteId },
                  {
                    onSuccess: () => {
                      toast.success("Template deleted");
                      setDeleteId(null);
                      void utils.documents.listTemplates.invalidate();
                    },
                    onError: (e) => toast.error(e.message ?? "Failed"),
                  }
                );
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type TemplatePayload = {
  name: string;
  category: DocumentTemplateCategory;
  format: DocumentFileFormat;
  fileUrl: string;
  placeholders: string[];
  sourceText: string | null;
};

function TemplateFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mode: "create" | "edit";
  initial?: TemplateRow;
  onSubmit: (p: TemplatePayload) => Promise<void>;
}) {
  const [name, setName] = React.useState("");
  const [category, setCategory] =
    React.useState<DocumentTemplateCategory>("CUSTOM");
  const [format, setFormat] = React.useState<DocumentFileFormat>("PDF");
  const [fileUrl, setFileUrl] = React.useState("");
  const [sourceText, setSourceText] = React.useState<string | null>(null);
  const [placeholders, setPlaceholders] = React.useState<string[]>([]);
  const [customKey, setCustomKey] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initial) {
      setName(initial.name);
      setCategory(initial.category);
      setFormat(initial.format);
      setFileUrl(initial.fileUrl);
      setSourceText(initial.sourceText ?? null);
      setPlaceholders(initial.placeholders);
      setUploadFile(null);
    } else if (mode === "create") {
      setName("");
      setCategory("CUSTOM");
      setFormat("PDF");
      setFileUrl("");
      setSourceText(null);
      setPlaceholders([]);
      setUploadFile(null);
      setCustomKey("");
    }
  }, [open, mode, initial]);

  async function processFile(file: File) {
    setUploadProgress(0);
    const tick = window.setInterval(() => {
      setUploadProgress((p) => (p == null ? 0 : Math.min((p ?? 0) + 12, 88)));
    }, 80);
    try {
      const url = await fileToDataUrl(file);
      setFileUrl(url);
      const text = await tryReadText(file);
      setSourceText(text || null);
      const fromName = extractPlaceholderKeys(file.name);
      const fromBody = extractPlaceholderKeys(text);
      const detected = mergePlaceholderLists(fromName, fromBody);
      setPlaceholders((prev) => mergePlaceholderLists(detected, prev));
      setUploadProgress(100);
    } finally {
      window.clearInterval(tick);
      setTimeout(() => setUploadProgress(null), 400);
    }
  }

  function removePlaceholder(key: string) {
    setPlaceholders((p) => p.filter((x) => x !== key));
  }

  function addCustomPlaceholder() {
    const k = customKey.trim().replace(/[{}]/g, "").replace(/\s+/g, "_");
    if (!k) {
      toast.error("Enter a placeholder key");
      return;
    }
    if (placeholders.includes(k)) {
      toast.error("Already added");
      return;
    }
    setPlaceholders((p) => [...p, k]);
    setCustomKey("");
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error("Template name is required");
      return;
    }
    if (mode === "create" && !fileUrl) {
      toast.error("Upload a file");
      return;
    }
    setPending(true);
    try {
      await onSubmit({
        name: name.trim(),
        category,
        format,
        fileUrl,
        placeholders,
        sourceText,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Upload template" : "Edit template"}
          </DialogTitle>
          <DialogDescription>
            We scan the file name and text for{" "}
            <code className="text-xs">{"{{variable}}"}</code> patterns. Add custom
            keys below.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="tmpl-name">Template name</Label>
            <Input
              id="tmpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={(v) =>
                  setCategory(v as DocumentTemplateCategory)
                }
              >
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {docCategoryLabel(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Format</Label>
              <Select
                value={format}
                onValueChange={(v) => setFormat(v as DocumentFileFormat)}
              >
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMATS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {mode === "create" ? (
            <div className="space-y-2">
              <Label htmlFor="tmpl-upload">File</Label>
              <div className="flex flex-wrap items-center gap-3">
                <FileUploadButton
                  id="tmpl-upload"
                  label="Upload template"
                  accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onFileChange={(f) => {
                    setUploadFile(f);
                    if (f) void processFile(f);
                  }}
                />
                {uploadFile ? (
                  <span className="text-xs text-[#6B7280]">{uploadFile.name}</span>
                ) : null}
              </div>
              {uploadProgress != null &&
              uploadProgress >= 0 &&
              uploadProgress < 100 ? (
                <Progress value={uploadProgress} className="h-2 max-w-md" />
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">
              File is unchanged unless you upload a new one from the edit flow
              (re-open upload in a future version). Current file is kept.
            </p>
          )}
          <div className="space-y-2">
            <Label>Placeholder editor</Label>
            <div className="flex min-h-[44px] flex-wrap gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
              {placeholders.length === 0 ? (
                <span className="text-xs text-[#6B7280]">
                  No placeholders — upload a file or add keys.
                </span>
              ) : (
                placeholders.map((k) => (
                  <Badge
                    key={k}
                    variant="secondary"
                    className="gap-1 pr-1 font-mono text-xs font-normal"
                  >
                    {`{{${k}}}`}
                    <button
                      type="button"
                      className="rounded p-0.5 hover:bg-black/10"
                      aria-label={`Remove ${k}`}
                      onClick={() => removePlaceholder(k)}
                    >
                      ×
                    </button>
                  </Badge>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="custom_key"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="h-9 font-mono text-sm"
                aria-label="Custom placeholder key"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomPlaceholder();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="h-9 shrink-0"
                onClick={addCustomPlaceholder}
              >
                Add
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" isDisabled={pending} onClick={() => void handleSave()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
