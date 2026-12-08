import { describe, expect, it } from "vitest";
import { deepMerge } from "../../../server/utils/deepMerge";

describe("deepMerge", () => {
  it("recursively merges nested objects without mutating target", () => {
    const target = {
      a: 1,
      nested: { keep: true, override: "old", deep: { x: 1, y: 2 } },
    };
    const source = {
      nested: { override: "new", deep: { y: 99 }, added: 42 },
      extra: "ok",
    };

    const result = deepMerge(target, source);

    expect(result).toEqual({
      a: 1,
      nested: { keep: true, override: "new", deep: { x: 1, y: 99 }, added: 42 },
      extra: "ok",
    });
    expect(result).not.toBe(target);
    expect(result.nested).not.toBe(target.nested);
    expect(target.nested.override).toBe("old");
    expect(target.nested.deep.y).toBe(2);
  });

  it("replaces arrays and mismatched types rather than merging them", () => {
    const target = {
      list: [1, 2, 3],
      objToNull: { a: 1 },
      primToObj: "text",
    };
    const source = {
      list: [9],
      objToNull: null,
      primToObj: { b: 2 },
    };

    expect(deepMerge(target, source)).toEqual({
      list: [9],
      objToNull: null,
      primToObj: { b: 2 },
    });
  });

  it("ignores undefined source properties and falls back to target", () => {
    const target = { a: 1, nested: { b: 2 } };

    expect(
      deepMerge(target, { a: undefined, nested: { b: undefined } }),
    ).toEqual(target);
    expect(deepMerge(target, undefined)).toBe(target);
  });

  it("returns defined source directly when either argument is not a plain object", () => {
    expect(deepMerge({ a: 1 }, null)).toBeNull();
    expect(deepMerge({ a: 1 }, [1, 2])).toEqual([1, 2]);
    expect(deepMerge([1, 2], [3])).toEqual([3]);
    expect(deepMerge("old", "new")).toBe("new");
    expect(deepMerge("keep", undefined)).toBe("keep");
  });

  it("ignores __proto__, constructor, and prototype keys from parsed JSON", () => {
    const target = { safe: 1, nested: { ok: true } };
    const payload = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"prototype":{"polluted":true},"nested":{"__proto__":{"polluted":true},"ok":false}}',
    );

    const result = deepMerge(target, payload);

    expect(result).toEqual({ safe: 1, nested: { ok: false } });
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(Object.hasOwn(result, "__proto__")).toBe(false);
    expect(Object.hasOwn(result, "constructor")).toBe(false);
    expect(Object.hasOwn(result, "prototype")).toBe(false);
    expect("polluted" in {}).toBe(false);
    expect("polluted" in result).toBe(false);
    expect("polluted" in result.nested).toBe(false);
  });
});