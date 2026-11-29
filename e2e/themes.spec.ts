import { expect, test } from "@playwright/test";
import { DOCKABLE, embed, openExample, setSiteTheme } from "./helpers";

// The example themes (§4, §5.1), ported from dockable's docs e2e/themes.spec.ts: every theme of
// examples.json reaches the embed before its first paint and paints a different floor, from either
// site theme; picking a theme of the other scheme switches the site's theme with it (AGENTS.md
// rule 4); a missing or unknown theme is the first theme of the site's scheme (dark by default).

const floor = (page: import("@playwright/test").Page) =>
    embed(page.getByTestId("stage"))
        .locator("body")
        .evaluate((el) => getComputedStyle(el).backgroundColor);

for (const site of ["light", "dark"] as const) {
    test(`the themes paint different floors (site ${site})`, async ({
        page,
    }) => {
        await setSiteTheme(page, site);
        // one embed, every theme through the switcher (each theme's `?theme=` first paint: below)
        await openExample(page, "dockable", "hello-layout");
        const seen = new Set<string>();
        for (const theme of DOCKABLE.examples.themes) {
            await page.locator(`[data-theme-option="${theme.name}"]`).click();
            await expect(page.getByTestId("stage")).toHaveAttribute(
                "data-example-theme",
                theme.name,
            );
            const html = embed(page.getByTestId("stage")).locator("html");
            await expect(html).toHaveAttribute(
                "data-example-theme",
                theme.name,
            );
            await expect(html).toHaveAttribute("data-theme", theme.scheme);
            // the site follows the picked theme's scheme
            const site = page.locator("html");
            if (theme.scheme === "dark") {
                await expect(site).toHaveClass(/\bdark\b/);
            } else {
                await expect(site).not.toHaveClass(/\bdark\b/);
            }
            seen.add(await floor(page));
        }
        expect(seen.size).toBe(DOCKABLE.examples.themes.length);
    });
}

test("every theme is applied before the embed's first paint", {
    tag: "@serve",
}, async ({ page }) => {
    // the pre-paint script ran if the attribute is there when the document is parsed
    for (const theme of DOCKABLE.examples.themes) {
        await page.goto(
            `dockable/embed/react/?id=hello-layout&theme=${theme.name}`,
            { waitUntil: "commit" },
        );
        await page.waitForFunction(() => document.body !== null);
        expect(
            await page.evaluate(() => ({
                theme: document.documentElement.dataset.exampleTheme,
                scheme: document.documentElement.dataset.theme,
            })),
            theme.name,
        ).toEqual({ theme: theme.name, scheme: theme.scheme });
    }
});

test("an unknown ?theme= in the URL is ignored", async ({ page }) => {
    await page.goto("dockable/examples/hello-layout/?theme=sepia");
    // the site opens in dark: the first dark theme of examples.json
    await expect(page.getByTestId("stage")).toHaveAttribute(
        "data-example-theme",
        "dark",
    );
});
