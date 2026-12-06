import {
    appendFileSync,
    cpSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { SIDEBAR_ICONS } from "../lib/contract/icons.ts";
import {
    type ExportRead,
    formatProblem,
    validateDocsSpace,
    validateExport,
    validateSite,
} from "../lib/contract/validate.ts";
import { AI_SPACE, DOCS_SPACES } from "../lib/site-paths.ts";

// The contract checks (§8) on the fixtures, and on copies of them broken one way at a time: each
// problem must name its file and, where there is one, its line.

const FIXTURES = join(import.meta.dirname, "..", "fixtures");
/** Every project of projects.json: each has a fixture. */
const SLUGS = (
    JSON.parse(
        readFileSync(join(import.meta.dirname, "..", "projects.json"), "utf-8"),
    ) as { slug: string }[]
).map((project) => project.slug);

let dir: string;
beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "www-contract-"));
    for (const slug of SLUGS) {
        cpSync(join(FIXTURES, slug), join(dir, slug), { recursive: true });
    }
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const path = (file: string) => join(dir, file);

/** Appends lines to a file of the copy; returns the line number of the first one. */
function append(file: string, text: string): number {
    const before = readFileSync(path(file), "utf-8");
    const line = before.split("\n").length + (before.endsWith("\n") ? 0 : 1);
    appendFileSync(path(file), `${before.endsWith("\n") ? "" : "\n"}${text}\n`);
    return line;
}

function editJson<T>(file: string, edit: (value: T) => void) {
    const value = JSON.parse(readFileSync(path(file), "utf-8")) as T;
    edit(value);
    writeFileSync(path(file), `${JSON.stringify(value, null, 4)}\n`);
}

function readAll(): ExportRead[] {
    return SLUGS.map((slug) => validateExport(join(dir, slug), slug));
}

/** Every problem of the copy, formatted `<slug>/<file>:<line>:<column>: <message>`. */
function problems(): string[] {
    const reads = readAll();
    return [
        ...reads.flatMap((read) =>
            read.problems.map((p) => formatProblem(read.slug, p)),
        ),
        ...validateSite(reads).map((p) => formatProblem(p.slug, p)),
    ];
}

test("the fixtures follow the contract", () => {
    expect(problems()).toEqual([]);
});

describe("links (§3.3)", () => {
    const page = "dockable/docs/getting-started/installation.mdx";

    test("a link to a page that does not exist", () => {
        const line = append(page, "See [the API](/docs/api/root).");
        expect(problems()).toEqual([
            `${page}:${line}:5: broken link (markdown) "/docs/api/root": /docs/api/root: no such page`,
        ]);
    });

    test("a link to a heading that does not exist", () => {
        const line = append(
            page,
            "Read [step one](/docs/getting-started/first-layout#nope).",
        );
        expect(problems()).toEqual([
            `${page}:${line}:6: broken link (markdown) "/docs/getting-started/first-layout#nope": no heading #nope on /docs/getting-started/first-layout`,
        ]);
    });

    test("a link to a heading of the same page", () => {
        append(page, "Back to [the requirements](#requirements).");
        expect(problems()).toEqual([]);
        const line = append(page, "Back to [nowhere](#nowhere).");
        expect(problems()).toEqual([
            `${page}:${line}:9: broken link (markdown) "#nowhere": no heading #nowhere on /docs/getting-started/installation`,
        ]);
    });

    test("a link to an example that does not exist", () => {
        const line = append(page, "Try [it](/examples/nope).");
        expect(problems()).toEqual([
            `${page}:${line}:5: broken link (markdown) "/examples/nope": /examples/nope: no example "nope"`,
        ]);
    });

    test("relative links, links with the base and file links are refused", () => {
        const first = append(
            page,
            [
                "[a](../guides/popouts.mdx)",
                "[b](/dockable/docs/guides/popouts)",
                "[c](/docs/guides/popouts.mdx)",
            ].join("\n"),
        );
        const found = problems();
        expect(found).toHaveLength(3);
        expect(found[0]).toMatch(
            new RegExp(
                `^${page}:${first}:1: .*"../guides/popouts.mdx" is relative`,
            ),
        );
        expect(found[1]).toContain(`${page}:${first + 1}:1:`);
        expect(found[2]).toContain(`${page}:${first + 2}:1:`);
    });

    test("a Card and a Hero action link like any other", () => {
        const card = append(
            page,
            '<Cards>\n    <Card title="x" href="/docs/nope" />\n</Cards>',
        );
        const hero = append(
            "dockable/docs/index.mdx",
            '<Hero title="x" actions={[\n    { label: "y", href: "/docs/also-nope" },\n]} />',
        );
        expect(problems()).toEqual([
            `${page}:${card + 1}:21: broken link (<Card href>) "/docs/nope": /docs/nope: no such page`,
            `dockable/docs/index.mdx:${hero}:1: a second <Hero>: the landing has exactly one, its only h1 (§3.4)`,
            `dockable/docs/index.mdx:${hero + 1}:5: broken link (<Hero actions>) "/docs/also-nope": /docs/also-nope: no such page`,
        ]);
    });

    test("an example's docs link", () => {
        editJson<{ examples: { id: string; docs?: string }[] }>(
            "ui/embed/react/manifest.json",
            (manifest) => {
                const [first] = manifest.examples;
                if (first) first.docs = "/docs/atoms/nope";
            },
        );
        expect(problems()).toEqual([
            'ui/embed/react/manifest.json: example "clickable": broken docs link "/docs/atoms/nope": /docs/atoms/nope: no such page',
        ]);
    });
});

describe("vocabulary (§3.4)", () => {
    const page = "ui/docs/atoms/clickable.mdx";

    test("a component outside the vocabulary", () => {
        const line = append(page, '<Badge tone="red">new</Badge>');
        expect(problems()).toEqual([
            `${page}:${line}:1: <Badge> is not in the vocabulary (§3.4): Example, Callout, Tabs, Tab, Steps, Step, Cards, Card, InstallCommand, Framework, Hero, Section, Features, Feature, Pills`,
        ]);
    });

    test("an HTML element is not in the vocabulary either", () => {
        const line = append(page, "<div>raw</div>");
        expect(problems()[0]).toMatch(
            new RegExp(`^${page}:${line}:1: <div> is not in the vocabulary`),
        );
    });

    test("import, export and expressions", () => {
        const line = append(
            page,
            'import { X } from "x";\n\n{1 + 1}\n\n{/* a comment is fine */}',
        );
        expect(problems()).toEqual([
            `${page}:${line}:1: import/export is not allowed: pages use the vocabulary only (§3.4)`,
            `${page}:${line + 2}:1: the expression {1 + 1} is not allowed: only {/* comments */}`,
        ]);
    });

    test("<Example> with an unknown id, theme, variant or framework", () => {
        const line = append(
            page,
            [
                '<Example id="nope" />',
                '<Example id="clickable" theme="sepia" />',
                '<Example id="clickable" variant="huge" />',
                '<Example id="clickable" framework="svelte" />',
                '<Example id="clickable" height="tall" />',
            ].join("\n"),
        );
        expect(problems()).toEqual([
            `${page}:${line}:1: <Example id="nope">: no such example in the manifests`,
            `${page}:${line + 1}:25: <Example theme="sepia">: not in examples.json`,
            `${page}:${line + 2}:25: <Example variant="huge">: inline, bleed, card or showcase`,
            `${page}:${line + 3}:25: <Example framework="svelte">: not a framework of project.json`,
            `${page}:${line + 4}:25: <Example height> takes a positive number: height={480}`,
        ]);
    });

    test("<Example framework> must have the example", () => {
        const page = "dockable/docs/guides/vue.mdx";
        const line = append(page, '<Example id="popout" framework="vue" />');
        expect(problems()).toEqual([
            `${page}:${line}:1: <Example id="popout" framework="vue">: embed/vue/manifest.json has no "popout"`,
        ]);
    });

    test("<InstallCommand> needs an item of the project's registry", () => {
        const line = append(page, '<InstallCommand item="nope" />');
        const other = append(
            "dockable/docs/guides/popouts.mdx",
            '<InstallCommand item="cn" />',
        );
        expect(problems()).toEqual([
            `${page}:${line}:1: <InstallCommand item="nope">: not in r/index.json`,
            `dockable/docs/guides/popouts.mdx:${other}:1: <InstallCommand item="cn">: the project exports no registry (§7)`,
        ]);
    });

    test("props: unknown, missing, not literal; Callout types; Hero off the landing", () => {
        const line = append(
            page,
            [
                '<Callout type="tip">x</Callout>',
                '<Callout kind="info">x</Callout>',
                "<Tabs items={items}>",
                '    <Tab value="a">a</Tab>',
                "</Tabs>",
                '<Hero title="x" />',
            ].join("\n"),
        );
        expect(problems()).toEqual([
            `${page}:${line}:10: <Callout type="tip">: info, warn or danger`,
            `${page}:${line + 1}:10: <Callout> takes no "kind" prop`,
            `${page}:${line + 1}:1: <Callout> needs "type"`,
            `${page}:${line + 2}:7: <Tabs items={items}>: a prop takes a literal value`,
            `${page}:${line + 2}:7: <Tabs items> takes a list of strings: items={["a", "b"]}`,
            `${page}:${line + 5}:1: <Hero> belongs on the landing only (§3.4)`,
        ]);
    });

    test("code blocks take a language and an optional title", () => {
        const line = append(
            page,
            '```\nno language\n```\n\n```tsx showLineNumbers\nx\n```\n\n```tsx title="ok.tsx"\nx\n```',
        );
        expect(problems()).toEqual([
            `${page}:${line}: a code block needs a language (§3.4)`,
            `${page}:${line + 4}: a code block takes only title="…" after its language (got "showLineNumbers")`,
        ]);
    });

    test("MDX that does not parse", () => {
        const line = append(page, '<Callout type="info">\n\nnever closed');
        expect(problems()[0]).toMatch(
            new RegExp(`^${page}:${line}(:\\d+)?: MDX does not parse:`),
        );
    });
});

