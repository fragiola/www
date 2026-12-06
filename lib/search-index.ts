import {
    type AdvancedIndex,
    createSearchAPI,
} from "fumadocs-core/search/server";
import { getDocsSpaces } from "@/lib/projects";
import { source } from "@/lib/source";

// The search indexes, built at build time (lib/search.ts says which and why). Each entry is
// tagged with its project's slug and breadcrumbed with the project's title and the config.json
// section. A project's landing (docs/index.mdx) is indexed at /<slug>/.

function entries(slug?: string): AdvancedIndex[] {
    const projects = getDocsSpaces();
    const pages = source
        .getPages()
        .filter((page) => slug === undefined || page.slugs[0] === slug);
    return pages.map((page) => {
        const [space = "", , ...path] = page.slugs;
        const project = projects.find((p) => p.slug === space);
        const section = project?.docs.sections.find((s) =>
            s.pages.some((p) => "path" in p && p.path === path.join("/")),
        );
        const url = path.length === 0 ? `/${space}/` : `${page.url}/`;
        return {
            id: url,
            url,
            title: page.data.title ?? path.join("/"),
            description: page.data.description,
            structuredData: page.data.structuredData,
            tag: space,
            breadcrumbs: [project?.title ?? space, section?.label].filter(
                (crumb): crumb is string => Boolean(crumb),
            ),
        };
    });
}

/** /api/search/pages: every page's title, description and headings. */
export function pagesIndex() {
    return createSearchAPI("advanced", {
        indexes: () =>
            entries().map((entry) => ({
                ...entry,
                structuredData: {
                    headings: entry.structuredData.headings,
                    contents: [],
                },
            })),
    });
}

/** /api/search/text/<slug>: one space's pages, their body text included. */
export function textIndex(slug: string) {
    return createSearchAPI("advanced", { indexes: () => entries(slug) });
}
