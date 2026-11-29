import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlocksPage } from "@/components/blocks/blocks-page";
import { JsonLd } from "@/components/json-ld";
import { blocksHref } from "@/lib/contract/links";
import { getProject, getProjects, type Project } from "@/lib/projects";
import { blocksJsonLd, blocksTitle, pageMetadata } from "@/lib/seo";

// One category of the Blocks page (v1.9, §2): its blocks, by `order`. A project without `blocks`
// gets one placeholder param (`output: "export"` refuses a route with none, see ../layout.tsx),
// which renders notFound() and goes with out/<slug>/blocks/ (scripts/build.ts).

type Props = { params: Promise<{ project: string; category: string }> };

/** The segment of a project without blocks: never a category id (CONTRACT.md §2 refuses it). */
const NONE = "featured";

export const dynamicParams = false;

export function generateStaticParams() {
    return getProjects().flatMap((project) =>
        project.blocks
            ? project.blocks.categories.map((category) => ({
                  project: project.slug,
                  category: category.id,
              }))
            : [{ project: project.slug, category: NONE }],
    );
}

function categoryOf(project: Project | undefined, id: string) {
    return project?.blocks?.categories.find((category) => category.id === id);
}

export default async function CategoryBlocksPage({ params }: Props) {
    const { project: slug, category: id } = await params;
    const project = getProject(slug);
    const blocks = project?.blocks;
    const category = categoryOf(project, id);
    if (!project || !blocks || !category) notFound();
    return (
        <>
            <JsonLd items={blocksJsonLd(project, blocks, category)} />
            <BlocksPage project={project} blocks={blocks} category={category} />
        </>
    );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { project: slug, category: id } = await params;
    const project = getProject(slug);
    const blocks = project?.blocks;
    const category = categoryOf(project, id);
    if (!project || !blocks || !category) return {};
    return pageMetadata({
        title: blocksTitle(blocks, project, category),
        description: category.description,
        path: blocksHref(project.slug, category.id),
        project,
    });
}
