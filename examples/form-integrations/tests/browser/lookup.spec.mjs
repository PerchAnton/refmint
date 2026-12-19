import { test, expect } from "@playwright/test";
import { canonical, mistyped, printed } from "../../shared/reference.mjs";

async function openForm(page, name) {
  await page.goto(`http://127.0.0.1:5187/${name}/`);
  const field = page.getByRole("textbox", { name: "Order reference" });
  const submit = page.getByRole("button", { name: "Submit reference" });
  async function edit(value) {
    await field.fill(value);
    await field.press("Tab");
  }
  await edit(printed);
  return { field, submit, edit, result: page.getByTestId("result") };
}

// Hold exactly one response. Let later requests reach the real example server.
async function holdLookup(page, submit) {
  const held = Promise.withResolvers();
  await page.route("**/api/lookup", (route) => held.resolve(route), { times: 1 });
  await submit.click();
  const route = await held.promise;
  expect(route.request().postDataJSON().reference).toBe(printed);
  return async (error = false) => {
    const response = page.waitForResponse(r => r.request() === route.request());
    if (error) {
      await route.fulfill({ status: 404, json: { ok: false, error: "Old error" } });
    } else {
      await route.continue();
    }
    await (await response).finished();
    // The client must consume the body and render before we assert absence.
    await page.evaluate(() => new Promise(done =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    ));
  };
}

for (const name of [
  "jedison",
  "autoform",
  "formly",
  "formwerk",
  "jsonforms-angular",
  "jsonforms-react",
  "jsonforms-vue",
  "vueform",
]) {
  for (const error of [false, true]) {
    test(`${name}: editing invalidates a delayed ${error ? "error" : "success"}`, async ({ page }) => {
      const { field, submit, edit, result } = await openForm(page, name);
      const release = await holdLookup(page, submit);
      await edit(mistyped);
      await expect(result).toBeEmpty();
      await release(error);
      await expect(field).toHaveValue(mistyped);
      expect.soft(await result.textContent()).toBe("");
      await edit(printed);
      await expect(result).toBeEmpty();
      await submit.click();
      await expect(result).toHaveText(canonical);
    });
  }
}

test("jedison: restoring the same text does not revive a request", async ({ page }) => {
  const { edit, submit, result } = await openForm(page, "jedison");
  const release = await holdLookup(page, submit);
  await edit(mistyped);
  await edit(printed);
  await release();
  expect(await result.textContent()).toBe("");
});

test("jedison: a late error cannot replace a newer success", async ({ page }) => {
  const { submit, result } = await openForm(page, "jedison");
  const release = await holdLookup(page, submit);
  await submit.click();
  await expect(result).toHaveText(canonical);
  await release(true);
  expect(await result.textContent()).toBe(canonical);
});

test("jedison: removal disposes the pending lookup", async ({ page }) => {
  const { submit, result } = await openForm(page, "jedison");
  const release = await holdLookup(page, submit);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const output = await result.elementHandle();
  const form = await page.locator("form").elementHandle();
  await form.evaluate(node => node.remove());
  await release();
  expect(await output.textContent()).toBe("");
  await form.evaluate(node => document.querySelector("main").append(node));
  await page.getByRole("textbox", { name: "Order reference" }).fill(printed);
  await submit.click();
  await expect(result).toHaveText(canonical);
  expect(errors).toEqual([]);
});
