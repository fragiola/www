"use client";

import { Monitor, Smartphone, Tablet } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { cn } from "@/lib/cn";

// A block's preview width (the Blocks page, v1.9): Desktop (the whole row), Tablet (768 px) and
// Mobile (375 px), as aria-pressed buttons in a fieldset (the gallery's toolbar pattern), and a
// handle on the preview's inline-end edge that resizes it freely: dragged with a pointer, or
// moved with the arrow keys (Shift for bigger steps), Home and End. The handle is a focusable
// vertical separator whose value is the width in px. Both are shown from `lg` only: below it the
// preview is always the row's width.

/** The narrowest a preview can be dragged to, in px. */
export const MIN_PREVIEW_WIDTH = 320;
const STEP = 16;
const BIG_STEP = 64;

/** The widths of the toggle; `null` is the whole row. */
export const VIEWPORTS = [
    { name: "desktop", title: "Desktop", width: null, Icon: Monitor },
    { name: "tablet", title: "Tablet", width: 768, Icon: Tablet },
    { name: "mobile", title: "Mobile", width: 375, Icon: Smartphone },
] as const;

export function ViewportToggle({
    width,
    onChange,
    buttonClassName,
}: {
    /** the preview's width in px, null for the whole row */
    width: number | null;
    onChange: (width: number | null) => void;
    buttonClassName: string;
}) {
    return (
        <fieldset
            data-testid="viewport-toggle"
            className="hidden items-center gap-1 lg:flex"
        >
            <legend className="sr-only">Preview width</legend>
            {VIEWPORTS.map(({ name, title, width: value, Icon }) => (
                <button
                    key={name}
                    type="button"
                    aria-pressed={width === value}
                    data-viewport={name}
                    title={value ? `${title} (${value}px)` : `${title} (100%)`}
                    className={buttonClassName}
                    onClick={() => onChange(value)}
                >
                    <Icon aria-hidden className="size-4" />
                    <span className="sr-only">{title}</span>
                </button>
            ))}
        </fieldset>
    );
}

/** The drag handle on the preview's edge: resizes it between MIN_PREVIEW_WIDTH and `max`. */
export function ResizeHandle({
    width,
    max,
    onResize,
    label,
    controls,
}: {
    /** the preview's current width in px */
    width: number;
    /** the row's width: the widest it can be (then it is the whole row again) */
    max: number;
    onResize: (width: number | null) => void;
    label: string;
    /** the id of the preview it resizes */
    controls: string;
}) {
    const drag = useRef<{ x: number; width: number } | null>(null);
    const set = (next: number) => {
        const clamped = Math.round(
            Math.min(Math.max(next, MIN_PREVIEW_WIDTH), max),
        );
        onResize(clamped >= max ? null : clamped);
    };

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        // captured: the moves keep coming here even over the example's iframe
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, width };
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!drag.current) return;
        set(drag.current.width + event.clientX - drag.current.x);
    };
    const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
        drag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = event.shiftKey ? BIG_STEP : STEP;
        const moves: Record<string, number> = {
            ArrowLeft: width - step,
            ArrowRight: width + step,
            Home: MIN_PREVIEW_WIDTH,
            End: max,
        };
        const to = moves[event.key];
        if (to === undefined) return;
        event.preventDefault();
        set(to);
    };

    return (
        // biome-ignore lint/a11y/useSemanticElements: a focusable, valued splitter (APG window splitter) is a separator role, which <hr> cannot be
        <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={label}
            aria-controls={controls}
            aria-valuenow={Math.round(width)}
            aria-valuemin={MIN_PREVIEW_WIDTH}
            aria-valuemax={Math.round(max)}
            data-testid="resize-handle"
            className={cn(
                "group hidden w-4 shrink-0 cursor-ew-resize touch-none items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-palette-ring lg:flex",
            )}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
        >
            <span
                aria-hidden
                className="h-8 w-1.5 rounded-full bg-palette-line transition-all group-hover:h-10 group-focus-visible:h-10"
            />
        </div>
    );
}
