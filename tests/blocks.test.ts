import { join } from "node:path";
import { expect, test } from "vitest";

// The Blocks page's data (v1.9, lib/projects.ts), from the fixtures: ui's block examples leave
// the gallery and are read by category, or in `featured` order for Featured.

process.env.FRAGIOLA_SOURCES = join(import.meta.dirname, "..", "fixtures");

const BLOCKS = ["login-form", "sign-in-dialog", "settings-panel"];

test("the gallery omits the block examples", async () => {
    const { getGallery, getProject } = await import("../lib/projects.ts");
    const ui = getProject("ui");
    if (!ui) throw new Error("no ui fixture");
    const ids = getGallery(ui).examples.map((example) => example.id);
    expect(ids).toContain("clickable");
    for (const id of BLOCKS) expect(ids).not.toContain(id);
});

test("the blocks of a category, and Featured in its order", async () => {
    const { getBlocks, getProject } = await import("../lib/projects.ts");
    const ui = getProject("ui");
    if (!ui) throw new Error("no ui fixture");
    expect(getBlocks(ui, "authentication").map((block) => block.id)).toEqual([
        "login-form",
        "sign-in-dialog",
    ]);
    const [settings] = getBlocks(ui, "settings");
    expect(settings).toMatchObject({
        id: "settings-panel",
        category: "settings",
        item: "settings-panel",
        install: [
            {
                framework: "react",
                command: "npx shadcn@latest add @fragiola/settings-panel",
                registries: {},
            },
            {
                framework: "vue",
                command: "npx shadcn-vue@latest add @fragiola/settings-panel",
                registries: {
                    "@fragiola": {
                        url: "https://fragiola.com/r/vue/{name}.json",
                    },
                },
            },
            {
                framework: "angular",
                command: "npx fragiola@latest add settings-panel",
                registries: {},
            },
        ],
    });
    expect(getBlocks(ui).map((block) => block.id)).toEqual([
        "sign-in-dialog",
        "settings-panel",
        "login-form",
    ]);
});

test("a project without blocks has none, and its examples stay in the gallery", async () => {
    const { getBlocks, getGallery, getProject } = await import(
        "../lib/projects.ts"
    );
    const dockable = getProject("dockable");
    if (!dockable) throw new Error("no dockable fixture");
    expect(getBlocks(dockable)).toEqual([]);
    expect(getGallery(dockable).examples.length).toBeGreaterThan(0);
});

test("a setup command in each framework, the first framework's where there is no other (v1.10)", async () => {
    const { getExample, getProject, installOptions } = await import(
        "../lib/projects.ts"
    );
    const ui = getProject("ui");
    if (!ui) throw new Error("no ui fixture");
    const clickable = getExample(ui, "clickable");
    expect(clickable?.variants.react?.setup).toBe(
        "npx shadcn@latest add @fragiola/clickable",
    );
    expect(clickable?.variants.react?.setupRegistries).toBeUndefined();
    expect(clickable?.variants.vue?.setup).toBe(
        "npx shadcn-vue@latest add @fragiola/clickable",
    );
    expect(clickable?.variants.vue?.setupRegistries).toEqual({
        "@fragiola": { url: "https://fragiola.com/r/vue/{name}.json" },
    });
    expect(clickable?.variants.angular?.setup).toBe(
        "npx fragiola@latest add clickable",
    );
    expect(clickable?.variants.angular?.setupRegistries).toBeUndefined();
    // several items: the word with {name} once per item
    expect(installOptions(["cn", "input"]).map((o) => o.command)).toEqual([
        "npx shadcn@latest add @fragiola/cn @fragiola/input",
        "npx shadcn-vue@latest add @fragiola/cn @fragiola/input",
        "npx fragiola@latest add cn input",
    ]);
});
