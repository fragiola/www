"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import type { ThemeSummary } from "@/lib/projects";

// The example theme follows the site's scheme (rule 4): the site resolves its own theme (including
// "system") and every frame shows a theme of that scheme. A preferred theme (a page's `theme=`,
// the gallery's `?theme=` or remembered one, the swatch the reader picked) is shown only while it
// belongs to that scheme; otherwise the first theme of the scheme (§4, §5.1). So toggling the site
// re-themes every frame, by message. Before hydration the scheme is unknown: `undefined`, and a
// frame waits for it rather than loading the wrong theme.

const subscribeNothing = () => () => {};

/** The site's resolved scheme, once mounted. */
export function useSiteScheme(): "light" | "dark" | undefined {
    const { resolvedTheme } = useTheme();
    const mounted = useSyncExternalStore(
        subscribeNothing,
        () => true,
        () => false,
    );
    if (!mounted || !resolvedTheme) return undefined;
    return resolvedTheme === "dark" ? "dark" : "light";
}

/** The first theme of a scheme: that scheme's default (§4). */
export function defaultTheme(
    themes: Pick<ThemeSummary, "name" | "scheme">[],
    scheme: "light" | "dark",
): string {
    return (
        themes.find((theme) => theme.scheme === scheme)?.name ??
        themes[0]?.name ??
        scheme
    );
}

/**
 * The example theme to show: the first of `preferred` (in order: e.g. the swatch picked, then the
 * page's `theme=`) that is a theme of the site's `scheme`, else that scheme's default;
 * `undefined` until the scheme is known. Every frame's theme comes from here.
 */
export function exampleTheme(
    themes: Pick<ThemeSummary, "name" | "scheme">[],
    scheme: "light" | "dark" | undefined,
    ...preferred: (string | null | undefined)[]
): string | undefined {
    if (!scheme) return undefined;
    for (const name of preferred) {
        const match = themes.find((theme) => theme.name === name);
        if (match && match.scheme === scheme) return match.name;
    }
    return defaultTheme(themes, scheme);
}
