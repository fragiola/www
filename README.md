<div align="center" id="top">
  <img src=".github/assets/cover.png" width="900" alt="fragiola.com" />

  <a href="https://fragiola.com">Demo</a>
</div>

<div align="center">
  <h1>fragiola.com</h1>
  <h3>One site for every Fragiola project: docs, live examples, registries and an index for AI agents.</h3>
</div>

<p align="center">
  <a href="https://github.com/fragiola/www/fork" target="_blank">
    <img src="https://img.shields.io/github/forks/fragiola/www?" alt="Badge showing the total of project forks"/>
  </a>

  <a href="https://github.com/fragiola/www/stargazers" target="_blank">
    <img src="https://img.shields.io/github/stars/fragiola/www?" alt="Badge showing the total of project stars"/>
  </a>

  <a href="https://github.com/fragiola/www/commits/main" target="_blank">
    <img src="https://img.shields.io/github/commit-activity/m/fragiola/www?" alt="Badge showing average commit frequency per month"/>
  </a>

  <a href="https://github.com/fragiola/www/commits/main" target="_blank">
    <img src="https://img.shields.io/github/last-commit/fragiola/www?" alt="Badge showing when the last commit was made"/>
  </a>

  <a href="https://github.com/fragiola/www/issues" target="_blank">
    <img src="https://img.shields.io/github/issues/fragiola/www?" alt="Badge showing the total of project issues"/>
  </a>

  <a href="https://github.com/fragiola/www/pulls" target="_blank">
    <img src="https://img.shields.io/github/issues-pr/fragiola/www?" alt="Badge showing the total of project pull-requests"/>
  </a>

  <a href="https://github.com/fragiola/www/blob/main/LICENSE" target="_blank">
    <img src="https://img.shields.io/github/license/fragiola/www?color=f85149" alt="Badge showing project license type"/>
  </a>
</p>

<p align="center">
  <a href="#dart-about">About</a> &#xa0; | &#xa0;
  <a href="#sparkles-features">Features</a> &#xa0; | &#xa0;
  <a href="#rocket-main-technologies">Technologies</a> &#xa0; | &#xa0;
  <a href="#white_check_mark-requirements">Requirements</a> &#xa0; | &#xa0;
  <a href="#checkered_flag-starting">Starting</a> &#xa0; | &#xa0;
  <a href="#video_game-scripts">Scripts</a> &#xa0; | &#xa0;
  <a href="#building_construction-architecture">Architecture</a> &#xa0; | &#xa0;
  <a href="#robot-for-ai-agents">AI Agents</a> &#xa0; | &#xa0;
  <a href="#cloud-deploying">Deploying</a> &#xa0; | &#xa0;
  <a href="#memo-license">License</a>
</p>

## :dart: About ##

