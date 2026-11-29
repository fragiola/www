import { expect, type Locator, type Page, test } from "@playwright/test";
import { collectErrors, DOCKABLE, embed, expectReady, UI } from "./helpers";

// The Blocks page (contract v1.9, §2): /<slug>/blocks/ (Featured) and /<slug>/blocks/<category>/
// for a project whose project.json declares `blocks` (ui's fixture: authentication with
// login-form and sign-in-dialog, settings with settings-panel of three files; all three
// featured, the dialog first). Category chips link the pages; each block has a viewer: the
// preview's width (100% / 768 / 375, a drag handle, its keys), Preview / Code with a file tree,
// the install command's copy, theme, base, Reset, Fullscreen, and a dialog promoted over the
// page. The frames are created near the viewport only. A project without blocks has none of it.

const BLOCKS = UI.project.blocks;

const block = (page: Page, id: string) => page.locator(`[data-block="${id}"]`);
const preview = (scope: Locator) => scope.getByTestId("preview");
const handle = (scope: Locator) => scope.getByTestId("resize-handle");
const widthOf = async (locator: Locator) =>
    (await locator.boundingBox())?.width ?? 0;
const chips = (page: Page) =>
    page.getByRole("navigation", { name: "Block categories" });

test("the fixture declares blocks", () => {
    expect(BLOCKS?.categories.map((c) => c.id)).toEqual([
        "authentication",
        "settings",
    ]);
    expect(DOCKABLE.project.blocks).toBeUndefined();
});

test("the chips link Featured and each category, the current one marked", async ({
    page,
}) => {
    const errors = collectErrors(page);
    await page.goto("ui/blocks/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        BLOCKS?.title ?? "",
    );
    await expect(page.getByTestId("blocks-page")).toContainText(
        BLOCKS?.description ?? "",
    );
    const links = chips(page).getByRole("link");
    await expect(links).toHaveText(["Featured", "Authentication", "Settings"]);
    await expect(links.nth(0)).toHaveAttribute("aria-current", "page");
    await expect(links.nth(0)).toHaveAttribute("href", "/ui/blocks/");
    // Featured, in `featured` order
    await expect(page.locator("[data-block]")).toHaveCount(3);
    expect(
        await page
            .locator("[data-block]")
            .evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute("data-block")),
            ),
    ).toEqual(BLOCKS?.featured);

    await links.nth(1).click();
    await expect(page).toHaveURL(/\/ui\/blocks\/authentication\/$/);
    await expect(
        chips(page).getByRole("link", { name: "Authentication" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
        chips(page).getByRole("link", { name: "Featured" }),
    ).not.toHaveAttribute("aria-current", /.*/);
    await expect(page.getByTestId("blocks-page")).toContainText(
        BLOCKS?.categories[0]?.description ?? "",
    );
    expect(
        await page
            .locator("[data-block]")
            .evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute("data-block")),
            ),
    ).toEqual(["login-form", "sign-in-dialog"]);

    await chips(page).getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/ui\/blocks\/settings\/$/);
    await expect(page.locator("[data-block]")).toHaveCount(1);
    // a block's title is a permalink to its anchor
    await expect(
        block(page, "settings-panel").getByRole("link", {
            name: "Settings panel",
        }),
    ).toHaveAttribute("href", "#settings-panel");
    expect(errors).toEqual([]);
});

test("a block opened by its anchor", async ({ page }) => {
    await page.goto("ui/blocks/authentication/#sign-in-dialog");
    await expect(block(page, "sign-in-dialog")).toBeInViewport();
});

test("the block examples are not in the gallery", async ({ page }) => {
    await page.goto("ui/examples/clickable/");
    const list = page.getByRole("navigation", { name: "Examples" });
    await expect(list.getByRole("link", { name: "Clickable" })).toBeVisible();
    for (const id of ["login-form", "sign-in-dialog", "settings-panel"]) {
        await expect(
            page.locator(`a[href^="/ui/examples/${id}/"]`),
        ).toHaveCount(0);
    }
    const response = await page.goto("ui/examples/login-form/");
    expect(response?.status()).toBe(404);
});

