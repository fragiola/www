import { Callout as FumadocsCallout } from "fumadocs-ui/components/callout";
import { Cards, Card as FumadocsCard } from "fumadocs-ui/components/card";
import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { ArrowRight } from "lucide-react";
import type { MDXComponents } from "mdx/types";
import type { AnchorHTMLAttributes, ComponentProps, ReactNode } from "react";
import { BaseRegistryNote } from "@/components/base";
import { Example } from "@/components/example";
import { Framework } from "@/components/framework";
import { InstallCommand } from "@/components/install-command";
import { AgentBand } from "@/components/landing/agent-band";
import { Feature, Features } from "@/components/landing/features";
import { Hero, type HeroAction } from "@/components/landing/hero";
import { Pills } from "@/components/landing/pills";
import { Section } from "@/components/landing/section";
import { cn } from "@/lib/cn";
import { isAppRoute, siteHref } from "@/lib/contract/links";
import { LABEL_TOKEN } from "@/lib/contract/types";
import {
    getGallery,
    getProject,
    installCommand,
    registryNamespaces,
} from "@/lib/projects";
import { SITE_URL } from "@/lib/seo";

// The vocabulary (§3.4, v1.1), and nothing else: Example, Callout, Tabs/Tab, Steps/Step,
// Cards/Card, InstallCommand, Framework, and for the landing Hero, Section, Features/Feature,
// Pills; plus Markdown with GFM and titled code blocks. The build checks every page against the
// same list before it compiles one (lib/contract/validate.ts), so a component outside it never
// reaches the site.
//
// Links are written base-free (§3.3) and served under /<slug>: every href goes through
// siteHref(). A link inside the Next app navigates client-side; a file (the registry, an embed)
// is a plain <a>. An action label's {examples} is the project's example count.

const CALLOUT_TYPES = { info: "info", warn: "warn", danger: "error" } as const;

function Callout({
    type = "info",
    title,
    children,
}: {
    type?: keyof typeof CALLOUT_TYPES;
    title?: string;
    children?: ReactNode;
}) {
    return (
        // tinted by its type's colour (.docs-callout, app/globals.css), its icon Fumadocs' own
        <FumadocsCallout
            type={CALLOUT_TYPES[type]}
            title={title}
            className="docs-callout"
        >
            {children}
        </FumadocsCallout>
    );
}

export function getMDXComponents(slug?: string, components?: MDXComponents) {
    const href = (value: string | undefined) =>
        value === undefined || slug === undefined
            ? value
            : siteHref(slug, value);

    const withTokens = (label: string) =>
        label.replace(LABEL_TOKEN, (token, name: string) => {
            const project = slug === undefined ? undefined : getProject(slug);
            return name === "examples" && project
                ? String(getGallery(project).examples.length)
                : token;
        });

    function Link(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
        const target = href(props.href);
        if (target && !isAppRoute(target) && !target.startsWith("#")) {
            return <a {...props} href={target} />;
        }
        return <defaultMdxComponents.a {...props} href={target} />;
    }

    return {
        ...defaultMdxComponents,
        a: Link,
        Callout,
        Tabs,
        Tab,
        Steps,
        Step,
        Cards,
        // a link card lifts on hover and shows where it goes (.docs-card, app/globals.css)
        Card: ({
            href: to,
            title,
            className,
            ...props
        }: ComponentProps<typeof FumadocsCard>) => (
            <FumadocsCard
                {...props}
                href={href(to)}
                className={cn("docs-card group", className)}
                title={
                    <span className="inline-flex items-center gap-1.5">
                        {title}
                        {to ? (
                            <ArrowRight
                                aria-hidden
                                className="docs-card-arrow size-3.5 shrink-0 text-fd-primary rtl:-scale-x-100"
                            />
                        ) : null}
                    </span>
                }
            />
        ),
        Framework,
        Hero: ({ actions, ...props }: ComponentProps<typeof Hero>) => (
            <Hero
                {...props}
                actions={actions?.map(
                    (action): HeroAction => ({
                        ...action,
                        label: withTokens(action.label),
                        href: href(action.href) ?? action.href,
                    }),
                )}
            />
        ),
        Section,
        Features,
        Feature,
        Pills,
        // not the vocabulary's: the site's agent band, placed on every landing by lib/agent-band.ts
        AgentBand,
        // the table's frame is its wrapper, so the border fits the rows (.docs-table, app/globals.css)
        table: (props: ComponentProps<"table">) => (
            <div className="docs-table">
                <table {...props} />
            </div>
        ),
        // v1.8: on a non-default base, the components.json entry that selects it follows
        InstallCommand: ({ item }: { item: string }) => (
            <>
                <InstallCommand command={installCommand([item])} />
                <BaseRegistryNote
                    namespace={registryNamespaces().get(item) ?? "@fragiola"}
                    site={SITE_URL}
                />
            </>
        ),
        Example: (props: Omit<ComponentProps<typeof Example>, "project">) => {
            if (!slug) throw new Error("<Example> outside a project page");
            return <Example project={slug} {...props} />;
        },
        ...components,
    } satisfies MDXComponents;
}

// Not unused: every compiled page imports it (source.config.ts, `providerImportSource`).
export function useMDXComponents(components?: MDXComponents) {
    return getMDXComponents(undefined, components);
}
