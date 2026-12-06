import { registryFrameworks } from "./registry-frameworks.ts";
import type { BaseInfo, ProjectInfo } from "./types.ts";

// The bases of an export (v1.8, CONTRACT.md §2, §5.6, §7): the primitive libraries a project's
// components are offered on. The default base keeps the paths an export without bases uses
// (`r/`, `embed/<framework>/`); every other base lives one folder down (`r/<name>/`,
// `embed/<framework>/<name>/`). An export without `bases` has one implicit default base.
// v1.10: the bases are one framework's, the registry's first (`r/<base>/` beside its `r/`); a
// base's `framework` says so, and without it the base is that framework's all the same.
// Node-free: the site's client code reads it too.

type BasesProject = Pick<ProjectInfo, "bases" | "frameworks" | "registry">;

/** The bases as declared: none when the project declares none, or something that is no list
 * (the checks report that one, §2; nothing else may crash on it). */
function declared(project: Pick<ProjectInfo, "bases">): BaseInfo[] {
    const bases: unknown = project.bases;
    return Array.isArray(bases)
        ? bases.filter((base) => typeof base === "object" && base !== null)
        : [];
}

/** The framework the bases are offered in (v1.10): the registry's first framework. */
export function basesFramework(project: BasesProject): string {
    // registryFrameworks always has a first entry
    return registryFrameworks(project)[0]?.framework ?? "react";
}

/** A project's bases, the default first, each with its framework; none when it declares none. */
export function basesOf(project: BasesProject): BaseInfo[] {
    const bases = declared(project);
    const framework = basesFramework(project);
    return [
        ...bases.filter((base) => base.default),
        ...bases.filter((base) => !base.default),
    ].map((base) => ({ ...base, framework }));
}

/** The non-default bases: the ones with folders of their own. */
export function extraBases(project: Pick<ProjectInfo, "bases">): BaseInfo[] {
    return declared(project).filter((base) => !base.default);
}

/** A base's folder under `r/` or `embed/<framework>/`: "" for the default (or no) base. */
export function baseDir(
    base: Pick<BaseInfo, "name" | "default"> | undefined,
): string {
    return base && !base.default ? `${base.name}/` : "";
}
