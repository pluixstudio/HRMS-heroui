"use client";

import * as React from "react";
import { MoreHorizontal, Pencil, Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { useDepartments } from "@/hooks/useDepartments";
import { trpc } from "@/lib/trpc/react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

export function DepartmentsPageClient() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const { data: rows, isLoading } = useDepartments();
  const { data: employees } = trpc.employees.managersForSelect.useQuery();
  const utils = trpc.useUtils();
  const createMut = trpc.departments.create.useMutation({
    onSuccess: async () => {
      await utils.departments.list.invalidate();
    },
  });
  const updateMut = trpc.departments.update.useMutation({
    onSuccess: async () => {
      await utils.departments.list.invalidate();
    },
  });

  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [headId, setHeadId] = React.useState<string>("none");

  function openCreate() {
    setEditingId(null);
    setName("");
    setCode("");
    setHeadId("none");
    setOpen(true);
  }

  function openEdit(row: NonNullable<typeof rows>[0]) {
    setEditingId(row.id);
    setName(row.name);
    setCode(row.code ?? "");
    setHeadId(row.headEmployee?.id ?? "none");
    setOpen(true);
  }

  function save() {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    const head =
      headId === "none" ? null : headId;
    if (editingId) {
      updateMut.mutate(
        {
          id: editingId,
          name: name.trim(),
          code: code.trim() || null,
          headEmployeeId: head,
        },
        {
          onSuccess: () => {
            toast.success("Department updated");
            setOpen(false);
          },
          onError: (e) => toast.error(e.message ?? "Failed"),
        }
      );
    } else {
      createMut.mutate(
        {
          name: name.trim(),
          code: code.trim() || null,
          headEmployeeId: head,
        },
        {
          onSuccess: () => {
            toast.success("Department created");
            setOpen(false);
          },
          onError: (e) => toast.error(e.message ?? "Failed"),
        }
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Organize teams and assign department heads."
        actions={
          isAdmin ? (
            <Button
              type="button"
              variant="primary"
              className="h-9 px-4 text-sm"
              onClick={openCreate}
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden />
              Create department
            </Button>
          ) : undefined
        }
      />

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Head of department</TableHead>
              <TableHead className="text-right">Employees</TableHead>
              <TableHead className="w-[48px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-sm text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : (rows ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-sm text-muted-foreground">
                  No departments yet.
                </TableCell>
              </TableRow>
            ) : (
              (rows ?? []).map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.code ?? "—"}</TableCell>
                  <TableCell>
                    {r.headEmployee
                      ? `${r.headEmployee.firstName} ${r.headEmployee.lastName}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">{r.employeeCount}</TableCell>
                  <TableCell>
                    {isAdmin ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" isIconOnly aria-label="Actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(r)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit department" : "Create department"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="dname">Name</Label>
              <Input
                id="dname"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dcode">Code</Label>
              <Input
                id="dcode"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Head of department</Label>
              <Select value={headId} onValueChange={setHeadId}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {(employees ?? []).map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={save}
              isDisabled={createMut.isPending || updateMut.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
