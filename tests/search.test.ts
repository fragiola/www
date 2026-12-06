import type { SortedResult } from "fumadocs-core/search";
import { expect, test } from "vitest";
import {
    SEARCH_PAGES_INDEX,
    searchSite,
    searchSpaceOf,
    searchTextIndex,
} from "../lib/search.ts";

// The site's search (lib/search.ts): which index files a search reads, and in what order its
// results come.

const SPACES = ["ui", "dockable", "ai"];

const result = (url: string): SortedResult => ({
    id: url,
    url,
    type: "page",
    content: url,
});

/** A search over fake indexes: `{ index: results }`; records the indexes read. */
function searching(indexes: Record<string, SortedResult[]>) {
    const read: string[] = [];
    return {
        read,
        run: (current: string | undefined, everywhere = false) =>
            searchSite({
                query: "term",
                current,
                everywhere,
                spaces: SPACES,
                searchIndex: (index) => {
                    read.push(index);
                    return Promise.resolve(indexes[index] ?? []);
                },
            }),
    };
}

test("the space of a path", () => {
    expect(searchSpaceOf("/dockable/docs/guides/popouts/", SPACES)).toBe(
        "dockable",
    );
    expect(searchSpaceOf("/ui/", SPACES)).toBe("ui");
    expect(searchSpaceOf("/", SPACES)).toBeUndefined();
    expect(searchSpaceOf("/r/button.json", SPACES)).toBeUndefined();
});

test("in a space: its text index and the pages index, its own results first", async () => {
    const search = searching({
        [searchTextIndex("dockable")]: [
            result("/dockable/docs/guides/popouts/"),
        ],
        [SEARCH_PAGES_INDEX]: [
            result("/ui/docs/menus/dropdown-menu/"),
            // the current space's pages come from its text index: not twice
            result("/dockable/docs/guides/popouts/"),
            result("/ai/docs/mcp/"),
        ],
    });
    expect((await search.run("dockable")).map((r) => r.url)).toEqual([
        "/dockable/docs/guides/popouts/",
        "/ui/docs/menus/dropdown-menu/",
        "/ai/docs/mcp/",
    ]);
    expect(search.read.sort()).toEqual(
        [searchTextIndex("dockable"), SEARCH_PAGES_INDEX].sort(),
    );
});

test("outside a space: the pages index alone", async () => {
    const search = searching({
        [SEARCH_PAGES_INDEX]: [result("/ui/docs/menus/dropdown-menu/")],
    });
    expect((await search.run(undefined)).map((r) => r.url)).toEqual([
        "/ui/docs/menus/dropdown-menu/",
    ]);
    expect(search.read).toEqual([SEARCH_PAGES_INDEX]);
});

test("nothing found: nothing more is read", async () => {
    const search = searching({
        [searchTextIndex("ui")]: [result("/ui/docs/palettes/")],
    });
    expect(await search.run("dockable")).toEqual([]);
    expect(search.read).toEqual([
        searchTextIndex("dockable"),
        SEARCH_PAGES_INDEX,
    ]);
});

test("everywhere: every space's text index, the current space's first", async () => {
    const search = searching({
        [searchTextIndex("ui")]: [result("/ui/docs/palettes/")],
        [searchTextIndex("dockable")]: [
            result("/dockable/docs/guides/popouts/"),
        ],
        [searchTextIndex("ai")]: [result("/ai/docs/skills/")],
        [SEARCH_PAGES_INDEX]: [result("/ui/docs/menus/dropdown-menu/")],
    });
    expect((await search.run("dockable", true)).map((r) => r.url)).toEqual([
        "/dockable/docs/guides/popouts/",
        "/ui/docs/palettes/",
        "/ai/docs/skills/",
    ]);
    expect(search.read).toEqual([
        searchTextIndex("dockable"),
        searchTextIndex("ui"),
        searchTextIndex("ai"),
    ]);
});