test("the frames are created near the viewport, not all at once", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("ui/blocks/");
    await expectReady(block(page, "sign-in-dialog"));
    // the last block is far below: a placeholder of its height, no frame yet
    await expect(
        block(page, "login-form").getByTestId("block-placeholder"),
    ).toHaveCount(1);
    expect(await page.locator("iframe").count()).toBeLessThan(3);
    await block(page, "login-form").scrollIntoViewIfNeeded();
    await expectReady(block(page, "login-form"));
    await expect(page.locator("iframe")).toHaveCount(3);
    // at the example's height
    const height = UI.manifests.react?.examples.find(
        (example) => example.id === "login-form",
    )?.height;
    expect(
        (
            await block(page, "login-form")
                .getByTestId("example-frame")
                .boundingBox()
        )?.height,
    ).toBe(height);
});

test("Desktop, Tablet and Mobile set the preview's width", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("ui/blocks/settings/");
    const scope = block(page, "settings-panel");
    await expectReady(scope);
    const full = await widthOf(preview(scope));
    expect(full).toBeGreaterThan(900);
    const toggle = scope.getByTestId("viewport-toggle");
    await expect(
        toggle.getByRole("button", { name: "Desktop" }),
    ).toHaveAttribute("aria-pressed", "true");
    for (const [name, width] of [
        ["Tablet", 768],
        ["Mobile", 375],
    ] as const) {
        await toggle.getByRole("button", { name }).click();
        await expect(toggle.getByRole("button", { name })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        await expect.poll(() => widthOf(preview(scope))).toBe(width);
        await expect(handle(scope)).toHaveAttribute(
            "aria-valuenow",
            String(width),
        );
        // the frame follows, without a reload
        await expect
            .poll(() => widthOf(scope.locator("iframe")))
            .toBeLessThanOrEqual(width);
    }
    await toggle.getByRole("button", { name: "Desktop" }).click();
    await expect.poll(() => widthOf(preview(scope))).toBe(full);
});

test("the handle resizes the preview by dragging and by keyboard", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("ui/blocks/settings/");
    const scope = block(page, "settings-panel");
    await expectReady(scope);
    const separator = page.getByRole("separator", {
        name: /Resize the preview of Settings panel/,
    });
    await expect(separator).toHaveAttribute("aria-orientation", "vertical");
    await expect(separator).toHaveAttribute(
        "aria-controls",
        (await preview(scope).getAttribute("id")) ?? "",
    );
    const full = await widthOf(preview(scope));
    await expect(separator).toHaveAttribute("aria-valuenow", String(full));

    // dragged 300px towards the start, across the frame
    const box = await separator.boundingBox();
    if (!box) throw new Error("no handle");
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 150, y, { steps: 5 });
    await page.mouse.move(box.x + box.width / 2 - 300, y, { steps: 5 });
    await page.mouse.up();
    await expect
        .poll(() => widthOf(preview(scope)))
        .toBeCloseTo(full - 300, -1);
    // no preset matches a dragged width
    await expect(
        scope.getByTestId("viewport-toggle").locator('[aria-pressed="true"]'),
    ).toHaveCount(0);

    // the keys: arrows by 16px (Shift: 64), Home the minimum, End the whole row
    await separator.focus();
    const now = Number(await separator.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowLeft");
    await expect(separator).toHaveAttribute("aria-valuenow", String(now - 16));
    await page.keyboard.press("Shift+ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", String(now + 48));
    await page.keyboard.press("Home");
    await expect(separator).toHaveAttribute("aria-valuenow", "320");
    await expect.poll(() => widthOf(preview(scope))).toBe(320);
    await page.keyboard.press("End");
    await expect(
        scope
            .getByTestId("viewport-toggle")
            .getByRole("button", { name: "Desktop" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => widthOf(preview(scope))).toBe(full);
});

test("Code shows a file tree for a block of several files, tabs-free", async ({
    page,
}) => {
    await page.goto("ui/blocks/settings/");
    const scope = block(page, "settings-panel");
    await scope.getByTestId("view-code").click();
    await expect(scope.getByTestId("view-code")).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    await expect(preview(scope)).toBeHidden();
    const tree = scope.getByTestId("file-tree");
    await expect(tree).toBeVisible();
    await expect(tree.getByRole("button")).toHaveText([
        "index.tsx",
        "profile.tsx",
        "notifications.tsx",
    ]);
    await expect(scope.getByRole("tab")).toHaveCount(0);
    await expect(scope.getByTestId("code-file")).toHaveAttribute(
        "data-path",
        "blocks/settings-panel/index.tsx",
    );
    await tree.getByRole("button", { name: "profile.tsx" }).click();
    await expect(
        tree.getByRole("button", { name: "profile.tsx" }),
    ).toHaveAttribute("aria-current", "true");
    await expect(scope.getByTestId("code-file")).toHaveAttribute(
        "data-path",
        "blocks/settings-panel/profile.tsx",
    );
    await expect(scope.getByTestId("code-file")).toContainText("ProfileForm");
    // back to the preview: the frame was kept
    await scope.getByTestId("view-preview").click();
    await expect(preview(scope)).toBeVisible();

    // a block of one file: no tree
    await page.goto("ui/blocks/authentication/");
    const login = block(page, "login-form");
    await login.getByTestId("view-code").click();
    await expect(login.getByTestId("code-file")).toHaveAttribute(
        "data-path",
        "blocks/login-form.tsx",
    );
    await expect(login.getByTestId("file-tree")).toHaveCount(0);
});

test("the install command is copied for the block's item", async ({
    page,
    context,
}) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("ui/blocks/settings/");
    const copy = block(page, "settings-panel").getByTestId("copy-install");
    await expect(copy).toContainText(
        "npx shadcn@latest add @fragiola/settings-panel",
    );
    await copy.click();
    await expect(copy).toHaveAttribute("data-copied", "");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "npx shadcn@latest add @fragiola/settings-panel",
    );
});

