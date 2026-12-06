// The site export contract, v1.10 (CONTRACT.md): the shapes of what a project exports. Shared by
// the scripts (run with Node's type stripping: erasable syntax only) and the site. v1.1 to v1.10
// keep the file format: `project.json` still says `"contract": 1`.

export const CONTRACT = 1;
/** The revision www implements, as the messages print it. */
export const CONTRACT_REVISION = "1.10";

/** `<out>/project.json` (§2). */
export interface ProjectInfo {
    contract: number;
    slug: string;
    title: string;
    description: string;
    frameworks: string[];
    defaultFramework: string;
    registry?: RegistryInfo;
    /** v1.1: the repository, linked from the header and the footer */
    repository?: string;
    /** v1.2: 1–8 lowercase topics, for the project's structured data only (§2) */
    keywords?: string[];
    /**
     * v1.5: the frameworks the project ships a package for, in the project's order ("vanilla" for
     * the framework-free core); every entry of `frameworks` is one. Absent: its `frameworks`.
     */
    adapters?: string[];
    /** v1.6: a Create page, `embed/<framework>/create.html`, served at /<slug>/create/ (§5.5) */
    create?: CreatePage;
    /**
     * v1.8: the primitive libraries the project's components are offered on (§2, §5.6, §7):
     * exactly one is the default, exported where an export without bases puts its registry and
     * embeds; every other one at `r/<name>/` and `embed/<framework>/<name>/`.
     */
    bases?: BaseInfo[];
    /**
     * v1.9: the project's Blocks page, /<slug>/blocks/ (Featured) and /<slug>/blocks/<category>/
     * (§2): its examples with a `block` (§5.3), grouped by category.
     */
    blocks?: BlocksPage;
}

/** `project.json` `blocks` (v1.9, §2): the Blocks page's header, its categories and Featured. */
export interface BlocksPage {
    /** at most 60 characters: the page's heading and `<title>` head (§3.6) */
    title: string;
    /** 50–160 characters, as plain text: its lead and meta description */
    description: string;
    /** in the order of the page's chips, after Featured; each has at least one block */
    categories: BlockCategory[];
    /** the block examples of the landing page (/<slug>/blocks/), in order */
    featured: string[];
}

/** A category of `blocks` (v1.9, §2): one chip and one page, /<slug>/blocks/<id>/. */
export interface BlockCategory {
    /** lowercase letters, digits and dashes, unique, not `featured` */
    id: string;
    /** at most 60 characters: the chip and the page's heading */
    title: string;
    /** 50–160 characters, as plain text: the category page's lead and meta description */
    description: string;
}

/** A manifest example's `block` (v1.9, §5.3): it is a block, not a gallery entry. */
export interface ManifestBlock {
    /** one of `blocks.categories` */
    category: string;
    /** the registry item the block's install command names, without the namespace (§7) */
    item: string;
}

/** `project.json` `registry` (§2, §7): the namespace, and (v1.10) a registry per framework. */
export interface RegistryInfo {
    namespace: string;
    /**
     * v1.10 (§7): the frameworks the registry is published for, in order, each with its install
     * command. The first is exported at `r/`, every other one at `r/<framework>/`. Absent: one
     * registry at `r/`, installed with the shadcn CLI (v1.9).
     */
    frameworks?: Record<string, RegistryFrameworkInfo>;
}

/** One framework's registry (v1.10, §7). */
export interface RegistryFrameworkInfo {
    /**
     * The install command of one item, `{name}` its name and `{namespace}` the registry's:
     * `npx shadcn@latest add {namespace}/{name}`, `npx fragiola@latest add {name}`.
     */
    command: string;
}

/** `project.json` `bases` (v1.8, §2): one primitive library the project's components run on. */
export interface BaseInfo {
    /** lowercase kebab-case: the folder of its registry and embeds */
    name: string;
    /** what the base switcher shows ("Fragiola Primitives", "Base UI") */
    title: string;
    /** the base exported at the default paths */
    default?: boolean;
    /**
     * v1.10 (§2): the framework the base is offered in, the registry's first (the default): a
     * base switch shows only while that framework is chosen
     */
    framework?: string;
}

