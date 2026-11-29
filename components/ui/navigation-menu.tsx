"use client";

import type { ChangeDetails } from "@fragiola/primitives-react/navigation-menu";
import { NavigationMenu as NavigationMenuPrimitive } from "@fragiola/primitives-react/navigation-menu";
import { ChevronDownIcon } from "lucide-react";
import * as React from "react";
import { Text } from "@/components/atoms/text";
import { foundation } from "@/components/families/foundation";
import { popup } from "@/components/families/popup";
import { POSITIONER_DEFAULTS, type PrimitiveProps } from "@/lib/base";
import { cn } from "@/lib/cn";

// NavigationMenu — the heaviest primitive in the batch. A strip of triggers
// where each opens a morphing popup with a viewport that resizes between
// items. The popup is `popup.content` — the second consumer of that family
// outside menus (after popover). No new popup member was needed: the
// viewport's size transition uses the primitive's `--popup-width` /
// `--popup-height` CSS variables, not a family member.
//
// No navigation family is created. Tabs and navigation-menu triggers share
// state normalisation (the `highlighted` custom variant) but differ in
// cursor, rounding and state-specific treatments. The negative result is
// recorded in the port report.
//
// `Link` renders `Text.Link` through `render` and supports the consumer's
// router link the same way. The trigger's chevron rotates on open
// (data-popup-open) and sits on the inline end (`ms-auto`, not `ml-auto`).
// Content layout (grids of links) is the consumer's; we supply the parts,
// not a layout.

// Base UI's Link takes `closeOnClick` (close the menu when the link is
// pressed); Fragiola Primitives' has none. The Root holds the open value
// (controlled or not, as the consumer passes it) and gives its Links a way to
// close it, so the prop works the same on every base.
const CloseMenuContext = React.createContext<
    ((event: React.MouseEvent) => void) | null
>(null);

