import { describe, expect, it } from "vitest";
import { looksEngineering } from "./packet";

describe("looksEngineering", () => {
  it("detects engineering majors", () => {
    expect(looksEngineering("Mechanical Engineering")).toBe(true);
    expect(looksEngineering("Electrical Engineer")).toBe(true);
    expect(looksEngineering(null, "Aerospace", null)).toBe(true);
  });

  it("detects computer science / CS", () => {
    expect(looksEngineering("Computer Science")).toBe(true);
    expect(looksEngineering("CS")).toBe(true);
    expect(looksEngineering("Software Development")).toBe(true);
  });

  it("does not match unrelated majors", () => {
    expect(looksEngineering("Biology")).toBe(false);
    expect(looksEngineering("English Literature")).toBe(false);
    expect(looksEngineering("Business Management")).toBe(false);
    expect(looksEngineering("Economics")).toBe(false);
  });

  it("handles empty / missing input", () => {
    expect(looksEngineering()).toBe(false);
    expect(looksEngineering(null, undefined, "")).toBe(false);
  });

  it("does not match 'cs' inside another word", () => {
    expect(looksEngineering("Physics")).toBe(false);
    expect(looksEngineering("Classics")).toBe(false);
  });
});
