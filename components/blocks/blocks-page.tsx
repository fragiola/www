import { BlockViewer } from "@/components/blocks/block-viewer";
import { CategoryChips } from "@/components/blocks/category-chips";
import { blocksHref } from "@/lib/contract/links";
import type { BlockCategory, BlocksPage as Blocks } from "@/lib/contract/types";
import { getBlocks, type Project, themeSummaries } from "@/lib/projects";
import { SITE_URL } from "@/lib/seo";

// One page of a project's Blocks page (v1.9, CONTRACT.md §2), on the server: the heading (the
// Blocks page's title, and Featured's or the category's description), the category chips, then
// a block viewer per block, one under the other. What reaches the client is each block's
// variants, its install command and the project's themes: no code (rule 5), which the viewer's
// code panel fetches.

export function BlocksPage({
    project,
    blocks,
    category,
}: {
    project: Project;
    blocks: Blocks;
    /** the category's page, else Featured */
    category?: BlockCategory;
}) {
    const chips = [
        { id: "featured", title: "Featured", href: blocksHref(project.slug) },
        ...blocks.categories.map((entry) => ({
            id: entry.id,
            title: entry.title,
            href: blocksHref(project.slug, entry.id),
        })),
    ];
    const themes = themeSummaries(project).map(
        ({ name, title, description, scheme, swatch }) => ({
            name,
            title,
            description,
            scheme,
            swatch,
        }),
    );
    return (
        <main
            data-testid="blocks-page"
            className="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col gap-8 px-4 pt-10 pb-24 md:px-6"
        >
            <header className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <h1 className="font-semibold text-3xl text-palette-contrast tracking-tight">
                        {blocks.title}
                    </h1>
                    <p className="max-w-2xl text-palette-accent/85">
                        {category?.description ?? blocks.description}
                    </p>
                </div>
                <CategoryChips
                    chips={chips}
                    current={category?.id ?? "featured"}
                />
            </header>
            <div className="flex min-w-0 flex-col gap-16">
                {getBlocks(project, category?.id).map((block) => (
                    <BlockViewer
                        key={block.id}
                        slug={project.slug}
                        block={block}
                        themes={themes}
                        namespace={project.registry?.namespace ?? "@fragiola"}
                        site={SITE_URL}
                    />
                ))}
            </div>
        </main>
    );
}
