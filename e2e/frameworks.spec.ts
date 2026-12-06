import { expect, type Page, test } from "@playwright/test";
import { collectErrors, expectReady } from "./helpers";

// A registry per framework (CONTRACT.md v1.10 §2, §7): ui's fixture publishes its registry in
// React (r/, the first, with the two bases), Vue (r/vue/, the shadcn-vue CLI) and Angular
// (r/angular/, the Fragiola CLI, which takes the bare name). The framework choice is site-wide;
// every install command follows it, the components.json entry of a framework other than the
// first follows the command, and the base switch is React's only (the choice kept).

const FRAMEWORK_KEY = "@fragiola:framework";

/** Opens a page with a framework already chosen (remembered from an earlier visit). */
async function withFramework(page: Page, framework: string) {
    await page.addInitScript(
        ([key, value]) => window.localStorage.setItem(key, value),
        [FRAMEWORK_KEY, framework] as const,
    );
}

test("<InstallCommand> renders the chosen framework's command and components.json entry", {
    tag: "@serve",
}, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("ui/docs/atoms/clickable/");
    const select = page.getByTestId("framework-select").first();
    const panel = page
        .getByTestId("install-command")
        .first()
        .getByRole("tabpanel");
    await expect(panel).toContainText(
        "npx shadcn@latest add @fragiola/clickable",
    );
    await expect(page.getByTestId("framework-registry-note")).toHaveCount(0);

    await select.selectOption("vue");
    await expect(panel).toContainText(
        "npx shadcn-vue@latest add @fragiola/clickable",
    );
    const note = page.getByTestId("framework-registry-note").first();
    await expect(note).toHaveAttribute("data-framework", "vue");
    await expect(note).toContainText(
        '"url": "https://fragiola.com/r/vue/{name}.json"',
    );

    await select.selectOption("angular");
    await expect(panel).toContainText("npx fragiola@latest add clickable");
    // the Fragiola CLI knows its registry: no components.json entry
    await expect(page.getByTestId("framework-registry-note")).toHaveCount(0);

    await select.selectOption("react");
    await expect(panel).toContainText(
        "npx shadcn@latest add @fragiola/clickable",
    );
    await expect(page.getByTestId("framework-registry-note")).toHaveCount(0);
    expect(errors).toEqual([]);
});

test("the base switch is React's: hidden under Vue and Angular, the choice kept", async ({
    page,
}) => {
    await page.goto("ui/docs/atoms/clickable/?base=base");
    const framework = page.getByTestId("framework-select").first();
    await expect(page.getByTestId("base-select").first()).toHaveValue("base");
    await expect(page.getByTestId("base-registry-note").first()).toBeVisible();

    await framework.selectOption("vue");
    await expect(page.getByTestId("base-select")).toHaveCount(0);
    await expect(page.getByTestId("base-registry-note")).toHaveCount(0);
    // Vue's embed, not a base's: there is none under embed/vue/
    const frame = page.getByTestId("example-frame").first();
    await expect(frame).not.toHaveAttribute("data-base", /.*/);
    await expect(frame).toHaveAttribute("data-framework", "vue");
    await expect(frame.locator("iframe")).toHaveAttribute(
        "src",
        /\/ui\/embed\/vue\/\?/,
    );
    await expectReady(page.locator('[data-example="clickable"]').first());

    await framework.selectOption("angular");
    await expect(page.getByTestId("base-select")).toHaveCount(0);

    // back to React: Base UI again
    await framework.selectOption("react");
    await expect(page.getByTestId("base-select").first()).toHaveValue("base");
});

test("the gallery's setup command follows the framework", async ({ page }) => {
    await page.goto("ui/examples/clickable/?code=1&framework=vue");
    const setup = page.getByTestId("setup");
    await expect(setup).toHaveText(
        "npx shadcn-vue@latest add @fragiola/clickable",
    );
    await expect(page.getByTestId("framework-setup-note")).toContainText(
        "https://fragiola.com/r/vue/{name}.json",
    );
    await expect(page.locator("[data-base-option]")).toHaveCount(0);

    await page.goto("ui/examples/clickable/?code=1&framework=angular");
    await expect(page.getByTestId("setup")).toHaveText(
        "npx fragiola@latest add clickable",
    );
    await expect(page.getByTestId("framework-setup-note")).toHaveCount(0);

    await page.goto("ui/examples/clickable/?code=1&framework=react");
    await expect(page.getByTestId("setup")).toHaveText(
        "npx shadcn@latest add @fragiola/clickable",
    );
    await expect(page.getByTestId("framework-setup-note")).toHaveCount(0);
});

test("a project without a registry of its own installs the first framework's where it has no other", async ({
    page,
}) => {
    // dockable's Vue examples use ui's items: ui's Vue command
    await page.goto("dockable/examples/add-tabs/?code=1&framework=vue");
    await expect(page.getByTestId("setup")).toContainText(
        "npx shadcn-vue@latest add @fragiola/cn @fragiola/input",
    );
});

test("the Blocks page's install command follows the framework", async ({
    page,
}) => {
    await withFramework(page, "vue");
    await page.goto("ui/blocks/settings/");
    const block = page.locator('[data-block="settings-panel"]');
    await expect(block.getByTestId("copy-install")).toContainText(
        "npx shadcn-vue@latest add @fragiola/settings-panel",
    );
    await expect(
        page.getByTestId("framework-registry-note").first(),
    ).toHaveAttribute("data-framework", "vue");
    await expect(block.locator("[data-base-option]")).toHaveCount(0);
});

test("the Blocks page in Angular", async ({ page }) => {
    await withFramework(page, "angular");
    await page.goto("ui/blocks/settings/");
    const block = page.locator('[data-block="settings-panel"]');
    await expect(block.getByTestId("copy-install")).toContainText(
        "npx fragiola@latest add settings-panel",
    );
    await expect(page.getByTestId("framework-registry-note")).toHaveCount(0);
});

test("/r/vue/ and /r/angular/ are served with every item of /r/", {
    tag: "@serve",
}, async ({ request }) => {
    const names = async (path: string) => {
        const response = await request.get(path);
        expect(response.ok()).toBe(true);
        const index = (await response.json()) as { items: { name: string }[] };
        return index.items.map((item) => item.name).sort();
    };
    const react = await names("r/index.json");
    expect(react.length).toBeGreaterThan(0);
    expect(await names("r/vue/index.json")).toEqual(react);
    expect(await names("r/angular/index.json")).toEqual(react);
    const button = await request.get("r/vue/clickable.json");
    expect(button.ok()).toBe(true);
    expect(((await button.json()) as { name: string }).name).toBe("clickable");
});
