import { expect, test } from "@playwright/test";
import {
    collectErrors,
    embed,
    expectReady,
    recordMessages,
    setSiteTheme,
} from "./helpers";

// Contract v1.1: the landing vocabulary (§3.4) and the project's footer (§3.5), the sidebar's
// collapsible sections (§3.1), the docs pages' breadcrumb and page footer (embeds addressed by
// their directory, §5.1: embeds.spec.ts). The fixtures' landings use every piece: ui's the grid
// hero, the numbered features and sections with an eyebrow; dockable's the {examples} token, the
// showcase, four features across and the struck-out pills.

test("the hero: eyebrow, grid background, actions by variant and icon", async ({
    page,
}) => {
    const errors = collectErrors(page);
    await page.goto("ui/");
    const hero = page.getByTestId("hero");
    await expect(hero.getByTestId("eyebrow")).toHaveText(
        "Base UI · Tailwind v4 · copy & paste",
    );
    await expect(hero.getByTestId("eyebrow")).toHaveCSS(
        "text-transform",
        "uppercase",
    );
    await expect(hero).toHaveAttribute("data-background", "grid");
    await expect(hero.getByTestId("hero-grid")).toBeAttached();
    // the primary action: Fragiola UI's solid button in palette-blue, with its arrow
    const primary = hero.getByRole("link", { name: "Read the documentation" });
    await expect(primary).toHaveAttribute("data-variant", "primary");
    await expect(primary).toHaveClass(/\bpalette-blue\b/);
    await expect(primary.locator("svg")).toHaveCount(1);
    const background = await primary.evaluate(
        (link) => getComputedStyle(link).backgroundColor,
    );
    expect(background).not.toBe("rgba(0, 0, 0, 0)");
    await expect(hero.getByRole("link", { name: "Examples" })).toHaveAttribute(
        "data-variant",
        "secondary",
    );
    // dockable's: no background, {examples} counted, an external ghost action
    await page.goto("dockable/");
    const other = page.getByTestId("hero");
    await expect(other.getByRole("heading", { level: 1 })).toHaveText(
        "Dockable panels, without a single line of CSS from us.",
    );
    await expect(other).toHaveAttribute("data-background", "none");
    await expect(other.getByTestId("hero-grid")).toHaveCount(0);
    // examples, then the agent (v1.7: /ai is the site's AI agents docs), then the docs
    const browse = other.getByRole("link", { name: "Browse the 13 examples" });
    await expect(browse).toHaveAttribute("data-variant", "primary");
    await expect(browse).toHaveAttribute("href", "/dockable/examples/");
    const agent = other.getByRole("link", { name: "Set up your agent" });
    await expect(agent).toHaveAttribute("data-variant", "secondary");
    await expect(agent).toHaveAttribute("href", "/ai/docs/mcp/");
    const docs = other.getByRole("link", { name: "Read the docs" });
    await expect(docs).toHaveAttribute("data-variant", "ghost");
    await expect(docs).toHaveAttribute(
        "href",
        "/dockable/docs/getting-started/installation/",
    );
    const github = other.getByRole("link", { name: "GitHub" });
    await expect(github).toHaveAttribute(
        "href",
        "https://github.com/fragiola/dockable",
    );
    await expect(github).toHaveAttribute("data-variant", "ghost");
    await expect(github).toHaveAttribute("target", "_blank");
    await expect(github).toHaveAttribute("rel", "noreferrer noopener");
    expect(errors).toEqual([]);
});

test("sections with an eyebrow, numbered features, the entrance on scroll", async ({
    page,
}) => {
    await page.goto("ui/");
    const sections = page.getByTestId("landing-section");
    await expect(sections).toHaveCount(3);
    const why = sections.first();
    await expect(why.getByTestId("eyebrow")).toHaveText("Why it exists");
    await expect(why.getByRole("heading", { level: 2 })).toHaveText(
        "Three problems, three decisions",
    );
    const features = why.getByTestId("features");
    await expect(features).toHaveAttribute("data-columns", "3");
    // 01, 02, 03 from a CSS counter: drawn (the computed content is the counter itself)
    const numbers = await features
        .locator("[data-feature-number]")
        .evaluateAll((spans) =>
            spans.map((span) => ({
                content: getComputedStyle(span, "::before").content,
                width: span.getBoundingClientRect().width,
            })),
        );
    expect(numbers).toHaveLength(3);
    for (const number of numbers) {
        expect(number.content).toBe(
            "counter(landing-feature, decimal-leading-zero)",
        );
        expect(number.width).toBeGreaterThan(0);
    }
    // three across
    const tops = await features
        .locator("li")
        .evaluateAll((items) =>
            items.map((item) => Math.round(item.getBoundingClientRect().top)),
        );
    expect(new Set(tops).size).toBe(1);
    // the entrance is a scroll-driven animation
    await expect(why.locator(".landing-reveal").first()).toHaveCSS(
        "animation-name",
        "landing-reveal",
    );
});

