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
        install: "npx shadcn@latest add @fragiola/settings-panel",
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
