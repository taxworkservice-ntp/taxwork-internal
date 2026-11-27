/**
 * Browser-side draft persistence for the public onboarding form.
 *
 * Stores only non-signature, non-consent form state so a prospect can resume
 * after a refresh or accidental tab close. The draft is scoped to the link
 * token and expires with the link (or after 7 days if the link has no expiry).
 * Signature and PDPA consent are intentionally never persisted — they must be
 * provided again on resume.
 */

export type OnboardDraftShareholder = {
  key: string;
  name: string;
  percent: string;
  isDirector: boolean;
  phone: string;
  email: string;
  idCardFrontPath: string;
  idCardFrontName: string;
  idCardBackPath: string;
  idCardBackName: string;
  houseRegPath: string;
  houseRegName: string;
};

export type OnboardDraftData = {
  step: number;
  f: Record<string, string>;
  companyHouse: { path: string; name: string };
  companyMap: { path: string; name: string };
  mapDesc: string;
  shs: OnboardDraftShareholder[];
};

export type StoredOnboardDraft = OnboardDraftData & {
  version: number;
  savedAt: number;
};

const VERSION = 1;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function onboardDraftKey(token: string): string {
  return `onboard.draft.v1.${token}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isShareholder(value: unknown): value is OnboardDraftShareholder {
  if (!isRecord(value)) return false;
  return (
    typeof value.key === "string" &&
    typeof value.name === "string" &&
    typeof value.percent === "string" &&
    typeof value.isDirector === "boolean" &&
    typeof value.phone === "string" &&
    typeof value.email === "string" &&
    typeof value.idCardFrontPath === "string" &&
    typeof value.idCardFrontName === "string" &&
    typeof value.idCardBackPath === "string" &&
    typeof value.idCardBackName === "string" &&
    typeof value.houseRegPath === "string" &&
    typeof value.houseRegName === "string"
  );
}

function isDraft(value: unknown): value is StoredOnboardDraft {
  if (!isRecord(value)) return false;
  if (value.version !== VERSION) return false;
  if (typeof value.savedAt !== "number" || !Number.isFinite(value.savedAt)) return false;
  if (!Number.isInteger(value.step) || (value.step as number) < 0) return false;
  if (!isRecord(value.f) || !Object.values(value.f).every((item) => typeof item === "string"))
    return false;
  if (
    !isRecord(value.companyHouse) ||
    typeof value.companyHouse.path !== "string" ||
    typeof value.companyHouse.name !== "string"
  )
    return false;
  if (
    !isRecord(value.companyMap) ||
    typeof value.companyMap.path !== "string" ||
    typeof value.companyMap.name !== "string"
  )
    return false;
  if (typeof value.mapDesc !== "string") return false;
  if (!Array.isArray(value.shs) || !value.shs.every(isShareholder)) return false;
  return true;
}

function draftTtl(expiresAt: string | null): number {
  const expiry = expiresAt ? new Date(expiresAt).getTime() : NaN;
  if (!Number.isFinite(expiry)) return MAX_AGE_MS;
  return Math.max(0, expiry - Date.now());
}

export function loadOnboardDraft(
  token: string,
  expiresAt: string | null
): StoredOnboardDraft | null {
  try {
    const key = onboardDraftKey(token);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const ttl = draftTtl(expiresAt);
    if (!isDraft(parsed) || ttl <= 0 || Date.now() - parsed.savedAt > ttl) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveOnboardDraft(token: string, data: OnboardDraftData): void {
  try {
    const payload: StoredOnboardDraft = { ...data, version: VERSION, savedAt: Date.now() };
    localStorage.setItem(onboardDraftKey(token), JSON.stringify(payload));
  } catch {
    // Storage may be unavailable (private mode/quota) — drafts are best-effort.
  }
}

export function clearOnboardDraft(token: string): void {
  try {
    localStorage.removeItem(onboardDraftKey(token));
  } catch {
    // ignore
  }
}
