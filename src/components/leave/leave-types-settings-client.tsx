"use client";

import * as React from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { useLeaveTypes, useLeaveTypeRequestCount } from "@/hooks/useLeaveTypes";
import { trpc } from "@/lib/trpc/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "sonner";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SearchInput } from "@/components/layout/search-input";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";

const COLOR_PRESETS = [
  "#3B82F6",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#64748B",
] as const;

const typeSchema = z.object({
  name: z.string().min(1),
  annualAllowance: z.coerce.number().nonnegative(),
  carryoverLimit: z.coerce.number().nonnegative(),
  requiresApproval: z.boolean(),
  requiresCert: z.boolean(),
  paid: z.boolean(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  visibleToEmployee: z.boolean(),
});

type TypeForm = z.infer<typeof typeSchema>;

const defaults: TypeForm = {
  name: "",
  annualAllowance: 25,
  carryoverLimit: 0,
  requiresApproval: true,
  requiresCert: false,
  paid: true,
  colorHex: "#3B82F6",
  visibleToEmployee: true,
};

export function LeaveTypesSettingsClient() {
  const { data: types, isLoading } = useLeaveTypes();
  const utils = trpc.useUtils();
  const [toolbarSearch, setToolbarSearch] = React.useState("");
  const debouncedToolbarSearch = useDebounce(toolbarSearch, 300);

  const filteredTypes = React.useMemo(() => {
    if (!types?.length) return types ?? [];
    const q = debouncedToolbarSearch.trim().toLowerCase();
    if (!q) return types;
    return types.filter((t) => t.name.toLowerCase().includes(q));
  }, [types, debouncedToolbarSearch]);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const { data: deleteUsageCount } = useLeaveTypeRequestCount(
    deleteId ?? undefined
  );

  const form = useForm<TypeForm>({
    resolver: zodResolver(typeSchema) as Resolver<TypeForm>,
    defaultValues: defaults,
  });

  const createMut = trpc.leave.createLeaveType.useMutation({
    onSuccess: () => {
      toast.success("Leave type created");
      setDialogOpen(false);
      form.reset(defaults);
      void utils.leave.listLeaveTypesAdmin.invalidate();
      void utils.leave.listLeaveTypesEmployee.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const updateMut = trpc.leave.updateLeaveType.useMutation({
    onSuccess: () => {
      toast.success("Leave type updated");
      setDialogOpen(false);
      setEditingId(null);
      form.reset(defaults);
      void utils.leave.listLeaveTypesAdmin.invalidate();
      void utils.leave.listLeaveTypesEmployee.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const deleteMut = trpc.leave.deleteLeaveType.useMutation({
    onSuccess: () => {
      toast.success("Leave type deleted");
      setDeleteId(null);
      void utils.leave.listLeaveTypesAdmin.invalidate();
      void utils.leave.listLeaveTypesEmployee.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  function openCreate() {
    setEditingId(null);
    form.reset(defaults);
    setDialogOpen(true);
  }

  function openEdit(row: NonNullable<typeof types>[number]) {
    setEditingId(row.id);
    form.reset({
      name: row.name,
      annualAllowance: Number(row.annualAllowance),
      carryoverLimit: Number(row.carryoverLimit),
      requiresApproval: row.requiresApproval,
      requiresCert: row.requiresCert,
      paid: row.paid,
      colorHex: row.colorHex,
      visibleToEmployee: row.visibleToEmployee,
    });
    setDialogOpen(true);
  }

  function onSubmit(values: TypeForm) {
    if (editingId) {
      updateMut.mutate({ id: editingId, ...values });
    } else {
      createMut.mutate(values);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave types"
        description="Configure allowances, approval rules, and calendar colors."
        actions={
          <Button type="button" className="h-9 px-4 text-sm" onClick={openCreate}>
            <Plus className="mr-2 size-4" aria-hidden />
            Add leave type
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          className="w-full max-w-sm shrink-0"
          placeholder="Search leave types…"
          value={toolbarSearch}
          onChange={(e) => setToolbarSearch(e.target.value)}
          aria-label="Search leave types"
        />
      </div>

      <div className="relative overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Name
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Allowance
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Carryover
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Flags
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Color
              </TableHead>
              <TableHead className="w-[100px] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filteredTypes?.length ? (
              filteredTypes.map((t) => (
                <TableRow key={t.id} className="hover:bg-[#DBEAFE]/50">
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="tabular-nums text-sm">
                    {Number(t.annualAllowance)} days
                  </TableCell>
                  <TableCell className="tabular-nums text-sm">
                    {Number(t.carryoverLimit) === 0
                      ? "No carryover"
                      : `${Number(t.carryoverLimit)} days`}
                  </TableCell>
                  <TableCell className="max-w-[220px]">
                    <div className="flex flex-wrap items-center gap-1">
                      {t.requiresApproval ? (
                        <Badge
                          variant="outline"
                          className="h-5 px-1.5 text-[10px] font-medium"
                        >
                          Approval
                        </Badge>
                      ) : null}
                      {t.requiresCert ? (
                        <Badge
                          variant="outline"
                          className="h-5 px-1.5 text-[10px] font-medium"
                        >
                          Cert
                        </Badge>
                      ) : null}
                      <Badge
                        variant="outline"
                        className="h-5 px-1.5 text-[10px] font-medium"
                      >
                        {t.paid ? "Paid" : "Unpaid"}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="h-5 px-1.5 text-[10px] font-medium"
                      >
                        {t.visibleToEmployee ? "Visible" : "Hidden"}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span
                        className="size-6 rounded-md border border-border"
                        style={{ backgroundColor: t.colorHex }}
                        title={t.colorHex}
                      />
                      <span className="font-mono text-xs text-gray-500">
                        {t.colorHex}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 hover:text-blue-600"
                            aria-label="Edit"
                            onClick={() => openEdit(t)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Edit</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-red-600"
                            aria-label="Delete"
                            onClick={() => setDeleteId(t.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Delete</TooltipContent>
                      </Tooltip>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : types?.length ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  No leave types match your search.
                </TableCell>
              </TableRow>
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-40 p-0">
                  <EmptyState
                    title="No leave types"
                    description="Create your first leave type to get started."
                    actionLabel="Add leave type"
                    onAction={openCreate}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit leave type" : "Create leave type"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="annualAllowance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Annual allowance (days)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.5" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="carryoverLimit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Carryover limit</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.5" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="colorHex"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Calendar color</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_PRESETS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={cn(
                            "size-9 rounded-md border-2 shadow-sm transition-transform hover:scale-105",
                            field.value.toUpperCase() === c.toUpperCase()
                              ? "border-foreground ring-2 ring-offset-2"
                              : "border-transparent"
                          )}
                          style={{ backgroundColor: c }}
                          aria-label={`Color ${c}`}
                          onClick={() => field.onChange(c)}
                        />
                      ))}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <input
                        type="color"
                        className="h-10 w-14 cursor-pointer rounded border border-border bg-transparent p-1"
                        aria-label="Custom color"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                      <FormControl>
                        <Input
                          className="font-mono text-sm"
                          name={field.name}
                          ref={field.ref}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          placeholder="#3B82F6"
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiresApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">Requires approval</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiresCert"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">
                      May require medical certificate
                    </FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paid"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">Paid leave</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="visibleToEmployee"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">
                      Visible to employees
                    </FormLabel>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMut.isPending || updateMut.isPending}
                >
                  {editingId ? "Save" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete leave type?"
        description={
          (deleteUsageCount ?? 0) > 0
            ? `This type has ${deleteUsageCount} leave request(s). Remove or reassign them before deleting.`
            : "This cannot be undone. The type will be removed from configuration."
        }
        confirmLabel="Delete"
        danger
        loading={deleteMut.isPending}
        onConfirm={async () => {
          if (!deleteId) return;
          if ((deleteUsageCount ?? 0) > 0) {
            throw new Error(
              "This type still has leave requests. Remove or reassign them first."
            );
          }
          await deleteMut.mutateAsync({ id: deleteId });
        }}
      />
    </div>
  );
}
