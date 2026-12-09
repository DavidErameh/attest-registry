import { expect, test } from "@playwright/test";

test.describe("Attest Registry E2E", () => {
  test("E2E-1: Verify unregistered file sends no file bytes", async ({ page }) => {
    const requestBodies: string[] = [];
    page.on("request", (req) => {
      const data = req.postData();
      if (data) requestBodies.push(data);
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Verify a file" })).toBeVisible();

    const secret = "e2e-secret-file-payload-never-send";
    const fileInput = page.getByLabel("Choose file");
    await fileInput.setInputFiles({
      name: "unregistered.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(secret),
    });

    await expect(page.getByText("Not registered")).toBeVisible({ timeout: 15_000 });
    for (const body of requestBodies) {
      expect(body).not.toContain(secret);
    }
  });

  test("E2E-6: Explore degrades gracefully when API is offline", async ({ page }) => {
    await page.route("**/v1/attestations**", (route) => route.abort());
    await page.goto("/explore");
    await expect(page.getByText(/indexer API is offline/i)).toBeVisible();
  });
});
