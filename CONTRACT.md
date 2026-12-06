# Site export contract, v1.10

`fragiola.com` is one static site built by this repo (`www`) from the exports of separate
project repos (`ui`, `dockable`, and later `grid`, `scheduler`, …). A project never ships a docs
site of its own: it **provides** pages, examples and (optionally) a registry through one command,
and `www` owns everything else — the shell, navigation, search, the example gallery, the code
panel, the site theme.

This file is the source of truth. A project states the version it implements
(`project.json` → `contract`), and `www` rejects an export that does not match.

Changes in v1.10, v1.9, v1.8, v1.7, v1.6, v1.5, v1.4, v1.3, v1.2 and v1.1, and from v0 (the POC), are listed at the end.

---

## 1. The command

Every project exposes, at its repo root:

```
pnpm site:export --base /<slug> --out <dir>
```

- It runs inside the project repo with the project's own install and lockfile. `www` never
  installs a project's dependencies into its own workspace.
- `--base` is the project's mount point on the site (`/dockable`). The project needs it only to
  build its embed apps (§5); pages are written base-free (§3.3).
- It validates its own output against this contract and exits non-zero on any violation.
- It only deletes `--out` when that folder holds a previous export.

A project **should** also expose `pnpm site:dev --base /<slug> --port <n>`, which serves the
embed apps (§5) with hot reload, so `www` in dev can proxy `/<slug>/embed/**` to it.

## 2. Output layout

```
<out>/
  project.json
  docs/
    config.json
    index.mdx                 the project's landing (§3.5)
    **/*.mdx                  pages
  examples.json               gallery configuration (§4)
  embed/<framework>/          one static app per framework (§5)
    index.html
    manifest.json
    create.html               v1.6, optional: the Create page's app (§5.5)
    popout.html …             anything else the app needs, under its own base
  r/                          optional: the project's registry items (§7)
    index.json
    <item>.json
    <base>/ …                 v1.8: a non-default base's registry (§7)
    <framework>/ …            v1.10: another framework's registry (§7)
```

### `project.json`

```jsonc
{
    "contract": 1,
    "slug": "dockable",
    "title": "Dockable",
    "description": "One sentence, 50–160 characters.",
    "frameworks": ["react"],          // every framework with an embed app
    "defaultFramework": "react",
    "adapters": ["vanilla", "react", "vue", "angular"],   // v1.5, optional: the landing's adapters row
    "registry": {                                        // only when r/ is present
        "namespace": "@fragiola",
        "frameworks": {                                  // v1.10, optional: a registry per framework (§7)
            "react": { "command": "npx shadcn@latest add {namespace}/{name}" },
            "vue": { "command": "npx shadcn-vue@latest add {namespace}/{name}" },
            "angular": { "command": "npx fragiola@latest add {name}" }
        }
    },
    "repository": "https://github.com/fragiola/dockable",  // v1.1: header and footer links
    "keywords": ["dockable layout", "docking panels"],   // v1.2, optional: structured data only
    "create": {                                          // v1.6, optional: a Create page (§5.5)
        "title": "Create",
        "description": "One sentence, 50–160 characters.",
        "framework": "react"
    },
    "bases": [                                           // v1.8, optional: the primitive libraries (§5.6, §7)
        { "name": "primitives", "title": "Fragiola Primitives", "default": true },
        { "name": "base", "title": "Base UI" }
    ],
    "blocks": {                                          // v1.9, optional: a Blocks page (§2)
        "title": "Blocks",
        "description": "One sentence, 50–160 characters.",
        "categories": [
            { "id": "login", "title": "Login", "description": "One sentence, 50–160 characters." }
        ],
        "featured": ["login-01", "dashboard-01"]       // block example ids (§5.3)
    }
}
```

- `description` is 50–160 characters (v1.2), counted as plain text like a page's (§3.2). It is
  the project's card text, its header-menu text and the fallback text of its share card (§3.6).
- `keywords` (v1.2, optional): 1–8 unique topics, lowercase, at most 40 characters each, true of
  the project. `www` uses them only in the project's structured data
  (`SoftwareSourceCode.keywords`): they are never rendered as `<meta name="keywords">` and never
  shown.
- `adapters` (v1.5, optional): every framework the project ships a package for, in the order the
  landing lists them: 1–12 unique ids of lowercase letters, digits and dashes, `vanilla` for the
  framework-free core (`@fragiola/<x>` used on its own) and the framework's name otherwise
  (`react`, `vue`, `angular`, `svelte`, `preact`, …). Every entry of `frameworks` is one; an
  adapter without an embed app (no docs in it yet) may be listed too. `www` shows them as a row
  of logos above the landing's showcase example (§3.4), each framework of `frameworks` linking to
  the docs in it. Absent, the adapters are the `frameworks`.
- `create` (v1.6, optional): the project ships a **Create page**, a full-page tool of its own
  (Fragiola UI's theme builder), served by `www` at `/<slug>/create/`. `title` (at most 60
  characters) gives the page's `<title>` like a docs page's (§3.6), `description` (50–160
  characters, as plain text) its meta description, and `framework`, one of `frameworks`, the
  embed app that holds it: `embed/<framework>/create.html` (§5.5). Absent, the project has no
  Create page, no `/<slug>/create/` route and no link to one.
