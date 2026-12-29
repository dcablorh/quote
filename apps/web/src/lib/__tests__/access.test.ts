
import { describe, expect, it } from "vitest";
import type { Role } from "@sealquote/domain";
import { navigationFor } from "../navigation";

describe("navigation by demo role", () => {
  const cases: [Role, boolean, boolean][] = [
    ["admin", true, false],
    ["trader", true, false],
    ["risk", true, false],
    ["approver", true, false],
    ["maker", false, true],
  ];
  it.each(cases)("shows the right menu for %s", (role, analytics, dealer) => {
    const menu = navigationFor(role).map((item) => item.href);
    expect(menu.includes("/analytics")).toBe(analytics);
    expect(menu.includes("/maker")).toBe(dealer);
    expect(menu.includes("/rfqs/new")).toBe(role === "admin" || role === "trader");
    expect(menu).toContain("/terminal");
  });
  it("hides restricted menu items when no role is known", () => {
    const menu = navigationFor(null).map((item) => item.href);
    expect(menu).not.toContain("/analytics");
    expect(menu).not.toContain("/maker");
    expect(menu).not.toContain("/rfqs/new");
  });
});
