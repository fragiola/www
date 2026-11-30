// `pnpm sources:sync [--install] [--jobs <n>] [--partial] [slug…]`
//
// Runs `pnpm site:export --base /<slug> --out .sources/<slug>` inside every project of
// projects.json, then checks the exports against the site export contract v1 (CONTRACT.md §8).
// The export runs in the project's own repo, with its own install and lockfile: this repo never
// installs a project's dependencies into its own workspace (§1).
//
// Where a project is read from:
//   - `$FRAGIOLA_PROJECTS_DIR/<slug>` when set (CI: a clone of `repo@ref`);
//   - `localPath` from projects.json otherwise (a sibling checkout).
//
// `pnpm install --frozen-lockfile` runs in the project first: always for a `localPath` checkout
// (after a pull or a merge its node_modules may be missing or behind its lockfile), and with
// `--install` for `$FRAGIOLA_PROJECTS_DIR` (CI passes it).
//
// The projects run side by side, at most `--jobs` at a time (by default as many as the machine's
// cores and memory hold: an install and an export peak at about 2.5 GB, and thirteen at once ran
// a 16 GB CI runner out of memory), each one's output printed as a block when it is done.
//
// `--partial` (CI's export jobs, one project each): export the given projects only, without the
// checks across exports (the others are not there), and write each one's origin entry next to its
// export, as .sources/<slug>.origin.json, instead of .sources/.origin.json. `pnpm sources:collect`
// merges those entries once every export is in .sources/, then runs the checks.
//
// .sources/.origin.json records, per project, the checkout's commit and uncommitted changes as
// they were exported: `pnpm build` refuses an export its checkout has moved away from.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism, freemem } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CONTRACT_REVISION, type ProjectEntry } from "../lib/contract/types.ts";
import { validateAll } from "../lib/contract/validate.ts";
import {
    checkoutOf,
    checkoutState,
    childEnv,
    label,
    type Origin,
    PROJECT_SOURCES,
    partialOriginFile,
    readOrigin,
    readProjects,
    writeOrigin,
} from "./projects.ts";

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        install: { type: "boolean", default: false },
        jobs: { type: "string" },
        partial: { type: "boolean", default: false },
    },
});

/** What one project's install and export can take at its peak, measured on CI's runner. */
const PEAK_BYTES = 2.5 * 1024 ** 3;

function jobsOf(value: string | undefined): number {
    if (value === undefined) {
        return Math.max(
            1,
            Math.min(
                availableParallelism(),
                Math.floor(freemem() / PEAK_BYTES),
            ),
        );
    }
    const jobs = Number(value);
    if (!Number.isInteger(jobs) || jobs < 1) {
        console.error(
            `sources:sync — --jobs takes a whole number ≥ 1, not ${value}`,
        );
        process.exit(1);
    }
    return jobs;
}
const jobs = jobsOf(values.jobs);

// always the projects' folder: FRAGIOLA_SOURCES is for building from elsewhere, never a sync
const SOURCES = PROJECT_SOURCES;

const all = readProjects();
const unknown = positionals.filter((slug) => !all.some((p) => p.slug === slug));
if (unknown.length > 0) {
    console.error(`sources:sync — not in projects.json: ${unknown.join(", ")}`);
    process.exit(1);
}
const projects = all.filter(
    (p) => positionals.length === 0 || positionals.includes(p.slug),
);
mkdirSync(SOURCES, { recursive: true });

const previous = readOrigin(SOURCES);
const origin: Origin = {
    origin: "projects",
    projects: previous?.origin === "projects" ? previous.projects : {},
};

interface Step {
    ok: boolean;
    output: string;
}