test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("the entrance does not run", async ({ page }) => {
        await page.goto("ui/");
        const reveal = page.locator(".landing-reveal").first();
        await expect(reveal).toHaveCSS("animation-name", "none");
        await expect(reveal).toHaveCSS("opacity", "1");
    });
});

test("four features across, struck-out pills", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("dockable/");
    const features = page.getByTestId("features");
    await expect(features).toHaveAttribute("data-columns", "4");
    await expect(features.locator("li")).toHaveCount(4);
    const tops = await features
        .locator("li")
        .evaluateAll((items) =>
            items.map((item) => Math.round(item.getBoundingClientRect().top)),
        );
    expect(new Set(tops).size).toBe(1);
    // not numbered
    await expect(
        features.locator("[data-feature-number]").first(),
    ).toBeHidden();
    const pills = page.getByTestId("pills");
    await expect(pills).toHaveAttribute("data-strike", "");
    await expect(pills.locator("li s")).toHaveText([
        "CSS",
        "Icons",
        "Text",
        "Rendered menus",
    ]);
    await expect(pills.locator("s").first()).toHaveCSS(
        "text-decoration-line",
        "line-through",
    );
});

test("the showcase: a live demo, the theme switcher over it, of the site's scheme, and See the code", async ({
    page,
}) => {
    const errors = collectErrors(page);
    await recordMessages(page);
    await setSiteTheme(page, "light");
    await page.goto("dockable/");
    const showcase = page.locator('[data-variant="showcase"]');
    await expect(showcase).toContainText("Same markup, four themes:");
    await expectReady(showcase);
    // no toolbar, no code panel: the theme switcher and a link to the gallery
    await expect(showcase.getByTestId("toggle-code")).toHaveCount(0);
    await expect(embed(showcase).getByRole("heading")).toHaveText(
        "Hello layout",
    );
    const options = showcase.locator("[data-theme-option]");
    await expect(options).toHaveCount(4);
    // swatches; the page's theme (terminal, dark) is set aside on a light site: the first
    // light theme (AGENTS.md rule 4)
    await expect(
        options.first().locator("span[aria-hidden] > span"),
    ).not.toHaveCount(0);
    await expect(
        showcase.locator('[data-theme-option="light"]'),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(embed(showcase).locator("html")).toHaveAttribute(
        "data-example-theme",
        "light",
    );
    // the site goes dark: the page's theme comes back, by message
    await page.locator("[data-theme-toggle]:visible").first().click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(embed(showcase).locator("html")).toHaveAttribute(
        "data-example-theme",
        "terminal",
    );
    // a swatch of the other scheme switches the site's theme too, without a reload
    await showcase.locator('[data-theme-option="paper"]').click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await expect(embed(showcase).locator("html")).toHaveAttribute(
        "data-example-theme",
        "paper",
    );
    // back to dark, the page's theme comes back: the picked paper is set aside, not the page's
    await page.locator("[data-theme-toggle]:visible").first().click();
    await expect(embed(showcase).locator("html")).toHaveAttribute(
        "data-example-theme",
        "terminal",
    );
    await page.locator("[data-theme-toggle]:visible").first().click();
    await expect(embed(showcase).locator("html")).toHaveAttribute(
        "data-example-theme",
        "paper",
    );
    // messages arrive in order: the site's dark, the switcher's, then the toggles' (no reload)
    const sent = await embed(showcase)
        .locator("html")
        .evaluate(() =>
            (
                window as unknown as { messages: { type: string }[] }
            ).messages.filter((m) => m.type === "fragiola:example:theme"),
        );
    expect(sent).toEqual([
        { type: "fragiola:example:theme", theme: "terminal" },
        { type: "fragiola:example:theme", theme: "paper" },
        { type: "fragiola:example:theme", theme: "terminal" },
        { type: "fragiola:example:theme", theme: "paper" },
    ]);
    expect(errors).toEqual([]);
    const code = showcase.getByTestId("see-the-code");
    await expect(code).toHaveText("See the code →");
    await expect(code).toHaveAttribute(
        "href",
        "/dockable/examples/hello-layout/?theme=paper&code=1",
    );
    await code.click();
    await expect(page).toHaveURL(/\/dockable\/examples\/hello-layout\/\?/);
    await expect(
        page.getByRole("complementary", { name: "Example code" }),
    ).toBeVisible();
    await expect(page.locator('[data-theme-option="paper"]')).toHaveAttribute(
        "aria-pressed",
        "true",
    );
});

test("the adapters row above the showcase: marks in order, links to the docs in a framework", async ({
    page,
}) => {
    const errors = collectErrors(page);
    await page.goto("dockable/");
    // project.json's adapters (v1.5), in its order; dockable's docs cover React and Vue only
    const row = page.getByRole("list", { name: "Available for" });
    await expect(row.getByRole("listitem")).toHaveText([
        "Vanilla JS",
        "React",
        "Vue",
        "Angular",
    ]);
    for (const name of ["vanilla", "react", "vue", "angular"]) {
        await expect(row.locator(`[data-logo="${name}"]`)).toHaveCount(1);
    }
    await expect(row.getByRole("link")).toHaveText(["React", "Vue"]);
    await expect(
        row.locator('[data-adapter="vanilla"]').getByRole("link"),
    ).toHaveCount(0);
    // above the demo, compact, in the showcase's column
    const rowBox = await row.boundingBox();
    const frame = await page
        .locator("[data-variant=showcase] .palette-surface")
        .boundingBox();
    expect(rowBox && frame && rowBox.y + rowBox.height < frame.y).toBe(true);
    expect(rowBox?.height).toBeLessThanOrEqual(40);
    // a framework opens the docs in it
    await row.getByRole("link", { name: "Vue docs" }).click();
    await expect(page).toHaveURL(/\/dockable\/docs\//);
    await expect(page.getByTestId("framework-select").first()).toHaveValue(
        "vue",
    );
    expect(
        await page.evaluate(() => localStorage.getItem("@fragiola:framework")),
    ).toBe("vue");
    expect(errors).toEqual([]);
});

test("the adapters row wraps on a phone, no horizontal scroll", async ({
    page,
}) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("dockable/");
    await expect(page.getByTestId("adapters")).toBeVisible();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
    ).toBe(true);
});

