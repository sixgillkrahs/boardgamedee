import { describe, expect, it } from "vitest";
import { isAdminActor } from "./admin";

describe("isAdminActor", () => {
  it("grants admin access to verified Google account dvq2804@gmail.com", () => {
    expect(
      isAdminActor({
        isGuest: false,
        googleSub: "google-sub-123456",
        email: "dvq2804@gmail.com",
      })
    ).toBe(true);

    expect(
      isAdminActor({
        isGuest: false,
        googleSub: "google-sub-123456",
        email: "  DVQ2804@GMAIL.COM  ",
      })
    ).toBe(true);
  });

  it("rejects guest accounts, missing googleSub, null, or other emails", () => {
    expect(isAdminActor(null)).toBe(false);
    expect(isAdminActor(undefined)).toBe(false);
    expect(
      isAdminActor({
        isGuest: true,
        googleSub: "google-sub-123456",
        email: "dvq2804@gmail.com",
      })
    ).toBe(false);
    expect(
      isAdminActor({
        isGuest: false,
        googleSub: null,
        email: "dvq2804@gmail.com",
      })
    ).toBe(false);
    expect(
      isAdminActor({
        isGuest: false,
        googleSub: "google-sub-999",
        email: "other.user@gmail.com",
      })
    ).toBe(false);
  });
});
