import type { ProjectInfo } from "./types.ts";

// A registry per framework (v1.10, CONTRACT.md §2, §7): Fragiola UI in React, Vue and Angular.
// The first framework of `registry.frameworks` keeps the paths of a registry without frameworks
// (`r/`); every other one lives one folder down (`r/<framework>/`). A project that declares none
// has one registry, the first framework's, installed with the shadcn CLI as in v1.9.
// Node-free: the site's client code reads it too.

/** The install command of a registry without `registry.frameworks` (v1.9's, §7). */
export const SHADCN_COMMAND = "npx shadcn@latest add {namespace}/{name}";

/** One framework's registry, resolved. */
export interface RegistryFramework {
    framework: string;
    /** the install command template: `{namespace}` and `{name}` in it */
    command: string;
    /** its folder under `r/`: "" for the first framework, else `<framework>/` */
    dir: string;
    /** the first framework: at `r/`, the fallback of a framework without a registry */
    first: boolean;
}

type RegistryProject = Pick<ProjectInfo, "frameworks" | "registry">;

/** The frameworks as declared: none when the project declares none or something malformed. */
function declared(project: RegistryProject): [string, { command?: unknown }][] {
    const frameworks: unknown = project.registry?.frameworks;
    if (
        typeof frameworks !== "object" ||
        frameworks === null ||
        Array.isArray(frameworks)
    ) {
        return [];
    }
    return Object.entries(frameworks).filter(
        (entry): entry is [string, { command?: unknown }] =>
            typeof entry[1] === "object" && entry[1] !== null,
    );
}

/**
 * A project's registry frameworks, the first (at `r/`) first. Without `registry.frameworks`, the
 * one implicit framework: the project's first, with the shadcn CLI's command.
 */
export function registryFrameworks(
    project: RegistryProject,
): RegistryFramework[] {
    const frameworks = declared(project);
    if (frameworks.length === 0) {
        const first = Array.isArray(project.frameworks)
            ? project.frameworks[0]
            : undefined;
        return [
            {
                framework: first ?? "react",
                command: SHADCN_COMMAND,
                dir: "",
                first: true,
            },
        ];
    }
    return frameworks.map(([framework, entry], index) => ({
        framework,
        command:
            typeof entry.command === "string" ? entry.command : SHADCN_COMMAND,
        dir: index === 0 ? "" : `${framework}/`,
        first: index === 0,
    }));
}

/** The frameworks with a folder of their own (`r/<framework>/`): every one but the first. */
export function extraFrameworks(project: RegistryProject): RegistryFramework[] {
    return declared(project).length === 0
        ? []
        : registryFrameworks(project).filter((entry) => !entry.first);
}

/** The registry of `framework`, else the first one (the fallback, §7). */
export function registryFramework(
    project: RegistryProject,
    framework: string | undefined,
): RegistryFramework {
    const all = registryFrameworks(project);
    const found = all.find((entry) => entry.framework === framework);
    // registryFrameworks always returns at least one entry
    return found ?? (all[0] as RegistryFramework);
}

/** Whether a command names the namespace: the reader's components.json resolves it then. */
export function usesNamespace(command: string): boolean {
    return command.includes("{namespace}");
}

/**
 * A command for some items: the word holding `{name}` once per item (`npx shadcn@latest add
 * @fragiola/cn @fragiola/input`), `{namespace}` replaced everywhere.
 */
export function renderCommand(
    command: string,
    namespace: string,
    names: string[],
): string {
    return command
        .split(" ")
        .flatMap((word) =>
            word.includes("{name}")
                ? names.map((name) => word.replaceAll("{name}", name))
                : [word],
        )
        .join(" ")
        .replaceAll("{namespace}", namespace);
}
