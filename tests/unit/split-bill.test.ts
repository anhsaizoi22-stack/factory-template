import { describe, expect, it } from "vitest";
import { MAX_PEOPLE, MAX_TOTAL, parseSplitInput, splitBill } from "../../src/domain/split-bill.ts";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("splitBill", () => {
  it("chia hết thì mọi phần bằng nhau", () => {
    expect(splitBill({ total: 90_000, people: 3, tipPercent: 0 })).toEqual({
      ok: true, tip: 0, grandTotal: 90_000, shares: [30_000, 30_000, 30_000],
    });
  });

  it.each([
    [100_000, 3, 0], [1, 7, 0], [99_999, 8, 15], [0, 4, 10], [MAX_TOTAL, MAX_PEOPLE, 100],
  ])("tổng các phần luôn khớp: %i đồng, %i người, boa %i%%", (total, people, tipPercent) => {
    const result = splitBill({ total, people, tipPercent });
    if (!result.ok) throw new Error(result.error);
    expect(sum(result.shares)).toBe(result.grandTotal);
    expect(result.grandTotal).toBe(total + result.tip);
    expect(Math.max(...result.shares) - Math.min(...result.shares)).toBeLessThanOrEqual(1);
  });

  it.each([
    [{ total: -1, people: 2, tipPercent: 0 }], [{ total: 1.5, people: 2, tipPercent: 0 }],
    [{ total: Number.NaN, people: 2, tipPercent: 0 }], [{ total: MAX_TOTAL + 1, people: 2, tipPercent: 0 }],
    [{ total: 10, people: 0, tipPercent: 0 }], [{ total: 10, people: MAX_PEOPLE + 1, tipPercent: 0 }],
    [{ total: 10, people: 2, tipPercent: 101 }], [{ total: 10, people: 2, tipPercent: -1 }],
  ])("từ chối đầu vào sai %o", (input) => {
    expect(splitBill(input).ok).toBe(false);
  });
});

describe("parseSplitInput", () => {
  it("nhận đúng kiểu và cho boa mặc định là 0", () => {
    expect(parseSplitInput({ total: 10, people: 2 })).toEqual({ total: 10, people: 2, tipPercent: 0 });
  });
  it.each([[null], ["10"], [{ total: "10", people: 2 }], [{ total: 10 }], [{ total: 10, people: 2, tipPercent: null }]])(
    "không tự đổi kiểu %o", (value) => { expect(parseSplitInput(value)).toBeNull(); },
  );
});