describe("landing vocabulary (§3.4, §3.5, v1.1)", () => {
    const landing = "dockable/docs/index.mdx";

    test("the fixtures' landings use every piece", () => {
        const source = readFileSync(path("ui/docs/index.mdx"), "utf-8");
        for (const piece of [
            "eyebrow=",
            'background="grid"',
            'variant: "primary"',
            'icon: "arrow"',
            "<Section",
            "<Features columns={3} numbered>",
            "<Feature ",
        ]) {
            expect(source).toContain(piece);
        }
        const dockable = readFileSync(path(landing), "utf-8");
        for (const piece of [
            "{examples}",
            'variant="showcase"',
            "label=",
            "<Features columns={4}>",
            "<Pills strike",
        ]) {
            expect(dockable).toContain(piece);
        }
        expect(problems()).toEqual([]);
    });

    test("Hero: background, and each action's keys, variant, icon and label tokens", () => {
        const line = append(
            landing,
            [
                '<Hero title="x" background="dots" actions={[',
                '    { label: "a", href: "/", variant: "loud" },',
                '    { label: "b", href: "/", icon: "star", target: "_blank" },',
                '    { label: "{pages} pages", href: "/" },',
                "]} />",
            ].join("\n"),
        );
        expect(problems()).toEqual([
            `${landing}:${line}:17: <Hero background="dots">: none or grid`,
            `${landing}:${line}:35: <Hero actions>[0]: variant "loud" (primary, secondary, ghost)`,
            `${landing}:${line}:35: <Hero actions>[1] takes no "target"`,
            `${landing}:${line}:35: <Hero actions>[1]: icon "star" (arrow, external)`,
            `${landing}:${line}:35: <Hero actions>[2]: "{pages}" is not a label token (only {examples})`,
            `${landing}:${line}:1: a second <Hero>: the landing has exactly one, its only h1 (§3.4)`,
        ]);
    });

    test("{examples} needs examples", () => {
        rmSync(path("dockable/embed"), { recursive: true });
        editJson<{ frameworks: string[] }>("dockable/project.json", () => {});
        expect(problems().filter((p) => p.includes("{examples}"))).toEqual([
            expect.stringMatching(
                /^dockable\/docs\/index\.mdx:\d+:\d+: <Hero actions>\[0\]: \{examples\}, but the project has no examples$/,
            ),
        ]);
    });

    test("Features, Feature, Pills and Section: props, nesting, the landing only", () => {
        const line = append(
            landing,
            [
                '<Features columns={5} numbered="yes">',
                '    <Feature title="a">a</Feature>',
                "</Features>",
                '<Feature title="stray">b</Feature>',
                '<Pills items="CSS" strike={1} />',
                '<Section eyebrow="no title">x</Section>',
            ].join("\n"),
        );
        const page = "ui/docs/atoms/clickable.mdx";
        const other = append(page, '<Pills items={["a"]} />');
        expect(problems()).toEqual([
            `${page}:${other}:1: <Pills> belongs on the landing only (§3.4)`,
            `${landing}:${line}:23: <Features numbered> is a flag: write numbered (or numbered={false})`,
            `${landing}:${line}:11: <Features columns> is {2}, {3} or {4}`,
            `${landing}:${line + 3}:1: <Feature> goes inside <Features>`,
            `${landing}:${line + 4}:20: <Pills strike> is a flag: write strike (or strike={false})`,
            `${landing}:${line + 4}:8: <Pills items> takes a list of strings: items={["CSS", "Icons"]}`,
            `${landing}:${line + 5}:1: <Section> needs "title"`,
        ]);
    });

    test("<Example label> goes with the showcase", () => {
        const line = append(
            landing,
            '<Example id="hello-layout" label="Themes:" />',
        );
        expect(problems()).toEqual([
            `${landing}:${line}:28: <Example label> goes with variant="showcase"`,
        ]);
    });

    test("project.json repository, and the sidebar's collapsible sections", () => {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.repository = "git@github.com:fragiola/ui.git";
        });
        editJson<{
            sections: { collapsible?: unknown; defaultOpen?: unknown }[];
        }>("dockable/docs/config.json", (config) => {
            const [first, second] = config.sections;
            if (first) first.collapsible = "yes";
            if (second) second.defaultOpen = true;
        });
        expect(problems()).toEqual([
            'ui/project.json:26: repository must be an https:// URL (got "git@github.com:fragiola/ui.git")',
            expect.stringMatching(
                /^dockable\/docs\/config\.json:\d+: section "Getting started": collapsible is true or false \(§3\.1\)$/,
            ),
            expect.stringMatching(
                /^dockable\/docs\/config\.json:\d+: section "Guides": defaultOpen needs collapsible: true/,
            ),
        ]);
    });
});

