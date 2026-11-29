"use client";

import { Menu, X } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
    GitHubIcon,
    iconButton,
    SearchButton,
    ThemeToggle,
    Wordmark,
} from "@/components/site-controls";
import { NavigationMenu } from "@/components/ui/navigation-menu";
import { cn } from "@/lib/cn";

// The site header, the same on every page (the organization's landing, a project's landing, its
// docs, its gallery): the wordmark (→ /), the Projects menu (every project of projects.json), then,
// under /<slug>/**, the project's own context: its title (→ its landing), Docs, Examples, Blocks
// when the project declares them (v1.9, /<slug>/blocks/) and, when the project declares one
// (v1.6), Create (its full-page tool, /<slug>/create/). On
// the right: search, the site theme, GitHub (the project's repository, the organization's on /).
//
// The Projects menu is Fragiola UI's navigation-menu (components/ui/, copied from ui's registry
// by `pnpm registry:copy`), its links Next links: moving between projects is client-side. Below
// `md` the same entries collapse into a menu. `leading` is a slot before the wordmark (the
// gallery's examples-list toggle, the Sidebar's Trigger).

export interface HeaderProject {
    slug: string;
    title: string;
    description: string;
    /** its first docs page: where the docs' project switcher goes */
    docsUrl: string;
}

export interface HeaderContext {
    slug: string;
    title: string;
    docsUrl: string;
    examplesUrl?: string;
    /** v1.9: the project's Blocks page (Featured), when it declares one */
    blocksUrl?: string;
    /** v1.6: the project's Create page, when it declares one */
    createUrl?: string;
}

export interface SiteHeaderProps {
    projects: HeaderProject[];
    current?: HeaderContext;
    repoUrl: string;
}

type Section =
    | "landing"
    | "docs"
    | "examples"
    | "blocks"
    | "create"
    | undefined;

function sectionOf(pathname: string, current?: HeaderContext): Section {
    if (!current) return undefined;
    const base = `/${current.slug}/`;
    const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
    if (path === base) return "landing";
    if (path.startsWith(`${base}docs/`)) return "docs";
    if (path.startsWith(`${base}examples/`)) return "examples";
    if (path.startsWith(`${base}blocks/`)) return "blocks";
    if (path.startsWith(`${base}create/`)) return "create";
    return undefined;
}

const item =
    "inline-flex h-8 items-center rounded-md px-3 font-medium text-palette-accent/85 text-sm transition-colors hover:bg-palette-soft hover:text-palette-contrast focus-visible:outline-2 focus-visible:outline-palette-ring aria-[current=page]:text-palette-contrast";

function ProjectCard({
    project,
    current,
    section,
}: {
    project: HeaderProject;
    current: boolean;
    section: Section;
}) {
    // the current project is marked; `aria-current="page"` only on its landing, the page it
    // links to
    return (
        <NavigationMenu.Link
            active={current && section === "landing"}
            data-current={current ? "" : undefined}
            // no closeOnClick: Fragiola Primitives' Link has none (ui's default base); the header
            // is a page's own, so the menu goes with the page the link opens
            render={<NextLink href={`/${project.slug}/`} />}
            className="group flex h-full flex-col gap-1 rounded-md p-3 transition-colors hover:bg-palette-soft focus-visible:outline-2 focus-visible:outline-palette-ring data-current:bg-palette-soft/60"
        >
            <span className="flex items-center gap-2 font-medium text-palette-contrast text-sm">
                {project.title}
                {current ? (
                    <span className="rounded-full border border-palette-line px-1.5 font-normal text-[0.6875rem] text-palette-accent/85">
                        current
                    </span>
                ) : null}
            </span>
            <span className="text-palette-accent/85 text-xs leading-relaxed">
                {project.description}
            </span>
        </NavigationMenu.Link>
    );
}

