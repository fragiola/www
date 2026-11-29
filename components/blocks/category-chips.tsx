"use client";

import NextLink from "next/link";
import { useEffect, useRef } from "react";
import { Clickable } from "@/components/atoms/clickable";

// The Blocks page's category chips (v1.9): Featured first, then the categories in project.json's
// order, each a link to its page (categories are routes, so a chip can be shared, indexed and
// opened directly), the current one `aria-current="page"`. Fragiola UI's Clickable (copied from
// ui's registry), ghost and pill-shaped; the current chip on the soft fill. On a narrow screen
// the row scrolls sideways and brings the current chip into view, scrolling only itself.

export interface Chip {
    id: string;
    title: string;
    href: string;
}

export function CategoryChips({
    chips,
    current,
}: {
    chips: Chip[];
    /** the current page's chip */
    current: string;
}) {
    const row = useRef<HTMLUListElement>(null);

    // the row only: scrollIntoView would move the page too
    useEffect(() => {
        const list = row.current;
        const chip = list?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!list || !chip) return;
        // the list is the chip's offset parent (it is positioned)
        const start = chip.offsetLeft;
        const end = start + chip.offsetWidth;
        if (
            start < list.scrollLeft ||
            end > list.scrollLeft + list.clientWidth
        ) {
            list.scrollTo({
                left: start - (list.clientWidth - chip.offsetWidth) / 2,
                behavior: "instant",
            });
        }
    }, []);

    return (
        <nav aria-label="Block categories" className="min-w-0">
            <ul
                ref={row}
                data-testid="category-chips"
                className="relative -mx-4 flex list-none gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
            >
                {chips.map((chip) => {
                    const selected = chip.id === current;
                    return (
                        <li key={chip.id} className="shrink-0">
                            <Clickable.Link
                                render={<NextLink href={chip.href} />}
                                variant={selected ? "outline" : "ghost"}
                                size="sm"
                                aria-current={selected ? "page" : undefined}
                                data-chip={chip.id}
                                className="rounded-full aria-[current=page]:bg-palette-soft aria-[current=page]:text-palette-contrast"
                            >
                                {chip.title}
                            </Clickable.Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
