// The agent index (server only: `prepare:site` writes it). What AI agents read of the site:
// `fragiola mcp` (fragiola/cli) reads /agents/index.json and the Markdown pages, any other agent
// starts from /llms.txt. Built from the same exports as the site, so it never says more than the
// site does.
//
//   /agents/index.json          the index: projects, their kind, packages, pages, examples and
//                               Fragiola UI's components (fragiola/cli docs/agent-index.md, v1)
//   /agents/overview.md         the ecosystem for agents (content/agents/overview.md)
//   /agents/<slug>/<path>.md    each docs page as plain Markdown
//   /agents/<slug>/blocks.md    v1.9: the Blocks page (Featured, the categories) and one page per
//   /agents/<slug>/blocks/<category>.md   category (its blocks and their install commands)
//   /llms.txt                   https://llmstxt.org
//
// The contract is fragiola/cli's docs/agent-index.md: a field here is a field there. Pages are
// read only by lib/contract/mdx.ts and links rewritten only by lib/contract/links.ts (rules 2).
//
// The Blocks pages (v1.9) have no place of their own in v1: they are `pages` entries after the
// docs pages, `path` "blocks" and "blocks/<category>", `section` the Blocks page's title, `api`
// false, `url` the HTML page (/<slug>/blocks/…, not under `docs`) and `markdown` theirs. A field
// of their own would be fragiola/cli's to add.
//
// v1.10 (CONTRACT.md §7): a registry published for several frameworks adds, additively,
// `registry.frameworks` (each framework's paths, command and components.json entry) and each
// component's `install` (its command and item by framework); a page's per-framework Markdown
// renders `<InstallCommand>` with that framework's command. Both are absent for a registry
// without `registry.frameworks`, so a v1.9 export gives the same index.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { baseDir, basesOf } from "./contract/bases.ts";
import { blockHref, blocksHref, siteHref } from "./contract/links.ts";
import { lowerPage, readFrontmatter } from "./contract/mdx.ts";
import {
    type RegistryFramework,
    registryFramework,
    registryFrameworks,
    renderCommand,
    SHADCN_COMMAND,
    usesNamespace,
} from "./contract/registry-frameworks.ts";
import type {
    BlocksPage,
    DocsConfig,
    Manifest,
    ManifestExample,
    ProjectInfo,
    RegistryItem,
} from "./contract/types.ts";
import { plainText } from "./contract/types.ts";
import { MCP_PATH, SKILLS_PATH } from "./site-paths.ts";

export const AGENT_INDEX_VERSION = 1;

/** The site's origin: lib/seo.ts's SITE_URL (tests/agents.test.ts keeps them equal). */
export const AGENT_SITE = "https://fragiola.com";

export type ProjectKind = "registry" | "library";

export type ComponentGroup =
    | "component"
    | "atom"
    | "family"
    | "lib"
    | "theme"
    | "palette";

export interface AgentPackage {
    name: string;
    role: "core" | "adapter";
    framework?: string;
}

export interface AgentPage {
    path: string;
    title: string;
    description?: string;
    section: string;
    api: boolean;
    url: string;
    markdown: string;
    /**
     * The page for one framework, by framework: only on a page with `<Framework>` content, one
     * file per framework of the project, each without the other frameworks' blocks.
     */
    frameworkMarkdown?: Record<string, string>;
}

export interface AgentExample {
    id: string;
    title: string;
    description?: string;
    level?: string;
    url: string;
}

export interface AgentComponent {
    name: string;
    type: string;
    group: ComponentGroup;
    title?: string;
    description?: string;
    docs: string | null;
    item: string;
    /**
     * v1.10: how the item is installed in each framework of the registry, by framework (the
     * first is `item`'s); only when the registry declares frameworks
     */
    install?: Record<string, AgentInstall>;
}

/** One framework's install of a component (v1.10). */
export interface AgentInstall {
    /** the command, ready to run: `npx shadcn-vue@latest add @fragiola/button` */
    command: string;
    /** the item in that framework's registry: `/r/vue/button.json` */
    item: string;
}

