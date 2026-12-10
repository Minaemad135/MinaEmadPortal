import { describe, expect, it } from "vitest";
import { PHRASES, pickPhrase } from "./petSpeech.js";

describe("pet speech", () => {
  it("returns nothing for unknown events", () => {
    expect(pickPhrase("unknown-event")).toBe("");
  });

  it("alternates between english and arabic", () => {
    const first = pickPhrase("greeting", () => 0);
    const second = pickPhrase("greeting", () => 0);
    const [en, ar] = PHRASES.greeting[0];
    expect(first).toBe(en);
    expect(second).toBe(ar);
  });

  it("has both languages for every phrase", () => {
    Object.values(PHRASES).forEach((list) => {
      list.forEach((pair) => {
        expect(pair).toHaveLength(2);
        expect(pair[0].length).toBeGreaterThan(0);
        expect(pair[1].length).toBeGreaterThan(0);
      });
    });
  });
});
