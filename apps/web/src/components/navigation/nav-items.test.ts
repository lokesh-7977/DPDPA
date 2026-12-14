import { describe, expect, it } from "vitest";
import { platformNav, visibleNav, type NavGroup } from "./nav-items.ts";

const groups: NavGroup[] = [
  { label: "A", items: [{ to: "/dashboard", label: "D", needs: "org.read" }] },
  { label: "B", items: [{ to: "/users", label: "U", needs: "audit.read" }] },
];

describe("visibleNav", () => {
  it("drops items and empty groups the role may not see", () => {
    const out = visibleNav(groups, (p) => p === "org.read");
    expect(out.map((g) => g.label)).toEqual(["A"]);
  });
  it("keeps everything when allowed", () => {
    expect(visibleNav(groups, () => true)).toHaveLength(2);
  });
});

describe("platformNav", () => {
  it("is hidden unless the user is a super admin", () => {
    expect(platformNav(false)).toEqual([]);
    expect(platformNav(true).map((g) => g.label)).toEqual(["Platform"]);
  });
});
