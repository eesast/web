import { test, expect } from "@playwright/test";

test.use({ colorScheme: "light" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tour", "true"));
  await page.goto("http://localhost:3000/");
});

test("switch is checked only in dark mode", async ({ page }) => {
  const toggle = page.getByRole("banner").getByRole("switch");
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toHaveCSS("background-color", "rgb(22, 119, 255)");
  await expect(toggle.locator(".ant-switch-inner-unchecked")).toHaveText("日");

  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(toggle).toHaveCSS("background-color", "rgb(89, 89, 89)");
  await expect(toggle.locator(".ant-switch-inner-checked")).toHaveText("夜");

  await page.reload();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
});

test("mobile slider uses the same theme colors", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "menu" }).click();
  const sliderColor = () =>
    page
      .getByRole("button", { name: /间模式/ })
      .evaluate(
        (button) =>
          getComputedStyle(button.parentElement!, "::before").backgroundColor,
      );

  await expect.poll(sliderColor).toBe("rgb(22, 119, 255)");
  await page.getByRole("button", { name: "夜", exact: true }).click();
  await expect(page.getByRole("button", { name: "夜间模式" })).toBeVisible();
  await expect.poll(sliderColor).toBe("rgb(89, 89, 89)");
});