export interface AgentProject {
    slug: string;
    title: string;
    description: string;
    kind: ProjectKind;
    packages: AgentPackage[];
    frameworks: string[];
    repository?: string;
    keywords: string[];
    docs: string;
    pages: AgentPage[];
    examples: AgentExample[];
    components: AgentComponent[];
}

export interface AgentIndex {
    version: typeof AGENT_INDEX_VERSION;
    site: string;
    overview: string;
    registry?: {
        namespace: string;
        index: string;
        item: string;
        componentsJson: Record<string, { url: string }>;
        /**
         * v1.8 (CONTRACT.md §7): the primitive libraries the registry is offered on, the default
         * first (its paths are the ones above). Additive: a reader that ignores it gets the
         * default base. Absent when the registry has one base.
         */
        bases?: AgentRegistryBase[];
        /**
         * v1.10 (CONTRACT.md §7): the frameworks the registry is published for, the first first
         * (its paths are the ones above). Additive: absent when the registry declares none.
         */
        frameworks?: AgentRegistryFramework[];
    };
    projects: AgentProject[];
}

/** One base of the registry (v1.8): its paths, and the components.json entry that selects it. */
export interface AgentRegistryBase {
    name: string;
    title: string;
    default: boolean;
    index: string;
    item: string;
    componentsJson: Record<string, { url: string }>;
}

/** One framework's registry (v1.10): its paths, its command and the components.json entry. */
export interface AgentRegistryFramework {
    framework: string;
    /** `true` for the first, the one the `registry` fields point to */
    default: boolean;
    index: string;
    item: string;
    /** the install command with `{name}` for the item: `npx fragiola@latest add {name}` */
    command: string;
    /** the `registries` entry the command needs in components.json; absent when it needs none */
    componentsJson?: Record<string, { url: string }>;
}

/** What one export gives the index (an `ExportRead` of lib/contract/validate.ts is one). */
export interface AgentSource {
    slug: string;
    dir: string;
    project?: ProjectInfo;
    manifests: Map<string, Manifest>;
    registry: Map<string, RegistryItem>;
}

/** A generated file: its path under public/ and its content. */
export interface AgentFile {
    path: string;
    content: string;
}

export const OVERVIEW_PATH = "/agents/overview.md";
export const INDEX_PATH = "/agents/index.json";

const readJson = <T>(file: string): T =>
    JSON.parse(readFileSync(file, "utf8")) as T;

