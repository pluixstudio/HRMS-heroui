"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,oklch(0.55_0.12_260/0.15),transparent)]" />
      <header className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            HR
          </div>
          <span className="font-semibold">HRMS Core</span>
        </div>
        <Button variant="outline" asChild>
          <Link href="/login">Log in</Link>
        </Button>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 -mt-16 flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-12 text-center outline-none sm:px-10"
      >
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={reduceMotion ? false : { opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl space-y-6"
        >
          <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            HR Management Platform
          </span>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            One place for employees, time, docs, and hiring
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            Centralize records, leave, document generation, ATS, onboarding
            workflows, and performance reviews — built for teams moving off
            spreadsheets.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
            <Button size="lg" className="gap-2" asChild>
              <Link href="/signup">
                <span>Create account</span>
                <ArrowRight size={16} aria-hidden />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              type="button"
              onClick={() => router.push("/login")}
            >
              Sign in
            </Button>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
