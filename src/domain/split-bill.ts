/** Tiền là số nguyên đồng. Không dùng số thập phân để tránh lệch khi làm tròn. */
export interface SplitInput {
  total: number;
  people: number;
  tipPercent: number;
}

export type SplitResult =
  | { ok: true; tip: number; grandTotal: number; shares: number[] }
  | { ok: false; error: string };

export const MAX_TOTAL = 1_000_000_000_000;
export const MAX_PEOPLE = 1000;

export function splitBill({ total, people, tipPercent }: SplitInput): SplitResult {
  if (!Number.isInteger(total) || total < 0 || total > MAX_TOTAL) {
    return { ok: false, error: "Tổng tiền phải là số nguyên từ 0 đến 1.000 tỷ đồng." };
  }
  if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE) {
    return { ok: false, error: "Số người phải là số nguyên từ 1 đến 1000." };
  }
  if (!Number.isInteger(tipPercent) || tipPercent < 0 || tipPercent > 100) {
    return { ok: false, error: "Tiền boa phải là số nguyên từ 0 đến 100 phần trăm." };
  }
  const tip = Math.round((total * tipPercent) / 100);
  const grandTotal = total + tip;
  const base = Math.floor(grandTotal / people);
  const extra = grandTotal % people;
  // Người đứng trước gánh phần lẻ, mỗi người thêm đúng 1 đồng.
  const shares = Array.from({ length: people }, (_, i) => base + (i < extra ? 1 : 0));
  return { ok: true, tip, grandTotal, shares };
}

/** Dữ liệu từ ngoài vào là `unknown`. Sai kiểu thì báo lỗi, không tự đổi thành 0. */
export function parseSplitInput(value: unknown): SplitInput | null {
  if (typeof value !== "object" || value === null) return null;
  const { total, people, tipPercent = 0 } = value as Record<string, unknown>;
  if (typeof total !== "number" || typeof people !== "number" || typeof tipPercent !== "number") {
    return null;
  }
  return { total, people, tipPercent };
}
