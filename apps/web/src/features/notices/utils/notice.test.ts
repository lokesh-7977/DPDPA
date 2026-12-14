import { describe, expect, it } from "vitest";
import { contentFromFields, noticeVersionEditable } from "./notice.ts";

describe("noticeVersionEditable", () => {
  it("only drafts (published versions are frozen by DB trigger)", () => {
    expect(noticeVersionEditable("draft")).toBe(true);
    expect(noticeVersionEditable("published")).toBe(false);
    expect(noticeVersionEditable("retired")).toBe(false);
  });
});

describe("contentFromFields", () => {
  it("builds the per-language content with one block per purpose code", () => {
    const c = contentFromFields(
      {
        title: " Privacy notice ",
        introduction: "We process…",
        withdrawal: "Withdraw at …",
        rights: "You may …",
        complaint: "Complain to the Board …",
        "purpose:marketing:description": "Send offers",
        "purpose:marketing:personalData": "email",
        "purpose:orders:description": "Deliver orders",
        "purpose:orders:personalData": "name, address",
      },
      ["marketing", "orders"],
    );
    expect(c.title).toBe("Privacy notice");
    expect(Object.keys(c.purposes)).toEqual(["marketing", "orders"]);
    expect(c.purposes.orders).toEqual({ description: "Deliver orders", personalData: "name, address" });
  });
  it("missing purpose texts become empty strings (the API's r.3 check reports them)", () => {
    const c = contentFromFields({}, ["x"]);
    expect(c.purposes.x).toEqual({ description: "", personalData: "" });
  });
});