- `bases` (v1.8, optional): the **primitive libraries** the project's components are offered on,
  as shadcn/ui offers Base UI, Radix and React Aria (Fragiola UI: Fragiola Primitives and Base
  UI). 2–8 entries `{ name, title, default? }`: `name` is lowercase letters, digits and dashes
  (not `assets`, `index` or `manifest`), unique, the folder of the base's registry and embeds;
  `title` is what the base switcher shows; **exactly one** has `"default": true`. The default
  base is exported where an export without bases puts everything (`r/`, `embed/<framework>/`);
  every other base one folder down (`r/<name>/`, §7; `embed/<framework>/<name>/`, §5.6). `www`
  shows a base switch on the project's docs (under the framework's) and in its gallery: the
  choice is site-wide (`?base=<name>` in a shared link), remembered like the framework, and a
  project that does not offer the chosen base shows its default one. Absent, the project has one
  base and nothing to switch. A project on one base declares none.
- `registry.frameworks` (v1.10, optional): the frameworks the project's **registry** is published
  for, as shadcn/ui is in React and shadcn-vue in Vue: 1–12 entries, in order, each a framework
  of `frameworks` (it has its embed app and docs) mapped to `{ command }`, the command that
  installs one item. The **first** framework's registry is `r/`, where a registry without
  frameworks is; every other framework's is `r/<framework>/` (§7). `command` is an `npx` command
  of words separated by single spaces, with `{name}` (the item) exactly once and optionally
  `{namespace}` (`registry.namespace`), and no other placeholder:
  `npx shadcn@latest add {namespace}/{name}`, `npx shadcn-vue@latest add {namespace}/{name}`,
  `npx fragiola@latest add {name}` (a CLI that knows its registry takes the bare name). A
  framework's name may not be a base's (both would be `r/<name>/`). Absent, the registry is one,
  the first framework's of `frameworks`, installed with `npx shadcn@latest add {namespace}/{name}`
  (v1.9).
- `bases[].framework` (v1.10, optional): the framework a base is offered in. The bases are the
  registry's **first** framework's (their registries are `r/<base>/`, beside its `r/`), so it can
  only be that one, which is also its value when absent. `www` shows the base switch only while
  that framework is chosen; under another, the project shows that framework's own embeds and
  registry, and the reader's base choice is kept for when they come back.
- `blocks` (v1.9, optional): the project ships a **Blocks page**, as shadcn/ui has: ready-made
  sections (a login form, a dashboard) shown one under the other, each in a large live preview
  with its code and its install command, served by `www` at `/<slug>/blocks/` (Featured) and
  `/<slug>/blocks/<category>/` (one per category), with a chip per page. `title` (at most 60
  characters) is the page's heading and gives its `<title>` like a docs page's (§3.6),
  `description` (50–160 characters, as plain text) its lead and meta description. `categories`
  lists 1 or more `{ id, title, description }` in the chips' order: `id` is lowercase letters,
  digits and dashes, unique and not `featured`; `title` at most 60 characters and `description`
  50–160, as the category page's. `featured` lists 1 or more unique ids of block examples, the
  Featured page's in order. The blocks themselves are manifest examples with a `block` (§5.3):
  every category has at least one, and a block example needs `blocks`. Absent, the project has no
  Blocks page, no `/<slug>/blocks/` route and no link to one.

## 3. Pages

### 3.1 Files and sidebar

Pages are `.mdx` under `docs/`. A page's path is its file path without the extension
(`guides/tabs.mdx` → `guides/tabs`). `docs/config.json` is the sidebar:

```jsonc
{
    "sections": [
        {
            "label": "Guides",
            "framework": "react",            // optional: shown only for this framework
            "collapsible": true,             // v1.1, optional (default false): a folder that folds
            "defaultOpen": false,            // v1.1, optional: open on load (the current page's
                                             // section always opens)
            "icon": "book-open",             // v1.4, optional: drawn before the label
            "pages": [
                { "label": "Tabs", "path": "guides/tabs", "icon": "panels-top-left" },
                { "label": "Found a problem?", "href": "https://github.com/…", "external": true }
            ]
        }
    ]
}
```

Every `.mdx` except `index.mdx` appears in `config.json` exactly once, and every `path` exists.