describe("search and sharing (§2, §3.2, §3.4, §5.1, v1.2)", () => {
    const setField = (file: string, key: string, value: string) => {
        const source = readFileSync(path(file), "utf-8");
        const next = source.replace(
            new RegExp(`^${key}: .*$`, "m"),
            `${key}: ${value}`,
        );
        expect(next).not.toBe(source);
        writeFileSync(path(file), next);
    };

    test("project.json: description length and keywords", () => {
        editJson<Record<string, unknown>>(
            "dockable/project.json",
            (project) => {
                project.description = "Too short.";
                project.keywords = [
                    "Tabs",
                    "tabs",
                    " splitter",
                    "a".repeat(41),
                ];
            },
        );
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.keywords = [];
        });
        expect(problems()).toEqual([
            "ui/project.json:27: keywords must list 1–8 topics (§2)",
            "dockable/project.json:5: description is 10 characters: 50–160 (§2)",
            'dockable/project.json:18: keywords: "Tabs" is not lowercase (§2)',
            'dockable/project.json:18: keywords: " splitter" is not a topic: a non-empty string, no surrounding spaces (§2)',
            `dockable/project.json:18: keywords: "${"a".repeat(41)}" is 41 characters: at most 40 (§2)`,
        ]);
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.keywords = ["theming", "theming"];
        });
        expect(problems()).toContain(
            'ui/project.json:27: keywords: "theming" is listed twice (§2)',
        );
    });

    test("project.json: adapters (v1.5)", () => {
        // ui names none: its adapters are its frameworks
        expect(problems()).toEqual([]);
        editJson<Record<string, unknown>>(
            "dockable/project.json",
            (project) => {
                project.adapters = ["vanilla", "React", "vanilla", 3];
            },
        );
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.adapters = [];
        });
        const notAnId = (value: string) =>
            `dockable/project.json:11: adapters: ${value} is not an id: lowercase letters, digits and dashes, like "vanilla" or "react" (§2)`;
        expect(problems()).toEqual([
            "ui/project.json:72: adapters must list 1–12 adapters (§2)",
            notAnId('"React"'),
            'dockable/project.json:11: adapters: "vanilla" is listed twice (§2)',
            notAnId("3"),
            'dockable/project.json:11: adapters: "react" is in frameworks but not in adapters (§2)',
            'dockable/project.json:11: adapters: "vue" is in frameworks but not in adapters (§2)',
        ]);
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.adapters = ["vanilla", "svelte"];
        });
        expect(problems()).toContain(
            'ui/project.json:72: adapters: "react" is in frameworks but not in adapters (§2)',
        );
    });

    test("frontmatter: title at most 60, description 50–160, counted in characters", () => {
        const page = "dockable/docs/guides/popouts.mdx";
        setField(page, "title", "P".repeat(61));
        setField(page, "description", "Short.");
        // 160 characters, some outside the Basic Multilingual Plane: code points, not UTF-16
        setField(
            "dockable/docs/guides/vue.mdx",
            "description",
            `${"😀".repeat(10)}${"x".repeat(150)}`,
        );
        expect(problems()).toEqual([
            `${page}:2:1: frontmatter: title is 61 characters: at most 60 (§3.2)`,
            `${page}:3:1: frontmatter: description is 6 characters: 50–160 (§3.2)`,
        ]);
    });

    test("the landing's title contains the project's and says more than its name", () => {
        setField("dockable/docs/index.mdx", "title", "Dockable");
        setField(
            "ui/docs/index.mdx",
            "title",
            '"Components on Base UI and Tailwind, for React"',
        );
        expect(problems()).toEqual([
            'ui/docs/index.mdx:2:1: frontmatter: the landing\'s title "Components on Base UI and Tailwind, for React" is its <title>: it contains the project\'s title "Fragiola UI" (§3.2)',
            'dockable/docs/index.mdx:2:1: frontmatter: the landing\'s title is its <title>: say what Dockable is, not only its name ("Dockable — …") (§3.2)',
        ]);
    });

    test("no Markdown # heading, no skipped level", () => {
        const page = "dockable/docs/guides/popouts.mdx";
        const line = append(page, "# A second title\n\n#### Too deep");
        expect(problems()).toEqual([
            `${page}:${line}:1: a Markdown # heading: the page's h1 is its frontmatter title (§3.4)`,
            `${page}:${line + 2}:1: a #### heading after an h1: headings do not skip a level (§3.4)`,
        ]);
    });

    test("a page starts at ##; on the landing, a Section's title is the h2 its headings follow", () => {
        const page = "dockable/docs/guides/vue.mdx";
        const source = readFileSync(path(page), "utf-8");
        writeFileSync(path(page), source.replace("## Install", "### Install"));
        const landing = "ui/docs/index.mdx";
        const line = append(
            landing,
            [
                '<Section title="Fine">',
                "    ### Under the section's h2",
                "    #### And one more",
                "</Section>",
                "",
                "### Outside any section, after an h4",
                "",
                "<Features>",
                '    <Feature title="An h2 outside a section" />',
                "</Features>",
                "",
                "#### After that h2",
                "",
                "# Not on a landing either",
            ].join("\n"),
        );
        expect(problems()).toEqual([
            `${landing}:${line + 11}:1: a #### heading after an h2: headings do not skip a level (§3.4)`,
            `${landing}:${line + 13}:1: a Markdown # heading: the page's h1 is its <Hero>'s title (§3.4)`,
            expect.stringMatching(
                /^dockable\/docs\/guides\/vue\.mdx:\d+:1: a ### heading after an h1: headings do not skip a level \(§3\.4\)$/,
            ),
        ]);
    });

    test("a <Card>'s title is an h3: under a page's h1 it skips a level", () => {
        const page = "dockable/docs/guides/vue.mdx";
        const source = readFileSync(path(page), "utf-8");
        const body = source.indexOf("<Framework");
        writeFileSync(
            path(page),
            `${source.slice(0, body)}<Cards>\n    <Card title="Popouts" href="/docs/guides/popouts" />\n</Cards>\n\n#### After the card\n\n${source.slice(body)}`,
        );
        const line = source.slice(0, body).split("\n").length;
        expect(problems()).toEqual([
            `${page}:${line + 1}:5: a <Card> (an h3) after an h1: headings do not skip a level (§3.4)`,
        ]);
    });

    test("a description is counted as plain text, without its code marks", () => {
        const page = "dockable/docs/guides/popouts.mdx";
        // 52 characters as written, 48 once `code` marks are dropped
        const description =
            "Popouts with `popoutURL` and `onPopout` in a window.";
        expect([...description]).toHaveLength(52);
        setField(page, "description", description);
        expect(problems()).toEqual([
            `${page}:3:1: frontmatter: description is 48 characters: 50–160 (§3.2)`,
        ]);
    });

    test("the landing has exactly one <Hero>", () => {
        const landing = "dockable/docs/index.mdx";
        const source = readFileSync(path(landing), "utf-8");
        writeFileSync(
            path(landing),
            source.replace(/<Hero[\s\S]*?\n\/>\n/, ""),
        );
        expect(problems()).toEqual([
            `${landing}:1: the landing has no <Hero>: its title is the landing's h1 (§3.4)`,
        ]);
    });

    test("an image needs alt text", () => {
        const page = "ui/docs/atoms/clickable.mdx";
        const line = append(
            page,
            "![](/button.png)\n\n![ ][shot]\n\n[shot]: https://example.com/shot.png\n\n![A button](/ok.png)",
        );
        expect(problems()).toEqual([
            `${page}:${line}:1: an image needs alt text: ![what it shows](…) (§3.4)`,
            `${page}:${line + 2}:1: an image needs alt text: ![what it shows](…) (§3.4)`,
        ]);
    });

    test("every embed HTML file is noindex", () => {
        const index = "dockable/embed/vue/index.html";
        const popout = "dockable/embed/react/popout/index.html";
        for (const file of [index, popout]) {
            const html = readFileSync(path(file), "utf-8");
            writeFileSync(
                path(file),
                html.replace(/ *<meta name="robots"[^>]*>\n/, ""),
            );
        }
        // any attribute order and quoting passes
        const ui = "ui/embed/react/index.html";
        writeFileSync(
            path(ui),
            readFileSync(path(ui), "utf-8").replace(
                /<meta name="robots"[^>]*>/,
                "<meta content='noindex, nofollow' name=robots>",
            ),
        );
        expect(problems()).toEqual([
            `${popout}:4: needs <meta name="robots" content="noindex">: an example is not a page for search engines (§5.1)`,
            `${index}:4: needs <meta name="robots" content="noindex">: an example is not a page for search engines (§5.1)`,
        ]);
    });

    test("a noindex meta in a comment says nothing; an unquoted one counts", () => {
        const index = "ui/embed/react/index.html";
        const html = readFileSync(path(index), "utf-8");
        writeFileSync(
            path(index),
            html.replace(/(<meta name="robots"[^>]*>)/, "<!-- $1 -->"),
        );
        const popout = "ui/embed/react/popout/index.html";
        writeFileSync(
            path(popout),
            readFileSync(path(popout), "utf-8").replace(
                /<meta name="robots"[^>]*>/,
                "<meta name=robots content=noindex>",
            ),
        );
        expect(problems()).toEqual([
            `${index}:4: needs <meta name="robots" content="noindex">: an example is not a page for search engines (§5.1)`,
        ]);
    });
});

describe("the Create page (v1.6, §2, §3.3, §5.5)", () => {
    const createHtml = "ui/embed/react/create.html";
    /** ui without `create`, its file and its link: a v1.5 export */
    function withoutCreate() {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            delete project.create;
        });
        rmSync(path(createHtml));
        const landing = "ui/docs/index.mdx";
        writeFileSync(
            path(landing),
            readFileSync(path(landing), "utf-8").replace(
                /^ *\{ label: "Create a theme".*\n/m,
                "",
            ),
        );
    }

    test("a v1.5 export, with no create, stays valid", () => {
        withoutCreate();
        expect(problems()).toEqual([]);
    });

    test("create: the shape, the lengths and the framework", () => {
        const at = (message: string) =>
            `ui/project.json:35: create: ${message} (§2)`;
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.create = "Create";
        });
        expect(problems()).toEqual([
            at('"Create" is not { "title", "description", "framework" }'),
        ]);
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.create = {
                title: "C".repeat(61),
                description: "Too short.",
                framework: "svelte",
                href: "/create",
            };
        });
        expect(problems()).toEqual([
            at('"href" is not a field: title, description and framework'),
            at("title is 61 characters: at most 60"),
            at("description is 10 characters: 50–160"),
            at('framework "svelte" is not in frameworks'),
        ]);
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.create = {};
        });
        expect(problems()).toEqual([
            at("title is required"),
            at("description is required"),
            at("framework is required"),
        ]);
    });

    test("create.html exists and is noindex", () => {
        rmSync(path(createHtml));
        expect(problems()).toEqual([
            `${createHtml}: is missing: project.json declares create, and the Create page is this file (§5.5)`,
        ]);
        cpSync(join(FIXTURES, "ui/embed/react/create.html"), path(createHtml));
        writeFileSync(
            path(createHtml),
            readFileSync(path(createHtml), "utf-8").replace(
                / *<meta name="robots"[^>]*>\n/,
                "",
            ),
        );
        const head = readFileSync(path(createHtml), "utf-8")
            .split("\n")
            .findIndex((line) => line.includes("<head>"));
        expect(problems()).toEqual([
            `${createHtml}:${head + 1}: needs <meta name="robots" content="noindex">: the Create page's app is not a page for search engines, /<slug>/create/ is (§5.5)`,
        ]);
    });

    test("create.html loads what it needs from the embed's base; its links out are site URLs", () => {
        writeFileSync(
            path(createHtml),
            readFileSync(path(createHtml), "utf-8").replace(
                "</body>",
                '<script src="/assets/create.js"></script></body>',
            ),
        );
        expect(problems()).toEqual([
            expect.stringMatching(
                /^ui\/embed\/react\/create\.html:\d+: "\/assets\/create\.js" is outside \/ui\/embed\/react\/: the embed app must be built with base \/ui\/embed\/react\/ \(§5\)$/,
            ),
        ]);
    });

    test("a /create link only when create is declared, and with no anchor", () => {
        const page = "dockable/docs/getting-started/installation.mdx";
        const line = append(page, "\n[Create](/create)\n");
        expect(problems()).toEqual([
            `${page}:${line + 1}:1: broken link (markdown) "/create": /create: the project declares no Create page (project.json create, §2)`,
        ]);
        rmSync(path(page));
        cpSync(join(FIXTURES, page), path(page));
        const uiPage = "ui/docs/getting-started/installation.mdx";
        const uiLine = append(uiPage, "\n[Create](/create#colours)\n");
        expect(problems()).toEqual([
            `${uiPage}:${uiLine + 1}:1: broken link (markdown) "/create#colours": /create takes no anchor: the Create page is the project's app (§3.3)`,
        ]);
    });

    test("without create, the landing's /create action is a broken link", () => {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            delete project.create;
        });
        const landing = readFileSync(path("ui/docs/index.mdx"), "utf-8");
        const line = landing
            .split("\n")
            .findIndex((text) => text.includes('href: "/create"'));
        expect(problems()).toEqual([
            `ui/docs/index.mdx:${line + 1}:9: broken link (<Hero actions>) "/create": /create: the project declares no Create page (project.json create, §2)`,
        ]);
    });
});

