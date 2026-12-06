import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { CONTRACT_REVISION } from "../lib/contract/types.ts";

const ROOT = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf-8");
const WORKFLOW = ".github/workflows/deploy-pages.yml";

// The Playwright jobs (checks, e2e) run in Playwright's image instead of installing Chromium
// (Epic #69, as fragiola/data-grid Epic #162): its browsers are the ones of its version, so the
// tag follows @playwright/test. Upgrading Playwright changes both in the same PR.
describe("the deploy workflow", () => {
    test("runs the Playwright jobs in the image of the pinned @playwright/test", () => {
        const version = JSON.parse(read("package.json")).devDependencies[
            "@playwright/test"
        ];
        expect(version).toMatch(/^\d+\.\d+\.\d+$/);
        const images = [
            ...read(WORKFLOW).matchAll(
                /mcr\.microsoft\.com\/playwright:v([^\s"']+?)-noble/g,
            ),
        ].map((match) => match[1]);
        expect(images).toHaveLength(2);
        expect(new Set(images)).toEqual(new Set([version]));
    });

    test("gives Chromium the host's shared memory in Playwright's containers", () => {
        // Docker's 64 MB /dev/shm crashes Chromium's pages (Epic #118)
        const options = [
            ...read(WORKFLOW).matchAll(/^\s+options: (.+)$/gm),
        ].map((match) => match[1]);
        expect(options).toEqual([
            "--user 1001 --ipc=host",
            "--user 1001 --ipc=host",
        ]);
    });

    test("installs no browser", () => {
        expect(read(WORKFLOW)).not.toContain("playwright install");
    });

    // Epic #118: thirteen installs and exports side by side on one runner ran it out of memory.
    describe("exports every project on its own runner", () => {
        interface Step {
            run?: string;
            uses?: string;
            if?: string;
            with?: Record<string, unknown>;
        }
        interface Job {
            needs?: string | string[];
            if?: string;
            strategy?: { matrix?: { include?: unknown } };
            steps: Step[];
        }
        const jobs = (parse(read(WORKFLOW)) as { jobs: Record<string, Job> })
            .jobs;
        const runs = (job: Job | undefined) =>
            (job?.steps ?? []).map((step) => step.run ?? "").join("\n");

        test("one export job per project of projects.json", () => {
            expect(jobs.export?.needs).toBe("projects");
            expect(String(jobs.export?.strategy?.matrix?.include)).toContain(
                "fromJSON(needs.projects.outputs.matrix)",
            );
            expect(runs(jobs.projects)).toContain('require("./projects.json")');
            expect(runs(jobs.export)).toContain(
                'pnpm sources:sync --install --partial "$SLUG"',
            );
        });

        test("no job syncs every project at once", () => {
            for (const [name, job] of Object.entries(jobs)) {
                for (const line of runs(job).split("\n")) {
                    if (line.includes("sources:sync")) {
                        expect(line, name).toContain("--partial");
                    }
                }
            }
        });

        test("the build collects the exports before building", () => {
            const build = runs(jobs.build);
            expect(build.indexOf("pnpm sources:collect")).toBeGreaterThan(-1);
            expect(build.indexOf("pnpm sources:collect")).toBeLessThan(
                build.indexOf("pnpm build"),
            );
            expect(
                jobs.build?.steps.some(
                    (step) =>
                        step.uses?.startsWith("actions/download-artifact@") &&
                        step.with?.pattern === "export-*" &&
                        step.with?.["merge-multiple"] === true,
                ),
            ).toBe(true);
        });

        // the one job with ui's real export; drift is a warning: ui merging must not stop a deploy
        test("the build reports vendored UI copies behind ui's registry, without failing", () => {
            const line = runs(jobs.build)
                .split("\n")
                .find((run) => run.includes("registry:copy"));
            expect(line).toMatch(
                /^pnpm registry:copy --check \|\| echo "::warning /,
            );
            const build = runs(jobs.build);
            expect(build.indexOf("pnpm sources:collect")).toBeLessThan(
                build.indexOf("pnpm registry:copy --check"),
            );
        });

        test("deploys only after a successful build", () => {
            expect(jobs.deploy?.if).toContain(
                "needs.build.result == 'success'",
            );
        });

        test("keys the export cache on the contract revision it reads with sed", () => {
            // the export job reads it before any step sets up Node (a cache hit sets up none)
            const sed = runs(jobs.export).match(/sed -n '(s\/.+\/p)'/)?.[1];
            expect(sed).toBeDefined();
            const pattern = sed?.match(/^s\/(.+)\/\\1\/p$/)?.[1] ?? "";
            const line = read("lib/contract/types.ts")
                .split("\n")
                .find((l) => l.startsWith("export const CONTRACT_REVISION"));
            const regex = new RegExp(
                pattern.replaceAll("\\(", "(").replaceAll("\\)", ")"),
            );
            expect(line?.match(regex)?.[1]).toBe(CONTRACT_REVISION);
        });
    });
});