function DesktopNav({
    projects,
    current,
    section,
}: {
    projects: HeaderProject[];
    current?: HeaderContext;
    section: Section;
}) {
    return (
        <NavigationMenu.Root
            aria-label="Site"
            className="ms-4 hidden flex-row items-center md:flex"
        >
            <NavigationMenu.List>
                <NavigationMenu.Item value="projects">
                    {/* the copied trigger's `outline-none` sets the outline style to none, which
                        its focus-visible width alone does not undo: the style, restated here
                        (the fix belongs in ../ui's navigation-menu) */}
                    <NavigationMenu.Trigger className="focus-visible:outline-solid">
                        Projects
                    </NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                        <p className="px-3 pt-1 font-mono text-[0.6875rem] text-palette-accent/85 uppercase tracking-widest">
                            Projects
                        </p>
                        <ul
                            aria-label="Projects"
                            className={cn(
                                "grid w-[min(34rem,calc(100vw-2rem))] list-none gap-1 p-0",
                                projects.length > 1 && "sm:grid-cols-2",
                            )}
                        >
                            {projects.map((project) => (
                                <li key={project.slug}>
                                    <ProjectCard
                                        project={project}
                                        current={project.slug === current?.slug}
                                        section={section}
                                    />
                                </li>
                            ))}
                        </ul>
                    </NavigationMenu.Content>
                </NavigationMenu.Item>
                {current ? (
                    <>
                        <li
                            aria-hidden
                            className="mx-1 h-4 w-px bg-palette-line"
                        />
                        <NavigationMenu.Item>
                            <NavigationMenu.Link
                                active={section === "landing"}
                                render={<NextLink href={`/${current.slug}/`} />}
                                className={cn(item, "text-palette-contrast")}
                            >
                                {current.title}
                            </NavigationMenu.Link>
                        </NavigationMenu.Item>
                        <NavigationMenu.Item>
                            <NavigationMenu.Link
                                active={section === "docs"}
                                render={<NextLink href={current.docsUrl} />}
                                className={item}
                            >
                                Docs
                            </NavigationMenu.Link>
                        </NavigationMenu.Item>
                        {current.examplesUrl ? (
                            <NavigationMenu.Item>
                                <NavigationMenu.Link
                                    active={section === "examples"}
                                    render={
                                        <NextLink href={current.examplesUrl} />
                                    }
                                    className={item}
                                >
                                    Examples
                                </NavigationMenu.Link>
                            </NavigationMenu.Item>
                        ) : null}
                        {current.blocksUrl ? (
                            <NavigationMenu.Item>
                                <NavigationMenu.Link
                                    active={section === "blocks"}
                                    render={
                                        <NextLink href={current.blocksUrl} />
                                    }
                                    className={item}
                                >
                                    Blocks
                                </NavigationMenu.Link>
                            </NavigationMenu.Item>
                        ) : null}
                        {current.createUrl ? (
                            <NavigationMenu.Item>
                                <NavigationMenu.Link
                                    active={section === "create"}
                                    render={
                                        <NextLink href={current.createUrl} />
                                    }
                                    className={item}
                                >
                                    Create
                                </NavigationMenu.Link>
                            </NavigationMenu.Item>
                        ) : null}
                    </>
                ) : null}
            </NavigationMenu.List>
            <NavigationMenu.Portal>
                <NavigationMenu.Positioner
                    side="bottom"
                    align="start"
                    sideOffset={10}
                    collisionPadding={16}
                >
                    <NavigationMenu.Popup className="shadow-xl">
                        <NavigationMenu.Viewport />
                    </NavigationMenu.Popup>
                </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
        </NavigationMenu.Root>
    );
}

function MobileNav({
    projects,
    current,
    section,
    repoUrl,
    id,
    onNavigate,
}: SiteHeaderProps & {
    section: Section;
    id: string;
    onNavigate: () => void;
}) {
    const link = (active: boolean) =>
        cn(
            "flex rounded-md px-3 py-2 text-palette-accent/85 text-sm hover:bg-palette-soft hover:text-palette-contrast focus-visible:outline-2 focus-visible:outline-palette-ring",
            active && "bg-palette-soft/60 text-palette-contrast",
        );
    return (
        <nav
            id={id}
            aria-label="Site"
            className="palette-raised absolute inset-x-0 top-full max-h-[calc(100dvh-var(--site-header-height))] overflow-y-auto border-palette-line border-b bg-palette-base shadow-xl md:hidden"
        >
            <div className="flex flex-col gap-4 px-4 py-4">
                {current ? (
                    <ul className="flex list-none flex-col gap-0.5 p-0">
                        <li>
                            <NextLink
                                href={`/${current.slug}/`}
                                aria-current={
                                    section === "landing" ? "page" : undefined
                                }
                                className={cn(
                                    link(section === "landing"),
                                    "font-semibold text-palette-contrast",
                                )}
                                onClick={onNavigate}
                            >
                                {current.title}
                            </NextLink>
                        </li>
                        <li>
                            <NextLink
                                href={current.docsUrl}
                                aria-current={
                                    section === "docs" ? "page" : undefined
                                }
                                className={link(section === "docs")}
                                onClick={onNavigate}
                            >
                                Docs
                            </NextLink>
                        </li>
                        {current.examplesUrl ? (
                            <li>
                                <NextLink
                                    href={current.examplesUrl}
                                    aria-current={
                                        section === "examples"
                                            ? "page"
                                            : undefined
                                    }
                                    className={link(section === "examples")}
                                    onClick={onNavigate}
                                >
                                    Examples
                                </NextLink>
                            </li>
                        ) : null}
                        {current.blocksUrl ? (
                            <li>
                                <NextLink
                                    href={current.blocksUrl}
                                    aria-current={
                                        section === "blocks"
                                            ? "page"
                                            : undefined
                                    }
                                    className={link(section === "blocks")}
                                    onClick={onNavigate}
                                >
                                    Blocks
                                </NextLink>
                            </li>
                        ) : null}
                        {current.createUrl ? (
                            <li>
                                <NextLink
                                    href={current.createUrl}
                                    aria-current={
                                        section === "create"
                                            ? "page"
                                            : undefined
                                    }
                                    className={link(section === "create")}
                                    onClick={onNavigate}
                                >
                                    Create
                                </NextLink>
                            </li>
                        ) : null}
                    </ul>
                ) : null}
                <div className="flex flex-col gap-1">
                    <p className="px-3 font-mono text-[0.6875rem] text-palette-accent/85 uppercase tracking-widest">
                        Projects
                    </p>
                    <ul
                        aria-label="Projects"
                        className="flex list-none flex-col gap-0.5 p-0"
                    >
                        {projects.map((project) => (
                            <li key={project.slug}>
                                <NextLink
                                    href={`/${project.slug}/`}
                                    aria-current={
                                        project.slug === current?.slug &&
                                        section === "landing"
                                            ? "page"
                                            : undefined
                                    }
                                    className={cn(
                                        link(project.slug === current?.slug),
                                        "flex-col gap-0.5",
                                    )}
                                    onClick={onNavigate}
                                >
                                    <span className="font-medium text-palette-contrast">
                                        {project.title}
                                    </span>
                                    <span className="text-xs">
                                        {project.description}
                                    </span>
                                </NextLink>
                            </li>
                        ))}
                    </ul>
                </div>
                <a
                    href={repoUrl}
                    className={cn(link(false), "items-center gap-2")}
                >
                    <GitHubIcon className="size-4" />
                    GitHub
                </a>
            </div>
        </nav>
    );
}