describe("the AI agents docs link (v1.7, §3.3)", () => {
    test("/ai, with or without an anchor, in Markdown, a <Card> and a Hero action", () => {
        const page = "dockable/docs/getting-started/installation.mdx";
        append(
            page,
            '\n[Your agent](/ai)\n\n[Set it up](/ai#set-it-up-in-your-client)\n\n<Cards>\n    <Card title="Build with your agent" href="/ai" />\n</Cards>\n',
        );
        // a fixture landing already has an /ai Hero action
        expect(
            readFileSync(path("dockable/docs/index.mdx"), "utf-8"),
        ).toContain('href: "/ai"');
        expect(problems()).toEqual([]);
    });

    test("anything below /ai is a broken link, with what to write instead", () => {
        const page = "dockable/docs/getting-started/installation.mdx";
        const line = append(page, "\n[MCP](/ai/docs/mcp)\n");
        expect(problems()).toEqual([
            `${page}:${line + 1}:1: broken link (markdown) "/ai/docs/mcp": "/ai/docs/mcp": the AI agents docs are linked as /ai (optionally /ai#anchor), nothing below it (§3.3)`,
        ]);
    });
});

describe("frontmatter and config ↔ files (§3.1, §3.2)", () => {
    test("title and description are required; only the landing takes a layout", () => {
        const page = "ui/docs/atoms/clickable.mdx";
        const source = readFileSync(path(page), "utf-8");
        writeFileSync(
            path(page),
            source.replace(/^description: .*$/m, "layout: landing"),
        );
        expect(problems()).toEqual([
            `${page}:1: frontmatter: description is required (§3.2)`,
            `${page}:1: frontmatter: only the landing (index.mdx) takes a layout`,
        ]);
    });

    test("a page not in config.json, and a config entry without a page", () => {
        writeFileSync(
            path("ui/docs/atoms/extra.mdx"),
            "---\ntitle: Extra\ndescription: Not listed.\n---\n\nHello.\n",
        );
        editJson<{ sections: { pages: { label: string; path: string }[] }[] }>(
            "ui/docs/config.json",
            (config) => {
                config.sections[0]?.pages.push({ label: "Gone", path: "gone" });
            },
        );
        const found = problems();
        expect(found).toContain(
            "ui/docs/atoms/extra.mdx: is not listed in docs/config.json (§3.1)",
        );
        expect(found.find((p) => p.includes('"gone"'))).toMatch(
            /^ui\/docs\/config\.json:\d+: "gone": docs\/gone\.mdx does not exist$/,
        );
    });

    test("a section for a framework the project does not have", () => {
        editJson<{ sections: { framework?: string }[] }>(
            "ui/docs/config.json",
            (config) => {
                if (config.sections[0]) config.sections[0].framework = "svelte";
            },
        );
        const line = readFileSync(path("ui/docs/config.json"), "utf-8")
            .split("\n")
            .findIndex((text) => text.includes('"framework": "svelte"'));
        expect(problems()).toEqual([
            `ui/docs/config.json:${line + 1}: section "Getting Started": framework "svelte" is not in project.json`,
        ]);
    });
});

describe("sidebar icons (§3.1, v1.4)", () => {
    type Config = {
        sections: {
            icon?: unknown;
            pages: { label: string; icon?: unknown; href?: string }[];
        }[];
    };

    test("the contract lists exactly the names of lib/contract/icons.ts", () => {
        const contract = readFileSync(
            join(import.meta.dirname, "..", "CONTRACT.md"),
            "utf-8",
        );
        const list = contract.split("<!-- sidebar-icons:")[1]?.split("\n")[1];
        expect(
            list?.match(/`[a-z0-9-]+`/g)?.map((n) => n.slice(1, -1)),
        ).toEqual([...SIDEBAR_ICONS]);
    });

    test("icons on sections, pages and external links are valid", () => {
        editJson<Config>("dockable/docs/config.json", (config) => {
            const section = config.sections[0];
            if (!section) throw new Error("no section");
            section.icon = "layers";
            section.pages.push({
                label: "Source",
                href: "https://github.com/fragiola/dockable",
                external: true,
                icon: "git-branch",
            } as Config["sections"][number]["pages"][number]);
        });
        expect(problems()).toEqual([]);
    });

    test("an unknown icon, and an icon that is not a string", () => {
        editJson<Config>("ui/docs/config.json", (config) => {
            const [first, second] = config.sections;
            if (!first || !second) throw new Error("no sections");
            first.icon = "unicorn";
            const page = second.pages[0];
            if (page) page.icon = 3;
        });
        const lines = readFileSync(path("ui/docs/config.json"), "utf-8").split(
            "\n",
        );
        const lineOf = (text: string) =>
            lines.findIndex((line) => line.includes(text)) + 1;
        expect(problems()).toEqual([
            `ui/docs/config.json:${lineOf('"icon": "unicorn"')}: section "Getting Started": icon "unicorn" is not one of the sidebar icons (§3.1)`,
            `ui/docs/config.json:${lineOf('"path": "atoms/clickable"')}: "Clickable": icon 3 is not one of the sidebar icons (§3.1)`,
        ]);
    });
});

describe("project, manifests and examples.json (§2, §4, §5)", () => {
    test("another contract version is rejected outright", () => {
        editJson<{ contract: number }>("dockable/project.json", (project) => {
            project.contract = 0;
        });
        expect(problems()).toEqual([
            "dockable/project.json:2: contract 0: www implements contract 1 (v1.10)",
        ]);
    });

    test("a manifest's level, file and namespaced registry item", () => {
        editJson<{
            examples: {
                id: string;
                level: string;
                files: string[];
                registry: string[];
            }[];
        }>("dockable/embed/react/manifest.json", (manifest) => {
            const [first] = manifest.examples;
            if (!first) return;
            first.level = "expert";
            first.files.push("nope.tsx");
            first.registry.push("@fragiola/input");
        });
        const found = problems();
        expect(found).toEqual(
            expect.arrayContaining([
                expect.stringMatching(
                    /^dockable\/embed\/react\/manifest\.json:\d+: example "hello-layout": level "expert" is not in examples\.json$/,
                ),
                expect.stringMatching(
                    /example "hello-layout": file "nope\.tsx" is not in files$/,
                ),
                expect.stringMatching(
                    /example "hello-layout": registry item "@fragiola\/input" is written without the namespace/,
                ),
            ]),
        );
    });

    test("an example's registry item must exist in some project's r/", () => {
        editJson<{ examples: { registry: string[] }[] }>(
            "dockable/embed/react/manifest.json",
            (manifest) => {
                manifest.examples[0]?.registry.push("no-such-item");
            },
        );
        expect(problems()).toEqual([
            'dockable/embed/react/manifest.json: example "hello-layout": registry item "no-such-item" is in no project\'s r/',
        ]);
    });

    test("examples.json needs a light and a dark theme", () => {
        editJson<{ themes: { scheme: string }[] }>(
            "ui/examples.json",
            (config) => {
                config.themes = config.themes.filter(
                    (t) => t.scheme !== "dark",
                );
            },
        );
        expect(problems()).toEqual([
            "ui/examples.json: no dark theme: a project with no themes of its own declares one light and one dark (§4)",
        ]);
    });

    test("an embed app built for another base", () => {
        const index = path("ui/embed/react/index.html");
        writeFileSync(
            index,
            readFileSync(index, "utf-8").replaceAll(
                "/ui/embed/react/",
                "/embed/",
            ),
        );
        expect(problems()[0]).toMatch(
            /^ui\/embed\/react\/index\.html:\d+: "\/embed\/app\.css" is outside \/ui\/embed\/react\/: the embed app must be built with base/,
        );
    });
});

