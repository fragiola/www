"use client";

import { useTheme } from "next-themes";
import { useSiteScheme } from "@/components/example-theme";
import type { ThemeSummary } from "@/lib/projects";

// A project's example themes as a row of buttons, each with its swatches (§4): the gallery's
// toolbar, the landing's showcase (§3.4) and the block viewer. The caller styles the buttons.
// An example's theme is always of the site's scheme (rule 4): picking one of the other scheme
// switches the site's theme to it first, so the site and the frame never disagree.

export function ThemeSwitcher({
    themes,
    value,
    onChange,
    buttonClassName,
}: {
    themes: Pick<
        ThemeSummary,
        "name" | "title" | "description" | "scheme" | "swatch"
    >[];
    value: string | undefined;
    onChange: (theme: string) => void;
    buttonClassName: string;
}) {
    const { setTheme } = useTheme();
    const scheme = useSiteScheme();
    const pick = (theme: Pick<ThemeSummary, "name" | "scheme">) => {
        if (scheme && theme.scheme !== scheme) setTheme(theme.scheme);
        onChange(theme.name);
    };
    return (
        <fieldset className="flex flex-wrap items-center gap-1">
            <legend className="sr-only">Theme</legend>
            {themes.map((theme) => (
                <button
                    key={theme.name}
                    type="button"
                    aria-pressed={value === theme.name}
                    title={theme.description}
                    data-theme-option={theme.name}
                    className={buttonClassName}
                    onClick={() => pick(theme)}
                >
                    <span aria-hidden className="flex -space-x-1">
                        {theme.swatch.map((color) => (
                            <span
                                key={color}
                                className="size-3 rounded-full border border-palette-line"
                                style={{ backgroundColor: color }}
                            />
                        ))}
                    </span>
                    {theme.title}
                </button>
            ))}
        </fieldset>
    );
}
