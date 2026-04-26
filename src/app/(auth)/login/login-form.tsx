"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

const LOCK_MS = 15 * 60 * 1000;
const MAX_FAIL = 5;

function lockKey(email: string) {
  return `hrms-login-lock-${email.trim().toLowerCase()}`;
}

function failKey(email: string) {
  return `hrms-login-fail-${email.trim().toLowerCase()}`;
}

function readLockUntil(email: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = sessionStorage.getItem(lockKey(email));
    if (!raw) return 0;
    const t = parseInt(raw, 10);
    return Number.isFinite(t) ? t : 0;
  } catch {
    return 0;
  }
}

function setLockUntil(email: string, until: number) {
  try {
    sessionStorage.setItem(lockKey(email), String(until));
  } catch {
    /* ignore */
  }
}

function clearClientLock(email: string) {
  try {
    sessionStorage.removeItem(lockKey(email));
    sessionStorage.removeItem(failKey(email));
  } catch {
    /* ignore */
  }
}

function readFailCount(email: string): number {
  try {
    const raw = sessionStorage.getItem(failKey(email));
    if (!raw) return 0;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function setFailCount(email: string, n: number) {
  try {
    sessionStorage.setItem(failKey(email), String(n));
  } catch {
    /* ignore */
  }
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [lockUntil, setLockUntilState] = React.useState(0);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    setLockUntilState(readLockUntil(email));
  }, [email]);

  React.useEffect(() => {
    if (lockUntil <= Date.now()) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [lockUntil, tick]);

  const locked = lockUntil > Date.now();
  const remainingSec = locked
    ? Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000))
    : 0;
  const mm = Math.floor(remainingSec / 60);
  const ss = remainingSec % 60;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked || pending) return;

    setPending(true);
    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        remember: remember ? "true" : "false",
        redirect: false,
      });

      if (res?.error) {
        toast.error("Invalid email or password");
        const n = readFailCount(email) + 1;
        if (n >= MAX_FAIL) {
          const until = Date.now() + LOCK_MS;
          setLockUntil(email, until);
          setLockUntilState(until);
          setFailCount(email, 0);
        } else {
          setFailCount(email, n);
        }
        return;
      }

      if (!res?.ok) {
        toast.error("Invalid email or password");
        return;
      }

      clearClientLock(email);
      const session = await getSession();
      const role = session?.user?.role;

      if (
        callbackUrl &&
        callbackUrl.startsWith("/") &&
        !callbackUrl.startsWith("//")
      ) {
        router.push(callbackUrl);
        router.refresh();
        return;
      }

      if (role === "admin") {
        router.push("/dashboard");
      } else if (role === "manager") {
        router.push("/manager/dashboard");
      } else {
        router.push("/me/dashboard");
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <motion.div
      className="w-full max-w-sm"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="space-y-4 pb-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#2E7D32] text-lg font-bold text-white shadow-sm">
            HR
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
            <p className="text-sm text-muted-foreground">
              Sign in to your HR workspace.
            </p>
          </div>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-5">
            {locked ? (
              <p
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"
                role="status"
                aria-live="polite"
              >
                Too many attempts. Try again in {mm}:
                {ss.toString().padStart(2, "0")}.
              </p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={locked}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm text-green-600 hover:text-green-700"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={locked}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </div>
            </div>
            <div className="ml-0.5 flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={remember}
                onCheckedChange={(v) => setRemember(v === true)}
                disabled={locked}
              />
              <Label htmlFor="remember" className="text-sm font-normal">
                Remember me
              </Label>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-4">
            <Button
              type="submit"
              className="h-10 w-full rounded-lg bg-green-600 text-sm font-medium text-white hover:bg-green-700"
              isDisabled={pending || locked}
            >
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
            <p className="mt-4 text-center text-xs text-gray-400">
              Contact your HR admin to get access.
            </p>
          </div>
        </form>
      </div>
    </motion.div>
  );
}
