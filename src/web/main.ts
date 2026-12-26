import { parseSplitInput, splitBill } from "../domain/split-bill.ts";

function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Thiếu phần tử #${id}`);
  return element;
}

const form = byId("form", HTMLFormElement);
const message = byId("message", HTMLParagraphElement);
const list = byId("shares", HTMLOListElement);
const dong = new Intl.NumberFormat("vi-VN");

/** Ô trống hoặc có chữ thì trả null, không âm thầm hiểu thành 0. */
function readNumber(id: string): number | null {
  const text = byId(id, HTMLInputElement).value.trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  list.replaceChildren();
  const input = parseSplitInput({
    total: readNumber("total"),
    people: readNumber("people"),
    tipPercent: readNumber("tip"),
  });
  if (!input) {
    message.textContent = "Hãy nhập số nguyên vào cả ba ô.";
    return;
  }
  const result = splitBill(input);
  if (!result.ok) {
    message.textContent = result.error;
    return;
  }
  message.textContent = `Tổng cộng ${dong.format(result.grandTotal)} đồng`;
  for (const share of result.shares) {
    const item = document.createElement("li");
    item.textContent = `${dong.format(share)} đồng`;
    list.append(item);
  }
});
