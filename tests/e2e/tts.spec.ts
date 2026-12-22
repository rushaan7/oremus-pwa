import { expect, test } from "@playwright/test";
// Synthetic pending_review checks; real approved manifest not yet available.
test("tts pending review UI, no audio fetch, no pageerror", async ({ page }) => {
  const errors:string[]=[]; page.on("pageerror",e=>errors.push(String(e)));
  const audioReq:string[]=[]; page.on("request",r=>{if(r.url().includes("/audio/tts/"))audioReq.push(r.url())});
  await page.goto("/rosary");
  await expect(page.getByText(/Audio pending review/)).toBeVisible();
  expect(audioReq).toEqual([]); expect(errors).toEqual([]);
});
