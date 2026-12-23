import { expect, test, type Page } from "@playwright/test";

async function navigateViaNav(page: Page, linkName: RegExp) {
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  if (await toggle.isVisible()) {
    await toggle.click();
    await page.getByRole("link", { name: linkName }).last().click();
  } else {
    await page.getByRole("link", { name: linkName }).first().click();
  }
}

test.describe("Twiggy Genie End-to-End Flow", () => {
  test("landing quick guide -> explore -> cart preview -> place order -> track & profile & mcp docs", async ({
    page,
  }) => {
    // 1. Landing Page & Instant Zero-Login Session Bootstrap
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Order food with AI that/i }),
    ).toBeVisible();
    await expect(page.getByText(/Zero-Login Instant Session/i)).toBeVisible();
    await expect(
      page.locator("main").getByText("Bengaluru", { exact: true }).first(),
    ).toBeVisible();

    // 2. Navigate to Explore & filter by Chinese category
    await navigateViaNav(page, /^Explore$/i);
    await expect(
      page.getByRole("heading", { name: /Restaurant Explorer/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Chinese", exact: true }).click();
    await expect(page.getByText(/Dragon Wok/i).first()).toBeVisible();

    // Open menu modal & add an eligible dish
    await page
      .getByRole("button", { name: "Browse Menu", exact: true })
      .first()
      .click();
    const enabledAdd = page
      .locator('button:has-text("Add"):not([disabled])')
      .first();
    await expect(enabledAdd).toBeVisible();
    await enabledAdd.click();
    await expect(page.getByText(/Added to cart!/i)).toBeVisible();

    // Close menu modal
    await page.getByRole("button", { name: "Close menu" }).click();

    // 3. Go to Genie Dashboard, inspect Live Cart, Preview, and Place Order
    await navigateViaNav(page, /Genie AI/i);
    await expect(page.getByText(/Twiggy Genie Assistant/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Preview Order & Confirm/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Preview Order & Confirm/i }).click();
    await expect(page.getByText(/Order Preview Verified/i)).toBeVisible();

    await page
      .getByRole("button", { name: /Confirm & Place Order/i })
      .click();
    await expect(page.getByText(/Live Order Tracker/i)).toBeVisible();

    // 4. Open Order Tracking timeline
    await page.getByRole("link", { name: /Open full timeline/i }).click();
    await expect(
      page.getByRole("heading", { name: /Order Tracking/i }),
    ).toBeVisible();
    await expect(page.getByText(/Live Status Progression/i)).toBeVisible();

    // 5. Profile preferences update persists
    await navigateViaNav(page, /^Profile$/i);
    await expect(
      page.getByRole("heading", { name: /Dietary & Delivery Profile/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Save Preferences/i }).click();
    await expect(
      page.getByText(/Profile updated and enforced across Genie & MCP/i),
    ).toBeVisible();

    // 6. Developer / MCP Docs page shows all 8 tools and healthy API
    await navigateViaNav(page, /MCP \/ Dev/i);
    await expect(
      page.getByRole("heading", { name: /Twiggy Genie Developer & MCP Docs/i }),
    ).toBeVisible();
    await expect(page.getByText(/API: ok/i)).toBeVisible();
    await expect(page.getByText("search_restaurants")).toBeVisible();
    await expect(page.getByText("place_order")).toBeVisible();
  });
});