`icon` (v1.4, optional) gives a section or an entry (a page or an external link) an icon, drawn
before its label in the sidebar, and a section's icon also before its name above the title of
each of its pages. It is one of these names, from [Lucide](https://lucide.dev/icons/), and
nothing else: an unknown name fails the build.

<!-- sidebar-icons: the same list as lib/contract/icons.ts (tests/contract.test.ts) -->
`accessibility`, `atom`, `blocks`, `book`, `book-open`, `bot`, `box`, `calendar`, `chevrons-down-up`, `code`, `columns-3`, `compass`, `component`, `download`, `file-text`, `git-branch`, `globe`, `grid-3x3`, `languages`, `layers`, `layout-dashboard`, `life-buoy`, `list-tree`, `menu`, `moon`, `mouse-pointer-click`, `move`, `navigation`, `package`, `palette`, `panels-top-left`, `plug`, `puzzle`, `rocket`, `settings`, `shield-check`, `sparkles`, `square-stack`, `table`, `terminal`, `text-cursor-input`, `wand-sparkles`, `workflow`, `zap`

An icon helps a reader scan the sidebar: give one to every section, or to none, and keep page
icons for the few pages worth finding at a glance (the first steps, the reference).

### 3.2 Frontmatter

`title` and `description` are required on every page. `index.mdx` also takes
`layout: "landing"`.

- `title`: at most 60 characters (v1.2). It is the page's `h1`, and `www` builds the page's
  `<title>` from it (§3.6).
- `description`: 50–160 characters (v1.2), counted as plain text: `code` marks are not counted.
  It is the page's meta description **and** its visible lead, so write it for a reader first:
  what the page covers, in plain words, not a list of terms.
- On the landing (`index.mdx`), `title` is the `<title>` of `/<slug>`, used **as is** (v1.2). It
  contains the `project.json` `title` and says what the project is ("Dockable — headless
  dockable panel layouts for React"), so it is more than the name. Its `description` is the
  landing's meta description.

### 3.3 Links

Pages link **base-free**, as if the project were at the root:

| written | served at |
|---|---|
| `/docs/guides/tabs#anchor` | `/<slug>/docs/guides/tabs#anchor` |
| `/examples/add-tabs` | `/<slug>/examples/add-tabs` (the gallery, §4) |
| `/` | `/<slug>` (the landing) |
| `/create` | `/<slug>/create` (the Create page, v1.6: only when `project.json` declares `create`, §5.5) |
| `/blocks`, `/blocks/<category>#<id>` | `/<slug>/blocks`, `/<slug>/blocks/<category>#<id>` (the Blocks page, v1.9: only when `project.json` declares `blocks`; the anchor is a block on that page) |
| `/ai` | `/ai/docs/mcp` (v1.7: the site's AI agents docs, the MCP server's setup first; the same for every project, never `/<slug>/ai`) |

Relative file links (`../x.mdx`) are not allowed. `www` rewrites links and **fails the build on a
link to a page, anchor or example that does not exist**, and on a `/create` link (which takes no
anchor) from a project that declares no `create`. v1.9: a `/blocks` link from a project that
declares no `blocks`, to a category it does not declare or with an anchor that is not a block of
that page, fails too, and so does `/examples/<id>` to a block example (it is not in the gallery).

`/ai` (v1.7) is **reserved**: it is not the project's, it is the site's AI agents docs (the MCP
server and the agent skills, written by `www`). It may take an anchor (`/ai#set-it-up-in-your-client`,
a heading of the MCP page, which `www` owns and the export's checks do not read). Nothing below it
is a link: `/ai/docs/mcp` or `/ai/x` fails the build, saying to write `/ai`. A landing's Hero
should order its actions examples, then the agent (`/ai`), then the docs (a recommendation, not
checked).

### 3.4 Vocabulary

Plain Markdown with GFM (tables, task lists, strikethrough). Fenced code blocks take a language
and an optional `title="…"`. Beyond that, only these components; anything else fails the export
and the build.

| component | props | renders |
|---|---|---|
| `<Example>` | `id`, `framework?`, `theme?`, `height?`, `variant?: "inline" \| "bleed" \| "card"` | `inline` (default): the embed plus a toggleable code panel. `bleed`: full-width embed, no chrome (landings). `card`: a link card to the gallery. |
| `<Callout>` | `type: "info" \| "warn" \| "danger"`, `title?` | a callout |
| `<Tabs>` / `<Tab>` | `items` / `value` | tabs |
| `<Steps>` / `<Step>` | — | a numbered procedure |
| `<Cards>` / `<Card>` | `title`, `href`, `description?` | link cards (`href` follows §3.3) |
| `<InstallCommand>` | `item` | the registry install command for `<namespace>/<item>`; the item must exist in `r/` |
| `<Framework>` | `name` | its children only when that framework is selected |
| `<Hero>` | `title`, `description?`, `eyebrow?`, `background?: "none" \| "grid"`, `actions?: Action[]` | the landing header (landing only) |
| `<Section>` | `title`, `eyebrow?`, `description?` | a landing section: an eyebrow, a heading, a lead paragraph, then its children (landing only) |
| `<Features>` / `<Feature>` | `columns?: 2 \| 3 \| 4`, `numbered?` / `title` | a grid of feature cards; `numbered` prints 01, 02, … (landing only) |
| `<Pills>` | `items: string[]`, `strike?` | a row of pills; `strike` crosses them out ("what it never ships") (landing only) |

`Action` is `{ label, href, variant?: "primary" | "secondary" | "ghost", icon?: "arrow" |
"external" }`. `href` follows §3.3; an `https://` URL opens as external. A label may contain
`{examples}`, replaced by the project's example count ("Browse {examples} examples").

**Structure** (v1.2):

- A page's `h1` is its frontmatter `title`, which `www` renders; on the landing it is the title of
  its `<Hero>`. A page body has **no Markdown `#` heading**.
- The landing has **exactly one `<Hero>`**.
- Headings do not skip a level: a Markdown heading is at most one level below the heading before
  it, counting the ones `www` renders. The page's title is an `h1`; on the landing `<Hero>` is
  the `h1`, a `<Section>`'s title an `h2`, a `<Feature>`'s title one level below the section it
  is in (`h3`, or `h2` outside a section), and a `<Card>`'s title an `h3`. So a page's first
  heading is a `##`, a heading inside a `<Section>` is at most a `###`, and a `<Card>` comes
  after a `##` (or inside a `<Section>`). `##` followed by `####` is an error.
- A Markdown image has non-empty alt text: `![Two tabsets side by side](…)`.

`<Example>` gains a fourth variant in v1.1: **`showcase`** — the embed at full content width with
the project's theme switcher above it (swatches, as in the gallery), an optional `label` before
the switcher ("Same markup, five themes:") and a "See the code" link to the gallery entry with
the chosen theme and `?code=1`. `theme` is the preferred theme.

An example's theme always belongs to the site's scheme (light or dark): `www` honours `theme`
(on any variant, a landing's featured tag included) only while it is a theme of the site's
scheme, and shows the first theme of that scheme otherwise. A landing that writes
`theme="light"` therefore shows the project's first dark theme on a dark site, and follows the
site's toggle. This is how `www` renders, not a change of the export (no revision).

### 3.5 Landing

`docs/index.mdx` with `layout: "landing"` is served at `/<slug>`. It is written in the vocabulary
above: typically a `<Hero>`, an `<Example variant="showcase">` (or `bleed`) for a live demo, and
`<Section>`s with `<Features>`, `<Pills>`, `<Cards>`, code blocks and prose. The project owns its
hero, docs and examples; `www` owns the look of each piece, the same for every project.

`www` renders a footer on every page of a project: the project's title and description, its
first sidebar section, and `repository`.

`www` renders the **agent band** (v1.7) on every landing, once, right after its showcase
`<Example>` (a top-level one), or right after the `<Hero>` when there is none: the same block for
every project — the reader's coding agent, given the Fragiola MCP server and the agent skills,
builds with the project; the docs come second. Two actions, "Set up the MCP server" and "Install
the agent skills". A project does not write it (it is not in the vocabulary) and cannot move it.

### 3.6 Search and sharing

`www` derives everything search engines and link previews read from the export; a project does
not repeat it anywhere.

- **Titles.** The landing's `<title>` is its frontmatter `title`, as is (§3.2). A docs page's is
  `<title> · <project>`, an example's `<title> · <project> examples`, each followed by
  ` · Fragiola` when the project's title does not already contain "Fragiola"
  (`Tabs · Fragiola UI`, `Splitter · Dockable · Fragiola`). A suffix is left out when the whole
  would pass 60 characters. So a project never writes its own name into a page's title.
- **Descriptions.** The page's frontmatter `description`; an example's, its manifest
  `description`, cut to 160 characters at its last sentence (or word) that fits when it is
  longer. As plain text: `code` marks are dropped. The page still shows it whole.
- **Canonical URLs.** Absolute, with a trailing slash and no query string:
  `https://fragiola.com/<slug>/docs/<path>/`. The gallery's `?theme=`, `?code=` and
  `?framework=` are the same page.
- **Share image.** One per project, drawn by `www` from the project's `title` and `description`;
  its docs and examples use it.
- **Sitemap, `robots.txt` and structured data.** The sitemap lists the landing, every docs page
  and every example, and (v1.9) the Blocks pages. The landing is a `SoftwareSourceCode` (with `keywords`, §2), a docs page a
  `TechArticle` in its sidebar section's breadcrumb. The embed apps are never indexed (§5.1).

What a project writes: a specific `title`; a `description` of 50–160 characters that a person
wants to read; headings that name their section; alt text on every image.

> Bad: "Tabs React tabs component headless tabs accessible tabs keyboard tabs UI library."
>
> Good: "Tabs that switch panels in place, with the APG keyboard pattern and a selection you can
> control."

## 4. The example gallery

Every project with examples gets **the same gallery**, rendered by `www` at
`/<slug>/examples/<id>` (and `/<slug>/examples` → the first example). It is the dockable gallery
as it exists today, made generic:

- **List** on the side, grouped by level in `examples.json` order and sorted by `order` inside a
  level; a filter over title, description and features. The gallery is a persistent layout: the
  list keeps its scroll and its filter while moving between examples.
- **Header**: title, level, description, feature tags, a link to the example's docs page.
- **Toolbar**: theme switcher (the project's themes, with swatches), **Reset** (remounts the
  example), **Fullscreen**, **Code** (toggles the code panel), and a **framework switcher** when
  the project has more than one framework.
- **Code panel**: the example's files, the selected theme's CSS file, and the setup command
  (registry items + packages). On narrow screens it overlays the stage.
- **URL state**: `?theme=<name>`, `?code=1`, `?framework=<name>`. The chosen example theme is
  remembered per project; the framework choice is site-wide. A chosen theme is shown only while it
  belongs to the site's scheme (§3.4); picking one of the other scheme switches the site's theme.
- An example missing in the selected framework says so instead of disappearing.
- v1.9: block examples (§5.3) are not in the gallery: they are on the Blocks page (§2). A page
  may still embed one with `<Example>`, and a docs page is not required to.

### `examples.json`

```jsonc
{
    "levels": [
        { "id": "basic", "title": "Basic" },
        { "id": "intermediate", "title": "Intermediate" },
        { "id": "advanced", "title": "Advanced" }
    ],
    "themes": [
        {
            "name": "light",
            "title": "Light",
            "description": "Neutral and quiet: the reference look.",
            "scheme": "light",                 // "light" | "dark"
            "swatch": ["oklch(…)", "oklch(…)"],
            "file": { "path": "_themes/light.css", "lang": "css", "content": "…" }  // optional
        }
    ]
}
```

A project with no themes of its own declares one `light` and one `dark` theme. The first theme of
each scheme is the default for that scheme.

## 5. Embed apps

One static app per framework, built with base `<base>/embed/<framework>/`.

### 5.1 Rendering

- `<base>/embed/<framework>/?id=<id>&theme=<name>` renders **only** that example, filling the
  viewport, with no chrome. `www` always addresses the app by its **directory** URL, never
  `index.html?…`: static servers with "clean URLs" (e.g. `serve`) redirect `index.html?…` to
  `index` and drop the query string.
- An inline script applies `theme` before first paint (the theme's `name` and `scheme`, however
  the project maps them onto its own DOM — e.g. `data-theme` and `.dark` on `<html>`, plus
  `data-example-theme` on the stage). Missing or unknown `theme` → the project's first `light`
  theme.
- The app never reads the site's `localStorage`. `www` resolves the site theme (including
  `system`) and always passes an explicit example theme.
- Anything the app opens (a popout window) lives under the same base.
- Every `.html` file under `embed/<framework>/` carries `<meta name="robots" content="noindex">`
  (v1.2), outside any HTML comment. An example is a fragment of a page, not a page for search engines.
- The root's `color-scheme` is the example theme's `scheme` (v1.3). `www` sets the same
  `color-scheme` on the iframe: when the two differ, browsers paint an opaque canvas behind the
  frame instead of a transparent one, and a promoted frame (§5.4) would cover the page with it.

### 5.2 Messages

Same origin; always `postMessage(message, location.origin)`.

| direction | message | when |
|---|---|---|
| embed → site | `{ type: "fragiola:example:ready", id }` | once, after the example's first render (lazy parts mounted) |
| embed → site | `{ type: "fragiola:example:resize", id, height }` | after `ready`, whenever the content height changes (not for `layout: "fill"`) |
| site → embed | `{ type: "fragiola:example:theme", theme }` | the user changes the theme; the embed applies it without reloading |
| site → embed | `{ type: "fragiola:example:host", overlay: true }` | once, after `ready` (v1.3): the site can promote the frame (§5.4) |
| embed → site | `{ type: "fragiola:example:overlay", id, open: true }` | a modal overlay is about to open (v1.3, §5.4) |
| site → embed | `{ type: "fragiola:example:promote", rect, viewport }` | the site is about to promote the frame (v1.3, §5.4) |
| embed → site | `{ type: "fragiola:example:armed", id }` | the embed is ready to be promoted (v1.3, §5.4) |
| site → embed | `{ type: "fragiola:example:promoted", rect, viewport }` | the frame covers the viewport; again whenever `rect` or `viewport` changes (v1.3, §5.4) |
| embed → site | `{ type: "fragiola:example:overlay", id, open: false }` | every modal overlay has finished closing (v1.3, §5.4) |

`www` keeps the iframe hidden until `ready`. Reset reloads the iframe.

### 5.4 Overlay promotion (v1.3)

An example's modal overlay (a dialog, an alert dialog, a drawer) belongs over the whole page, as it
would be in an app, not inside the frame's box. The frame is **promoted** for as long as one is
open: it covers the site's viewport, above the site's header, and the embed keeps its example
exactly where it was, so the reader sees nothing move but the overlay. The example still runs in
its own document: nothing of it runs in the site's page.

1. The embed asks before the overlay mounts: `overlay` with `open: true`. It holds the overlay
   back until `promoted`, so the overlay's opening animation plays in the viewport it ends in.
   An embed sends nothing before `host`: a site older than v1.3 never promotes, and the embed
   opens its overlays in place, as in v1.2.
2. The site answers with `promote`: `rect` (`{ x, y, width, height }`, CSS pixels) is where the
   frame is, in the coordinates of the viewport the frame is about to fill, and `viewport`
   (`{ width, height }`) is that viewport's size. The frame has not moved yet.
3. The embed arms the way it keeps the example in place — e.g. a stylesheet under
   `@media (width: <viewport.width>px) and (height: <viewport.height>px)` that pins its stage to
   `rect` and clears its root's background — and says `armed`. The arming must not depend on
   any later message: the frame's new size takes effect in the same rendering update as the
   promotion, so whatever the embed does after the next message is one frame late.
4. The site promotes the frame (it covers the viewport from its top-left corner, `viewport` in
   size), pins its own scroll position (the page under the frame does not move) and says
   `promoted` with the same `rect` and `viewport`. The embed then lets the overlay open. While
   promoted, a viewport resize sends `promoted` again with the new values.
5. Once the last modal overlay has finished closing — its exit animation played to the end —
   the embed sends `overlay` with `open: false`. The site puts the frame back in place and
   releases its scroll. The embed's armed rule stops matching with the viewport it was armed for.

While promoted, the embed paints nothing outside `rect` but its overlays: its root and `body` are
transparent. A frame the site does not promote (no `armed` within half a second) is promoted
anyway. An embed that never sends `overlay` is never promoted. Popups that are not modal (menus,
popovers, selects, tooltips) are not promoted: the manifest's `height` gives them room (§5.3).

### 5.3 `manifest.json`

```jsonc
{
    "files": {
        // every source file shown by any example, once
        "add-tabs/index.tsx": { "lang": "tsx", "content": "…" },
        "_kit/layout.tsx": { "lang": "tsx", "content": "…", "shared": true }
    },
    "examples": [
        {
            "id": "add-tabs",
            "title": "Add tabs",
            "description": "One or two sentences.",
            "level": "basic",                 // an id from examples.json
            "order": 5,
            "features": ["Actions.addTab", "DockLocation"],
            "docs": "/docs/guides/tabs",      // optional, base-free (§3.3)
            "layout": "fill",                 // "fill": fills a fixed height | "flow": grows with content
            "height": 480,                    // "fill": the height; "flow": the minimum height
            "files": ["add-tabs/index.tsx", "_kit/layout.tsx"],   // entry first
            "registry": ["select"],           // registry items it uses, without namespace
            "packages": ["@fragiola/dockable-react"],
            "block": { "category": "login", "item": "login-01" }   // v1.9, optional (§2)
        }
    ]
}
```

- `id`s are the same across frameworks: `add-tabs` in React and in Vue is one gallery entry.
- `height` on a `flow` example is a floor: set it so overlays (menus, popovers, selects) fit
  without the component shrinking them.
- The code panel shows the files **verbatim** (§6).
- `block` (v1.9, optional): the example is a block of the Blocks page (§2), not a gallery entry
  (§4). `category` is one of `blocks.categories`; `item` is the registry item its install command
  names, without the namespace (§7), and exists in `r/` and in every base's `r/<base>/`. A block is
  the same in every framework and on every base (§5.6). The Blocks page shows its preview at its
  `height` and at the widths a reader picks (100%, 768 px, 375 px or dragged), so a block lays
  itself out for any width; its code panel shows a file tree when it has more than one file.

### 5.5 The Create page (v1.6)

A project that declares `create` (§2) ships `embed/<framework>/create.html`, a page of that
framework's embed app built with the same base, and `www` serves it full-page at
`/<slug>/create/`: the viewport is the frame, at 100% × 100%, and nothing of `www` is drawn over
or around it. The page is the project's own tool, built from its own components: it draws its
own chrome (a header in the docs' style, with a link back to the project's docs) and scrolls
inside itself, never the site's page.

- `www` addresses it as `<base>/embed/<framework>/create.html?theme=<name>`. The theme is applied
  before the first paint as in §5.1 (an inline script; missing or unknown → the first `light`
  theme), the root's `color-scheme` is the theme's `scheme`, and the file is `noindex` like every
  embed HTML file. It never reads the site's `localStorage`.
- It speaks the messages of an example frame (§5.2), with `id` `"create"`: it sends
  `fragiola:example:ready` once, after its first render; after `ready` it receives
  `{ type: "fragiola:example:host", overlay: false }` once, then `fragiola:example:theme` with
  the site's current theme, and again whenever it changes, applying it without reloading (a
  static server with "clean URLs" may drop the query of `create.html?…`: the message still
  brings the theme). It never sends `resize` (it fills the viewport), and overlay promotion
  (§5.4) does not apply: the frame is already the whole page, so it opens its overlays in place
  and never sends `overlay`.
- Links out of it (to the docs, the landing) are site URLs (`/<slug>/docs/…`) opened in the top
  window (`target="_top"`).

`www` keeps the frame hidden until `ready`, like an example's, and links to the page from the
project's docs and header when `create` is declared.

### 5.6 Bases (v1.8)

A project that declares `bases` (§2) ships, for the bases' framework (v1.10: the registry's first,
§2; before v1.10 every framework) and every **non-default** base, the same embed app built on
that base at `embed/<framework>/<base>/`, with base
`<base>/embed/<framework>/<base>/` (the default base stays at `embed/<framework>/`):

- its `index.html` and every other HTML file follow §5.1 (`noindex`, the theme before the first
  paint, `color-scheme`), and it speaks §5.2 and §5.4 like the default base's app;
- its `manifest.json` lists the **same example ids** as the default base's, and (v1.9) the same
  `block` on each. The code readers see is the same on every base (§6: an example imports the project's modules through `#/…`, which
  the base changes underneath), so `www` reads the code panel and the gallery from the default
  base's manifest only;
- the Create page (§5.5) is the default base's only.

`www` loads `<base>/embed/<framework>/<base>/?id=<id>&theme=<name>` while a non-default base is
chosen in the bases' framework; switching base reloads the frame, as Reset does. In any other
framework it loads `embed/<framework>/` and shows no base switch.

## 6. Code shown to readers

Examples import a project's internal modules through **`#/…`** (`#/components/ui/select`,
`#/lib/cn`), never `@/…`: `@name` is reserved for packages (`@fragiola/dockable-react`,
`@tanstack/…`), so `#/` cannot be mistaken for one. The code panel shows it as written; the
setup command lists the registry items and packages the reader needs.

