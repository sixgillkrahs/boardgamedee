import { describe, expect, it } from "vitest";
import {
  GUEST_ADJECTIVES,
  GUEST_NOUNS,
  generateRandomGuestName,
  isDefaultGuestName,
} from "./guest-names";

describe("guest-names", () => {
  it("generates short, varied Vietnamese guest names and never falls back to Lữ Khách", () => {
    const generated = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const name = generateRandomGuestName();
      expect(name.length).toBeGreaterThanOrEqual(4);
      expect(name.length).toBeLessThanOrEqual(28);
      expect(name).not.toBe("Lữ Khách");
      expect(name).not.toBe("Khách Chơi");
      expect(isDefaultGuestName(name)).toBe(true);
      generated.add(name);
    }
    expect(generated.size).toBeGreaterThan(10);
  });

  it("respects exclude list when picking a name and appends numeric suffix if exhausted", () => {
    const picked = generateRandomGuestName({
      exclude: [`${GUEST_NOUNS[0]} ${GUEST_ADJECTIVES[0]}`],
      rng: (() => {
        const seq = [0, 0, 0.05, 0.05];
        let idx = 0;
        return () => seq[Math.min(idx++, seq.length - 1)];
      })(),
    });
    expect(picked).not.toBe(`${GUEST_NOUNS[0]} ${GUEST_ADJECTIVES[0]}`);

    const allCombos: string[] = [];
    for (const n of GUEST_NOUNS) {
      for (const a of GUEST_ADJECTIVES) {
        allCombos.push(`${n} ${a}`);
      }
    }
    const fallbackSuffixed = generateRandomGuestName({
      exclude: allCombos,
      rng: () => 0,
    });
    expect(fallbackSuffixed).toMatch(/^.+ #\d+$/);
    expect(fallbackSuffixed.length).toBeLessThanOrEqual(28);
    expect(isDefaultGuestName(fallbackSuffixed)).toBe(true);
  });

  it("correctly classifies default/generated guest names vs custom user nicknames", () => {
    expect(isDefaultGuestName("")).toBe(true);
    expect(isDefaultGuestName("   ")).toBe(true);
    expect(isDefaultGuestName("Lữ Khách")).toBe(true);
    expect(isDefaultGuestName("Khách Chơi")).toBe(true);
    expect(isDefaultGuestName("Người Chơi")).toBe(true);
    expect(isDefaultGuestName(`${GUEST_NOUNS[1]} ${GUEST_ADJECTIVES[2]}`)).toBe(true);
    expect(isDefaultGuestName(`${GUEST_NOUNS[1]} ${GUEST_ADJECTIVES[2]} #12`)).toBe(true);

    expect(isDefaultGuestName("Minh Khách")).toBe(false);
    expect(isDefaultGuestName("Nam")).toBe(false);
    expect(isDefaultGuestName("Tuấn Anh")).toBe(false);
  });
});
