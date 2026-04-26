"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Building2, UserCircle, Layers, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { setOnboarded } from "@/lib/onboarding-storage";

const STEPS = [
  { id: 1, title: "Company profile", icon: Building2 },
  { id: 2, title: "Your role", icon: UserCircle },
  { id: 3, title: "Modules", icon: Layers },
  { id: 4, title: "You’re set", icon: PartyPopper },
] as const;

export default function WorkspaceSetupPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = React.useState(0);
  const progress = ((step + 1) / STEPS.length) * 100;
  const StepIcon = STEPS[step].icon;

  function next() {
    if (step < STEPS.length - 1) setStep((s) => s + 1);
    else {
      setOnboarded();
      toast.success("Workspace ready", {
        description: "Explore the dashboard and toggle sample data anytime.",
      });
      router.push("/dashboard");
    }
  }

  function back() {
    if (step > 0) setStep((s) => s - 1);
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-muted/40 px-4 py-10 outline-none sm:px-6"
    >
      <div className="mx-auto max-w-lg">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            HR
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome — let&apos;s set things up
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            First-time workspace setup for your Fíric workspace (demo flow).
          </p>
        </div>

        <div className="mb-6 space-y-2">
          <div className="flex justify-between text-xs font-medium text-muted-foreground">
            <span>
              Step {step + 1} of {STEPS.length}
            </span>
            <span>{STEPS[step].title}</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <Card className="overflow-hidden border-border shadow-md">
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
              <StepIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold leading-tight tracking-tight">{STEPS[step].title}</h3>
            </div>
          </CardHeader>
          <Separator />
          <CardBody className="pt-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={reduceMotion ? false : { opacity: 0, x: 12 }}
                animate={reduceMotion ? false : { opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                {step === 0 && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="hq">Headquarters</Label>
                      <Input id="hq" placeholder="Dublin, Ireland" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="size">Company size</Label>
                      <Input id="size" placeholder="e.g. 25–100 employees" />
                    </div>
                  </>
                )}
                {step === 1 && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="dept">Department</Label>
                      <Input id="dept" placeholder="People & Culture" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="title">Your title</Label>
                      <Input id="title" placeholder="HR Administrator" />
                    </div>
                  </>
                )}
                {step === 2 && (
                  <ul className="space-y-3 text-sm text-muted-foreground">
                    <li className="rounded-lg border border-border bg-muted/50 px-3 py-2">
                      Employee records & document vault
                    </li>
                    <li className="rounded-lg border border-border bg-muted/50 px-3 py-2">
                      Time, leave & team calendar
                    </li>
                    <li className="rounded-lg border border-border bg-muted/50 px-3 py-2">
                      Recruitment pipeline & onboarding tasks
                    </li>
                    <li className="rounded-lg border border-border bg-muted/50 px-3 py-2">
                      Performance cycles & probation reviews
                    </li>
                    <p className="pt-1 text-xs">
                      In a full build, admins would toggle modules and
                      permissions here.
                    </p>
                  </ul>
                )}
                {step === 3 && (
                  <p className="text-sm text-muted-foreground">
                    You&apos;re ready to invite teammates, publish jobs, and
                    record your first employees. Use the dashboard switcher to
                    preview an empty workspace versus one with sample HR data.
                  </p>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={back}
                isDisabled={step === 0}
              >
                Back
              </Button>
              <Button type="button" onClick={next}>
                {step === STEPS.length - 1 ? "Go to dashboard" : "Continue"}
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
