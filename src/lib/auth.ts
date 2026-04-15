import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import {
  PREVIEW_ROLE_COOKIE,
  PREVIEW_ROLE_HEADER,
  parsePreviewRole,
} from "@/lib/preview-role";
import type { AppRole } from "@/types/next-auth";
import {
  clearLoginThrottle,
  isLoginLocked,
  registerLoginFailure,
} from "@/lib/login-throttle";

function prismaRoleToApp(
  role: "ADMIN" | "MANAGER" | "EMPLOYEE"
): AppRole {
  switch (role) {
    case "ADMIN":
      return "admin";
    case "MANAGER":
      return "manager";
    case "EMPLOYEE":
      return "employee";
    default:
      return "employee";
  }
}

export const {
  handlers,
  auth,
  signIn,
  signOut,
} = NextAuth({
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      id: "credentials",
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        remember: { label: "Remember", type: "text" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email;
        const password = credentials?.password;
        const rememberRaw = credentials?.remember;

        if (
          typeof email !== "string" ||
          typeof password !== "string" ||
          !email ||
          !password
        ) {
          return null;
        }

        if (isLoginLocked(email)) {
          return null;
        }

        const { prisma } = await import("@/lib/prisma");

        const user = await prisma.user.findUnique({
          where: { email: email.trim().toLowerCase() },
          include: { employee: true },
        });

        if (!user || user.status !== "ACTIVE" || user.passwordHash == null) {
          registerLoginFailure(email);
          return null;
        }

        const hash = user.passwordHash;
        const bcryptOk = await bcrypt.compare(password, hash).catch(() => false);
        const plainOk = hash === password;
        if (!bcryptOk && !plainOk) {
          registerLoginFailure(email);
          return null;
        }

        clearLoginThrottle(email);

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        const remember =
          rememberRaw === "true" ||
          rememberRaw === "on" ||
          rememberRaw === "1";

        const displayName = user.employee
          ? `${user.employee.firstName} ${user.employee.lastName}`
          : user.email;

        return {
          id: user.id,
          email: user.email,
          name: displayName,
          role: prismaRoleToApp(user.role),
          remember,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = user.role;
        token.remember = user.remember === true;
        const maxAge = user.remember ? 30 * 24 * 60 * 60 : 8 * 60 * 60;
        token.exp = Math.floor(Date.now() / 1000) + maxAge;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.email = (token.email as string) ?? session.user.email;
        session.user.name = (token.name as string) ?? session.user.name;
        session.user.role = token.role as AppRole;

        const uid = (token.sub ?? token.id) as string | undefined;
        if (uid) {
          const h = await headers();
          const fromHeader = parsePreviewRole(h.get(PREVIEW_ROLE_HEADER));
          const ck = await cookies();
          const fromCookie = parsePreviewRole(
            ck.get(PREVIEW_ROLE_COOKIE)?.value
          );
          const preview = fromHeader ?? fromCookie;
          if (
            preview === "admin" ||
            preview === "manager" ||
            preview === "employee"
          ) {
            session.user.role = preview;
          }
        }
      }
      return session;
    },
  },
});
