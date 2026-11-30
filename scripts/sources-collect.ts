// `pnpm sources:collect`
//
// The last step of CI's per-project exports (.github/workflows/deploy-pages.yml): every export job
// ran `sources:sync --install --partial <slug>` on its own runner (or restored that export from
// the cache), and the build job downloaded them all into .sources/. This merges each project's
// origin entry (.sources/<slug>.origin.json) into .sources/.origin.json, as one `sources:sync`
// of every project would have written it, then runs the same checks across the exports
// (CONTRACT.md §8). It refuses a project of projects.json with no export or no origin entry,
// naming it: what `pnpm build` then publishes is every project, synced, or nothing.
//
// It reads $FRAGIOLA_SOURCES when set (the tests collect into a copy), .sources/ otherwise.

import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { CONTRACT_REVISION } from "../lib/contract/types.ts";
import { validateAll } from "../lib/contract/validate.ts";
import {
    label,
    type Origin,
    partialOriginFile,
    readJson,
    readProjects,
    SOURCES,
    writeOrigin,
} from "./projects.ts";

const projects = readProjects();
const origin: Origin = { origin: "projects", projects: {} };
const missing: string[] = [];

for (const { slug } of projects) {
    const file = partialOriginFile(SOURCES, slug);
    if (!existsSync(join(SOURCES, slug, "project.json"))) {
        missing.push(`${slug}: no export in ${label(join(SOURCES, slug))}`);
    } else if (!existsSync(file)) {
        missing.push(`${slug}: no origin entry (${label(file)})`);
    } else {
        origin.projects[slug] = readJson<Origin["projects"][string]>(file);
    }
}
if (missing.length > 0) {
    console.error(
        `sources:collect — ${missing.length} project(s) not exported:\n  ${missing.join("\n  ")}`,
    );
    process.exit(1);
}

writeOrigin(SOURCES, origin);
for (const { slug } of projects) rmSync(partialOriginFile(SOURCES, slug));

const reads = validateAll(
    projects.map(({ slug }) => ({ slug, dir: join(SOURCES, slug) })),
    label,
);
if (!reads) process.exit(1);
for (const { slug } of projects) {
    const synced = origin.projects[slug];
    console.log(
        `✓ ${slug} at ${synced?.commit?.slice(0, 7) ?? "?"} (exported ${synced?.syncedAt ?? "?"})`,
    );
}
console.log(
    `\nsources:collect — ${reads.length} exports valid against contract v${CONTRACT_REVISION}`,
);