describe("malformed manifests (§5.3): located problems, never a throw", () => {
    // a manifest's examples, files and blocks of the wrong kind, in the default base's manifest
    // and in a non-default base's (ui's fixture has the base "base")
    const MANIFEST = "dockable/embed/react/manifest.json";
    const BASE_MANIFEST = "ui/embed/react/base/manifest.json";
    const editManifest = (
        file: string,
        edit: (manifest: Record<string, unknown>) => void,
    ) => editJson<Record<string, unknown>>(file, edit);
    /** The `<line>:<column>` of the first line of a copied file that is `text`, trimmed. */
    const placeOf = (file: string, text: string) => {
        const lines = readFileSync(path(file), "utf-8").split("\n");
        const index = lines.findIndex((line) => line.trim() === text);
        const line = lines[index] ?? "";
        return `${index + 1}:${line.length - line.trimStart().length + 1}`;
    };
    const lineOf = (file: string, text: string) =>
        readFileSync(path(file), "utf-8")
            .split("\n")
            .findIndex((line) => line.includes(text)) + 1;

    test.each([
        ["null", null],
        ["a number", 42],
        ["an array", []],
        ["a string", "hello-layout"],
    ])("an examples entry that is %s", (_, entry) => {
        editManifest(MANIFEST, (manifest) => {
            (manifest.examples as unknown[]).splice(1, 0, entry);
        });
        const text = JSON.stringify(entry);
        const place = placeOf(
            MANIFEST,
            Array.isArray(entry) ? "[]," : `${text},`,
        );
        expect(problems()).toEqual([
            `${MANIFEST}:${place}: examples[1] is ${text}: an example is an object (§5.3)`,
        ]);
    });

    test("examples that is not an array", () => {
        for (const examples of [null, {}, "examples"]) {
            editManifest(MANIFEST, (manifest) => {
                manifest.examples = examples;
            });
            const found = problems();
            expect(found[0]).toBe(
                `${MANIFEST}:${lineOf(MANIFEST, '"examples"')}: examples is ${JSON.stringify(examples)}: a manifest needs an examples array (§5.3)`,
            );
        }
        editManifest(MANIFEST, (manifest) => {
            delete manifest.examples;
        });
        expect(problems()[0]).toBe(
            `${MANIFEST}: examples is missing: a manifest needs an examples array (§5.3)`,
        );
    });

    test("a manifest that is not an object", () => {
        writeFileSync(path(MANIFEST), "null\n");
        expect(problems()[0]).toBe(
            `${MANIFEST}:1: is null: a manifest needs a files map and an examples array (§5.3)`,
        );
    });

    test("files that is not an object, or an entry of it that is not a file", () => {
        for (const files of ["app.tsx", [], null]) {
            editManifest(MANIFEST, (manifest) => {
                manifest.files = files;
            });
            expect(problems()[0]).toBe(
                `${MANIFEST}:${lineOf(MANIFEST, '"files"')}: files is ${JSON.stringify(files)}: a manifest needs a files map (§5.3)`,
            );
        }
        cpSync(
            join(FIXTURES, "dockable/embed/react/manifest.json"),
            path(MANIFEST),
        );
        editJson<{ files: Record<string, unknown> }>(MANIFEST, (manifest) => {
            manifest.files["broken.tsx"] = null;
        });
        expect(problems()).toEqual([
            `${MANIFEST}:${lineOf(MANIFEST, '"broken.tsx"')}: files["broken.tsx"] needs lang and content`,
        ]);
    });

    test("an example's files and block of the wrong kind", () => {
        editJson<{ examples: Record<string, unknown>[] }>(
            MANIFEST,
            (manifest) => {
                const [first] = manifest.examples;
                if (first) first.files = { entry: "app.tsx" };
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^dockable\/embed\/react\/manifest\.json:\d+: example "hello-layout": files must list the entry first$/,
            ),
        );
        const UI = "ui/embed/react/manifest.json";
        editJson<{ examples: Record<string, unknown>[] }>(UI, (manifest) => {
            const login = manifest.examples.find(
                (example) => example.id === "login-form",
            );
            if (login) login.block = null;
        });
        expect(problems()).toContainEqual(
            `${UI}:${lineOf(UI, '"id": "login-form"')}: example "login-form": block null is not { "category", "item" } (§5.3)`,
        );
    });

    test("a base manifest with examples of the wrong kind", () => {
        editManifest(BASE_MANIFEST, (manifest) => {
            manifest.examples = null;
        });
        expect(problems()).toEqual([
            `${BASE_MANIFEST}:${lineOf(BASE_MANIFEST, '"examples"')}: examples is null: a manifest needs an examples array (§5.3)`,
        ]);
        cpSync(
            join(FIXTURES, "ui/embed/react/base/manifest.json"),
            path(BASE_MANIFEST),
        );
        editManifest(BASE_MANIFEST, (manifest) => {
            (manifest.examples as unknown[]).push(null);
        });
        expect(problems()).toEqual([
            `${BASE_MANIFEST}:${placeOf(BASE_MANIFEST, "null")}: examples[${
                (
                    JSON.parse(readFileSync(path(BASE_MANIFEST), "utf-8")) as {
                        examples: unknown[];
                    }
                ).examples.length - 1
            }] is null: an example is an object (§5.3)`,
        ]);
    });

    test("a base manifest with files that is not an object", () => {
        editManifest(BASE_MANIFEST, (manifest) => {
            manifest.files = null;
        });
        expect(problems()).toEqual([
            `${BASE_MANIFEST}:${lineOf(BASE_MANIFEST, '"files"')}: files is null: a manifest needs a files map (§5.3)`,
        ]);
    });
});

describe("registry (§7)", () => {
    test("a bare registryDependencies entry", () => {
        editJson<{ registryDependencies: string[] }>(
            "ui/r/clickable.json",
            (item) => {
                item.registryDependencies = ["cn"];
            },
        );
        expect(problems()).toEqual([
            expect.stringMatching(
                /^ui\/r\/clickable\.json:\d+: registryDependencies "cn" is bare: write "@fragiola\/cn" or a full URL/,
            ),
        ]);
    });

    test("two projects exporting the same item fail the build", () => {
        cpSync(path("ui/r"), path("dockable/r"), { recursive: true });
        editJson<Record<string, unknown>>(
            "dockable/project.json",
            (project) => {
                project.registry = { namespace: "@fragiola" };
            },
        );
        const found = problems();
        expect(found.length).toBeGreaterThan(0);
        expect(found).toContain(
            'dockable/r/cn.json: registry item "cn" is exported by both "ui" and "dockable": /r is shared by every project (§7)',
        );
    });
});

