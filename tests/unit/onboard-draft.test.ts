import { beforeEach, describe, expect, it } from "vitest";
import {
  clearOnboardDraft,
  loadOnboardDraft,
  onboardDraftKey,
  saveOnboardDraft,
} from "@/lib/onboard-draft";

const sample = {
  step: 2,
  f: { name_th: "บริษัท ทดสอบ จำกัด", name_en: "TEST CO., LTD." },
  companyHouse: { path: "intake/x/house.jpg", name: "house.jpg" },
  companyMap: { path: "intake/x/map.jpg", name: "map.jpg" },
  mapDesc: "ใกล้ BTS",
  shs: [
    {
      key: "a",
      name: "สมชาย",
      percent: "50",
      isDirector: true,
      phone: "0812345678",
      email: "somchai@example.com",
      idCardFrontPath: "intake/x/front.jpg",
      idCardFrontName: "front.jpg",
      idCardBackPath: "intake/x/back.jpg",
      idCardBackName: "back.jpg",
      houseRegPath: "intake/x/house.jpg",
      houseRegName: "house.jpg",
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
});

describe("onboard draft", () => {
  it("round-trips a draft", () => {
    saveOnboardDraft("token-1", sample);
    const loaded = loadOnboardDraft("token-1", null);
    expect(loaded?.step).toBe(2);
    expect(loaded?.f.name_th).toBe("บริษัท ทดสอบ จำกัด");
    expect(loaded?.shs[0]?.name).toBe("สมชาย");
  });

  it("scopes drafts per token", () => {
    saveOnboardDraft("token-1", sample);
    expect(loadOnboardDraft("token-2", null)).toBeNull();
  });

  it("drops drafts once the link has expired", () => {
    saveOnboardDraft("token-1", sample);
    const expired = new Date(Date.now() - 1000).toISOString();
    expect(loadOnboardDraft("token-1", expired)).toBeNull();
    expect(localStorage.getItem(onboardDraftKey("token-1"))).toBeNull();
  });

  it("keeps drafts before the link expires", () => {
    saveOnboardDraft("token-1", sample);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(loadOnboardDraft("token-1", future)).not.toBeNull();
  });

  it("drops drafts older than the fallback 7-day window", () => {
    saveOnboardDraft("token-1", sample);
    const key = onboardDraftKey("token-1");
    const stored = JSON.parse(localStorage.getItem(key) as string) as { savedAt: number };
    stored.savedAt = Date.now() - 8 * 86_400_000;
    localStorage.setItem(key, JSON.stringify(stored));
    expect(loadOnboardDraft("token-1", null)).toBeNull();
  });

  it("removes malformed or outdated payloads", () => {
    const key = onboardDraftKey("token-1");
    localStorage.setItem(key, JSON.stringify({ version: 99, savedAt: Date.now() }));
    expect(loadOnboardDraft("token-1", null)).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("rejects non-string form values", () => {
    const key = onboardDraftKey("token-1");
    saveOnboardDraft("token-1", sample);
    const stored = JSON.parse(localStorage.getItem(key) as string) as {
      f: Record<string, unknown>;
    };
    stored.f.name_th = 123;
    localStorage.setItem(key, JSON.stringify(stored));
    expect(loadOnboardDraft("token-1", null)).toBeNull();
  });

  it("clears a draft", () => {
    saveOnboardDraft("token-1", sample);
    clearOnboardDraft("token-1");
    expect(loadOnboardDraft("token-1", null)).toBeNull();
  });
});
