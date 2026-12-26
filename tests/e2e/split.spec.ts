import { expect, test } from "@playwright/test";

let problems: string[];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (entry) => { if (entry.type() === "error") problems.push(entry.text()); });
  await page.goto("/");
});
test.afterEach(() => { expect(problems, "trang không được có lỗi trong console").toEqual([]); });

test("chia tiền và hiện từng phần", async ({ page }) => {
  await page.getByLabel("Tổng tiền (đồng)").fill("100000");
  await page.getByLabel("Số người").fill("3");
  await page.getByRole("button", { name: "Chia" }).click();
  await expect(page.getByRole("listitem")).toHaveText(["33.334 đồng", "33.333 đồng", "33.333 đồng"]);
  await expect(page.getByRole("status")).toHaveText("Tổng cộng 100.000 đồng");
});

test("báo lỗi khi bỏ trống, không tự hiểu thành 0", async ({ page }) => {
  await page.getByLabel("Số người").fill("");
  await page.getByRole("button", { name: "Chia" }).click();
  await expect(page.getByRole("status")).toHaveText("Hãy nhập số nguyên vào cả ba ô.");
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("giao diện không tràn và nút đủ lớn để bấm", async ({ page }) => {
  // So với khung nhìn đã cấu hình: trên điện thoại, innerWidth tự giãn theo nội dung nên không lộ lỗi tràn.
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "trang tràn ngang").toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  const box = await page.getByRole("button", { name: "Chia" }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `evidence/${test.info().project.name}.png`, fullPage: true });
});