describe("bases (v1.8, §2, §5.6, §7)", () => {
    // ui's fixture declares two bases: Fragiola Primitives (the default, at r/ and
    // embed/react/) and Base UI (r/base/, embed/react/base/)
    type Bases = { name: unknown; title?: unknown; default?: unknown }[];
    const editBases = (edit: (bases: Bases) => void) =>
        editJson<{ bases: Bases }>("ui/project.json", (project) =>
            edit(project.bases),
        );

    test("the fixtures' two bases are valid", () => {
        expect(problems()).toEqual([]);
    });

    test("bases: shape, names, titles and exactly one default", () => {
        editBases((bases) => {
            bases.push(
                { name: "Base", title: "Bad" },
                { name: "base", title: "Again" },
                { name: "assets", title: "Reserved" },
                { name: "radix", default: true },
            );
        });
        const found = problems();
        expect(found).toEqual(
            expect.arrayContaining([
                expect.stringMatching(/bases: "Base" is not a base name/),
                expect.stringMatching(/bases: "base" is listed twice/),
                expect.stringMatching(/bases: "assets" is not a base name/),
                expect.stringMatching(/bases: "radix" needs a title/),
                expect.stringMatching(
                    /bases: exactly one base is the default \(got 2\)/,
                ),
            ]),
        );
    });

    test("a project on one base declares none", () => {
        editBases((bases) => {
            bases.splice(1);
        });
        expect(problems()).toContainEqual(
            expect.stringMatching(/bases must list 2–8 bases/),
        );
    });

    test("a missing base registry or embed app fails, naming the base", () => {
        rmSync(path("ui/r/base"), { recursive: true });
        rmSync(path("ui/embed/react/base"), { recursive: true });
        const found = problems();
        expect(found).toContainEqual(
            expect.stringMatching(/^ui\/r\/base\/index\.json: /),
        );
        expect(found).toContain(
            'ui/embed/react/base/index.html: is missing: project.json declares the base "base" (§5.6)',
        );
    });

    test("a base with other items or examples than the default's", () => {
        rmSync(path("ui/r/base/cn.json"));
        editJson<{ items: { name: string }[] }>(
            "ui/r/base/index.json",
            (index) => {
                index.items = index.items.filter((item) => item.name !== "cn");
            },
        );
        editJson<{ examples: { id: string }[] }>(
            "ui/embed/react/base/manifest.json",
            (manifest) => {
                manifest.examples = manifest.examples.slice(1);
            },
        );
        const found = problems();
        expect(found).toContainEqual(
            expect.stringMatching(
                /^ui\/r\/base\/index\.json: the base "base" has other items than r\/index\.json \(missing: cn\)/,
            ),
        );
        expect(found).toContainEqual(
            expect.stringMatching(
                /^ui\/embed\/react\/base\/manifest\.json: the base "base" has other examples than the default base's \(missing: /,
            ),
        );
    });

    test("a base embed app built for another base path", () => {
        const file = path("ui/embed/react/base/index.html");
        writeFileSync(
            file,
            readFileSync(file, "utf-8").replaceAll(
                "/ui/embed/react/base/",
                "/ui/embed/react/",
            ),
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/embed\/react\/base\/index\.html:\d+: .* is outside \/ui\/embed\/react\/base\//,
            ),
        );
    });

    test("two projects exporting the same item on the same base fail the build", () => {
        cpSync(path("ui/r"), path("dockable/r"), { recursive: true });
        editJson<Record<string, unknown>>(
            "dockable/project.json",
            (project) => {
                project.registry = { namespace: "@fragiola" };
                project.bases = [
                    {
                        name: "primitives",
                        title: "Fragiola Primitives",
                        default: true,
                    },
                    { name: "base", title: "Base UI" },
                ];
            },
        );
        cpSync(path("ui/embed/react/base"), path("dockable/embed/react/base"), {
            recursive: true,
        });
        expect(problems()).toContain(
            'dockable/r/base/cn.json: registry item "cn" of the base "base" is exported by both "ui" and "dockable": /r/base/ is shared by every project (§7)',
        );
    });
});

describe("blocks (v1.9, §2, §3.3, §5.3, §5.6)", () => {
    // ui's fixture declares a Blocks page: two categories (authentication: login-form and
    // sign-in-dialog; settings: settings-panel, three files), all three featured, on both bases
    type Blocks = {
        title?: unknown;
        description?: unknown;
        categories?: unknown;
        featured?: unknown;
        [key: string]: unknown;
    };
    type Example = { id: string; block?: unknown; [key: string]: unknown };
    const MANIFEST = "ui/embed/react/manifest.json";
    const BASE_MANIFEST = "ui/embed/react/base/manifest.json";
    /** v1.10: ui's fixture embeds Vue and Angular too, with the same blocks */
    const OTHER_MANIFESTS = [
        "ui/embed/vue/manifest.json",
        "ui/embed/angular/manifest.json",
    ];
    const ALL_MANIFESTS = [MANIFEST, BASE_MANIFEST, ...OTHER_MANIFESTS];
    const editBlocks = (edit: (blocks: Blocks) => void) =>
        editJson<{ blocks: Blocks }>("ui/project.json", (project) =>
            edit(project.blocks),
        );
    const editExamples = (file: string, edit: (examples: Example[]) => void) =>
        editJson<{ examples: Example[] }>(file, (manifest) =>
            edit(manifest.examples),
        );
    /** The 1-based line of the first line of a copied file that contains `text`. */
    const lineOf = (file: string, text: string) =>
        readFileSync(path(file), "utf-8")
            .split("\n")
            .findIndex((line) => line.includes(text)) + 1;
    /** ui without blocks: no declaration, no block example (a v1.8 export) */
    function withoutBlocks() {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            delete project.blocks;
        });
        for (const file of ALL_MANIFESTS) {
            editExamples(file, (examples) => {
                for (const example of examples) delete example.block;
            });
        }
    }

    test("the fixtures' blocks are valid", () => {
        expect(problems()).toEqual([]);
    });

    test("a v1.8 export, with no blocks, stays valid", () => {
        withoutBlocks();
        expect(problems()).toEqual([]);
    });

    test("blocks: the shape, the lengths and the fields", () => {
        editBlocks((blocks) => {
            blocks.title = "B".repeat(61);
            blocks.description = "Too short.";
            blocks.href = "/blocks";
        });
        const at = lineOf("ui/project.json", '"blocks"');
        expect(problems()).toEqual([
            `ui/project.json:${at}: blocks: "href" is not a field: title, description, categories and featured (§2)`,
            `ui/project.json:${at}: blocks: title is 61 characters: at most 60 (§2)`,
            `ui/project.json:${at}: blocks: description is 10 characters: 50–160 (§2)`,
        ]);
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.blocks = "Blocks";
        });
        expect(problems()).toContainEqual(
            `ui/project.json:${lineOf("ui/project.json", '"blocks"')}: blocks: "Blocks" is not { "title", "description", "categories", "featured" } (§2)`,
        );
    });

    test("categories: ids, titles and descriptions, unique ids", () => {
        editBlocks((blocks) => {
            blocks.categories = [
                ...(blocks.categories as unknown[]),
                { id: "Settings", title: "Bad", description: "Too short." },
                {
                    id: "settings",
                    title: "Again",
                    description:
                        "The settings category, listed a second time under the same id.",
                },
                {
                    id: "featured",
                    title: "Featured",
                    description:
                        "Featured is the landing page of the Blocks page, never a category.",
                },
            ];
        });
        const found = problems();
        const at = (id: string) => lineOf("ui/project.json", `"id": "${id}"`);
        expect(found).toEqual(
            expect.arrayContaining([
                `ui/project.json:${at("Settings")}: blocks: category "Settings" is not an id: lowercase letters, digits and dashes, and not "featured" (§2)`,
                `ui/project.json:${at("Settings")}: blocks: category "Settings": description is 10 characters: 50–160 (§2)`,
                `ui/project.json:${at("settings")}: blocks: category "settings" is listed twice (§2)`,
                `ui/project.json:${at("featured")}: blocks: category "featured" is not an id: lowercase letters, digits and dashes, and not "featured" (§2)`,
            ]),
        );
        editBlocks((blocks) => {
            blocks.categories = [];
        });
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/project\.json:\d+: blocks: categories must list at least one category \(§2\)$/,
            ),
        );
    });

    test("every category has a block; featured names block examples, once each", () => {
        editBlocks((blocks) => {
            (blocks.categories as unknown[]).push({
                id: "marketing",
                title: "Marketing",
                description:
                    "Hero sections and pricing tables, declared here without a single block.",
            });
            blocks.featured = ["login-form", "login-form", "clickable", "nope"];
        });
        const featured = lineOf("ui/project.json", '"featured"');
        expect(problems()).toEqual([
            `ui/project.json:${featured}: blocks: featured: "login-form" is listed twice (§2)`,
            `ui/project.json:${lineOf("ui/project.json", '"id": "marketing"')}: blocks: category "marketing" has no block: every category has at least one (§2)`,
            `ui/project.json:${featured}: blocks: featured "clickable" is not a block example (§2)`,
            `ui/project.json:${featured}: blocks: featured "nope" is not a block example (§2)`,
        ]);
        editBlocks((blocks) => {
            blocks.featured = [];
        });
        expect(problems()).toContainEqual(
            `ui/project.json:${lineOf("ui/project.json", '"featured"')}: blocks: featured must list at least one block example id (§2)`,
        );
    });

    test("blocks need a block example, and a block example needs blocks", () => {
        for (const file of ALL_MANIFESTS) {
            editExamples(file, (examples) => {
                for (const example of examples) delete example.block;
            });
        }
        expect(problems()).toEqual([
            `ui/project.json:${lineOf("ui/project.json", '"blocks"')}: blocks: no manifest example is a block: the Blocks page needs at least one (an example's block, §2, §5.3)`,
        ]);
        rmSync(path(MANIFEST));
        cpSync(join(FIXTURES, "ui/embed/react/manifest.json"), path(MANIFEST));
        for (const file of [BASE_MANIFEST, ...OTHER_MANIFESTS]) {
            rmSync(path(file));
            cpSync(join(FIXTURES, file), path(file));
        }
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            delete project.blocks;
        });
        expect(problems()).toContainEqual(
            `${MANIFEST}:${lineOf(MANIFEST, '"id": "login-form"')}: example "login-form": is a block, but project.json declares no blocks: a block example needs the Blocks page (§2)`,
        );
    });

    test("a block: its shape, a declared category and a namespace-free item of r/", () => {
        for (const file of ALL_MANIFESTS) {
            editExamples(file, (examples) => {
                const [login, dialog, settings] = examples.filter(
                    (example) => example.block,
                );
                if (!login || !dialog || !settings) throw new Error("fixture");
                login.block = { category: "authentication" };
                dialog.block = { category: "billing", item: "sign-in-dialog" };
                settings.block = {
                    category: "settings",
                    item: "@fragiola/settings-panel",
                };
            });
        }
        const found = problems();
        expect(found).toEqual(
            expect.arrayContaining([
                `${MANIFEST}:${lineOf(MANIFEST, '"id": "login-form"')}: example "login-form": block {"category":"authentication"} is not { "category", "item" } (§5.3)`,
                `${MANIFEST}:${lineOf(MANIFEST, '"id": "sign-in-dialog"')}: example "sign-in-dialog": block category "billing" is not in project.json blocks.categories (§2)`,
                `${MANIFEST}:${lineOf(MANIFEST, '"id": "settings-panel"')}: example "settings-panel": block item "@fragiola/settings-panel" is written without the namespace (§5.3)`,
            ]),
        );
    });

    test("a block's item exists in r/ and in every base's r/<base>/", () => {
        editExamples(MANIFEST, (examples) => {
            const login = examples.find(
                (example) => example.id === "login-form",
            );
            if (login)
                login.block = {
                    category: "authentication",
                    item: "login-page",
                };
        });
        for (const file of [BASE_MANIFEST, ...OTHER_MANIFESTS]) {
            editExamples(file, (examples) => {
                const login = examples.find(
                    (example) => example.id === "login-form",
                );
                if (login)
                    login.block = {
                        category: "authentication",
                        item: "login-page",
                    };
            });
        }
        expect(problems()).toContain(
            `${MANIFEST}:${lineOf(MANIFEST, '"id": "login-form"')}: example "login-form": block item "login-page" is not in r/ or r/base/ or r/vue/ or r/angular/: the install command names it (§5.3, §7)`,
        );
    });

    test("every base declares the same blocks", () => {
        editExamples(BASE_MANIFEST, (examples) => {
            const settings = examples.find(
                (example) => example.id === "settings-panel",
            );
            if (settings) delete settings.block;
        });
        expect(problems()).toEqual([
            `${BASE_MANIFEST}:${lineOf(BASE_MANIFEST, '"id": "settings-panel"')}: example "settings-panel": the base "base" declares another block than the default base's (null, not {"category":"settings","item":"settings-panel"}): every base declares the same blocks (§5.6)`,
        ]);
    });

    test("a block is the same in every framework", () => {
        // ui in a second framework, whose manifest lists settings-panel as a gallery example
        cpSync(path("ui/embed/react"), path("ui/embed/vue"), {
            recursive: true,
        });
        editJson<{ frameworks: string[] }>("ui/project.json", (project) => {
            project.frameworks.push("vue");
        });
        const vue = "ui/embed/vue/manifest.json";
        editExamples(vue, (examples) => {
            const settings = examples.find(
                (example) => example.id === "settings-panel",
            );
            if (settings) delete settings.block;
        });
        expect(problems()).toContainEqual(
            `${vue}:${lineOf(vue, '"id": "settings-panel"')}: example "settings-panel": a block in the project's other frameworks, but not here: a block is the same in every framework (§5.3)`,
        );
    });

    test("/blocks and /blocks/<category> links only when declared, to what exists", () => {
        const uiPage = "ui/docs/getting-started/installation.mdx";
        const line = append(
            uiPage,
            "\n[Featured](/blocks) [Auth](/blocks/authentication) [Login](/blocks/authentication#login-form) [On Featured](/blocks#settings-panel)\n\n[Billing](/blocks/billing)\n\n[Wrong page](/blocks/settings#login-form)\n\n[Gallery](/examples/login-form)\n",
        );
        expect(problems()).toEqual([
            `${uiPage}:${line + 3}:1: broken link (markdown) "/blocks/billing": /blocks/billing: no block category "billing" in project.json blocks.categories`,
            `${uiPage}:${line + 5}:1: broken link (markdown) "/blocks/settings#login-form": /blocks/settings#login-form: no block "login-form" on that page`,
            `${uiPage}:${line + 7}:1: broken link (markdown) "/examples/login-form": /examples/login-form: "login-form" is a block, on the Blocks page and not in the gallery: link /blocks/authentication#login-form (§2)`,
        ]);
        const page = "dockable/docs/getting-started/installation.mdx";
        const at = append(page, "\n[Blocks](/blocks)\n");
        expect(problems()).toContainEqual(
            `${page}:${at + 1}:1: broken link (markdown) "/blocks": /blocks: the project declares no Blocks page (project.json blocks, §2)`,
        );
    });

    test("a block example may still be embedded by <Example>", () => {
        const uiPage = "ui/docs/getting-started/installation.mdx";
        append(uiPage, '\n<Example id="settings-panel" />\n');
        expect(problems()).toEqual([]);
    });

    test("a project of blocks only has no gallery: /examples and {examples} fail", () => {
        for (const file of [MANIFEST, BASE_MANIFEST]) {
            editExamples(file, (examples) => {
                for (const example of examples) {
                    example.block ??= {
                        category: "authentication",
                        item: "login-form",
                    };
                }
            });
        }
        const landing = "ui/docs/index.mdx";
        writeFileSync(
            path(landing),
            readFileSync(path(landing), "utf-8").replace(
                'label: "Examples"',
                'label: "{examples} examples"',
            ),
        );
        const uiPage = "ui/docs/getting-started/installation.mdx";
        const line = append(uiPage, "\n[Gallery](/examples)\n");
        const found = problems();
        expect(found).toContainEqual(
            `${uiPage}:${line + 1}:1: broken link (markdown) "/examples": /examples: the project has no examples`,
        );
        expect(found).toContainEqual(
            expect.stringMatching(
                /^ui\/docs\/index\.mdx:\d+:\d+: <Hero actions>\[\d\]: \{examples\}, but the project has no examples$/,
            ),
        );
    });
});

