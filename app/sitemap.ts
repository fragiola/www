import type { MetadataRoute } from "next";
import {
    blocksHref,
    createHref,
    docsHref,
    exampleHref,
} from "@/lib/contract/links";
import { getGallery, getProjects, getSpaces, pagePaths } from "@/lib/projects";
import { absoluteUrl } from "@/lib/seo";

// /sitemap.xml, written at build time: every indexable page and nothing else — `/`, each
// project's landing, every docs page, every example, its Create page (v1.6, when it declares
// one) and its Blocks pages (v1.9: Featured and each category, when it declares them), then the docs spaces' pages (the AI agents docs, /ai/docs/**). Not the redirect pages
// (/<slug>/docs/, /<slug>/examples/, /ai/, /mcp/, /skills/), the search index, the registry or
// the embeds (the Create page's app among them). No lastmod: the site does not know when a
// page's content changed, and a wrong date is worse than none.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
    const paths = [
        "/",
        ...getProjects().flatMap((project) => [
            `/${project.slug}/`,
            ...pagePaths(project)
                .sort()
                .map((path) => docsHref(project.slug, path)),
            ...getGallery(project).examples.map((example) =>
                exampleHref(project.slug, example.id),
            ),
            ...(project.create ? [createHref(project.slug)] : []),
            ...(project.blocks
                ? [
                      blocksHref(project.slug),
                      ...project.blocks.categories.map((category) =>
                          blocksHref(project.slug, category.id),
                      ),
                  ]
                : []),
        ]),
        ...getSpaces().flatMap((space) =>
            pagePaths(space)
                .sort()
                .map((path) => docsHref(space.slug, path)),
        ),
    ];
    return paths.map((path) => ({ url: absoluteUrl(path) }));
}
