"use client";

import {
    Check,
    Code2,
    Copy,
    Eye,
    Link2,
    Maximize,
    Minimize,
    RotateCcw,
} from "lucide-react";
import dynamic from "next/dynamic";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { BaseRegistryNote, BaseSwitcher, useBase } from "@/components/base";
import {
    MIN_PREVIEW_WIDTH,
    ResizeHandle,
    ViewportToggle,
} from "@/components/blocks/viewport-toggle";
import { ExampleFrame } from "@/components/example-frame";
import { exampleTheme, useSiteScheme } from "@/components/example-theme";
import {
    setFramework,
    useFramework,
    useProjectFrameworks,
} from "@/components/framework";
import {
    FrameworkRegistryNote,
    pickInstall,
} from "@/components/framework-install";
import { useFullscreen } from "@/components/fullscreen";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { cn } from "@/lib/cn";
import { frameworkName } from "@/lib/frameworks";
import type { BlockEntry, ThemeSummary } from "@/lib/projects";

// One block of the Blocks page (v1.9), studied from shadcn/ui's block viewer and written for the
// site's contract: its title (a permalink to `#<id>`) and description, a toolbar — Preview / Code,
// the preview's width (Desktop 100%, Tablet 768 px, Mobile 375 px, and a handle that drags it
// freely), the example themes, the site-wide base (rule 7), Reset, Fullscreen and the install
// command's copy — then the live preview or the code.
//
// The preview is the project's embed app in an ExampleFrame (rule 3), at the example's height,
// created only once the block comes near the viewport (a category holds several: never all at
// once), its overlays promoted over the page at whatever width the preview has (the frame
// measures its own box). Reset and a base switch remount it. Below `lg` the preview is the row's
// width and the width controls are hidden. The code is the CodePanel, fetched when first opened
// (rule 5), with a file tree for a block of several files.

const CodePanel = dynamic(
    () => import("@/components/code-panel").then((module) => module.CodePanel),
    { ssr: false },
);

/** How far below (and above) the viewport a block's frame is created. */
const NEAR = "400px 0px";

const toolButton =
    "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-palette-accent/85 outline-none hover:bg-palette-soft hover:text-palette-contrast focus-visible:ring-2 focus-visible:ring-palette-ring aria-pressed:bg-palette-soft aria-pressed:text-palette-contrast disabled:pointer-events-none disabled:opacity-50";

/** True once the element has come within NEAR of the viewport; it stays true. */
function useNearViewport<T extends Element>() {
    const ref = useRef<T>(null);
    const [near, setNear] = useState(false);
    useEffect(() => {
        const element = ref.current;
        if (!element || near) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setNear(true);
                }
            },
            { rootMargin: NEAR },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [near]);
    return [ref, near] as const;
}

