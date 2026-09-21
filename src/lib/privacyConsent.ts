/** Browser preference, not evidence of contractual acceptance or server-side GDPR consent. */
export const PRIVACY_CONSENT_KEY = "setrik_privacy_choice_v1";
export const PRIVACY_CONSENT_EVENT = "setrik-privacy-consent-changed";
export type PrivacyChoice = "accepted" | "rejected";

export function readPrivacyChoice(): PrivacyChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(PRIVACY_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null; // fail closed
  }
}

export function allowsOptionalAnalytics(): boolean {
  if (typeof navigator !== "undefined" && (navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true)) {
    return false;
  }
  return readPrivacyChoice() === "accepted";
}

export function savePrivacyChoice(choice: PrivacyChoice): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PRIVACY_CONSENT_KEY, choice);
    window.dispatchEvent(new Event(PRIVACY_CONSENT_EVENT));
    return true;
  } catch {
    return false; // don't imply a choice was saved
  }
}
