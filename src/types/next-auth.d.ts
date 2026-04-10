import type { DefaultSession } from "next-auth";

export type AppRole = "admin" | "manager" | "employee";

declare module "next-auth" {
  interface User {
    id: string;
    role: AppRole;
    remember?: boolean;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: AppRole;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: AppRole;
    remember?: boolean;
  }
}
