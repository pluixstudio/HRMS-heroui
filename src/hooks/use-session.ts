export type SessionUser = {
  id: string;
  email: string;
  role: "admin" | "manager" | "employee" | "candidate";
};

export function useSession() {
  return {
    user: null as SessionUser | null,
    isLoading: false,
  };
}