function NavigationMenuRoot({
    className,
    value,
    defaultValue = null,
    onValueChange,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Root, "nav">) {
    const [own, setOwn] = React.useState<string | null>(defaultValue);
    const controlled = value !== undefined;
    const current = controlled ? value : own;
    const change = React.useCallback(
        (next: string | null, details: ChangeDetails) => {
            if (!controlled) setOwn(next);
            onValueChange?.(next, details);
        },
        [controlled, onValueChange],
    );
    const close = React.useCallback(
        (event: React.MouseEvent) =>
            change(null, { reason: "item-press", event: event.nativeEvent }),
        [change],
    );
    return (
        <CloseMenuContext.Provider value={close}>
            <NavigationMenuPrimitive.Root
                data-slot="navigation-menu"
                className={cn("flex flex-col gap-2", className as string)}
                value={current}
                onValueChange={change}
                {...props}
            />
        </CloseMenuContext.Provider>
    );
}

function NavigationMenuList({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.List, "div">) {
    return (
        <NavigationMenuPrimitive.List
            data-slot="navigation-menu-list"
            className={cn(
                "flex flex-row items-center gap-1",
                className as string,
            )}
            {...props}
        />
    );
}

function NavigationMenuItem({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Item, "div">) {
    return (
        <NavigationMenuPrimitive.Item
            data-slot="navigation-menu-item"
            className={cn("relative", className as string)}
            {...props}
        />
    );
}

function NavigationMenuTrigger({
    className,
    children,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Trigger, "button">) {
    // The trigger: no typography of its own (the consumer's text is the
    // label). `highlighted` covers :focus. The open state is
    // `data-popup-open:bg-palette-soft` (a role). Focus ring is
    // `palette-ring`. The chevron sits on the inline end (`ms-auto`) and
    // rotates on open.
    return (
        <NavigationMenuPrimitive.Trigger
            data-slot="navigation-menu-trigger"
            className={cn(
                "relative cursor-pointer inline-flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-palette-accent/85 outline-none select-none",
                foundation.hover(),
                foundation.focus(),
                "data-popup-open:bg-palette-soft data-popup-open:text-palette-contrast",
                className as string,
            )}
            {...props}
        >
            {children}
            <ChevronDownIcon
                className="size-icon text-palette-accent/85 transition-transform duration-200 data-popup-open:rotate-180"
                data-slot="navigation-menu-icon"
            />
        </NavigationMenuPrimitive.Trigger>
    );
}

function NavigationMenuContent({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Content, "div">) {
    // Content is moved into the viewport by the primitive. The outgoing
    // content stays mounted (absolutely positioned over the incoming one)
    // until its exit transition finishes, so an exit effect on switch would
    // overlay the new content. Switching items (`data-activation-direction`
    // is only set while the menu stays open) hides the outgoing content at
    // once; only the incoming content transitions in, from the side of the
    // trigger that activated it. Closing the menu (no direction) fades the
    // content with the popup.
    //
    // `data-starting-style` / `data-ending-style` are TRANSITION markers (the
    // attribute lives one frame on entry), so they drive a transition, never
    // a keyframe class. `activation-direction` is physical in the primitive
    // (measured left/right), so the translate is physical too.
    return (
        <NavigationMenuPrimitive.Content
            data-slot="navigation-menu-content"
            className={cn(
                "flex flex-col gap-2 p-2 outline-none",
                "transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none",
                "data-starting-style:opacity-0 data-ending-style:opacity-0",
                "data-starting-style:data-[activation-direction=left]:-translate-x-8",
                "data-starting-style:data-[activation-direction=right]:translate-x-8",
                "data-ending-style:not-data-[activation-direction=none]:data-activation-direction:hidden",
                className as string,
            )}
            {...props}
        />
    );
}

function NavigationMenuLink({
    className,
    closeOnClick = false,
    onClick,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Link, "a"> & {
    /** Close the menu when the link is pressed (Base UI's prop). */
    closeOnClick?: boolean;
}) {
    const close = React.useContext(CloseMenuContext);
    // Renders Text.Link through render — the consumer stitches a router link
    // the same way as every other link in the project. The active state is a
    // role (data-[active]:text-palette-contrast), not a colour.
    return (
        <NavigationMenuPrimitive.Link
            data-slot="navigation-menu-link"
            render={<Text.Link />}
            className={cn(
                "text-palette-accent/85 data-active:text-palette-contrast",
                className as string,
            )}
            onClick={(event: React.MouseEvent<HTMLAnchorElement>) => {
                onClick?.(event);
                if (closeOnClick && !event.defaultPrevented) close?.(event);
            }}
            {...props}
        />
    );
}

// Fragiola Primitives' Portal renders no element of its own (Base UI's is a
// div): the div here carries the portal's slot and its props, so
// everything keyed on `navigation-menu-portal` (the embeds' overlay promotion, readers'
// selectors) finds it on every base.
function NavigationMenuPortal({
    children,
    container,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Portal, "div">) {
    return (
        <NavigationMenuPrimitive.Portal container={container}>
            <div data-slot="navigation-menu-portal" {...props}>
                {children}
            </div>
        </NavigationMenuPrimitive.Portal>
    );
}

function NavigationMenuPositioner({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Positioner, "div">) {
    return (
        <NavigationMenuPrimitive.Positioner
            {...POSITIONER_DEFAULTS}
            data-slot="navigation-menu-positioner"
            className={cn("z-50 outline-none", className as string)}
            {...props}
        />
    );
}

function NavigationMenuPopup({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Popup, "div">) {
    // The popup is `popup.content` — the same floating box dropdown-menu and
    // popover use. The viewport's size transition uses the primitive's
    // --popup-width / --popup-height CSS variables; no new popup member.
    return (
        <NavigationMenuPrimitive.Popup
            data-slot="navigation-menu-popup"
            className={cn(
                popup.content(),
                "overflow-hidden",
                className as string,
            )}
            {...props}
        />
    );
}

function NavigationMenuViewport({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Viewport, "div">) {
    // The viewport morphs between items of different sizes. The transition
    // uses the primitive's --popup-width / --popup-height CSS variables
    // (set on the popup). `transition-[width,height]` animates the morph;
    // the primitive handles the variable updates. No `!important`.
    return (
        <NavigationMenuPrimitive.Viewport
            data-slot="navigation-menu-viewport"
            className={cn(
                "flex w-full origin-(--transform-origin) transition-[width,height] duration-200",
                className as string,
            )}
            {...props}
        />
    );
}

function NavigationMenuArrow({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Arrow, "div">) {
    return (
        <NavigationMenuPrimitive.Arrow
            data-slot="navigation-menu-arrow"
            className={cn(
                "z-50 size-2 rotate-45 border border-palette-line bg-palette-base",
                "data-[side=bottom]:top-0 data-[side=bottom]:-translate-y-1/2",
                "data-[side=top]:bottom-0 data-[side=top]:translate-y-1/2",
                "data-[side=left]:right-0 data-[side=left]:translate-x-1/2",
                "data-[side=right]:left-0 data-[side=right]:-translate-x-1/2",
                className as string,
            )}
            {...props}
        />
    );
}

function NavigationMenuBackdrop({
    className,
    ...props
}: PrimitiveProps<typeof NavigationMenuPrimitive.Backdrop, "div">) {
    return (
        <NavigationMenuPrimitive.Backdrop
            data-slot="navigation-menu-backdrop"
            className={cn(
                "fixed inset-0 z-40 bg-scrim",
                "data-open:animate-in data-open:fade-in-0",
                "data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards duration-150",
                className as string,
            )}
            {...props}
        />
    );
}

export const NavigationMenu = {
    Root: NavigationMenuRoot,
    List: NavigationMenuList,
    Item: NavigationMenuItem,
    Trigger: NavigationMenuTrigger,
    Content: NavigationMenuContent,
    Link: NavigationMenuLink,
    Portal: NavigationMenuPortal,
    Positioner: NavigationMenuPositioner,
    Popup: NavigationMenuPopup,
    Viewport: NavigationMenuViewport,
    Arrow: NavigationMenuArrow,
    Backdrop: NavigationMenuBackdrop,
};
