const ONBOARDED = "hrms-onboarded";

export function setOnboarded() {
  try {
    localStorage.setItem(ONBOARDED, "1");
  } catch {
    /* ignore */
  }
}

export function isOnboardedClient(): boolean {
  try {
    return localStorage.getItem(ONBOARDED) === "1";
  } catch {
    return false;
  }
}
