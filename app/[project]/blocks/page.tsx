import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlocksPage } from "@/components/blocks/blocks-page";
import { JsonLd } from "@/components/json-ld";
import { blocksHref } from "@/lib/contract/links";
import { getProject } from "@/lib/projects";
import { blocksJsonLd, blocksTitle, pageMetadata } from "@/lib/seo";

// The Blocks page's Featured (v1.9, §2): `blocks.featured`, in order. Its title, description and
// canonical URL come from lib/seo.ts; the blocks' code is fetched by their viewers (rule 5).

type Props = { params: Promise<{ project: string }> };

export default async function FeaturedBlocksPage({ params }: Props) {
    const project = getProject((await params).project);
    const blocks = project?.blocks;
    if (!project || !blocks) notFound();
    return (
        <>
            <JsonLd items={blocksJsonLd(project, blocks)} />
            <BlocksPage project={project} blocks={blocks} />
        </>
    );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const project = getProject((await params).project);
    const blocks = project?.blocks;
    if (!project || !blocks) return {};
    return pageMetadata({
        title: blocksTitle(blocks, project),
        description: blocks.description,
        path: blocksHref(project.slug),
        project,
    });
}