/** Runs a command in a project's checkout, its output (stdout and stderr, in order) kept. */
function run(dir: string, args: string[]): Promise<Step> {
    return new Promise((resolve) => {
        const child = spawn("pnpm", args, {
            cwd: dir,
            env: childEnv,
            stdio: ["ignore", "pipe", "pipe"],
        });
        const chunks: Buffer[] = [];
        child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
        child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
        const output = () => Buffer.concat(chunks).toString();
        child.on("error", (error) =>
            resolve({ ok: false, output: `${output()}${error.message}\n` }),
        );
        child.on("close", (code) =>
            resolve({ ok: code === 0, output: output() }),
        );
    });
}

const install = values.install || !process.env.FRAGIOLA_PROJECTS_DIR;

/**
 * One project: install, export, then its block of output, printed whole so that the projects
 * running side by side never interleave.
 */
async function sync(project: ProjectEntry): Promise<boolean> {
    const dir = checkoutOf(project);
    if (!dir || !existsSync(join(dir, "package.json"))) {
        console.error(
            `✗ ${project.slug}: no repo at ${dir ?? "(no localPath in projects.json)"}`,
        );
        return false;
    }
    const out = join(SOURCES, project.slug);
    // its output comes as a block when it is done: say now that it started
    console.log(
        `… ${project.slug}: ${install ? "install, then " : ""}site:export`,
    );
    const started = performance.now();
    const print = (steps: Step[]) =>
        process.stdout.write(
            `\n▶ ${project.slug} (${dir})\n${steps.map((s) => s.output).join("")}`,
        );
    const steps: Step[] = [];
    if (install) {
        // no TTY (the output is piped): purge an outdated node_modules without asking, as pnpm
        // does in CI, rather than abort
        const step = await run(dir, [
            "install",
            "--frozen-lockfile",
            "--config.confirm-modules-purge=false",
        ]);
        steps.push(step);
        if (!step.ok) {
            print(steps);
            console.error(
                `✗ ${project.slug}: \`pnpm install --frozen-lockfile\` failed in ${dir} (is its lockfile up to date?)`,
            );
            return false;
        }
    }
    const step = await run(dir, [
        "site:export",
        "--base",
        `/${project.slug}`,
        "--out",
        out,
    ]);
    steps.push(step);
    print(steps);
    if (!step.ok) {
        console.error(`✗ ${project.slug}: site:export failed`);
        delete origin.projects[project.slug];
        return false;
    }
    const synced = {
        dir,
        syncedAt: new Date().toISOString(),
        ...checkoutState(dir),
    };
    origin.projects[project.slug] = synced;
    if (values.partial) {
        writeFileSync(
            partialOriginFile(SOURCES, project.slug),
            `${JSON.stringify(synced, null, 4)}\n`,
        );
    }
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`✓ ${project.slug} → ${label(out)} in ${seconds}s`);
    return true;
}

/** Runs `task` on every item, at most `limit` at a time, the results in the items' order. */
async function pool<T, R>(
    items: T[],
    limit: number,
    task: (item: T) => Promise<R>,
): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const index = next++;
            results[index] = await task(items[index] as T);
        }
    };
    await Promise.all(
        Array.from({ length: Math.min(limit, items.length) }, worker),
    );
    return results;
}

// The projects run side by side: each writes only to its own checkout and .sources/<slug>, and
// pnpm's store is safe for concurrent installs. The origin is written once, after all of them.
if (projects.length > 1) {
    console.log(
        `sources:sync — ${projects.length} projects, ${jobs} at a time`,
    );
}
const failed = (await pool(projects, jobs, sync)).includes(false);
if (!values.partial) writeOrigin(SOURCES, origin);
if (failed) process.exit(1);
if (values.partial) {
    console.log(
        `\nsources:sync — ${projects.map((p) => p.slug).join(", ")} exported (--partial: \`pnpm sources:collect\` checks them with the others)`,
    );
    process.exit(0);
}

// Every export, also the ones not synced now: the checks are across exports.
const reads = validateAll(
    all.map(({ slug }) => ({ slug, dir: join(SOURCES, slug) })),
    label,
);
if (!reads) process.exit(1);
console.log(
    `\nsources:sync — ${reads.length} exports valid against contract v${CONTRACT_REVISION}`,
);
