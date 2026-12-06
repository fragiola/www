import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteSearch } from "@/components/search";
import { BRAND } from "@/lib/brand";
import { getDocsSpaces } from "@/lib/projects";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/seo";
import { STORAGE_KEYS, storageMigrationScript } from "@/lib/storage";
import "./globals.css";

// No title template: every page's title is whole, built by lib/seo.ts (a template would double
// a suffix, "Tabs · Fragiola UI · Fragiola"). The icons are Next's file conventions (favicon.ico,
// icon.svg, apple-icon.png, manifest.ts), drawn by `pnpm brand:icons`.
export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
};

export const viewport: Viewport = {
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: BRAND.surface },
        { media: "(prefers-color-scheme: dark)", color: BRAND.surfaceDark },
    ],
};

// Theme: next-themes, key localStorage["@fragiola:theme"], emitted as both the .dark class
// (Fumadocs UI) and data-theme (Fragiola's palettes). The embeds never read it: the site resolves
// its theme (including "system") and passes each embed an explicit example theme (CONTRACT.md
// §5.1). The script in <head> moves the keys written before the `@fragiola:` prefix
// (lib/storage.ts); it runs before next-themes' script in <body> reads the theme.
//
// Search is static: the indexes under app/api/search are exported as files and queried in the
// browser (lib/search.ts).
export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <script
                    // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant of lib/storage.ts, no input
                    dangerouslySetInnerHTML={{
                        __html: storageMigrationScript(),
                    }}
                />
            </head>
            <body className="palette-surface flex min-h-screen flex-col">
                <RootProvider
                    search={{
                        // the dialog (and the search engine) load when it opens, not with
                        // every page
                        preload: false,
                        SearchDialog: SiteSearch,
                        // the docs spaces: one text index each (lib/search.ts)
                        options: {
                            tags: getDocsSpaces().map((space) => ({
                                name: space.title,
                                value: space.slug,
                            })),
                        },
                    }}
                    theme={{
                        attribute: ["class", "data-theme"],
                        defaultTheme: "dark",
                        enableSystem: true,
                        storageKey: STORAGE_KEYS.theme,
                    }}
                >
                    {children}
                </RootProvider>
            </body>
        </html>
    );
}
