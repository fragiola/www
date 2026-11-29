// Links (§3.3). Pages, manifests and sidebar entries link base-free, as if the project were at
// the root; the site serves them under /<slug>. Pure (no Node, no DOM): the validation, the MDX
// components and the gallery all read links through this module, so what is checked is what is
// rendered.

import { MCP_PATH } from "../site-paths.ts";
//
//   /docs/guides/tabs#anchor   → /<slug>/docs/guides/tabs/#anchor
//   /examples/add-tabs         → /<slug>/examples/add-tabs/
//   /examples                  → /<slug>/examples/
//   /                          → /<slug>/
//   /create                    → /<slug>/create/ (v1.6: only when project.json declares create)
//   /blocks                    → /<slug>/blocks/ (v1.9: the Blocks page's Featured, only when
//                                project.json declares blocks)
//   /blocks/<category>#<id>    → /<slug>/blocks/<category>/#<id> (v1.9: a category, a block on it)
//   /ai                        → /ai/docs/mcp/ (v1.7: the site's AI agents docs, never /<slug>/ai)
//   #anchor                    → #anchor (this page)
//   https://…, mailto:…        → unchanged

/** A link target, classified. */
export type LinkTarget =
    | { kind: "external"; href: string }
    | { kind: "anchor"; hash: string }
    | { kind: "landing"; hash?: string }
    | { kind: "page"; path: string; hash?: string }
    | { kind: "gallery"; hash?: string }
    | { kind: "example"; id: string; hash?: string }
    | { kind: "create"; hash?: string }
    | { kind: "blocks"; category?: string; hash?: string }
    | { kind: "ai"; hash?: string }
    | { kind: "invalid"; reason: string };

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** Classifies a base-free link as written in a page (§3.3). */
export function parseLink(href: string): LinkTarget {
    if (SCHEME.test(href) || href.startsWith("//")) {
        return { kind: "external", href };
    }
    const hashAt = href.indexOf("#");
    const rawPath = hashAt >= 0 ? href.slice(0, hashAt) : href;
    const hash = hashAt >= 0 ? href.slice(hashAt + 1) || undefined : undefined;
    const withHash = <T extends object>(target: T) =>
        hash === undefined ? target : { ...target, hash };
    if (rawPath === "") {
        return hash === undefined
            ? { kind: "invalid", reason: "an empty link" }
            : { kind: "anchor", hash };
    }
    if (rawPath.includes("?")) {
        return {
            kind: "invalid",
            reason: `"${href}" has a query string, which base-free links do not take`,
        };
    }
    if (!rawPath.startsWith("/")) {
        return {
            kind: "invalid",
            reason: `"${href}" is relative: write it base-free, from / (§3.3)`,
        };
    }
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
    if (path === "/") return withHash({ kind: "landing" as const });
    if (path === "/examples") return withHash({ kind: "gallery" as const });
    if (path === "/create") return withHash({ kind: "create" as const });
    // v1.9: the Blocks page, Featured or one category
    if (path === "/blocks") return withHash({ kind: "blocks" as const });
    const blocks = /^\/blocks\/([^/]+)$/.exec(path);
    if (blocks?.[1]) {
        return withHash({ kind: "blocks" as const, category: blocks[1] });
    }
    // v1.7: reserved and base-free, the same for every project (the site's, not /<slug>/ai)
    if (path === "/ai") return withHash({ kind: "ai" as const });
    if (path.startsWith("/ai/")) {
        return {
            kind: "invalid",
            reason: `"${href}": the AI agents docs are linked as /ai (optionally /ai#anchor), nothing below it (§3.3)`,
        };
    }
    const example = /^\/examples\/([^/]+)$/.exec(path);
    if (example?.[1]) {
        return withHash({ kind: "example" as const, id: example[1] });
    }
    const page = /^\/docs\/(.+)$/.exec(path);
    if (page?.[1] && !page[1].endsWith(".mdx")) {
        return withHash({ kind: "page" as const, path: page[1] });
    }
    return {
        kind: "invalid",
        reason: `"${href}" is not a base-free link to a page (/docs/…), an example (/examples/…), the Create page (/create), the Blocks page (/blocks, /blocks/<category>), the AI agents docs (/ai) or the landing (/)`,
    };
}

