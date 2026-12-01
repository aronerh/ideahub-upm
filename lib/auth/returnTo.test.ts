import { describe, expect, it } from "vitest";
import { safeReturnPath, withReturnTo } from "@/lib/auth/returnTo";

// IH-88: where the user goes back to after signing in or up (IH-87).

describe("safeReturnPath", () => {
  it("accepts a path on this site", () => {
    expect(safeReturnPath("/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b")).toBe(
      "/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b",
    );
    expect(safeReturnPath("/ideas/1?view=visitor")).toBe("/ideas/1?view=visitor");
  });

  it("rejects anything that could lead to another website", () => {
    for (const unsafe of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/ideas\n/1",
      "ideas/1",
      "",
    ]) {
      expect(safeReturnPath(unsafe)).toBeNull();
    }
  });

  it("rejects values that aren't text", () => {
    expect(safeReturnPath(null)).toBeNull();
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(new File([], "x"))).toBeNull();
  });
});

describe("withReturnTo", () => {
  it("attaches a safe next, encoded", () => {
    expect(withReturnTo("/sign-in", "/ideas/1")).toBe("/sign-in?next=%2Fideas%2F1");
  });

  it("leaves the path unchanged without a safe next", () => {
    expect(withReturnTo("/sign-in", null)).toBe("/sign-in");
    expect(withReturnTo("/sign-up", "//evil.example")).toBe("/sign-up");
  });
});
