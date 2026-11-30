import { spawnSync } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { partialOriginFile, unpublishable } from "../scripts/projects.ts";

// `pnpm sources:collect` (scripts/sources-collect.ts): CI's build job after the per-project
// export jobs. Run against copies of the fixtures, each with the origin entry that
// `sources:sync --partial` writes next to its export.

const ROOT = join(import.meta.dirname, "..");
const SLUGS = (
    JSON.parse(readFileSync(join(ROOT, "projects.json"), "utf-8")) as {
        slug: string;
    }[]
).map((project) => project.slug);
let temp: string;
let sources: string;

const entry = (slug: string) => ({
    dir: join(temp, "projects", slug),
    syncedAt: "2026-11-30T00:00:00.000Z",
    commit: `${slug}-commit`,
    changes: null,
});

beforeEach(() => {
    temp = mkdtempSync(join(tmpdir(), "www-collect-"));
    sources = join(temp, "sources");
    for (const slug of SLUGS) {
        cpSync(join(ROOT, "fixtures", slug), join(sources, slug), {
            recursive: true,
        });
        writeFileSync(
            partialOriginFile(sources, slug),
            JSON.stringify(entry(slug)),
        );
    }
});
afterEach(() => rmSync(temp, { recursive: true, force: true }));

const collect = () =>
    spawnSync("node", [join(ROOT, "scripts/sources-collect.ts")], {
        cwd: ROOT,
        env: { ...process.env, FRAGIOLA_SOURCES: sources },
        encoding: "utf-8",
    });

describe("sources:collect", () => {
    test("merges the origin entries into a folder the publishing build accepts", () => {
        const result = collect();
        expect(result.stderr).toBe("");
        expect(result.status).toBe(0);
        const origin = JSON.parse(
            readFileSync(join(sources, ".origin.json"), "utf-8"),
        );
        expect(origin.origin).toBe("projects");
        expect(Object.keys(origin.projects).sort()).toEqual([...SLUGS].sort());
        expect(origin.projects[SLUGS[0] as string]).toEqual(
            entry(SLUGS[0] as string),
        );
        for (const slug of SLUGS) {
            expect(existsSync(partialOriginFile(sources, slug))).toBe(false);
        }
        // the clones are gone in the build job: no checkout is held against its export
        const previous = process.env.FRAGIOLA_PROJECTS_DIR;
        process.env.FRAGIOLA_PROJECTS_DIR = join(temp, "projects");
        try {
            expect(unpublishable(sources)).toBeUndefined();
        } finally {
            if (previous === undefined)
                delete process.env.FRAGIOLA_PROJECTS_DIR;
            else process.env.FRAGIOLA_PROJECTS_DIR = previous;
        }
    });

    test("refuses a project whose export job uploaded no origin entry, naming it", () => {
        const slug = SLUGS[1] as string;
        rmSync(partialOriginFile(sources, slug));
        const result = collect();
        expect(result.status).toBe(1);
        expect(result.stderr).toContain(`${slug}: no origin entry`);
        expect(existsSync(join(sources, ".origin.json"))).toBe(false);
    });

    test("refuses a project with no export, naming it", () => {
        const slug = SLUGS[2] as string;
        rmSync(join(sources, slug), { recursive: true });
        const result = collect();
        expect(result.status).toBe(1);
        expect(result.stderr).toContain(`${slug}: no export`);
    });

    test("fails on an export that breaks the contract, naming its file", () => {
        writeFileSync(join(sources, "dockable", "project.json"), "{");
        const result = collect();
        expect(result.status).toBe(1);
        expect(`${result.stdout}${result.stderr}`).toContain("dockable");
    });
});

describe("sources:sync", () => {
    test("refuses a --jobs that is not a whole number ≥ 1", () => {
        const result = spawnSync(
            "node",
            [join(ROOT, "scripts/sources-sync.ts"), "--jobs", "0"],
            { cwd: ROOT, encoding: "utf-8" },
        );
        expect(result.status).toBe(1);
        expect(result.stderr).toContain("--jobs takes a whole number ≥ 1");
    });
});