test("theme, base and Reset", async ({ page }) => {
    await page.goto("ui/blocks/settings/");
    const scope = block(page, "settings-panel");
    await expectReady(scope);
    // the theme reaches the embed without a reload
    await scope.locator('[data-theme-option="dark"]').click();
    await expect(embed(scope).locator("html")).toHaveAttribute(
        "data-example-theme",
        "dark",
    );
    // a theme of the other scheme switches the site's theme with it (AGENTS.md rule 4)
    await scope.locator('[data-theme-option="light"]').click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await expect(embed(scope).locator("html")).toHaveAttribute(
        "data-example-theme",
        "light",
    );
    // and the site's toggle re-themes the block, by message
    await page.locator("[data-theme-toggle]:visible").first().click();
    await expect(embed(scope).locator("html")).toHaveAttribute(
        "data-example-theme",
        "dark",
    );

    // Reset remounts the example
    await embed(scope).getByTestId("counter").click();
    await expect(embed(scope).getByTestId("counter")).toHaveText("Count: 1");
    await scope.getByTestId("reset").click();
    await expectReady(scope);
    await expect(embed(scope).getByTestId("counter")).toHaveText("Count: 0");

    // the base is site-wide: the frame loads the base's embed, the install note appears
    await scope.locator('[data-base-option="base"]').click();
    await expect(scope.locator('[data-base-option="base"]')).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    await expect(scope.locator("iframe")).toHaveAttribute(
        "src",
        /^\/ui\/embed\/react\/base\/\?id=settings-panel/,
    );
    await expectReady(scope);
    await expect(embed(scope).locator("html")).toHaveAttribute(
        "data-fixture-base",
        "base",
    );
    await expect(scope.getByTestId("base-registry-note")).toContainText(
        "/r/base/{name}.json",
    );
    // remembered on the next page
    await page.goto("ui/blocks/authentication/");
    await expect(
        block(page, "login-form").locator('[data-base-option="base"]'),
    ).toHaveAttribute("aria-pressed", "true");
});