## 7. Registry

- Optional; declared by `project.json` → `registry.namespace`.
- Every `registryDependencies` entry is namespaced (`"@fragiola/cn"`) or a full URL. Bare names
  are rejected: the shadcn CLI resolves them against its own default registry.
- `r/index.json` lists the project's items. `www` serves every project's items at `/r/` (the
  domain root), merges the indexes, and **fails the build when two projects export the same
  item**.
- `<InstallCommand item="x">` and the gallery's setup command render
  `npx shadcn@latest add <namespace>/<x>` (v1.10: the chosen framework's command, below).
- v1.8, with `bases` (§2): the default base's items are `r/` as above; every other base exports
  `r/<base>/index.json` and `r/<base>/<name>.json` with **the same item names** and the same
  namespace (a reader switches base by pointing the namespace at another URL, the way shadcn's
  `style` does). `www` serves them at `/r/<base>/`, merges each base's indexes, and fails the
  build when two projects export the same item on the same base. The command does not change
  with the base: on a non-default base `www` adds, under it, the `components.json` entry that
  selects the base (`"<namespace>": { "url": "https://fragiola.com/r/<base>/{name}.json" }`).
- v1.10, with `registry.frameworks` (§2): the first framework's items are `r/` as above (with
  its bases, if any); every other framework exports `r/<framework>/index.json` and
  `r/<framework>/<name>.json` with **the same item names** and the same namespace, so an item is
  installed in each framework under one name. `www` serves them at `/r/<framework>/`, merges each
  framework's indexes across projects, and fails the build when two projects export the same
  item in the same framework. `<InstallCommand item>`, the gallery's setup command and a block's
  install command render the **chosen framework's** `command` (`{name}` once per item,
  `{namespace}` the namespace), the first framework's when the item's project has no registry in
  the chosen one. Under a framework other than the first whose command names `{namespace}`,
  `www` adds the `components.json` entry that points the namespace at that framework's registry
  (`"<namespace>": { "url": "https://fragiola.com/r/<framework>/{name}.json" }`), as for a base; a
  command without `{namespace}` resolves its registry itself and needs none.