/** The group of a Fragiola UI item, from its type and where its files land (§7). */
export function componentGroup(item: RegistryItem): ComponentGroup {
    const targets = (item.files ?? []).map((file) => file.target ?? file.path);
    const under = (folder: RegExp) =>
        targets.some((target) => folder.test(target));
    if (item.type === "registry:theme") return "theme";
    if (item.type === "registry:file" && under(/styles\/palettes\//))
        return "palette";
    if (item.type === "registry:lib")
        return under(/components\/families\//) ? "family" : "lib";
    if (under(/(^@ui\/|components\/ui\/)/)) return "component";
    if (under(/components\/atoms\//)) return "atom";
    if (under(/components\/families\//)) return "family";
    return item.type === "registry:file" ? "lib" : "component";
}

/**
 * A library's packages: the `@fragiola/<slug>` ones its examples import (core first), else the
 * convention (`@fragiola/<slug>` and `@fragiola/<slug>-<framework>`).
 */
export function libraryPackages(
    slug: string,
    frameworks: string[],
    manifests: Map<string, Manifest>,
): AgentPackage[] {
    const core = `@fragiola/${slug}`;
    const used = new Set<string>();
    for (const manifest of manifests.values()) {
        for (const example of manifest.examples) {
            for (const name of example.packages) {
                if (name === core || name.startsWith(`${core}-`))
                    used.add(name);
            }
        }
    }
    // the core always; the adapters the examples use, else one per framework
    const adapters = [...used].filter((name) => name !== core);
    const names = [
        core,
        ...(adapters.length > 0
            ? adapters
            : frameworks.map((framework) => `${core}-${framework}`)),
    ];
    return names
        .sort((a, b) => (a === core ? -1 : b === core ? 1 : a.localeCompare(b)))
        .map((name) =>
            name === core
                ? { name, role: "core" as const }
                : {
                      name,
                      role: "adapter" as const,
                      framework: name.slice(core.length + 1),
                  },
        );
}

function absolute(site: string, path: string): string {
    if (path.startsWith("#")) return path;
    return /^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `${site}${path}`;
}

/** v1.9: every block example's category, by id (the first framework that has it). */
function blockCategories(
    manifests: Map<string, Manifest>,
): Map<string, string> {
    const blocks = new Map<string, string>();
    for (const manifest of manifests.values()) {
        for (const example of manifest.examples) {
            if (example.block && !blocks.has(example.id)) {
                blocks.set(example.id, example.block.category);
            }
        }
    }
    return blocks;
}

/** Whether a page has `<Framework>` content (read from the MDX parse, like everything else). */
export function hasFrameworkContent(source: string): boolean {
    let found = false;
    lowerPage(source, {
        link: (href) => href,
        element(name, _props, children) {
            if (name === "Framework") found = true;
            return children;
        },
    });
    return found;
}

/**
 * A page's Markdown: its title and description, then its body with the vocabulary lowered. With
 * `framework`, the page for that framework alone: its `<Framework>` blocks in place, unlabelled,
 * and the other frameworks' blocks left out.
 */
export function pageMarkdown(
    source: string,
    slug: string,
    site: string,
    namespace: string | undefined,
    /** v1.9: the block examples' categories, by id: they are on the Blocks page, not the gallery */
    blocks: ReadonlyMap<string, string> = new Map(),
    /** only this framework's `<Framework>` blocks; undefined keeps them all, each labelled */
    framework?: string,
    /**
     * v1.10: how `<InstallCommand item>` renders (§7): a command template for every item (the
     * shadcn CLI's by default), or the item's command itself (the item's own project's)
     */
    command: string | ((item: string) => string) = SHADCN_COMMAND,
): string {
    const frontmatter = readFrontmatter(source) ?? {};
    const title = String(frontmatter.title ?? "");
    const description =
        typeof frontmatter.description === "string"
            ? plainText(frontmatter.description)
            : undefined;
    const link = (href: string) => absolute(site, siteHref(slug, href));
    const body = lowerPage(source, {
        link,
        element(name, props, children, flow) {
            const text = (key: string) =>
                typeof props[key] === "string" ? (props[key] as string) : "";
            switch (name) {
                case "Example": {
                    const id = text("id");
                    const category = blocks.get(id);
                    const href = category
                        ? absolute(site, blockHref(slug, category, id))
                        : link(`/examples/${id}`);
                    return flow
                        ? `[Example: ${id}](${href})`
                        : `[${id}](${href})`;
                }
                case "InstallCommand":
                    return [
                        "```bash",
                        typeof command === "function"
                            ? command(text("item"))
                            : renderCommand(command, namespace ?? "@fragiola", [
                                  text("item"),
                              ]),
                        "```",
                    ].join("\n");
                case "Callout": {
                    const kind = text("type") || "info";
                    const heading = text("title")
                        ? `**${text("title")}** (${kind})`
                        : `**${kind[0]?.toUpperCase()}${kind.slice(1)}**`;
                    return [heading, "", children]
                        .join("\n")
                        .split("\n")
                        .map((line) => (line === "" ? ">" : `> ${line}`))
                        .join("\n");
                }
                case "Tabs":
                case "Steps":
                case "Cards":
                    return children;
                case "Tab":
                    return `**${text("value")}**\n\n${children}`;
                case "Step":
                    return `1. ${children.replace(/\n/g, "\n   ")}`;
                case "Card": {
                    const about = text("description")
                        ? `: ${text("description")}`
                        : "";
                    return `- [${text("title")}](${link(text("href"))})${about}`;
                }
                case "Framework":
                    if (framework === undefined)
                        return `**For ${text("name")}:**\n\n${children}`;
                    return text("name") === framework ? children : "";
                default:
                    // the landing vocabulary (Hero, Section, Feature, Pills) never reaches a
                    // docs page (the contract checks it); keep its text, if any
                    return children;
            }
        },
    });
    const lead = [`# ${title}`];
    if (description) lead.push("", description);
    return `${lead.join("\n")}\n\n${body}\n`;
}

/** Every docs page of an export, in sidebar order, with its source file. */
function sidebarPages(
    dir: string,
    config: DocsConfig,
): { page: Omit<AgentPage, "url" | "markdown">; file: string }[] {
    const pages: { page: Omit<AgentPage, "url" | "markdown">; file: string }[] =
        [];
    for (const section of config.sections) {
        for (const entry of section.pages) {
            if (!("path" in entry)) continue;
            const file = join(dir, "docs", `${entry.path}.mdx`);
            const frontmatter =
                readFrontmatter(readFileSync(file, "utf8")) ?? {};
            const description =
                typeof frontmatter.description === "string"
                    ? plainText(frontmatter.description)
                    : undefined;
            pages.push({
                file,
                page: {
                    path: entry.path,
                    title: String(frontmatter.title ?? entry.label),
                    ...(description ? { description } : {}),
                    section: section.label,
                    api: /^API\b/.test(section.label),
                },
            });
        }
    }
    return pages;
}

/**
 * v1.9: the Blocks pages of a project declaring `blocks`, as index pages with their Markdown:
 * Featured (/<slug>/blocks/, with the categories) first, then one per category, in `blocks`
 * order, a category's blocks as that page orders them. A block is told as the first framework
 * that has it declares it.
 */
export function blocksPages(
    slug: string,
    blocks: BlocksPage,
    manifests: Map<string, Manifest>,
    site: string,
    namespace: string | undefined,
    /** v1.10: the registry's frameworks, the first first; one (the shadcn CLI's) by default */
    frameworks: RegistryFramework[] = registryFrameworks({ frameworks: [] }),
): { page: AgentPage; content: string }[] {
    const examples = new Map<string, ManifestExample>();
    for (const manifest of manifests.values()) {
        for (const example of manifest.examples) {
            if (example.block && !examples.has(example.id)) {
                examples.set(example.id, example);
            }
        }
    }
    // a category's blocks in the Blocks page's order (lib/projects.ts): `order`, then id
    const ordered = [...examples.values()].sort(
        (a, b) => a.order - b.order || a.id.localeCompare(b.id),
    );
    const url = (href: string) => absolute(site, href);
    const about = (description: string | undefined) =>
        description ? `: ${plainText(description)}` : "";
    const markdown = (title: string, description: string, body: string[]) =>
        `${[`# ${title}`, "", plainText(description), "", ...body].join("\n")}\n`;
    const page = (
        path: string,
        title: string,
        description: string,
        href: string,
    ) => ({
        path,
        title,
        description: plainText(description),
        section: blocks.title,
        api: false,
        url: href,
        markdown: `/agents/${slug}/${path}.md`,
    });

    const featured = blocks.featured.flatMap((id) => {
        const example = examples.get(id);
        if (!example?.block) return [];
        return [
            `- [${example.title}](${url(blockHref(slug, example.block.category, id))})${about(example.description)}`,
        ];
    });
    const out = [
        {
            page: page(
                "blocks",
                blocks.title,
                blocks.description,
                blocksHref(slug),
            ),
            content: markdown(blocks.title, blocks.description, [
                "## Featured",
                "",
                ...featured,
                "",
                "## Categories",
                "",
                ...blocks.categories.map(
                    (category) =>
                        `- [${category.title}](${url(blocksHref(slug, category.id))})${about(category.description)}`,
                ),
            ]),
        },
    ];
    for (const category of blocks.categories) {
        const body: string[] = [];
        for (const example of ordered) {
            const item = example.block?.item;
            if (example.block?.category !== category.id || !item) continue;
            body.push(
                `## ${example.title}`,
                "",
                ...(example.description
                    ? [plainText(example.description), ""]
                    : []),
                "```bash",
                renderCommand(
                    frameworks[0]?.command ?? SHADCN_COMMAND,
                    namespace ?? "@fragiola",
                    [item],
                ),
                "```",
                "",
                // v1.10: the other frameworks' commands
                ...frameworks
                    .slice(1)
                    .flatMap((entry) => [
                        `In ${entry.framework}: \`${renderCommand(entry.command, namespace ?? "@fragiola", [item])}\``,
                        "",
                    ]),
                `[Preview and code](${url(blockHref(slug, category.id, example.id))})`,
                "",
            );
        }
        out.push({
            page: page(
                `blocks/${category.id}`,
                category.title,
                category.description,
                blocksHref(slug, category.id),
            ),
            content: markdown(
                category.title,
                category.description,
                body.slice(0, -1),
            ),
        });
    }
    return out;
}

/** The agent index and every file it points to, from the validated exports. */
export function buildAgentFiles(
    sources: AgentSource[],
    options: { site: string; overview: string },
): { index: AgentIndex; files: AgentFile[] } {
    const site = options.site.replace(/\/+$/, "");
    const files: AgentFile[] = [];
    const projects: AgentProject[] = [];
    let registry: AgentIndex["registry"];

    // v1.10: an item is installed with the command of the project that exports it (as on the
    // site, lib/projects.ts installOptions), whatever page names it
    const owners = new Map<string, ProjectInfo>();
    for (const source of sources) {
        if (!source.project?.registry?.namespace) continue;
        for (const name of source.registry.keys()) {
            if (!owners.has(name)) owners.set(name, source.project);
        }
    }
    /** An item's command in a framework (the first framework's when undefined or absent). */
    const installOf = (item: string, framework: string | undefined) => {
        const owner = owners.get(item);
        const entry = owner
            ? registryFramework(owner, framework)
            : { command: SHADCN_COMMAND };
        return renderCommand(
            entry.command,
            owner?.registry?.namespace ?? "@fragiola",
            [item],
        );
    };

    for (const source of sources) {
        const info = source.project;
        if (!info) continue;
        const namespace = info.registry?.namespace;
        const kind: ProjectKind = namespace ? "registry" : "library";
        if (namespace && !registry) {
            const bases = basesOf(info).map((base) => {
                const dir = baseDir(base);
                return {
                    name: base.name,
                    title: base.title,
                    default: base.default === true,
                    index: `/r/${dir}index.json`,
                    item: `/r/${dir}{name}.json`,
                    componentsJson: {
                        [namespace]: { url: `${site}/r/${dir}{name}.json` },
                    },
                };
            });
            const frameworks = info.registry?.frameworks
                ? registryFrameworks(info).map(
                      (entry): AgentRegistryFramework => ({
                          framework: entry.framework,
                          default: entry.first,
                          index: `/r/${entry.dir}index.json`,
                          item: `/r/${entry.dir}{name}.json`,
                          command: renderCommand(entry.command, namespace, [
                              "{name}",
                          ]),
                          ...(!entry.first && usesNamespace(entry.command)
                              ? {
                                    componentsJson: {
                                        [namespace]: {
                                            url: `${site}/r/${entry.dir}{name}.json`,
                                        },
                                    },
                                }
                              : {}),
                      }),
                  )
                : [];
            registry = {
                namespace,
                index: "/r/index.json",
                item: "/r/{name}.json",
                componentsJson: {
                    [namespace]: { url: `${site}/r/{name}.json` },
                },
                ...(bases.length > 0 ? { bases } : {}),
                ...(frameworks.length > 0 ? { frameworks } : {}),
            };
        }
        const config = readJson<DocsConfig>(
            join(source.dir, "docs", "config.json"),
        );
        const pages: AgentPage[] = [];
        const blocks = blockCategories(source.manifests);
        for (const { page, file } of sidebarPages(source.dir, config)) {
            const markdown = `/agents/${source.slug}/${page.path}.md`;
            const text = readFileSync(file, "utf8");
            // a page with <Framework> content also has one file per framework of the project
            const frameworkMarkdown = hasFrameworkContent(text)
                ? Object.fromEntries(
                      info.frameworks.map((framework) => [
                          framework,
                          `/agents/${source.slug}/${page.path}.${framework}.md`,
                      ]),
                  )
                : undefined;
            pages.push({
                ...page,
                url: `/${source.slug}/docs/${page.path}/`,
                markdown,
                ...(frameworkMarkdown && info.frameworks.length > 0
                    ? { frameworkMarkdown }
                    : {}),
            });
            files.push({
                path: markdown,
                content: pageMarkdown(
                    text,
                    source.slug,
                    site,
                    namespace,
                    blocks,
                    undefined,
                    (item) => installOf(item, undefined),
                ),
            });
            for (const [framework, path] of Object.entries(
                frameworkMarkdown ?? {},
            )) {
                files.push({
                    path,
                    content: pageMarkdown(
                        text,
                        source.slug,
                        site,
                        namespace,
                        blocks,
                        framework,
                        (item) => installOf(item, framework),
                    ),
                });
            }
        }
        // one file, one page: a per-framework file never takes another page's path
        const taken = new Set(pages.map((entry) => entry.markdown));
        for (const entry of pages) {
            for (const path of Object.values(entry.frameworkMarkdown ?? {})) {
                if (taken.has(path)) {
                    throw new Error(
                        `agent index: ${source.slug}'s docs page "${entry.path}" would write ${path}, which is another page's Markdown`,
                    );
                }
            }
        }

        // v1.9: the Blocks pages, after the docs pages (and never a component's docs page)
        const blockPages: AgentPage[] = [];
        if (info.blocks) {
            for (const { page, content } of blocksPages(
                source.slug,
                info.blocks,
                source.manifests,
                site,
                namespace,
                registryFrameworks(info),
            )) {
                const docs = pages.find((entry) => entry.path === page.path);
                if (docs) {
                    // one Markdown file, two pages: never let one overwrite the other
                    throw new Error(
                        `agent index: ${source.slug}'s docs page "${docs.path}" and its Blocks page ${page.url} would both be ${page.markdown}`,
                    );
                }
                blockPages.push(page);
                files.push({ path: page.markdown, content });
            }
        }

        const examples = new Map<string, AgentExample>();
        for (const manifest of source.manifests.values()) {
            for (const example of [...manifest.examples].sort(
                (a, b) => a.order - b.order,
            )) {
                if (examples.has(example.id)) continue;
                examples.set(example.id, {
                    id: example.id,
                    title: example.title,
                    ...(example.description
                        ? { description: example.description }
                        : {}),
                    ...(example.level ? { level: example.level } : {}),
                    url: example.block
                        ? blockHref(
                              source.slug,
                              example.block.category,
                              example.id,
                          )
                        : `/${source.slug}/examples/${example.id}/`,
                });
            }
        }

        const components: AgentComponent[] = [];
        if (kind === "registry") {
            // a component's page ends with its name; an ambiguous name links no page
            const byLeaf = new Map<string, string | null>();
            for (const page of pages) {
                const leaf = page.path.split("/").at(-1) ?? page.path;
                byLeaf.set(leaf, byLeaf.has(leaf) ? null : page.path);
            }
            for (const [name, item] of source.registry) {
                components.push({
                    name,
                    type: item.type,
                    group: componentGroup(item),
                    ...(item.title ? { title: item.title } : {}),
                    ...(item.description
                        ? { description: item.description }
                        : {}),
                    docs: byLeaf.get(name) ?? null,
                    item: `/r/${name}.json`,
                    ...(info.registry?.frameworks
                        ? {
                              install: Object.fromEntries(
                                  registryFrameworks(info).map((entry) => [
                                      entry.framework,
                                      {
                                          command: renderCommand(
                                              entry.command,
                                              namespace ?? "@fragiola",
                                              [name],
                                          ),
                                          item: `/r/${entry.dir}${name}.json`,
                                      },
                                  ]),
                              ),
                          }
                        : {}),
                });
            }
        }

        projects.push({
            slug: source.slug,
            title: info.title,
            description: plainText(info.description),
            kind,
            packages:
                kind === "library"
                    ? libraryPackages(
                          source.slug,
                          info.frameworks,
                          source.manifests,
                      )
                    : [],
            frameworks: info.frameworks,
            ...(info.repository ? { repository: info.repository } : {}),
            keywords: info.keywords ?? [],
            docs: `/${source.slug}/docs/`,
            pages: [...pages, ...blockPages],
            examples: [...examples.values()],
            components,
        });
    }

    const index: AgentIndex = {
        version: AGENT_INDEX_VERSION,
        site,
        overview: OVERVIEW_PATH,
        ...(registry ? { registry } : {}),
        projects,
    };
    files.push({
        path: OVERVIEW_PATH,
        content: `${options.overview.trim()}\n`,
    });
    files.push({
        path: INDEX_PATH,
        content: `${JSON.stringify(index, null, 4)}\n`,
    });
    files.push({ path: "/llms.txt", content: llmsTxt(index) });
    return { index, files };
}

/** The first framework's command for /llms.txt: `npx shadcn@latest add @fragiola/<name>`. */
function firstCommand(index: AgentIndex): string {
    const first = index.registry?.frameworks?.find((entry) => entry.default);
    return first
        ? first.command.replace("{name}", "<name>")
        : `npx shadcn@latest add ${index.registry?.namespace ?? "@fragiola"}/<name>`;
}

/** v1.10: the other frameworks' commands, for /llms.txt: "; in vue, `npx shadcn-vue@latest …`". */
function otherFrameworks(index: AgentIndex): string {
    return (index.registry?.frameworks ?? [])
        .filter((entry) => !entry.default)
        .map(
            (entry) =>
                `; in ${entry.framework}, \`${entry.command.replace("{name}", "<name>")}\``,
        )
        .join("");
}

/** /llms.txt (https://llmstxt.org): what Fragiola is, the two kinds, then every page. */
export function llmsTxt(index: AgentIndex): string {
    const { site } = index;
    const lines = [
        "# Fragiola",
        "",
        "> Fragiola is an ecosystem of components and libraries for the web. Fragiola UI is source code copied into a project through the shadcn registry; the libraries are headless npm packages (a core and framework adapters).",
        "",
        "Two kinds of components, consumed differently:",
        "",
        `- **Fragiola UI** (source code): \`${firstCommand(index)}\` after adding the registry to components.json${otherFrameworks(index)}. The project owns the copied code.`,
        "- **Libraries** (npm packages): install only the adapter for the project's framework (`@fragiola/<x>-react`, `-vue`, `-angular`): it brings the core and re-exports it. They ship behaviour and accessibility, never CSS.",
        "",
        "## For agents",
        "",
        `- [MCP server](${site}${MCP_PATH}): \`npx fragiola@latest mcp\` gives AI agents every component, page and API below`,
        `- [Agent skills](${site}${SKILLS_PATH}): \`npx skills add fragiola/skills\` teaches AI agents Fragiola's rules (palettes, composition, the libraries)`,
        `- [Agent index](${site}${INDEX_PATH}): every project, page, example and component as JSON`,
        `- [Overview](${site}${OVERVIEW_PATH}): the ecosystem, written for agents`,
    ];
    for (const project of index.projects) {
        lines.push(
            "",
            `## ${project.title}`,
            "",
            `${project.description} (${project.kind === "registry" ? "source code, shadcn registry" : `npm: ${project.packages.map((pkg) => pkg.name).join(", ")}`})`,
            "",
        );
        for (const page of project.pages) {
            const about = page.description ? `: ${page.description}` : "";
            lines.push(`- [${page.title}](${site}${page.markdown})${about}`);
        }
    }
    return `${lines.join("\n")}\n`;
}
