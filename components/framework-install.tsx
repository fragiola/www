"use client";

import { BaseRegistryNote } from "@/components/base";
import { useFramework } from "@/components/framework";
import { InstallCommand } from "@/components/install-command";
import { frameworkName } from "@/lib/frameworks";
import type { InstallOption } from "@/lib/projects";

// The install command of the chosen framework (v1.10, CONTRACT.md §7): a project's registry may
// be published for several frameworks (Fragiola UI: shadcn in React, shadcn-vue in Vue, the
// Fragiola CLI in Angular), each with its command, computed at build time (lib/projects.ts
// installOptions). The framework choice is site-wide (components/framework.tsx); a framework the
// items have no registry in shows the first one's. The static page shows the project's default
// framework until hydration.

/** The option of `framework`, else the first (the registry's first framework). */
export function pickInstall(
    options: InstallOption[],
    framework: string,
): InstallOption | undefined {
    return (
        options.find((option) => option.framework === framework) ?? options[0]
    );
}

/** The chosen framework's install option. */
export function useInstall(
    options: InstallOption[],
): InstallOption | undefined {
    return pickInstall(options, useFramework());
}

/**
 * Under an install command, in a framework other than the registry's first: the
 * `components.json` entry that points the namespace at that framework's registry (§7). Nothing
 * when the command needs none.
 */
export function FrameworkRegistryNote({
    option,
}: {
    option: InstallOption | undefined;
}) {
    const namespaces = Object.keys(option?.registries ?? {});
    if (!option || namespaces.length === 0) return null;
    const entry = JSON.stringify({ registries: option.registries }, null, 2);
    return (
        <div
            data-testid="framework-registry-note"
            data-framework={option.framework}
            className="mt-2 rounded-lg border border-fd-border bg-fd-secondary/40 p-3 text-sm"
        >
            <p className="mb-2 text-fd-muted-foreground">
                {`In ${frameworkName(option.framework)}, ${namespaces.join(" and ")} ${namespaces.length > 1 ? "point" : "points"} at its registry in components.json:`}
            </p>
            <pre className="overflow-x-auto font-mono text-xs text-fd-foreground">
                {entry}
            </pre>
        </div>
    );
}

/**
 * `<InstallCommand item>` in a page: the chosen framework's command, then the components.json
 * entry it needs, the framework's (v1.10) or, in the bases' framework, the chosen base's (v1.8).
 */
export function FrameworkInstallCommand({
    options,
    namespace,
    site,
}: {
    options: InstallOption[];
    namespace: string;
    site: string;
}) {
    const option = useInstall(options);
    return (
        <>
            <InstallCommand command={option?.command ?? ""} />
            <FrameworkRegistryNote option={option} />
            <BaseRegistryNote namespace={namespace} site={site} />
        </>
    );
}
