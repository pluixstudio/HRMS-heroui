"use client";

import * as React from "react";
import { format } from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import {
  Download,
  FileSignature,
  FileText,
  FolderOpen,
  Upload,
} from "lucide-react";
import { SignatureStatus } from "@prisma/client";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";

type DocRow = inferRouterOutputs<AppRouter>["employee"]["documents"][number];
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

const TAB_DEFS = [
  { id: "all", label: "All" },
  { id: "contracts", label: "Contracts" },
  { id: "id_visas", label: "ID & Visas" },
  { id: "policies", label: "Policies" },
  { id: "payroll", label: "Payroll" },
  { id: "other", label: "Other" },
] as const;

type DocTab = (typeof TAB_DEFS)[number]["id"];

const UPLOAD_CATEGORIES = [
  "Contracts",
  "ID & Visas",
  "Policies",
  "Payroll",
  "Other",
] as const;

function tabForCategory(category: string): Exclude<DocTab, "all"> {
  const c = category.trim().toLowerCase();
  if (c === "contracts" || c.includes("contract")) return "contracts";
  if (
    c.includes("visa") ||
    c.includes("passport") ||
    c === "id & visas" ||
    c.startsWith("id ")
  ) {
    return "id_visas";
  }
  if (c.includes("polic")) return "policies";
  if (c.includes("payroll")) return "payroll";
  return "other";
}

function rowsForTab(docs: DocRow[], tab: DocTab) {
  if (tab === "all") return docs;
  return docs.filter((d) => tabForCategory(d.category) === tab);
}

function statusBadge(s: SignatureStatus) {
  switch (s) {
    case "SIGNED":
      return <Badge className="bg-emerald-100 text-emerald-900">Signed</Badge>;
    case "PENDING":
      return <Badge variant="secondary">Awaiting signature</Badge>;
    case "NONE":
      return <Badge variant="outline">No signature</Badge>;
    default:
      return <Badge variant="outline">{s}</Badge>;
  }
}

function DocumentList({
  rows,
  emptyTitle,
  emptyDescription,
  onUpload,
}: {
  rows: DocRow[];
  emptyTitle: string;
  emptyDescription: string;
  onUpload: () => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/40 py-12 text-center">
        <FolderOpen className="h-10 w-10 text-gray-300" aria-hidden />
        <h3 className="mt-4 text-base font-medium text-gray-900">
          {emptyTitle}
        </h3>
        <p className="mt-2 max-w-sm text-sm text-gray-500">
          {emptyDescription}
        </p>
        <button
          type="button"
          className="mt-3 h-9 rounded-lg border border-gray-200 px-4 text-sm hover:bg-gray-50"
          onClick={onUpload}
        >
          Upload document
        </button>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {rows.map((d) => (
        <li
          key={d.id}
          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted">
              <FileText
                className="h-5 w-5 text-muted-foreground"
                aria-hidden
              />
            </div>
            <div className="min-w-0">
              <p className="font-medium leading-tight">{d.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Added {format(d.createdAt, "d MMM yyyy")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="outline" className="text-xs">
                  {d.category}
                </Badge>
                {statusBadge(d.signatureStatus)}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" size="sm" className="min-h-11" asChild>
              <a href={d.fileUrl} target="_blank" rel="noreferrer">
                <Download className="mr-1 h-4 w-4" />
                Download
              </a>
            </Button>
            {d.signatureStatus === "PENDING" ? (
              <Button
                size="sm"
                className="min-h-11 bg-amber-500 text-white hover:bg-amber-600"
                asChild
              >
                <a href={d.fileUrl} target="_blank" rel="noreferrer">
                  <FileSignature className="mr-1 h-4 w-4" />
                  Sign
                </a>
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EmployeeDocumentsClient() {
  const utils = trpc.useUtils();
  const { data: docs, isLoading } = trpc.employee.documents.useQuery();

  const [tab, setTab] = React.useState<DocTab>("all");
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [uploadName, setUploadName] = React.useState("");
  const [uploadUrl, setUploadUrl] = React.useState("");
  const [uploadCategory, setUploadCategory] = React.useState<string>("Other");

  const upload = trpc.employee.uploadDocument.useMutation({
    onSuccess: () => {
      toast.success("Document added");
      setUploadName("");
      setUploadUrl("");
      setUploadOpen(false);
      void utils.employee.documents.invalidate();
      void utils.documents.listMyDocuments.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Upload failed"),
  });

  function submitUpload() {
    const name = uploadName.trim();
    const url = uploadUrl.trim();
    if (!name || !url) {
      toast.error("Name and file URL are required");
      return;
    }
    upload.mutate({
      name,
      category: uploadCategory.trim() || "Other",
      fileUrl: url,
    });
  }

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  const list = docs ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6">
      <PageHeader
        title="My documents"
        description="Your contracts, policies, and uploaded files."
        actions={
          <Button
            type="button"
            variant="primary"
            className="inline-flex h-9 shrink-0 flex-row items-center px-4 text-sm"
            onClick={() => setUploadOpen(true)}
          >
            <Upload size={16} className="mr-1.5 shrink-0" aria-hidden />
            Upload
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as DocTab)}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap gap-0 rounded-none border-0 border-b border-gray-200 bg-transparent p-0">
          {TAB_DEFS.map((t) => (
            <TabsTrigger
              key={t.id}
              value={t.id}
              className="-mb-px rounded-none border-b-2 border-transparent px-4 py-2 text-sm text-gray-500 shadow-none ring-offset-0 transition-none data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-blue-600 data-[state=active]:shadow-none hover:text-gray-700"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {TAB_DEFS.map((t) => {
          const rows = rowsForTab(list, t.id);
          const emptyTitle =
            t.id === "all"
              ? "No documents yet"
              : `No ${t.label.toLowerCase()} documents`;
          const emptyDescription =
            t.id === "all"
              ? "Upload a file reference or wait for HR to share items."
              : "Nothing in this category yet.";

          return (
            <TabsContent key={t.id} value={t.id} className="mt-4">
              <DocumentList
                rows={rows}
                emptyTitle={emptyTitle}
                emptyDescription={emptyDescription}
                onUpload={() => setUploadOpen(true)}
              />
            </TabsContent>
          );
        })}
      </Tabs>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload document</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Paste a link to a file you already stored (e.g. company file share).
          </p>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="up-name">Name</Label>
              <Input
                id="up-name"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="e.g. Tax form 2025"
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPLOAD_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="up-url">File URL</Label>
              <Input
                id="up-url"
                value={uploadUrl}
                onChange={(e) => setUploadUrl(e.target.value)}
                placeholder="https://…"
                className="min-h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={upload.isPending}
              onClick={() => submitUpload()}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