export function SiteHeader({
    projects,
    current,
    repoUrl,
    leading,
    onMenuOpen,
    className,
}: SiteHeaderProps & {
    leading?: ReactNode;
    /** the small-screen menu opened: the gallery closes its examples Drawer */
    onMenuOpen?: () => void;
    className?: string;
}) {
    const pathname = usePathname();
    const section = sectionOf(pathname, current);
    const [open, setOpen] = useState(false);
    const menuId = useId();
    const header = useRef<HTMLElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);

    // a navigation closes the small-screen menu
    // biome-ignore lint/correctness/useExhaustiveDependencies: the pathname is the trigger
    useEffect(() => setOpen(false), [pathname]);

    // open: focus goes into the menu; Escape closes it (focus back on its button), and so does a
    // press anywhere outside the header, an example's iframe included
    useEffect(() => {
        if (!open) return;
        header.current
            ?.querySelector<HTMLElement>(`[id="${menuId}"] a`)
            ?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setOpen(false);
            toggle.current?.focus();
        };
        const onPointer = (event: PointerEvent) => {
            if (!header.current?.contains(event.target as Node)) setOpen(false);
        };
        // a press inside an example's iframe never reaches this document, but it takes the
        // focus away from this window
        const onBlur = () => setOpen(false);
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        window.addEventListener("blur", onBlur);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
            window.removeEventListener("blur", onBlur);
        };
    }, [open, menuId]);

    return (
        <header
            ref={header}
            data-testid="site-header"
            className={cn(
                "palette-surface sticky top-0 z-40 h-(--site-header-height) shrink-0 border-palette-line border-b bg-palette-base/80 text-palette-contrast backdrop-blur-md",
                className,
            )}
        >
            <div className="flex h-full w-full items-center gap-2 px-4 sm:px-6">
                {leading ? (
                    // the leading control (the gallery's list) closes the menu
                    <span
                        className="contents"
                        onClickCapture={() => setOpen(false)}
                    >
                        {leading}
                    </span>
                ) : null}
                <Wordmark />
                {current ? (
                    <NextLink
                        href={`/${current.slug}/`}
                        className="truncate rounded-md px-1 font-medium text-palette-accent/85 text-sm focus-visible:outline-2 focus-visible:outline-palette-ring md:hidden"
                    >
                        <span aria-hidden className="pe-1 text-palette-line">
                            /
                        </span>
                        {current.title}
                    </NextLink>
                ) : null}
                <DesktopNav
                    projects={projects}
                    section={section}
                    {...(current ? { current } : {})}
                />
                <div className="ms-auto flex items-center gap-1">
                    <SearchButton />
                    <ThemeToggle />
                    <a
                        href={repoUrl}
                        aria-label="GitHub"
                        className={cn(iconButton, "max-md:hidden")}
                    >
                        <GitHubIcon />
                    </a>
                    <button
                        ref={toggle}
                        type="button"
                        aria-label="Menu"
                        aria-expanded={open}
                        aria-controls={open ? menuId : undefined}
                        className={cn(iconButton, "md:hidden")}
                        onClick={() => {
                            if (!open) onMenuOpen?.();
                            setOpen(!open);
                        }}
                    >
                        {open ? <X aria-hidden /> : <Menu aria-hidden />}
                    </button>
                </div>
            </div>
            {open ? (
                <MobileNav
                    projects={projects}
                    section={section}
                    repoUrl={repoUrl}
                    id={menuId}
                    onNavigate={() => setOpen(false)}
                    {...(current ? { current } : {})}
                />
            ) : null}
        </header>
    );
}
