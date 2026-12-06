"use client";

import { useDocsSearch } from "fumadocs-core/search/client";
import { staticClient } from "fumadocs-core/search/client/orama-static";
import {
    SearchDialog,
    SearchDialogClose,
    SearchDialogContent,
    SearchDialogFooter,
    SearchDialogHeader,
    SearchDialogIcon,
    SearchDialogInput,
    SearchDialogList,
    SearchDialogOverlay,
    TagsList,
    TagsListItem,
} from "fumadocs-ui/components/dialog/search";
import type { DefaultSearchDialogProps } from "fumadocs-ui/components/dialog/search-default";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { searchSite, searchSpaceOf } from "@/lib/search";

// The site's search dialog: Fumadocs' default one (its parts, its look), over the site's indexes
// (lib/search.ts) instead of one file for the whole site. `tags` are the docs spaces, one text
// index each (app/layout.tsx). Its one chip, "Every project's text", widens the search from the
// current project's text and every page's title and headings to the text of every project: the
// other indexes are fetched then, not before. Fumadocs' static client fetches an index once per
// page load and caches it by URL.
const EVERYWHERE = "everywhere";

export default function SiteSearchDialog({
    tags = [],
    delayMs,
    links = [],
    ...props
}: DefaultSearchDialogProps) {
    const pathname = usePathname();
    const slugs = tags.map((tag) => tag.value).join(" ");
    const [scope, setScope] = useState<string>();
    const everywhere = scope === EVERYWHERE;
    const client = useMemo(() => {
        const spaces = slugs.split(" ").filter(Boolean);
        const current = searchSpaceOf(pathname, spaces);
        return {
            deps: [current, slugs, everywhere],
            search: (query: string) =>
                searchSite({
                    query,
                    current,
                    spaces,
                    everywhere,
                    searchIndex: (index, term) =>
                        staticClient({ from: index }).search(term),
                }),
        };
    }, [pathname, slugs, everywhere]);
    const { search, setSearch, query } = useDocsSearch({ client, delayMs });
    const defaultItems = useMemo(
        () =>
            links.length === 0
                ? null
                : links.map(([name, link]) => ({
                      type: "page" as const,
                      id: name,
                      content: name,
                      url: link,
                  })),
        [links],
    );
    return (
        <SearchDialog
            search={search}
            onSearchChange={setSearch}
            isLoading={query.isLoading}
            {...props}
        >
            <SearchDialogOverlay />
            <SearchDialogContent>
                <SearchDialogHeader>
                    <SearchDialogIcon />
                    <SearchDialogInput />
                    <SearchDialogClose />
                </SearchDialogHeader>
                <SearchDialogList
                    items={query.data !== "empty" ? query.data : defaultItems}
                />
                <SearchDialogFooter>
                    <TagsList tag={scope} onTagChange={setScope} allowClear>
                        <TagsListItem
                            value={EVERYWHERE}
                            aria-pressed={everywhere}
                            tabIndex={0}
                        >
                            Every project's text
                        </TagsListItem>
                    </TagsList>
                </SearchDialogFooter>
            </SearchDialogContent>
        </SearchDialog>
    );
}