/** `project.json` `create` (v1.6, §2, §5.5): the project's full-page tool. */
export interface CreatePage {
    /** at most 60 characters: the page's `<title>` head (§3.6) */
    title: string;
    /** 50–160 characters, as plain text: its meta description */
    description: string;
    /** one of `frameworks`: the embed app that holds `create.html` */
    framework: string;
}

/** An entry of a sidebar section: a page of the export, or an external link. */
export type SidebarEntry =
    | { label: string; path: string; icon?: string }
    | { label: string; href: string; external: true; icon?: string };

/** `<out>/docs/config.json` (§3.1). */
export interface DocsConfig {
    sections: {
        label: string;
        framework?: string;
        /** v1.1: a folder that folds (default false: always open) */
        collapsible?: boolean;
        /** v1.1: a collapsible section open on load (the current page's section always is) */
        defaultOpen?: boolean;
        /** v1.4: an icon of lib/contract/icons.ts, drawn before the label */
        icon?: string;
        pages: SidebarEntry[];
    }[];
}

export type ThemeScheme = "light" | "dark";

/** A file shown by the code panel: its path, language and source, verbatim (§6). */
export interface SourceFile {
    path: string;
    lang: string;
    content: string;
}

export interface ExampleTheme {
    name: string;
    title: string;
    description: string;
    scheme: ThemeScheme;
    swatch: string[];
    file?: SourceFile;
}

/** `<out>/examples.json` (§4). */
export interface ExamplesConfig {
    levels: { id: string; title: string }[];
    themes: ExampleTheme[];
}

export type ExampleLayout = "fill" | "flow";

/** An example of a manifest (§5.3). */
export interface ManifestExample {
    id: string;
    title: string;
    description: string;
    level: string;
    order: number;
    features: string[];
    docs?: string;
    layout: ExampleLayout;
    height: number;
    files: string[];
    registry: string[];
    packages: string[];
    /** v1.9: a block of the Blocks page (§2), listed there and not in the gallery (§4) */
    block?: ManifestBlock;
}

/** `<out>/embed/<framework>/manifest.json` (§5.3). */
export interface Manifest {
    files: Record<string, { lang: string; content: string; shared?: boolean }>;
    examples: ManifestExample[];
}

/** A shadcn registry item (§7), as far as `www` reads it. */
export interface RegistryItem {
    name: string;
    type: string;
    title?: string;
    description?: string;
    registryDependencies?: string[];
    files?: {
        path: string;
        type?: string;
        target?: string;
        content?: string;
    }[];
}

/** `<out>/r/index.json` (§7). */
export interface RegistryIndex {
    name?: string;
    homepage?: string;
    items: RegistryItem[];
}

/**
 * A description as plain text: inline code marks dropped (`Button` → Button). Its length is
 * what the contract limits (§2, §3.2), and it is what search engines are given (§3.6).
 */
export function plainText(text: string): string {
    return text.replace(/`([^`]*)`/g, "$1");
}

/** v1.2 (§2, §3.2): lengths in characters (Unicode code points) */
export const LIMITS = {
    title: 60,
    description: { min: 50, max: 160 },
    keywords: { min: 1, max: 8, length: 40 },
} as const;

/** A landing call to action (§3.4): `<Hero actions>`. */
export interface Action {
    label: string;
    href: string;
    variant?: ActionVariant;
    icon?: ActionIcon;
}

export const ACTION_VARIANTS = ["primary", "secondary", "ghost"] as const;
export type ActionVariant = (typeof ACTION_VARIANTS)[number];
export const ACTION_ICONS = ["arrow", "external"] as const;
export type ActionIcon = (typeof ACTION_ICONS)[number];

/** The tokens an action label may carry: `{examples}`, the project's example count. */
export const LABEL_TOKEN = /\{([^{}]*)\}/g;

/** An entry of `projects.json` (§9). */
export interface ProjectEntry {
    slug: string;
    repo: string;
    ref: string;
    localPath?: string;
    devUrl?: string;
}
