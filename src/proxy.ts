import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { auth } from "@/lib/auth";
import type { AppRole } from "@/types/next-auth";
import {
  PREVIEW_ROLE_COOKIE,
  PREVIEW_ROLE_HEADER,
  PREVIEW_SEED_EMAIL_BY_ROLE,
  ROLE_QUERY_PARAM,
  effectivePreviewRoleFromRequest,
  parsePreviewRole,
} from "@/lib/preview-role";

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

function previewCookieOptions(req: NextRequest) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 15 * 60,
    path: "/",
    secure: req.nextUrl.protocol === "https:",
  };
}

function isDevPreviewRoleEnv(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    Boolean(parsePreviewRole(process.env.PREVIEW_ROLE))
  );
}

function needsDevPreviewBootstrap(req: NextAuthRequest): boolean {
  if (!isDevPreviewRoleEnv()) return false;
  const role = parsePreviewRole(process.env.PREVIEW_ROLE)!;
  const expected = PREVIEW_SEED_EMAIL_BY_ROLE[role].toLowerCase();
  const email = req.auth?.user?.email?.toLowerCase();
  if (!email) return true;
  return email !== expected;
}

/** Forwards preview role to RSC / `auth()` via request header; sets HttpOnly cookie only for `?preview=` (legacy). */
function portalNext(req: NextRequest): NextResponse {
  const fromPreviewParam = parsePreviewRole(
    req.nextUrl.searchParams.get("preview")
  );
  const fromRoleParam = parsePreviewRole(
    req.nextUrl.searchParams.get(ROLE_QUERY_PARAM)
  );
  const urlRole = fromPreviewParam ?? fromRoleParam;
  const cookieRole = parsePreviewRole(req.cookies.get(PREVIEW_ROLE_COOKIE)?.value);
  const effective = urlRole ?? cookieRole;

  const requestHeaders = new Headers(req.headers);
  if (effective) {
    requestHeaders.set(PREVIEW_ROLE_HEADER, effective);
  } else {
    requestHeaders.delete(PREVIEW_ROLE_HEADER);
  }

  const res = NextResponse.next({ request: { headers: requestHeaders } });

  if (fromPreviewParam) {
    res.cookies.set(
      PREVIEW_ROLE_COOKIE,
      fromPreviewParam,
      previewCookieOptions(req)
    );
  } else if (fromRoleParam) {
    res.cookies.delete(PREVIEW_ROLE_COOKIE);
  }

  return res;
}

function copyPreviewToUrl(req: NextRequest, url: URL) {
  const p = parsePreviewRole(req.nextUrl.searchParams.get("preview"));
  const r = parsePreviewRole(req.nextUrl.searchParams.get(ROLE_QUERY_PARAM));
  if (p) url.searchParams.set("preview", p);
  if (r) url.searchParams.set(ROLE_QUERY_PARAM, r);
  if (!p && !r) {
    const c = parsePreviewRole(req.cookies.get(PREVIEW_ROLE_COOKIE)?.value);
    if (c) url.searchParams.set("preview", c);
  }
}

function portalRedirect(req: NextRequest, to: string | URL): NextResponse {
  const dest = typeof to === "string" ? new URL(to, req.nextUrl) : new URL(to);
  copyPreviewToUrl(req, dest);
  const res = NextResponse.redirect(dest);
  const fromPreviewParam = parsePreviewRole(
    req.nextUrl.searchParams.get("preview")
  );
  if (fromPreviewParam) {
    res.cookies.set(
      PREVIEW_ROLE_COOKIE,
      fromPreviewParam,
      previewCookieOptions(req)
    );
  }
  return res;
}

function accessRole(req: NextAuthRequest): AppRole {
  const preview = effectivePreviewRoleFromRequest(req);
  if (preview && req.auth?.user) return preview;
  return (req.auth?.user?.role ?? "employee") as AppRole;
}

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/trpc") ||
    pathname.startsWith("/api/email/send") ||
    pathname.startsWith("/api/dev/preview-auth")
  ) {
    return portalNext(req);
  }

  if (
    req.auth?.user &&
    (pathname === "/login" || pathname === "/signup")
  ) {
    const r = accessRole(req);
    const dest =
      r === "admin"
        ? "/dashboard"
        : r === "manager"
          ? "/manager/dashboard"
          : "/me/dashboard";
    return portalRedirect(req, dest);
  }

  const isPublic =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/careers");

  if (isPublic) {
    return portalNext(req);
  }

  if (needsDevPreviewBootstrap(req)) {
    const dest = new URL("/api/dev/preview-auth", req.nextUrl);
    dest.searchParams.set(
      "callbackUrl",
      req.nextUrl.pathname + req.nextUrl.search
    );
    return portalRedirect(req, dest);
  }

  if (!req.auth?.user) {
    const login = new URL("/login", req.nextUrl);
    login.searchParams.set(
      "callbackUrl",
      req.nextUrl.pathname + req.nextUrl.search
    );
    return portalRedirect(req, login);
  }

  const role = accessRole(req);

  if (role === "employee") {
    const allowed =
      pathname.startsWith("/me") || pathname.startsWith("/onboarding");
    if (!allowed) {
      return portalRedirect(req, new URL("/me/dashboard", req.nextUrl));
    }
    return portalNext(req);
  }

  if (role === "manager") {
    if (pathname.startsWith("/dashboard")) {
      return portalRedirect(req, new URL("/manager/dashboard", req.nextUrl));
    }
    if (managerForbiddenPath(pathname)) {
      return portalRedirect(req, new URL("/manager/dashboard", req.nextUrl));
    }
  }

  if (pathname.startsWith("/analytics") && role !== "admin") {
    const dest =
      role === "manager" ? "/manager/dashboard" : "/me/dashboard";
    return portalRedirect(req, new URL(dest, req.nextUrl));
  }

  return portalNext(req);
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
