import { getDocsSpaces } from "@/lib/projects";
import { textIndex } from "@/lib/search-index";

// A project's or docs space's text index (lib/search.ts), one file each, written at build time.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
    return getDocsSpaces().map((space) => ({ space: space.slug }));
}

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ space: string }> },
) {
    return textIndex((await params).space).staticGET();
}
