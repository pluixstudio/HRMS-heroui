import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

function managerForbiddenPath(pathname: string): boolean {
  if (pathname.startsWith("/people/departments")) return true;
  if (pathname.startsWith("/documents")) return true;
  if (pathname.startsWith("/settings")) return true;
  if (pathname.startsWith("/search")) return true;
  if (pathname.startsWith("/recruitment")) {
    return !pathname.startsWith("/recruitment/pipeline");
  }
  return false;
}

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/trpc") ||
    pathname.startsWith("/api/email/send")
  ) {
    return NextResponse.next();
  }

  if (
    req.auth?.user &&
    (pathname === "/login" || pathname === "/signup")
  ) {
    const r = req.auth.user.role;
    const dest =
      r === "admin"
        ? "/dashboard"
        : r === "manager"
          ? "/manager/dashboard"
          : "/me/dashboard";
    return NextResponse.redirect(new URL(dest, req.nextUrl));
  }

  const isPublic =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/careers");

  if (isPublic) {
    return NextResponse.next();
  }

  if (!req.auth?.user) {
    const login = new URL("/login", req.nextUrl);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }

  const role = req.auth.user.role;

  if (role === "employee") {
    const allowed =
      pathname.startsWith("/me") || pathname.startsWith("/onboarding");
    if (!allowed) {
      return NextResponse.redirect(new URL("/me/dashboard", req.nextUrl));
    }
    return NextResponse.next();
  }

  if (role === "manager") {
    if (pathname.startsWith("/dashboard")) {
      return NextResponse.redirect(
        new URL("/manager/dashboard", req.nextUrl)
      );
    }
    if (managerForbiddenPath(pathname)) {
      return NextResponse.redirect(
        new URL("/manager/dashboard", req.nextUrl)
      );
    }
  }

  if (pathname.startsWith("/analytics") && role !== "admin") {
    const dest =
      role === "manager" ? "/manager/dashboard" : "/me/dashboard";
    return NextResponse.redirect(new URL(dest, req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
