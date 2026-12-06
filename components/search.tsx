"use client";

import type { DefaultSearchDialogProps } from "fumadocs-ui/components/dialog/search-default";
import { lazy } from "react";

const Dialog = lazy(() => import("./search-dialog"));

/** The site's search dialog (components/search-dialog.tsx), loaded when it first opens. */
export function SiteSearch(props: DefaultSearchDialogProps) {
    return <Dialog {...props} />;
}