## 8. What `www` validates

On every build, per project: contract version; config ↔ files; frontmatter; vocabulary; links
(§3.3); `<Example id>`, `<InstallCommand item>` and manifest references; levels and themes in
the manifest exist in `examples.json`; registry namespacing and duplicates.

v1.2 adds: the `project.json` `description` length and `keywords`; frontmatter `title` and
`description` lengths; the landing's `title` containing the project's; no Markdown `#` heading,
no skipped heading level, exactly one `<Hero>` on the landing and alt text on every image
(§3.4); `noindex` in every embed HTML file (§5.1). Each fails the build like any other problem.

v1.4 adds: a sidebar `icon` is one of the names of §3.1.

v1.5 adds: `project.json` `adapters`, when present, is 1–12 unique ids and holds every framework.

v1.6 adds: `project.json` `create`, when present, has a `title` of at most 60 characters, a
`description` of 50–160 and a `framework` of `frameworks`; `embed/<framework>/create.html` exists
and is `noindex`; a `/create` link only in a project that declares `create`.

v1.7 adds: `/ai` (optionally with an anchor) is a valid link; anything below `/ai` is not.

v1.8 adds: `project.json` `bases`, when present, is 2–8 bases with valid, unique names, a title
each and exactly one default; for every non-default base, `r/<base>/index.json` and its items
exist and list the same names as `r/index.json`, and `embed/<framework>/<base>/index.html` exists,
is built for its own base and has a `manifest.json` of the same example ids; no item is exported
twice on the same base.