test("no adapters row on a landing without a showcase", async ({ page }) => {
    await page.goto("ui/");
    await expect(page.getByTestId("hero")).toBeVisible();
    await expect(page.getByTestId("adapters")).toHaveCount(0);
});

test("the agent band on every landing, once, after the showcase (else the hero)", async ({
    page,
}) => {
    // v1.7 (§3.5): www's, the same on every landing; dockable, data-grid, primitives, calendar,
    // gantt, query-builder, pivot-table, command-bus and charts have a showcase
    const after = {
        dockable: '[data-variant="showcase"]',
        "data-grid": '[data-variant="showcase"]',
        ui: '[data-testid="hero"]',
        tree: '[data-testid="hero"]',
        dnd: '[data-testid="hero"]',
        "grid-layout": '[data-testid="hero"]',
        splitter: '[data-testid="hero"]',
        flow: '[data-testid="hero"]',
        primitives: '[data-variant="showcase"]',
        calendar: '[data-variant="showcase"]',
        gantt: '[data-variant="showcase"]',
        "query-builder": '[data-variant="showcase"]',
        "pivot-table": '[data-variant="showcase"]',
        "command-bus": '[data-variant="showcase"]',
        charts: '[data-variant="showcase"]',
    };
    for (const [slug, previous] of Object.entries(after)) {
        await page.goto(`${slug}/`);
        const band = page.getByTestId("agent-band");
        await expect(band).toHaveCount(1);
        await expect(band.getByRole("heading", { level: 2 })).toHaveText(
            "Docs are for reading. Your agent can just know it.",
        );
        const mcp = band.getByRole("link", { name: "Set up the MCP server" });
        await expect(mcp).toHaveAttribute("href", "/ai/docs/mcp/");
        await expect(mcp).toHaveAttribute("data-variant", "primary");
        await expect(
            band.getByRole("link", { name: "Install the agent skills" }),
        ).toHaveAttribute("href", "/ai/docs/skills/");
        // the landing's next top-level piece after the showcase (or the hero)
        const placed = await page.evaluate((selector) => {
            const top = (element: Element | null) =>
                element?.closest(".landing > *") ?? null;
            const before = top(document.querySelector(selector));
            const band = top(
                document.querySelector('[data-testid="agent-band"]'),
            );
            return before !== null && before.nextElementSibling === band;
        }, previous);
        expect(placed, slug).toBe(true);
    }
});

