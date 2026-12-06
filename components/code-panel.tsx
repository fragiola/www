"use client";

import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { Check, Copy, FileCode, Folder, X } from "lucide-react";
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { useBase } from "@/components/base";
import { cn } from "@/lib/cn";
import { type CodeFile, loadExampleCode, loadThemeFiles } from "@/lib/code";
import { frameworkName } from "@/lib/frameworks";

// The code panel (ported from dockable's docs, components/site/code-panel.tsx): one tab per file
// of the example, verbatim (§6), the selected theme's CSS last, a copy button per file, "Copy
// all" with a `// <path>` header per file, and the setup command (§4).
//
// Nothing is in the page: the files are fetched when the panel opens (lib/code.ts), the shared
// ones once per project and framework.
//
// With `tree` (a block of the Blocks page, v1.9) and more than one file, the files are a tree
// beside the file view instead of tabs: the folders of their paths, each file under its folder.
// The galleries keep their tabs.

/** A folder of the file tree: its name, its folders, then its files (indexes into the list). */
interface TreeFolder {
    name: string;
    folders: TreeFolder[];
    files: { name: string; index: number }[];
}

/** The tree of a list of paths, the folders they share at the top left out. */
export function fileTree(paths: string[]): TreeFolder {
    const root: TreeFolder = { name: "", folders: [], files: [] };
    const parts = paths.map((path) => path.split("/"));
    // the leading folders every path shares say nothing: the tree starts below them
    let shared = 0;
    while (
        parts.every(
            (segments) =>
                segments.length > shared + 1 &&
                segments[shared] === parts[0]?.[shared],
        )
    ) {
        shared += 1;
    }
    parts.forEach((segments, index) => {
        let folder = root;
        const rest = segments.slice(shared);
        for (const name of rest.slice(0, -1)) {
            let next = folder.folders.find((entry) => entry.name === name);
            if (!next) {
                next = { name, folders: [], files: [] };
                folder.folders.push(next);
            }
            folder = next;
        }
        folder.files.push({ name: rest.at(-1) ?? "", index });
    });
    return root;
}