const suffix = (hash: string | undefined) =>
    hash === undefined ? "" : `#${hash}`;

/** Where the site serves a classified link of project `slug`. */
export function targetHref(slug: string, target: LinkTarget): string {
    switch (target.kind) {
        case "external":
            return target.href;
        case "anchor":
            return `#${target.hash}`;
        case "landing":
            return `/${slug}/${suffix(target.hash)}`;
        case "gallery":
            return `/${slug}/examples/${suffix(target.hash)}`;
        case "example":
            return `/${slug}/examples/${target.id}/${suffix(target.hash)}`;
        case "page":
            return `/${slug}/docs/${target.path}/${suffix(target.hash)}`;
        case "create":
            return `${createHref(slug)}${suffix(target.hash)}`;
        case "blocks":
            return `${blocksHref(slug, target.category)}${suffix(target.hash)}`;
        case "ai":
            return `${MCP_PATH}${suffix(target.hash)}`;
        case "invalid":
            return "#";
    }
}

/**
 * The site URL of a base-free link of project `slug`. An invalid link cannot reach the site (the
 * build fails on it first); if it does anyway, it is left as written.
 */
export function siteHref(slug: string, href: string): string {
    const target = parseLink(href);
    return target.kind === "invalid" ? href : targetHref(slug, target);
}

/** Whether a site URL is served by the Next app (client-side navigation) rather than a file. */
export function isAppRoute(href: string): boolean {
    if (!href.startsWith("/") || href.startsWith("//")) return false;
    // the registry, the search index, the agent index and llms.txt, the embeds and code are files
    return !/^\/(r\/|api\/|agents\/|llms\.txt|[^/]+\/(embed|code)\/)/.test(
        href,
    );
}

/** The docs URL of a page path of project `slug`. */
export function docsHref(slug: string, path: string): string {
    return `/${slug}/docs/${path}/`;
}

/** The gallery URL of an example of project `slug`. */
export function exampleHref(slug: string, id: string): string {
    return `/${slug}/examples/${id}/`;
}

/** The Create page of project `slug` (v1.6, §5.5). */
export function createHref(slug: string): string {
    return `/${slug}/create/`;
}

/**
 * The Blocks page of project `slug` (v1.9, §2): Featured, or one category's page. A block's own
 * place is its category's page, at its id (`blockHref`).
 */
export function blocksHref(slug: string, category?: string): string {
    return category ? `/${slug}/blocks/${category}/` : `/${slug}/blocks/`;
}

/** Where a block example lives (v1.9): its category's page, at its anchor. */
export function blockHref(slug: string, category: string, id: string): string {
    return `${blocksHref(slug, category)}#${id}`;
}

/** A site URL with a query (`?…`), before its hash: a block's ends with `#<id>` (v1.9). */
export function withQuery(href: string, query: string): string {
    const at = href.indexOf("#");
    return at < 0
        ? `${href}${query}`
        : `${href.slice(0, at)}${query}${href.slice(at)}`;
}

/**
 * The URL of a project's Create page app (§5.5): `create.html` itself, the theme in the query for
 * the first paint (a "clean URLs" server may drop it; the `theme` message after `ready` follows).
 */
export function createAppHref(
    slug: string,
    framework: string,
    theme: string,
): string {
    const query = new URLSearchParams({ theme });
    return `/${slug}/embed/${framework}/create.html?${query}`;
}

/**
 * The URL of a project's embed app for one example (§5.1): its directory, never `index.html?…`.
 * A static server with "clean URLs" (`serve`) redirects `…/index.html?id=…` to `…/index` and drops
 * the query string, and the embed never says ready.
 */
export function embedHref(
    slug: string,
    framework: string,
    id: string,
    theme: string,
    /** v1.8: a non-default base's folder (`base/`), "" for the default base (lib/contract/bases.ts) */
    base = "",
): string {
    const query = new URLSearchParams({ id, theme });
    return `/${slug}/embed/${framework}/${base}?${query}`;
}
