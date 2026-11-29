import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ProjectProvider } from "@/components/framework";
import { ProjectFooter } from "@/components/project-footer";
import { SiteHeader } from "@/components/site-header";
import { basesOf } from "@/lib/contract/bases";
import { siteHeader } from "@/lib/layout.shared";
import { getProject } from "@/lib/projects";

// /<slug>/blocks/ and /<slug>/blocks/<category>/ (contract v1.9, §2) exist for the projects whose
// project.json declares `blocks`, and for nothing else. As for the Create page
// (app/[project]/create/layout.tsx), the segment takes every project of app/[project]/layout.tsx,
// because `output: "export"` refuses a route whose generateStaticParams is empty (no project
// declares blocks until its export does): a project without `blocks` renders notFound(), and
// scripts/build.ts removes out/<slug>/blocks/: it has no route, and no link to one.
//
// The site header (rule 9) and the project's footer around the page; the project's frameworks and
// bases for its block viewers (rule 7).
export default async function BlocksLayout({
    params,
    children,
}: {
    params: Promise<{ project: string }>;
    children: ReactNode;
}) {
    const project = getProject((await params).project);
    if (!project?.blocks) notFound();
    return (
        <>
            <SiteHeader {...siteHeader(project.slug)} />
            <ProjectProvider
                project={{
                    slug: project.slug,
                    frameworks: project.frameworks,
                    defaultFramework: project.defaultFramework,
                    bases: basesOf(project),
                }}
            >
                {children}
                <ProjectFooter project={project} />
            </ProjectProvider>
        </>
    );
}