test("the project's footer, on the landing and on every docs page", async ({
    page,
}) => {
    for (const path of ["dockable/", "dockable/docs/guides/popouts/"]) {
        await page.goto(path);
        const footer = page.getByTestId("project-footer");
        await expect(footer).toBeVisible();
        await expect(
            footer.getByRole("link", { name: "Dockable", exact: true }),
        ).toHaveAttribute("href", "/dockable/");
        await expect(footer).toContainText(
            "A headless layout manager for dockable panels",
        );
        // the first sidebar section
        const first = footer.getByRole("navigation", {
            name: "Getting started",
        });
        await expect(first.getByRole("link")).toHaveText([
            "Installation",
            "Your first layout",
        ]);
        await expect(
            first.getByRole("link", { name: "Installation" }),
        ).toHaveAttribute(
            "href",
            "/dockable/docs/getting-started/installation/",
        );
        await expect(
            footer.getByRole("link", { name: "GitHub" }),
        ).toHaveAttribute("href", "https://github.com/fragiola/dockable");
    }
    // below the page, not above it
    const footerTop = await page
        .getByTestId("project-footer")
        .evaluate((footer) => footer.getBoundingClientRect().top);
    const titleTop = await page
        .getByRole("heading", { level: 1 })
        .evaluate((title) => title.getBoundingClientRect().top);
    expect(footerTop).toBeGreaterThan(titleTop);
});

test("collapsible sidebar sections: closed, open by default, open on their own pages", async ({
    page,
}) => {
    await page.goto("ui/docs/getting-started/installation/");
    const sidebar = page.locator("#nd-sidebar");
    // Atoms: collapsible, defaultOpen; Menus: collapsible, closed
    await expect(
        sidebar.getByRole("link", { name: "Clickable" }),
    ).toBeVisible();
    await expect(
        sidebar.getByRole("link", { name: "Dropdown Menu" }),
    ).toBeHidden();
    await sidebar.getByRole("button", { name: "Menus" }).click();
    await expect(
        sidebar.getByRole("link", { name: "Dropdown Menu" }),
    ).toBeVisible();
    // a section that does not fold has no button
    await expect(
        sidebar.getByRole("button", { name: "Getting Started" }),
    ).toHaveCount(0);
    // the current page's section always opens
    await page.goto("ui/docs/menus/dropdown-menu/");
    await expect(
        sidebar.getByRole("link", { name: "Dropdown Menu" }),
    ).toBeVisible();
});

test("a docs page: the section above the title, the next page's description below", async ({
    page,
}) => {
    await page.goto("dockable/docs/getting-started/installation/");
    const article = page.locator("#nd-page");
    const title = article.getByRole("heading", { level: 1 });
    const crumb = article.getByText("Getting started", { exact: true });
    await expect(crumb).toBeVisible();
    const [crumbTop, titleTop] = await Promise.all([
        crumb.evaluate((node) => node.getBoundingClientRect().top),
        title.evaluate((node) => node.getBoundingClientRect().top),
    ]);
    expect(crumbTop).toBeLessThan(titleTop);
    const next = article.getByRole("link", {
        name: /^Your first layout From a JSON/,
    });
    await expect(next).toContainText(
        "From a JSON model to a resizable, draggable layout",
    );
    await next.click();
    await expect(page).toHaveURL(
        /\/dockable\/docs\/getting-started\/first-layout\/$/,
    );
});

test("query-builder's showcase, the nested groups, in every framework", async ({
    browser,
}) => {
    // the query-builder fixture's showcase is its `nested-groups` (theme `light`), a flow example
    // with no overlay, embedded by React, Vue and Angular (fixtures/README.md). The site opens in
    // dark: the page's light theme is set aside for the first dark one (AGENTS.md rule 4)
    for (const framework of ["react", "vue", "angular"]) {
        const page = await browser.newPage();
        await page.addInitScript((chosen) => {
            if (window === window.top) {
                localStorage.setItem("@fragiola:framework", chosen);
            }
        }, framework);
        const errors = collectErrors(page);
        await page.goto("query-builder/");
        const block = page.locator(
            '[data-example="nested-groups"][data-variant="showcase"]',
        );
        const frame = await expectReady(block);
        await expect(frame).toHaveAttribute("data-framework", framework);
        await expect(embed(block).getByTestId("stage")).toHaveAttribute(
            "data-example-theme",
            "dark",
        );
        expect(errors).toEqual([]);
        await page.close();
    }
});

