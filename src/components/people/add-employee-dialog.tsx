"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";

const STEPS = [
  "Personal info",
  "Employment details",
  "Role & access",
  "Review & confirm",
] as const;

type AddEmployeeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AddEmployeeDialog({ open, onOpenChange }: AddEmployeeDialogProps) {
  const [step, setStep] = React.useState(0);
  const progress = ((step + 1) / STEPS.length) * 100;

  React.useEffect(() => {
    if (!open) {
      setStep(0);
    }
  }, [open]);

  function finish() {
    toast.success("Employee created (demo)");
    onOpenChange(false);
  }

  function next() {
    if (step < STEPS.length - 1) setStep((s) => s + 1);
    else finish();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,40rem)] max-w-2xl flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4 text-left">
          <DialogTitle>Add employee</DialogTitle>
          <DialogDescription>
            Multi-step flow: personal details, employment, access, then confirm. Draft save is a demo action.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[min(60vh,28rem)] px-6">
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  Step {step + 1} of {STEPS.length}
                </span>
                <span>{STEPS[step]}</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
            <Card>
              <CardHeader className="pb-3">
                <h3 className="text-base font-semibold leading-tight tracking-tight">{STEPS[step]}</h3>
              </CardHeader>
              <CardBody className="space-y-4">
                {step === 0 && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="ae-name">Full name</Label>
                      <Input id="ae-name" placeholder="Jordan Lee" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ae-email">Personal email</Label>
                      <Input id="ae-email" type="email" placeholder="jordan@email.com" />
                    </div>
                  </>
                )}
                {step === 1 && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="ae-title">Job title</Label>
                      <Input id="ae-title" placeholder="Engineer" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ae-dept">Department</Label>
                      <Input id="ae-dept" placeholder="Engineering" />
                    </div>
                  </>
                )}
                {step === 2 && (
                  <>
                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Send invitation email</p>
                        <p className="text-xs text-muted-foreground">On create</p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Auto-generate password</p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                  </>
                )}
                {step === 3 && (
                  <p className="text-sm text-muted-foreground">
                    Summary of entered data. Submit creates the profile and optional invite; onboarding handoff follows your workspace rules.
                  </p>
                )}
                <Separator />
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                  <Button
                    variant="outline"
                    type="button"
                    isDisabled={step === 0}
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                  >
                    Back
                  </Button>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => toast.message("Draft saved (demo)")}
                    >
                      Save draft
                    </Button>
                    <Button type="button" onClick={next}>
                      {step === STEPS.length - 1 ? "Submit" : "Continue"}
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
