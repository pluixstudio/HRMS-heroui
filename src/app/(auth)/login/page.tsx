import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="mx-auto h-12 w-12 animate-pulse rounded-xl bg-muted" />
          <div className="mt-6 h-8 w-2/3 animate-pulse rounded bg-muted" />
          <div className="mt-8 h-10 w-full animate-pulse rounded bg-muted" />
          <div className="mt-4 h-10 w-full animate-pulse rounded bg-muted" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