describe("a registry per framework (v1.10, §2, §7)", () => {
    // ui's fixture declares registry.frameworks: react (r/, with the two bases), vue (r/vue/) and
    // angular (r/angular/), each embedded at embed/<framework>/ (the bases are React's only)
    type Frameworks = Record<string, unknown>;
    const editFrameworks = (edit: (frameworks: Frameworks) => void) =>
        editJson<{ registry: { frameworks: Frameworks } }>(
            "ui/project.json",
            (project) => edit(project.registry.frameworks),
        );
    const removeItem = (tree: string, name: string) => {
        rmSync(path(`ui/r/${tree}/${name}.json`));
        editJson<{ items: { name: string }[] }>(
            `ui/r/${tree}/index.json`,
            (index) => {
                index.items = index.items.filter((item) => item.name !== name);
            },
        );
    };

    test("the fixture's three framework registries are valid", () => {
        expect(problems()).toEqual([]);
    });

    test("a v1.9 export, with one registry, stays valid", () => {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.frameworks = ["react"];
            project.registry = { namespace: "@fragiola" };
        });
        for (const tree of ["vue", "angular"]) {
            rmSync(path(`ui/r/${tree}`), { recursive: true });
            rmSync(path(`ui/embed/${tree}`), { recursive: true });
        }
        expect(problems()).toEqual([]);
    });

    test("registry.frameworks: frameworks of the project, each { command }", () => {
        editFrameworks((frameworks) => {
            frameworks.svelte = { command: "npx sv@latest add {name}" };
            frameworks.vue = { command: "npx shadcn-vue@latest add", url: 1 };
        });
        const found = problems();
        expect(found).toEqual(
            expect.arrayContaining([
                expect.stringMatching(
                    /^ui\/project\.json:\d+: registry\.frameworks: "svelte" is not in frameworks/,
                ),
                expect.stringMatching(
                    /registry\.frameworks: "vue" is \{.*\}, not \{ "command" \}/,
                ),
            ]),
        );
    });

    test("an install command: npx, {name} once, no other placeholder", () => {
        editFrameworks((frameworks) => {
            frameworks.vue = { command: "shadcn-vue add {namespace}/{name}" };
            frameworks.angular = { command: "npx fragiola@latest add {item}" };
        });
        const found = problems();
        expect(found).toEqual(
            expect.arrayContaining([
                expect.stringMatching(
                    /registry\.frameworks: "vue"'s command "shadcn-vue add \{namespace\}\/\{name\}" is not an npx command/,
                ),
                expect.stringMatching(
                    /registry\.frameworks: "angular"'s command .* names \{name\} 0 times, not once/,
                ),
            ]),
        );
    });

    test("registry.frameworks that is not an object", () => {
        editJson<{ registry: Record<string, unknown> }>(
            "ui/project.json",
            (project) => {
                project.registry.frameworks = ["react", "vue"];
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(/registry\.frameworks is \["react","vue"\]/),
        );
    });

    test("a framework's folder may not be a base's", () => {
        editJson<{ bases: { name: string }[] }>(
            "ui/project.json",
            (project) => {
                const base = project.bases[1];
                if (base) base.name = "vue";
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /registry\.frameworks: "vue" is also a base's name: both would be r\/vue\//,
            ),
        );
    });

    test("a framework's folder may not be another project's base", () => {
        const read = (
            slug: string,
            trees: Partial<
                Pick<ExportRead, "baseRegistries" | "frameworkRegistries">
            >,
        ): ExportRead => ({
            slug,
            dir,
            manifests: new Map(),
            registry: new Map(),
            baseRegistries: new Map(),
            frameworkRegistries: new Map(),
            problems: [],
            ...trees,
        });
        const found = validateSite([
            read("one", { baseRegistries: new Map([["vue", new Map()]]) }),
            read("two", {
                frameworkRegistries: new Map([["vue", new Map()]]),
            }),
        ]).map((problem) => formatProblem(problem.slug, problem));
        expect(found).toContain(
            'two/project.json: registry.frameworks: "vue" is a base of "one": both would be /r/vue/ (§7)',
        );
    });

    test("a base's framework is the registry's first", () => {
        editJson<{ bases: Record<string, unknown>[] }>(
            "ui/project.json",
            (project) => {
                for (const base of project.bases) base.framework = "vue";
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /bases: "primitives"'s framework "vue" is not the registry's first framework, "react"/,
            ),
        );
    });

    test("a missing framework registry fails, naming the framework", () => {
        rmSync(path("ui/r/angular"), { recursive: true });
        expect(problems()).toContain("ui/r/angular/index.json: is missing");
    });

    test("an item missing from a framework fails, naming the framework and the item", () => {
        removeItem("vue", "clickable");
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/r\/vue\/index\.json: the framework "vue" has other items than r\/index\.json \(missing: clickable\): every framework ships the same names/,
            ),
        );
    });

    test("an item listed twice in a framework", () => {
        editJson<{ items: { name: string }[] }>(
            "ui/r/vue/index.json",
            (index) => {
                const first = index.items[0];
                if (first) index.items.push(first);
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/r\/vue\/index\.json:\d+: item "[a-z-]+" is listed twice/,
            ),
        );
    });

    test("a block's item exists in every framework's registry", () => {
        removeItem("angular", "login-form");
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/embed\/react\/manifest\.json:\d+: example "login-form": block item "login-form" is not in r\/angular\//,
            ),
        );
    });

    test("every framework declares the same blocks", () => {
        editJson<{ examples: { id: string; block?: unknown }[] }>(
            "ui/embed/vue/manifest.json",
            (manifest) => {
                for (const example of manifest.examples) delete example.block;
            },
        );
        expect(problems()).toContainEqual(
            expect.stringMatching(
                /^ui\/embed\/vue\/manifest\.json:\d+: example "[a-z-]+": a block in the project's other frameworks, but not here/,
            ),
        );
    });

    test("the bases are the first framework's: no base embed app in the others", () => {
        // nothing at embed/vue/base/ or embed/angular/base/, and still valid
        expect(problems()).toEqual([]);
    });

    test("two projects exporting the same item in the same framework fail the build", () => {
        cpSync(path("ui/r"), path("dockable/r"), { recursive: true });
        rmSync(path("dockable/r/base"), { recursive: true });
        rmSync(path("dockable/r/angular"), { recursive: true });
        editJson<Record<string, unknown>>(
            "dockable/project.json",
            (project) => {
                project.registry = {
                    namespace: "@fragiola",
                    frameworks: {
                        react: {
                            command: "npx shadcn@latest add {namespace}/{name}",
                        },
                        vue: {
                            command:
                                "npx shadcn-vue@latest add {namespace}/{name}",
                        },
                    },
                };
            },
        );
        expect(problems()).toContain(
            'dockable/r/vue/cn.json: registry item "cn" of the framework "vue" is exported by both "ui" and "dockable": /r/vue/ is shared by every project (§7)',
        );
    });
});