test("Fullscreen lays the preview over the page; a block's dialog is promoted at a narrowed width", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("ui/blocks/authentication/");
    const scope = block(page, "sign-in-dialog");
    await scope.scrollIntoViewIfNeeded();
    const frame = await expectReady(scope);

    // narrowed to Mobile, the dialog still covers the whole page, the example in place
    await scope
        .getByTestId("viewport-toggle")
        .getByRole("button", { name: "Mobile" })
        .click();
    await expect.poll(() => widthOf(preview(scope))).toBe(375);
    const before = await embed(scope).getByTestId("example-root").boundingBox();
    await embed(scope).getByTestId("open-overlay").click();
    await expect(frame).toHaveAttribute("data-promoted", "");
    await expect(embed(scope).getByTestId("overlay-panel")).toHaveAttribute(
        "data-open",
        "",
    );
    const backdrop = await embed(scope)
        .getByTestId("overlay-backdrop")
        .boundingBox();
    expect(backdrop?.width).toBe(1280);
    expect(backdrop?.height).toBe(800);
    const after = await embed(scope).getByTestId("example-root").boundingBox();
    expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThanOrEqual(1);
    expect(
        Math.abs((after?.width ?? 0) - (before?.width ?? 0)),
    ).toBeLessThanOrEqual(1);
    await embed(scope).getByTestId("close-overlay").click();
    await expect(frame).not.toHaveAttribute("data-promoted", "");

    // Fullscreen: the preview over the whole page, Escape restores it
    await scope.getByTestId("fullscreen").click();
    await expect(scope.getByTestId("fullscreen")).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    const stage = scope.locator("[data-fullscreen]");
    await expect(stage).toHaveCSS("position", "fixed");
    expect(await stage.boundingBox()).toEqual({
        x: 0,
        y: 0,
        width: 1280,
        height: 800,
    });
    await page.keyboard.press("Escape");
    await expect(scope.locator("[data-fullscreen]")).toHaveCount(0);

    // from Code, Fullscreen shows the preview: never an empty stage
    await scope.getByTestId("view-code").click();
    await scope.getByTestId("fullscreen").click();
    await expect(scope.getByTestId("view-preview")).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    await expect(scope.locator("[data-fullscreen]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(scope.locator("[data-fullscreen]")).toHaveCount(0);
});

test("on a phone: previews full width, no width controls, chips scroll, no page overflow", async ({
    page,
}) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("ui/blocks/settings/");
    const scope = block(page, "settings-panel");
    await expectReady(scope);
    await expect(scope.getByTestId("viewport-toggle")).toBeHidden();
    await expect(handle(scope)).toBeHidden();
    const row = await scope
        .locator("[data-testid=preview]")
        .evaluate((node) => {
            const parent = node.parentElement?.getBoundingClientRect();
            return [node.getBoundingClientRect().width, parent?.width];
        });
    expect(row[0]).toBe(row[1]);
    // the chips scroll sideways, the current one in view
    const list = page.getByTestId("category-chips");
    await expect(list).toHaveCSS("overflow-x", "auto");
    const current = chips(page).getByRole("link", { name: "Settings" });
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(current).toBeInViewport({ ratio: 1 });
    // nothing wider than the viewport
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.goto("ui/blocks/");
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(errors).toEqual([]);
});

test("a project without blocks has no route and no link", {
    tag: "@serve",
}, async ({ page }) => {
    for (const path of ["dockable/blocks/", "dockable/blocks/featured/"]) {
        const response = await page.goto(path);
        expect(response?.status()).toBe(404);
    }
    await page.goto("dockable/");
    await expect(
        page.getByTestId("site-header").getByRole("link", { name: "Blocks" }),
    ).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("dockable/docs/getting-started/installation/");
    await expect(
        page
            .getByTestId("docs-sidebar-top")
            .getByRole("link", { name: "Blocks", exact: true }),
    ).toHaveCount(0);
});

test("the header and the docs link the Blocks page of a project that declares it", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("ui/");
    const site = page
        .getByTestId("site-header")
        .getByRole("navigation", { name: "Site" });
    await expect(
        site.getByRole("link", { name: "Blocks", exact: true }),
    ).toHaveAttribute("href", "/ui/blocks/");
    await page.goto("ui/blocks/settings/");
    await expect(
        site.getByRole("link", { name: "Blocks", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await page.goto("ui/docs/getting-started/installation/");
    const docsLink = page
        .getByTestId("docs-sidebar-top")
        .getByRole("link", { name: "Blocks", exact: true });
    await expect(docsLink).toHaveAttribute("href", "/ui/blocks/");
    // the four sections fit the sidebar
    const nav = page
        .getByTestId("docs-sidebar-top")
        .getByRole("navigation", { name: /sections/ });
    const navBox = await nav.boundingBox();
    const create = await nav
        .getByRole("link", { name: "Create", exact: true })
        .boundingBox();
    expect((create?.x ?? 0) + (create?.width ?? 0)).toBeLessThanOrEqual(
        (navBox?.x ?? 0) + (navBox?.width ?? 0),
    );

    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("ui/blocks/");
    await page
        .getByTestId("site-header")
        .getByRole("button", { name: /menu/i })
        .click();
    await expect(
        site.getByRole("link", { name: "Blocks", exact: true }),
    ).toHaveAttribute("aria-current", "page");
});