v1.9 adds: `project.json` `blocks`, when present, has a `title` of at most 60 characters, a
`description` of 50–160, 1 or more categories with valid, unique ids, a title and a description
each, and 1 or more unique `featured` ids; a manifest example's `block` is `{ category, item }`,
its category declared, its item written without the namespace and present in `r/` and every
base's `r/<base>/`; block examples require `blocks` and `blocks` at least one block example;
`featured` names block examples and every category has a block; every framework and every base
declares the same blocks; `/blocks` and `/blocks/<category>` links only when declared, to a
category and a block that exist; no `/examples/<id>` link to a block.

v1.10 adds: `project.json` `registry.frameworks`, when present, is 1–12 frameworks of
`frameworks`, none named like a base, each `{ command }` with a valid command; `bases[].framework`,
when present, is the registry's first framework; for every framework but the first,
`r/<framework>/index.json` and its items exist and list the same names as `r/index.json` (a
missing item names the framework and the item); no item is listed twice in a framework's index;
every block's item is in every framework's registry; no item is exported twice in the same
framework across projects, and no folder `r/<name>/` is one project's base and another's
framework; the base embed apps are required in the bases' framework only.

## 9. Delivery

`projects.json` in `www` lists `{ slug, repo, ref, localPath?, devUrl? }`. The deploy workflow
clones each `repo@ref`, runs `site:export`, builds and publishes. It runs on push to `www`, on a
schedule, on demand, and on `repository_dispatch` sent by a project's CI after a push to its
default branch.