test.each(["agents", "llms.txt", "ai", "mcp", "skills", "r", "brand"])(
    "the slug %s is reserved by the site",
    (slug) => {
        const read: ExportRead = {
            slug,
            dir,
            manifests: new Map(),
            registry: new Map(),
            baseRegistries: new Map(),
            frameworkRegistries: new Map(),
            problems: [],
        };
        expect(
            validateSite([read]).map((problem) => problem.message),
        ).toContain(`slug "${slug}" is reserved by the site`);
    },
);

describe("the docs spaces www writes itself (content/<slug>/)", () => {
    const space = (slug: string) => {
        const copy = join(dir, `space-${slug}`);
        cpSync(join(import.meta.dirname, "..", "content", slug), copy, {
            recursive: true,
        });
        return copy;
    };

    test.each(DOCS_SPACES.map((s) => [s.slug, s] as const))(
        "content/%s follows the contract's docs rules, with no landing",
        (slug, info) => {
            expect(validateDocsSpace(space(slug), info)).toEqual([]);
        },
    );

    test("a broken link or a component outside the vocabulary fails it", () => {
        const copy = space("ai");
        appendFileSync(
            join(copy, "docs", "skills.mdx"),
            "\n[nowhere](/docs/missing)\n\n<Marquee />\n",
        );
        const messages = validateDocsSpace(copy, AI_SPACE).map(
            (problem) => problem.message,
        );
        expect(messages.some((m) => m.includes('"/docs/missing"'))).toBe(true);
        expect(messages.some((m) => m.includes("Marquee"))).toBe(true);
    });
});

describe("malformed exports: located problems, never a throw", () => {
    // shapes that used to crash the checks with a TypeError, or pass them and crash the build
    const write = (file: string, value: unknown) =>
        writeFileSync(path(file), `${JSON.stringify(value, null, 4)}\n`);
    const lineOf = (file: string, text: string) =>
        readFileSync(path(file), "utf-8")
            .split("\n")
            .findIndex((line) => line.includes(text)) + 1;

    test("project.json that is null", () => {
        write("dockable/project.json", null);
        expect(problems()).toContain(
            "dockable/project.json:1: is null: project.json is an object (§2)",
        );
    });

    test("bases that is an object", () => {
        editJson<Record<string, unknown>>("ui/project.json", (project) => {
            project.bases = {};
        });
        const all = problems();
        expect(all).toContain(
            `ui/project.json:${lineOf("ui/project.json", '"bases"')}: bases must list 2–8 bases: a project on one base declares none (§2)`,
        );
    });

    test.each([
        ["a string", "getting-started/installation"],
        ["null", null],
    ])("a docs config page entry that is %s", (_, entry) => {
        editJson<{ sections: { label: string; pages: unknown[] }[] }>(
            "dockable/docs/config.json",
            (config) => {
                config.sections[0]?.pages.push(entry);
            },
        );
        const label = (
            JSON.parse(
                readFileSync(path("dockable/docs/config.json"), "utf-8"),
            ) as { sections: { label: string }[] }
        ).sections[0]?.label;
        expect(problems()).toEqual([
            `dockable/docs/config.json:${lineOf("dockable/docs/config.json", `"label": "${label}"`)}: section "${label}": an entry is ${JSON.stringify(entry)}: an entry is an object with a path or an href (§3.1)`,
        ]);
    });

    test("examples.json with a null theme", () => {
        editJson<{ themes: unknown[] }>("dockable/examples.json", (config) => {
            config.themes.push(null);
        });
        expect(problems()).toEqual([
            `dockable/examples.json:${lineOf("dockable/examples.json", '"themes"')}: a theme is null: a theme is an object with name and title (§4)`,
        ]);
    });

    test("examples.json with a null level", () => {
        editJson<{ levels: unknown[] }>("dockable/examples.json", (config) => {
            config.levels.push(null);
        });
        expect(problems()).toEqual([
            `dockable/examples.json:${lineOf("dockable/examples.json", '"levels"')}: a level is null: a level is an object with id and title (§4)`,
        ]);
    });

    test.each([
        ["an object", {}, "files is {}: an item's files is an array (§7)"],
        [
            "a list holding null",
            [null],
            "files[0] is null: a file is an object with a path (§7)",
        ],
    ])("a registry item whose files is %s", (_, files, message) => {
        for (const file of ["ui/r/select.json", "ui/r/base/select.json"]) {
            editJson<Record<string, unknown>>(file, (item) => {
                item.files = files;
            });
        }
        expect(problems()).toEqual(
            ["ui/r/select.json", "ui/r/base/select.json"].map(
                (file) => `${file}:${lineOf(file, '"files"')}: ${message}`,
            ),
        );
    });
});
