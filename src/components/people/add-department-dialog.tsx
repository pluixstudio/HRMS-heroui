"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

type AddDepartmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AddDepartmentDialog({ open, onOpenChange }: AddDepartmentDialogProps) {
  const [name, setName] = React.useState("");
  const [head, setHead] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (!open) {
      setName("");
      setHead(undefined);
    }
  }, [open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Enter a department name");
      return;
    }
    toast.success("Department created (demo)");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Create department</DialogTitle>
            <DialogDescription>
              Add a department and optional head. Links to employee lists update after save.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="dept-name">Department name</Label>
              <Input
                id="dept-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Product Design"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dept-head">Department head (optional)</Label>
              <Select value={head} onValueChange={setHead}>
                <SelectTrigger id="dept-head">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="demo">Demo Lead</SelectItem>
                  <SelectItem value="other">Another manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create department</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