function FileTree({
    folder,
    paths,
    active,
    onSelect,
}: {
    folder: TreeFolder;
    paths: string[];
    active: number;
    onSelect: (index: number) => void;
}) {
    return (
        <ul className="flex list-none flex-col gap-0.5 p-0">
            {folder.folders.map((child) => (
                <li key={`folder:${child.name}`}>
                    <span className="flex items-center gap-1.5 px-2 py-1 font-mono text-palette-accent/85 text-xs">
                        <Folder aria-hidden className="size-3.5 shrink-0" />
                        {child.name}
                    </span>
                    <div className="ms-3 border-palette-line border-s ps-1">
                        <FileTree
                            folder={child}
                            paths={paths}
                            active={active}
                            onSelect={onSelect}
                        />
                    </div>
                </li>
            ))}
            {folder.files.map((file) => (
                <li key={`file:${file.index}`}>
                    <button
                        type="button"
                        title={paths[file.index]}
                        data-path={paths[file.index]}
                        aria-current={
                            file.index === active ? "true" : undefined
                        }
                        className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-start font-mono text-palette-accent/85 text-xs outline-none hover:bg-palette-soft focus-visible:ring-2 focus-visible:ring-palette-ring aria-[current=true]:bg-palette-soft aria-[current=true]:text-palette-contrast"
                        onClick={() => onSelect(file.index)}
                    >
                        <FileCode aria-hidden className="size-3.5 shrink-0" />
                        <span className="truncate">{file.name}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

/** Copies text and reports it through `data-copied` for a moment (no toast library). */
function useCopy() {
    const [copied, setCopied] = useState<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const copy = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(key);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(null), 1500);
        } catch {
            // clipboard unavailable (permissions, insecure context): nothing to report
        }
    };
    return { copied, copy };
}

type Loaded =
    | { state: "loading" }
    | { state: "error" }
    | {
          state: "done";
          files: CodeFile[];
          themeFiles: Record<string, CodeFile>;
      };

/** An example's files, and the project's theme files when asked for, fetched on mount. */
function useCode(
    slug: string,
    framework: string,
    id: string,
    withThemes: boolean,
): Loaded {
    const [loaded, setLoaded] = useState<Loaded & { key: string }>({
        state: "loading",
        key: "",
    });
    const key = `${slug}/${framework}/${id}`;
    useEffect(() => {
        let live = true;
        Promise.all([
            loadExampleCode(slug, framework, id),
            withThemes ? loadThemeFiles(slug) : Promise.resolve({}),
        ]).then(
            ([files, themeFiles]) => {
                if (live) setLoaded({ state: "done", files, themeFiles, key });
            },
            () => {
                if (live) setLoaded({ state: "error", key });
            },
        );
        return () => {
            live = false;
        };
    }, [slug, framework, id, withThemes, key]);
    return loaded.key === key ? loaded : { state: "loading" };
}

/** Shiki's `style` attribute (`--shiki-light:#…;…`) as a React style object. */
function styleOf(css: string): CSSProperties {
    const style: Record<string, string> = {};
    for (const declaration of css.split(";")) {
        const at = declaration.indexOf(":");
        if (at > 0) {
            style[declaration.slice(0, at).trim()] = declaration
                .slice(at + 1)
                .trim();
        }
    }
    return style as CSSProperties;
}

// Fumadocs caps a code block at 600px (made for a page); here it fills the panel and is its
// only scroller, so the horizontal scrollbar sits at the panel's bottom. Its `cn` does not merge
// conflicting classes, hence the `!`.
function Highlighted({ file }: { file: CodeFile }) {
    return (
        <CodeBlock
            allowCopy={false}
            className={cn("my-0", file.pre.className)}
            style={styleOf(file.pre.style)}
            viewportProps={{ className: "h-full max-h-none!" }}
        >
            <Pre>
                {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki's output, built from the export at build time */}
                <code dangerouslySetInnerHTML={{ __html: file.html }} />
            </Pre>
        </CodeBlock>
    );
}

const toolButton =
    "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-palette-accent/85 outline-none hover:bg-palette-soft hover:text-palette-contrast focus-visible:ring-2 focus-visible:ring-palette-ring data-copied:text-palette-contrast";

export function CodePanel({
    slug,
    framework,
    id,
    theme,
    setup,
    setupRegistries,
    onClose,
    tree = false,
}: {
    slug: string;
    framework: string;
    id: string;
    /** the selected example theme: its CSS is the last file (the gallery) */
    theme?: string;
    setup: string;
    /** v1.10: the components.json entries the setup needs in this framework (§7) */
    setupRegistries?: Record<string, { url: string }>;
    onClose?: () => void;
    /** a file tree beside the file view when there is more than one file (the Blocks page) */
    tree?: boolean;
}) {
    const [active, setActive] = useState(0);
    const { copied, copy } = useCopy();
    const tabsId = useId();
    const loaded = useCode(slug, framework, id, theme !== undefined);
    const files =
        loaded.state === "done"
            ? [
                  ...loaded.files,
                  ...(theme && loaded.themeFiles[theme]
                      ? [loaded.themeFiles[theme]]
                      : []),
              ]
            : [];
    const index = Math.min(active, Math.max(files.length - 1, 0));
    const current = files[index];
    const all = files
        .map((file) => `// ${file.path}\n${file.code.trimEnd()}\n`)
        .join("\n");

    const paths = files.map((file) => file.path);
    const asTree = tree && files.length > 1;
    const fileView = current ? (
        <div
            role={asTree ? "region" : "tabpanel"}
            id={`${tabsId}-panel`}
            {...(asTree
                ? { "aria-label": current.path }
                : { "aria-labelledby": `${tabsId}-tab-${index}` })}
            className="relative flex min-w-0 min-h-0 flex-1 flex-col"
        >
            <button
                type="button"
                data-testid="copy-file"
                data-copied={copied === current.path ? "" : undefined}
                className={cn(
                    toolButton,
                    "palette-raised absolute end-3 top-3 z-10 border border-palette-line bg-palette-base",
                )}
                onClick={() => copy(current.path, current.code)}
            >
                {copied === current.path ? (
                    <Check aria-hidden className="size-3.5" />
                ) : (
                    <Copy aria-hidden className="size-3.5" />
                )}
                {copied === current.path ? "Copied" : "Copy"}
            </button>
            <div
                data-testid="code-file"
                data-path={current.path}
                className="min-h-0 flex-1 text-[13px] [&_figure]:my-0 [&_figure]:h-full [&_figure]:rounded-none [&_figure]:border-0 [&_figure]:shadow-none"
            >
                <Highlighted file={current} />
            </div>
        </div>
    ) : null;

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center gap-1 border-palette-line border-b px-2 py-1.5">
                <h2 className="px-1 font-semibold text-sm">Code</h2>
                <div className="ms-auto flex items-center gap-1">
                    <button
                        type="button"
                        data-testid="copy-all"
                        data-copied={copied === "all" ? "" : undefined}
                        disabled={files.length === 0}
                        className={toolButton}
                        onClick={() => copy("all", all)}
                    >
                        {copied === "all" ? (
                            <Check aria-hidden className="size-3.5" />
                        ) : (
                            <Copy aria-hidden className="size-3.5" />
                        )}
                        {copied === "all" ? "Copied" : "Copy all"}
                    </button>
                    {onClose ? (
                        <button
                            type="button"
                            aria-label="Close code"
                            className={toolButton}
                            onClick={onClose}
                        >
                            <X aria-hidden className="size-4" />
                        </button>
                    ) : null}
                </div>
            </div>
            {setup ? (
                <div className="border-palette-line border-b px-3 py-2 text-palette-accent/85 text-xs">
                    <p className="mb-1">Install</p>
                    <code
                        data-testid="setup"
                        className="block overflow-x-auto whitespace-pre rounded bg-palette-soft px-2 py-1.5 font-mono text-palette-contrast"
                    >
                        {setup}
                    </code>
                    <FrameworkSetupNote
                        framework={framework}
                        registries={setupRegistries}
                    />
                    <BaseSetupNote setup={setup} />
                </div>
            ) : null}
            {loaded.state === "loading" ? (
                <p
                    data-testid="code-loading"
                    className="px-3 py-4 text-palette-accent/85 text-sm"
                >
                    Loading the code…
                </p>
            ) : loaded.state === "error" ? (
                <p role="alert" className="px-3 py-4 text-sm">
                    The code could not be loaded.
                </p>
            ) : (
                <>
                    {asTree ? null : (
                        <div
                            role="tablist"
                            aria-label="Files"
                            className="flex shrink-0 gap-0.5 overflow-x-auto border-palette-line border-b px-2 pt-1.5"
                        >
                            {files.map((file, position) => (
                                <button
                                    key={file.path}
                                    type="button"
                                    role="tab"
                                    id={`${tabsId}-tab-${position}`}
                                    aria-selected={position === index}
                                    aria-controls={`${tabsId}-panel`}
                                    className="shrink-0 rounded-t-md px-2.5 py-1.5 font-mono text-palette-accent/85 text-xs outline-none hover:bg-palette-soft focus-visible:ring-2 focus-visible:ring-palette-ring aria-selected:bg-palette-soft aria-selected:text-palette-contrast"
                                    onClick={() => setActive(position)}
                                >
                                    {file.path}
                                </button>
                            ))}
                        </div>
                    )}
                    {asTree ? (
                        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                            <nav
                                aria-label="Files"
                                data-testid="file-tree"
                                className="max-h-40 shrink-0 overflow-auto border-palette-line border-b p-2 md:max-h-none md:w-56 md:border-e md:border-b-0"
                            >
                                <FileTree
                                    folder={fileTree(paths)}
                                    paths={paths}
                                    active={index}
                                    onSelect={setActive}
                                />
                            </nav>
                            {fileView}
                        </div>
                    ) : (
                        fileView
                    )}
                </>
            )}
        </div>
    );
}

/**
 * In a framework other than its registry's first (v1.10, §7): where the setup's registry items
 * come from, the components.json URL of that framework's registry.
 */
function FrameworkSetupNote({
    framework,
    registries = {},
}: {
    framework: string;
    registries?: Record<string, { url: string }>;
}) {
    const entries = Object.entries(registries);
    if (entries.length === 0) return null;
    return (
        <p
            data-testid="framework-setup-note"
            data-framework={framework}
            className="mt-1.5"
        >
            {`In ${frameworkName(framework)}, point `}
            {entries.map(([namespace, { url }], index) => (
                <span key={namespace}>
                    {index > 0 ? " and " : ""}
                    {`${namespace} at `}
                    <code className="font-mono text-palette-contrast">
                        {url}
                    </code>
                </span>
            ))}
            {" in components.json."}
        </p>
    );
}

/**
 * On a non-default base (v1.8, components/base.tsx): where the setup's registry items come from,
 * the components.json URL of the base's registry. The panel only renders in the browser, so the
 * site's origin is the page's.
 */
function BaseSetupNote({ setup }: { setup: string }) {
    const base = useBase();
    const namespace = /(@[a-z0-9][a-z0-9-]*)\//.exec(setup)?.[1];
    if (!base || base.default || !namespace) return null;
    return (
        <p
            data-testid="base-setup-note"
            data-base={base.name}
            className="mt-1.5"
        >
            {`On ${base.title}, point ${namespace} at `}
            <code className="font-mono text-palette-contrast">
                {`${window.location.origin}/r/${base.name}/{name}.json`}
            </code>
            {" in components.json."}
        </p>
    );
}
