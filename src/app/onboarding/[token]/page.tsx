"use client";

import { useParams } from "next/navigation";
import {Card, CardBody, CardDescription, CardHeader} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle } from "lucide-react";

const tasks = [
  "Complete personal information form",
  "Upload ID document",
  "Upload bank details form",
  "Review and sign employment contract",
  "Read and acknowledge company handbook",
  "Set up work email and 2FA",
  "Book intro 1:1 with manager",
];

export default function NewHireOnboardingTokenPage() {
  const params = useParams();
  const token = String(params.token ?? "");

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-muted/30 px-4 py-10 outline-none"
    >
      <div className="mx-auto max-w-lg space-y-6">
        <h1 className="sr-only">Pre-start onboarding</h1>
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold leading-none tracking-tight">Welcome</h3>
            <CardDescription>
              PRD §6.3 — /onboarding/:token · Pre-start new hire portal (authenticated checklist lives at /onboarding; workspace setup at /workspace-setup).
            </CardDescription>
          </CardHeader>
          <CardBody className="space-y-2 text-sm">
            <p className="font-medium">Welcome, Jordan! Your start date is 2026-04-14.</p>
            <p className="text-muted-foreground">Token reference: {token.slice(0, 12)}…</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold leading-tight tracking-tight">Your tasks</h3>
            <Progress value={42} className="mt-2 h-2" />
            <p className="text-xs text-muted-foreground">42% complete</p>
          </CardHeader>
          <CardBody className="space-y-3">
            {tasks.map((t, i) => (
              <div key={t} className="flex items-start gap-3 rounded-lg border p-3">
                {i < 2 ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 text-muted-foreground" aria-hidden />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium">{t}</p>
                  {i >= 2 && (
                    <Button size="sm" className="mt-2" variant="secondary">
                      Start
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