---

## Changes in v1.10

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.9 export
stays valid. It renders the same, except that a v1.9 export with `bases` in several frameworks
now offers its bases in its first framework only (no export does: Fragiola UI's bases are
React's).

- `project.json` `registry.frameworks` (optional): a registry per framework, each with its
  install command (§2). The first framework's registry stays at `r/`; every other one is at
  `r/<framework>/`, with the same item names (§7).
- `bases[].framework` (optional): the bases are one framework's, the registry's first (§2); their
  embed apps are required in that framework only (§5.6).
- `www` serves `/r/<framework>/` merged across projects, renders the chosen framework's install
  command and `components.json` entry under `<InstallCommand>`, the gallery's setup command and the
  Blocks page (falling back to the first framework), hides the base switch outside the bases'
  framework, and lists each framework's registry and each item's per-framework install command in
  the agent index (`registry.frameworks`, a component's `install`).

## Changes in v1.9

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.8 export
stays valid.

- `project.json` `blocks` (optional): a Blocks page, its title, description, categories and
  Featured blocks (§2), served at `/<slug>/blocks/` and `/<slug>/blocks/<category>/`.
- A manifest example may carry `block: { category, item }` (§5.3): it is then a block, on the
  Blocks page and not in the gallery (§4); its install command names `item`.
- `/blocks` and `/blocks/<category>` (optionally `#<block id>`) are base-free links to it, valid
  only when `blocks` is declared (§3.3).
- `www` links the page from the project's header and docs, lists it in the sitemap, and checks it
  (§8).

## Changes in v1.8

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.7 export
stays valid.

- `project.json` `bases` (optional): the primitive libraries a project's components are offered
  on, exactly one the default (§2).
- A non-default base's embed app at `embed/<framework>/<base>/`, with the same example ids
  (§5.6), and its registry at `r/<base>/`, with the same item names (§7).
- `www` shows a base switch on the docs and in the gallery (site-wide, `?base=`), loads the
  chosen base's embeds, adds the base's `components.json` entry under install commands, serves
  `/r/<base>/`, and lists the bases in the agent index (`registry.bases`).

## Changes in v1.7

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.6 export
stays valid.

- `/ai` (optionally `/ai#anchor`) is a reserved base-free link to the site's AI agents docs,
  served at `/ai/docs/mcp/` for every project (§3.3); anything below it is a broken link.
- `www` renders the agent band (the MCP server and the agent skills) on every landing, after its
  showcase, else after its `<Hero>` (§3.5).
- Recommended: a landing's Hero actions go examples, then the agent (`/ai`), then the docs (§3.3).

## Changes in v1.6

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.5 export
stays valid.

- `project.json` may declare `create`, a Create page (§2): a full-page tool of the project's own,
  `embed/<framework>/create.html` (§5.5), served at `/<slug>/create/` and linked from the
  project's docs and header.
- `/create` is a base-free link to it, valid only when `create` is declared (§3.3).

## Changes in v1.5

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.4 export
stays valid.

- `project.json` may list `adapters`, the frameworks the project ships a package for (§2); the
  landing shows them above its showcase example.

## Changes in v1.4

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.3 export
stays valid.

- A sidebar section or entry may name an `icon`, one of a fixed set of Lucide names (§3.1).

## Changes in v1.3

Additive: the file format is unchanged, `project.json` keeps `"contract": 1`, and a v1.2 export
stays valid. An embed that sends none of the new messages behaves as in v1.2.

- Overlay promotion: the `host`, `overlay`, `promote`, `armed` and `promoted` messages (§5.2), and
  how a frame covers the page while an example's modal overlay is open (§5.4).
- The embed's root `color-scheme` is its theme's `scheme`; `www` sets it on the iframe (§5.1).

## Changes in v1.2

Search and sharing. The file format is unchanged and `project.json` keeps `"contract": 1`, but
values are tightened: a v1.1 export may fail v1.2 until it meets them.

- `project.json` `description` is 50–160 characters; optional `keywords` (§2).
- Frontmatter `title` is at most 60 characters, `description` 50–160; the landing's `title` is
  its `<title>`, contains the project's title and says what the project is (§3.2).
- Structure: no Markdown `#` heading, no skipped heading level, exactly one `<Hero>` on the
  landing, alt text on every image (§3.4).
- What `www` derives for search and sharing, and what a project writes (§3.6).
- Every embed HTML file is `noindex` (§5.1).

## Changes in v1.1

Additive: a v1 export without them stays valid, and `project.json` keeps `"contract": 1`.

- Landing vocabulary: `Hero` `eyebrow`/`background`, `Action` variants and icons with the
  `{examples}` token, `Section`, `Features`/`Feature`, `Pills`, `<Example variant="showcase">`.
- A project footer on every page; `project.json` → `repository`.
- Sidebar sections can be `collapsible` with `defaultOpen`.
- Embeds are addressed by their directory URL (`…/embed/<fw>/?id=`), never `index.html?…`.

## Changes from v0

- `site:export` output gains `examples.json`, `index.mdx`, `r/index.json`; examples move from
  `examples/<fw>/` to `embed/<fw>/` so `/<slug>/examples/<id>` is free for the gallery.
- Links are written base-free and rewritten by `www`; broken links fail the build.
- Vocabulary adds `Steps`, `Cards`, `Hero`, `Callout title`, code block `title`, `Example theme`
  and `variant`, external sidebar links; frontmatter is required.
- Theme: the embed no longer reads `localStorage`; `www` passes `?theme=` and a `theme` message.
  Pre-paint script is required.
- Height: `ready` before the first `resize`; `layout: "fill" | "flow"`; `height` is a floor on
  `flow`.
- Manifest: gallery fields (`level`, `order`, `features`, `docs`), `registry`/`packages`, shared
  files stored once.
- Imports shown as `#/…`.
- Registry: namespaced dependencies only; served at `/r`; per-project index merged by `www`.
