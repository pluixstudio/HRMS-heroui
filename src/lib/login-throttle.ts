/**
 * In-memory login throttling (dev / single-instance).
 * Resets on server restart; replace with Redis or DB for production HA.
 */
const failures = new Map<string, number>();
const lockUntil = new Map<string, number>();

const LOCK_MS = 15 * 60 * 1000;
const MAX_FAIL = 5;

function key(email: string): string {
  return email.trim().toLowerCase();
}

export function isLoginLocked(email: string): boolean {
  const k = key(email);
  const until = lockUntil.get(k);
  return until != null && Date.now() < until;
}

export function registerLoginFailure(email: string): void {
  const k = key(email);
  const n = (failures.get(k) ?? 0) + 1;
  if (n >= MAX_FAIL) {
    lockUntil.set(k, Date.now() + LOCK_MS);
    failures.delete(k);
  } else {
    failures.set(k, n);
  }
}

export function clearLoginThrottle(email: string): void {
  const k = key(email);
  failures.delete(k);
  lockUntil.delete(k);
}

export function lockoutRemainingMs(email: string): number {
  const k = key(email);
  const until = lockUntil.get(k);
  if (until == null) return 0;
  return Math.max(0, until - Date.now());
}