Fragiola is an ecosystem of headless libraries, each one in its own repository: Fragiola UI, Dockable, Data Grid, Grid Layout, Tree, Splitter, Flow, Primitives, Calendar, Gantt, Query Builder, Pivot Table, Command Bus, ... **None of them ships a docs site of its own: they all live on one site, [fragiola.com](https://fragiola.com).** 🌐

**Each project exposes a site export (its pages, its examples and, optionally, its registry) with one command, and this repo assembles them.** It checks every export against the contract, then builds one static Next.js + Fumadocs site, published on GitHub Pages: `/` (the organization), `/ui`, `/dockable`, `/data-grid`, `/grid-layout`, `/dnd`, `/tree`, `/splitter`, `/flow`, `/primitives`, `/calendar`, `/gantt`, `/query-builder`, `/pivot-table`, `/command-bus`, `/charts`, ... 🧩

**The site owns everything around the content:** the shell, navigation, search, the example gallery, the code panel and the theme, so every project reads the same way and gets better at once. 🚀

## :sparkles: Features ##

- :scroll: **A checked contract**: every export is validated against [`CONTRACT.md`](CONTRACT.md) before the build, and a problem fails it with its file and line.

- :jigsaw: **Live examples**: each project's examples run in its own embed app, themed by the site, with a code panel per framework.

- :card_file_box: **Merged registries**: `/r/` serves every project's registry items, with one registry per base and per framework.

- :robot: **An index for AI agents**: `llms.txt`, a JSON index of every project and each docs page as Markdown, read by `fragiola mcp`.

- :arrows_counterclockwise: **Live editing across repositories**: `pnpm dev` mirrors the projects' checkouts, so an edited page or example reloads inside the site.

- :test_tube: **Tests without the projects**: minimal fixtures build the site for the unit and browser suites, and are never published.

- :cloud: **Automatic deploys**: on a push to `main`, daily, on demand, and when a project's CI says it changed.

## :rocket: Main Technologies ##

<a href="https://nextjs.org">
  <img width="50" title="Next.js" alt="Next.js Logo" src="https://raw.githubusercontent.com/github/explore/main/topics/nextjs/nextjs.png">
</a> &#xa0; &#xa0;

<a href="https://react.dev">
  <img width="50" title="React" alt="React Logo" src="https://raw.githubusercontent.com/github/explore/main/topics/react/react.png">
</a> &#xa0; &#xa0;

<a href="https://www.typescriptlang.org">
  <img width="50" title="TypeScript" alt="TypeScript Logo" src="https://raw.githubusercontent.com/github/explore/main/topics/typescript/typescript.png">
</a> &#xa0; &#xa0;

<a href="https://tailwindcss.com">
  <img width="50" title="Tailwind CSS" alt="Tailwind CSS Logo" src="https://raw.githubusercontent.com/github/explore/main/topics/tailwind/tailwind.png">
</a> &#xa0; &#xa0;

<a href="https://playwright.dev">
  <img width="50" title="Playwright" alt="Playwright Logo" src="https://raw.githubusercontent.com/github/explore/main/topics/playwright/playwright.png">
</a> &#xa0; &#xa0;

<a href="https://vitest.dev">
  <img width="50" title="Vitest" alt="Vitest Logo" src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/vitest/vitest-original.svg">
</a>

###

<details>
  <summary>See more</summary>

  ###

  * [Fumadocs](https://fumadocs.dev)
  * [Fragiola Primitives](https://fragiola.com/primitives)
  * [Shiki](https://shiki.style)
  * [MDX](https://mdxjs.com)
  * [next-themes](https://github.com/pacocoursey/next-themes)
  * [Lucide](https://lucide.dev)
  * [three.js](https://threejs.org)
  * [Biome](https://biomejs.dev)

</details>

## :white_check_mark: Requirements ##

Before starting :checkered_flag:, make sure you have [Node](https://nodejs.org) 24 or newer and [pnpm](https://pnpm.io) 11 installed on your system, and the projects of [`projects.json`](projects.json) checked out next to this one (`../ui`, `../dockable`, ...), or use the fixtures (see [Architecture](#building_construction-architecture)).

## :checkered_flag: Starting ##

```bash
# Clone this project
$ git clone https://github.com/fragiola/www

# Access
$ cd www

# Install dependencies
$ pnpm install

# Install and run each project's site:export (projects.json → localPath) into .sources/
$ pnpm sources:sync

# Run the site, with the projects' pages and examples live
$ pnpm dev

# The server will initialize in the <http://localhost:3000>
```

Contributors and agents: read [AGENTS.md](AGENTS.md) first, for how this repo works and its rules.

## :video_game: Scripts ##

- `dev`: the site in dev over the exports in `.sources/`, with the projects' checkouts live, on <http://localhost:3000>;
- `build`: `prepare:site`, then `next build` into `out/` (a broken link fails here, with its file and line);
- `test`: unit tests with Vitest (the contract checks, the build refusing what it must);
- `e2e:build`: fills the fixtures and builds `out/` from them, for the browser suite;
- `e2e`: the browser suite with Playwright, against `out/` built from the fixtures;
- `e2e:serve`: the browser suite's `@serve` tests, with `out/` served by `serve`;
- `serve`: serves `out/` the way GitHub Pages does (trailing-slash redirects, `404.html`);
- `measure`: weighs pages as a browser loads them, raw and gzipped, by category (`node scripts/measure.ts <origin> <path>…`);
- `sources:sync`: runs `site:export` inside every project of `projects.json` into `.sources/`, then checks the exports against the contract;
- `sources:collect`: CI's last export step, merging the per-project exports' origins and checking them together;
- `sources:fixtures`: fills `.sources-fixtures/` from `fixtures/`, one minimal export per project;
- `prepare:site`: checks the exports, then writes the embed apps, the code panel's files, the merged registries and the agent index (runs before `build` and `dev`);
- `registry:copy`: copies the Fragiola UI components the site itself uses from ui's registry (`--check` only compares);
- `brand:icons`: draws every icon of the site (favicon, manifest icons, logo) from the mark in `lib/brand.ts`;
- `format`, `lint`, `check`, `check:fix`: Biome;
- `typecheck`: `fumadocs-mdx`, then `tsc --noEmit`.

## :building_construction: Architecture ##

- **The contract** a project implements: [`CONTRACT.md`](CONTRACT.md) (v1.10).
- **How this repo works**, its rules and commands: [`AGENTS.md`](AGENTS.md).
- **The registries** it serves: `/r/` (every project's items, in each registry's first framework), `/r/<base>/` per base (v1.8) and `/r/<framework>/` per other framework (v1.10: Fragiola UI in Vue at `/r/vue/`, installed with `npx shadcn-vue@latest add @fragiola/<name>`, and in Angular at `/r/angular/`, with `npx fragiola@latest add <name>`), each merged across projects.

`projects.json` lists `{ slug, repo, ref, localPath?, devUrl? }`. `localPath` is the project's checkout on your machine; with `devUrl`, `pnpm dev` starts the project's `site:dev` there and proxies `/<slug>/embed/**` to it, so an edited example hot-reloads inside the site. An edited page in the project's `site/docs` shows without a restart, checked against the contract on save.

Without the projects' checkouts, `pnpm sources:fixtures` fills `.sources-fixtures/` from `fixtures/`, and `FRAGIOLA_SOURCES=.sources-fixtures pnpm dev` runs the site on them. `pnpm build` never publishes them: it takes `.sources/` only, as the last `pnpm sources:sync` left it, and refuses it when a project's checkout has changed since.

| | |
|---|---|
| `pnpm build` | the contract checks, then `out/` (a broken link fails here, with its file and line) |
| `pnpm test` | unit tests (the contract checks, the build refusing what it must) |
| `pnpm e2e:build && pnpm e2e` | the browser suite, against `out/` built from the fixtures (`pnpm e2e:serve`: its `@serve` tests, served by `serve`) |
| `pnpm serve` · `pnpm measure` | serve `out/` like Pages; weigh pages |

## :robot: For AI Agents ##

Next to the site, the build publishes what AI agents read (`lib/agents.ts`):

- `/llms.txt`, the [llms.txt](https://llmstxt.org) entry point;
- `/agents/index.json`, every project, its kind (Fragiola UI's source code or a library's npm packages), pages, examples and components, and for a registry published in several frameworks (contract v1.10) each framework's registry and each component's install command by framework;
- `/agents/overview.md`, the ecosystem written for agents (`content/agents/overview.md`);
- `/agents/<slug>/<path>.md`, each docs page as plain Markdown.

`fragiola mcp`, the MCP server of [fragiola/cli](https://github.com/fragiola/cli), reads them. Its [`docs/agent-index.md`](https://github.com/fragiola/cli/blob/main/docs/agent-index.md) is the contract `tests/agents.test.ts` checks. The AI agents docs (`/ai/docs/`, written in `content/ai/`) tell people how to set it up, and how to install the agent skills of [fragiola/skills](https://github.com/fragiola/skills). Every docs page links both from the top of its sidebar; `/mcp/` and `/skills/` redirect there.

## :cloud: Deploying ##

`.github/workflows/deploy-pages.yml` tests (against the fixtures), exports every project at its `ref` (one job per project, each on its own runner, restored from the cache when that commit was already exported), collects the exports, builds and publishes. It runs on a push to `main`, daily at 05:17 UTC, on demand, and when a project's CI dispatches `project-updated` (then only that project is exported again). The tests (Biome, TypeScript, Vitest, the browser suite in shards) and the exports run side by side, and the deploy waits for all of them and a successful build; a dispatch or the schedule only exports, builds and deploys (www's own code did not change). Only `main` deploys: a run on another branch tests and builds. It is set up for fragiola.com; the one-time setup, for the record and for a new project's repo (step 4), in order:

1. **The repository.** Create `fragiola/www` on GitHub (public, like the projects: the workflow clones them without a token), add it as `origin` here and push `main`.
2. **Pages.** Settings → Pages → Build and deployment → Source: **GitHub Actions**. Then run the workflow once (Actions → "Deploy site to GitHub Pages" → Run workflow) and check the `github-pages` environment it creates.
3. **The domain.** Settings → Pages → Custom domain: `fragiola.com`, then **Enforce HTTPS** once the certificate is issued. At the DNS provider:
   - `fragiola.com`: `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (and `AAAA` to `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`);
   - `www.fragiola.com`: `CNAME` to `fragiola.github.io`.

   Verify the domain for the organization first (Organization settings → Pages → Add a domain), so no other account can claim it. With an Actions deployment no `CNAME` file is needed. The site is served from the domain root: every export is built for `/<slug>`, so it cannot be served from `fragiola.github.io/www`.
4. **The dispatch token.** The projects' CI sends `repository_dispatch` `project-updated` after a push to `main` once a `WWW_DISPATCH_TOKEN` secret exists (every project of `projects.json` does). Create a **fine-grained personal access token** (or a GitHub App token) with:
   - resource owner: `fragiola`; repository access: only `fragiola/www`;
   - repository permissions: **Contents: Read and write** (what `POST /repos/{owner}/{repo}/dispatches` requires), Metadata: Read.

   Store it as the **`WWW_DISPATCH_TOKEN`** Actions secret in each project repo (or once as an organization secret shared with the projects). Set an expiry and a reminder to rotate it.
5. **The refs.** `projects.json` builds `main` of every project. A project's `main` must export the contract this repo implements (`project.json` → `"contract": 1`, and the rules of `CONTRACT.md`, v1.10 today), or the build fails on it.
6. **Search engines** (manual, once the domain is live). In [Google Search Console](https://search.google.com/search-console), add `https://fragiola.com` as a property, verify it (a DNS TXT record on the domain), then submit `https://fragiola.com/sitemap.xml` under Sitemaps. Bing Webmaster Tools can import it from Search Console. Nothing in this repo does it: no verification token is committed.

## :memo: License ##

This project is licensed under the MIT License. For more details, please refer to the [LICENSE](LICENSE) file.


Made with :heart: by <a href="https://github.com/fragiola" target="_blank">Fragiola</a>

&#xa0;

<a href="#top">Back to top</a>