/** The width of an element, followed. */
function useWidth<T extends Element>() {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => {
            if (entry) setWidth(entry.contentRect.width);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

/** Copies text and says so for a moment. */
function useCopied() {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const copy = (text: string) =>
        navigator.clipboard.writeText(text).then(
            () => {
                setCopied(true);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => setCopied(false), 1500);
            },
            () => {
                // clipboard unavailable: nothing to report
            },
        );
    return [copied, copy] as const;
}

/** The width of the handle beside the preview, in px (`w-4`). */
const HANDLE = 16;

export function BlockViewer({
    slug,
    block,
    themes,
    namespace,
    site,
}: {
    slug: string;
    block: BlockEntry;
    themes: Pick<
        ThemeSummary,
        "name" | "title" | "description" | "scheme" | "swatch"
    >[];
    /** the registry namespace of the install command, for the base's components.json note */
    namespace: string;
    site: string;
}) {
    const framework = useFramework();
    const bases = useProjectFrameworks()?.bases ?? [];
    const base = useBase();
    const scheme = useSiteScheme();
    const [view, setView] = useState<"preview" | "code">("preview");
    const [codeOpened, setCodeOpened] = useState(false);
    const [width, setWidth] = useState<number | null>(null);
    const [picked, setPicked] = useState<string>();
    const [resetKey, setResetKey] = useState(0);
    const [fullscreen, toggleFullscreen] = useFullscreen();
    const [copied, copy] = useCopied();
    const [near, isNear] = useNearViewport<HTMLDivElement>();
    const [row, rowWidth] = useWidth<HTMLDivElement>();

    const variant = block.variants[framework];
    // v1.10: the chosen framework's install command, else the registry's first framework's
    const install = pickInstall(block.install, framework)?.command ?? "";
    const theme = exampleTheme(themes, scheme, picked);
    const selectedTheme = themes.find((t) => t.name === theme);
    // the widest the preview can be: the row, less the handle
    const max = Math.max(rowWidth - HANDLE, MIN_PREVIEW_WIDTH);
    const shown = width === null ? max : Math.min(width, max);
    const titleId = `${block.id}-title`;
    const previewId = `${block.id}-preview`;
    const other = Object.keys(block.variants)[0];

    const showCode = () => {
        setView("code");
        setCodeOpened(true);
    };

    return (
        <section
            id={block.id}
            data-block={block.id}
            data-view={view}
            aria-labelledby={titleId}
            className="flex min-w-0 scroll-mt-20 flex-col gap-3"
        >
            <div className="flex min-w-0 flex-col gap-1">
                <h2
                    id={titleId}
                    className="group flex items-center gap-2 font-semibold text-lg text-palette-contrast"
                >
                    <a
                        href={`#${block.id}`}
                        className="underline-offset-4 hover:underline"
                    >
                        {variant?.title ?? block.id}
                    </a>
                    <Link2
                        aria-hidden
                        className="size-4 text-palette-accent/85 opacity-0 transition-opacity group-hover:opacity-100"
                    />
                </h2>
                {variant ? (
                    <p className="max-w-3xl text-palette-accent/85 text-sm">
                        {variant.description}
                    </p>
                ) : null}
            </div>

            <div
                data-testid="block-toolbar"
                className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
            >
                <fieldset className="flex items-center gap-1 rounded-lg border border-palette-line p-0.5">
                    <legend className="sr-only">View</legend>
                    <button
                        type="button"
                        aria-pressed={view === "preview"}
                        data-testid="view-preview"
                        className={cn(toolButton, "h-7 px-2 text-xs")}
                        onClick={() => setView("preview")}
                    >
                        <Eye aria-hidden className="size-3.5" />
                        Preview
                    </button>
                    <button
                        type="button"
                        aria-pressed={view === "code"}
                        data-testid="view-code"
                        disabled={!variant}
                        className={cn(toolButton, "h-7 px-2 text-xs")}
                        onClick={showCode}
                    >
                        <Code2 aria-hidden className="size-3.5" />
                        Code
                    </button>
                </fieldset>
                {view === "preview" ? (
                    <ViewportToggle
                        width={width}
                        onChange={setWidth}
                        buttonClassName={cn(toolButton, "h-7 px-2")}
                    />
                ) : null}
                <ThemeSwitcher
                    themes={themes}
                    value={theme}
                    onChange={setPicked}
                    buttonClassName={cn(toolButton, "h-7 px-2 text-xs")}
                />
                {bases.length > 1 && base ? (
                    <BaseSwitcher
                        bases={bases}
                        value={base.name}
                        buttonClassName={cn(toolButton, "h-7 px-2 text-xs")}
                    />
                ) : null}
                <div className="flex min-w-0 items-center gap-1 sm:ms-auto">
                    <button
                        type="button"
                        data-testid="reset"
                        disabled={!variant}
                        className={toolButton}
                        onClick={() => setResetKey((key) => key + 1)}
                    >
                        <RotateCcw aria-hidden className="size-4" />
                        Reset
                    </button>
                    <button
                        type="button"
                        aria-pressed={fullscreen}
                        data-testid="fullscreen"
                        className={toolButton}
                        onClick={() => {
                            // the stage is the preview's: from Code, it shows the preview
                            if (!fullscreen) setView("preview");
                            toggleFullscreen();
                        }}
                    >
                        {fullscreen ? (
                            <Minimize aria-hidden className="size-4" />
                        ) : (
                            <Maximize aria-hidden className="size-4" />
                        )}
                        Fullscreen
                    </button>
                </div>
                <button
                    type="button"
                    data-testid="copy-install"
                    data-copied={copied ? "" : undefined}
                    aria-label={copied ? "Copied" : `Copy “${install}”`}
                    className={cn(
                        toolButton,
                        "min-w-0 max-w-full border border-palette-line font-mono text-xs",
                    )}
                    onClick={() => copy(install)}
                >
                    {copied ? (
                        <Check aria-hidden className="size-3.5 shrink-0" />
                    ) : (
                        <Copy aria-hidden className="size-3.5 shrink-0" />
                    )}
                    <span className="truncate">{install}</span>
                </button>
            </div>
            <FrameworkRegistryNote
                option={pickInstall(block.install, framework)}
            />
            <BaseRegistryNote namespace={namespace} site={site} />

            <div
                ref={near}
                hidden={view !== "preview"}
                data-fullscreen={fullscreen ? "" : undefined}
                className="min-w-0 rounded-xl bg-palette-soft p-2 data-fullscreen:fixed data-fullscreen:inset-0 data-fullscreen:z-40 data-fullscreen:rounded-none"
            >
                <div
                    ref={row}
                    className={cn("flex min-w-0", fullscreen && "h-full")}
                >
                    <div
                        id={previewId}
                        data-testid="preview"
                        data-width={width ?? "100%"}
                        style={
                            {
                                "--preview-width":
                                    width === null
                                        ? `calc(100% - ${HANDLE}px)`
                                        : `${shown}px`,
                            } as CSSProperties
                        }
                        className={cn(
                            "palette-surface w-full min-w-0 overflow-hidden rounded-lg border border-palette-line bg-palette-base text-palette-contrast lg:w-(--preview-width) lg:shrink-0",
                            fullscreen && "h-full",
                        )}
                    >
                        {!variant ? (
                            <div
                                role="status"
                                data-testid="missing-framework"
                                className="flex flex-col items-center gap-3 p-6 text-center text-sm"
                            >
                                <p>
                                    {`This block is not available for ${frameworkName(framework)} yet.`}
                                </p>
                                {other ? (
                                    <button
                                        type="button"
                                        className={cn(
                                            toolButton,
                                            "border border-palette-line",
                                        )}
                                        onClick={() => setFramework(other)}
                                    >
                                        {`Show it in ${frameworkName(other)}`}
                                    </button>
                                ) : null}
                            </div>
                        ) : isNear ? (
                            <ExampleFrame
                                key={`${framework}:${resetKey}`}
                                slug={slug}
                                framework={framework}
                                id={block.id}
                                title={variant.title}
                                theme={theme}
                                scheme={selectedTheme?.scheme}
                                layout={variant.layout}
                                height={variant.height}
                                fill={fullscreen}
                            />
                        ) : (
                            <div
                                data-testid="block-placeholder"
                                style={{ height: variant.height }}
                            />
                        )}
                    </div>
                    {width === null && rowWidth === 0 ? null : (
                        <ResizeHandle
                            width={shown}
                            max={max}
                            controls={previewId}
                            onResize={setWidth}
                            label={`Resize the preview of ${variant?.title ?? block.id}`}
                        />
                    )}
                </div>
            </div>

            {codeOpened && variant ? (
                <div
                    hidden={view !== "code"}
                    data-testid="block-code"
                    style={{ height: Math.max(variant.height, 360) }}
                    className="palette-surface min-w-0 overflow-hidden rounded-xl border border-palette-line bg-palette-base text-palette-contrast"
                >
                    <CodePanel
                        key={framework}
                        slug={slug}
                        framework={framework}
                        id={block.id}
                        setup=""
                        tree
                    />
                </div>
            ) : null}
        </section>
    );
}
