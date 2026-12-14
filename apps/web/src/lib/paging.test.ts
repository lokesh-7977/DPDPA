import { describe, expect, it } from "vitest";
import { PagingSearch, toApiPaging } from "./paging.ts";

describe("PagingSearch", () => {
  it("defaults", () => expect(PagingSearch.parse({})).toEqual({ limit: 100, offset: 0 }));
  it("limit above 500 falls back to 100", () =>
    expect(PagingSearch.parse({ limit: "9999" }).limit).toBe(100));
  it("negative offset falls back to 0", () =>
    expect(PagingSearch.parse({ offset: "-1" }).offset).toBe(0));
  it("keeps valid values", () =>
    expect(PagingSearch.parse({ limit: "50", offset: "150" })).toEqual({ limit: 50, offset: 150 }));
});

describe("toApiPaging", () => {
  it("stringifies for the API query", () =>
    expect(toApiPaging({ limit: 25, offset: 50 })).toEqual({ limit: "25", offset: "50" }));
});
