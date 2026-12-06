import type { SortedResult } from "fumadocs-core/search";

// The site's search, Node-free (the dialog and the routes share it). Two kinds of static index,
// each a file written at build time and queried in the browser:
//
//   /api/search/pages          every page of every project and docs space: its title, its
//                              description and its headings, no body text. Small, so a page is
//                              found by its title or a heading from anywhere on the first search.
//   /api/search/text/<slug>    one project's (or docs space's) whole index: the body text too.
//
// A search under /<slug>/** reads that space's text index and the pages index; elsewhere (the
// organization's landing) the pages index alone: the first search downloads a fraction of the
// site's text. The other spaces' text is searched on demand: the dialog's "Every project's text"
// chip fetches their indexes, and only then (falling back to them when a search finds nothing
// does not work: the engine matches loosely, and nearly every term finds something).

export const SEARCH_PAGES_INDEX = "/api/search/pages";

export function searchTextIndex(slug: string): string {
    return `/api/search/text/${slug}`;
}

/** The docs space a path is under (`/<slug>/**`), when it is one of `spaces`. */
export function searchSpaceOf(
    pathname: string,
    spaces: readonly string[],
): string | undefined {
    const [, first] = pathname.split("/");
    return spaces.find((slug) => slug === first);
}

export interface SiteSearch {
    query: string;
    /** the space the reader is in, when in one */
    current: string | undefined;
    /** every space with a text index */
    spaces: readonly string[];
    /** the reader asked for every space's text */
    everywhere: boolean;
    /** searches one index file (fetched once, then cached) */
    searchIndex: (
        index: string,
        query: string,
    ) => SortedResult[] | PromiseLike<SortedResult[]>;
}

/**
 * The results of a search: the current space's (its text), then the other spaces' pages and
 * headings; with `everywhere`, every space's text, the current space's first, then in the order
 * of `spaces`.
 */
export async function searchSite({
    query,
    current,
    spaces,
    everywhere,
    searchIndex,
}: SiteSearch): Promise<SortedResult[]> {
    if (everywhere) {
        const order = [
            ...spaces.filter((slug) => slug === current),
            ...spaces.filter((slug) => slug !== current),
        ];
        const results = await Promise.all(
            order.map((slug) => searchIndex(searchTextIndex(slug), query)),
        );
        return results.flat();
    }
    const [own, pages] = await Promise.all([
        current ? searchIndex(searchTextIndex(current), query) : [],
        searchIndex(SEARCH_PAGES_INDEX, query),
    ]);
    return [
        ...own,
        ...(current
            ? pages.filter((result) => !result.url.startsWith(`/${current}/`))
            : pages),
    ];
}