test("gantt's showcase, the project plan, in every framework", async ({
    browser,
}) => {
    // the gantt fixture's showcase is its `project-plan` (theme `light`), a fill example with no
    // overlay, embedded by React, Vue and Angular (fixtures/README.md). The site opens in dark:
    // the page's light theme is set aside for the first dark one (AGENTS.md rule 4)
    for (const framework of ["react", "vue", "angular"]) {
        const page = await browser.newPage();
        await page.addInitScript((chosen) => {
            if (window === window.top) {
                localStorage.setItem("@fragiola:framework", chosen);
            }
        }, framework);
        const errors = collectErrors(page);
        await page.goto("gantt/");
        const block = page.locator(
            '[data-example="project-plan"][data-variant="showcase"]',
        );
        const frame = await expectReady(block);
        await expect(frame).toHaveAttribute("data-framework", framework);
        await expect(embed(block).getByTestId("stage")).toHaveAttribute(
            "data-example-theme",
            "dark",
        );
        expect(errors).toEqual([]);
        await page.close();
    }
});

test("pivot-table's showcase, the full UI, in every framework", async ({
    browser,
}) => {
    // the pivot-table fixture's showcase is its `full-ui` (theme `light`), a flow example with no
    // overlay, embedded by React, Vue and Angular (fixtures/README.md). The site opens in dark:
    // the page's light theme is set aside for the first dark one (AGENTS.md rule 4)
    for (const framework of ["react", "vue", "angular"]) {
        const page = await browser.newPage();
        await page.addInitScript((chosen) => {
            if (window === window.top) {
                localStorage.setItem("@fragiola:framework", chosen);
            }
        }, framework);
        const errors = collectErrors(page);
        await page.goto("pivot-table/");
        const block = page.locator(
            '[data-example="full-ui"][data-variant="showcase"]',
        );
        const frame = await expectReady(block);
        await expect(frame).toHaveAttribute("data-framework", framework);
        await expect(embed(block).getByTestId("stage")).toHaveAttribute(
            "data-example-theme",
            "dark",
        );
        expect(errors).toEqual([]);
        await page.close();
    }
});

test("command-bus's showcase, the concurrency playground, in every framework", async ({
    browser,
}) => {
    // the command-bus fixture's showcase is its `concurrency-playground` (theme `light`), a fill
    // example with no overlay, embedded by React, Vue, Angular and Svelte (fixtures/README.md).
    // The site opens in dark: the page's light theme is set aside for the first dark one
    // (AGENTS.md rule 4)
    for (const framework of ["react", "vue", "angular", "svelte"]) {
        const page = await browser.newPage();
        await page.addInitScript((chosen) => {
            if (window === window.top) {
                localStorage.setItem("@fragiola:framework", chosen);
            }
        }, framework);
        const errors = collectErrors(page);
        await page.goto("command-bus/");
        const block = page.locator(
            '[data-example="concurrency-playground"][data-variant="showcase"]',
        );
        const frame = await expectReady(block);
        await expect(frame).toHaveAttribute("data-framework", framework);
        await expect(embed(block).getByTestId("stage")).toHaveAttribute(
            "data-example-theme",
            "dark",
        );
        expect(errors).toEqual([]);
        await page.close();
    }
});

test("charts' showcase, the composed line, in React", async ({ page }) => {
    // the charts fixture's showcase is its `composed-line` (theme `light`), a flow example with no
    // overlay, embedded by React only (fixtures/README.md). The site opens in dark: the page's
    // light theme is set aside for the first dark one (AGENTS.md rule 4)
    const errors = collectErrors(page);
    await page.goto("charts/");
    const block = page.locator(
        '[data-example="composed-line"][data-variant="showcase"]',
    );
    const frame = await expectReady(block);
    await expect(frame).toHaveAttribute("data-framework", "react");
    await expect(embed(block).getByTestId("stage")).toHaveAttribute(
        "data-example-theme",
        "dark",
    );
    expect(errors).toEqual([]);
});
