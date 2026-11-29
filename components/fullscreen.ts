"use client";

import { useEffect, useState } from "react";

// Fullscreen for an example's stage (the gallery's, a block's): the whole page goes fullscreen and
// the caller lays its stage over it (`fixed inset-0`), rather than making the stage the fullscreen
// element: what an example portals into its own <body> stays inside the frame either way, and the
// page's own overlays keep painting. Escape (or leaving fullscreen) restores the page.

export function useFullscreen(): [fullscreen: boolean, toggle: () => void] {
    const [fullscreen, setFullscreen] = useState(false);

    useEffect(() => {
        const onChange = () => {
            if (!document.fullscreenElement) setFullscreen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !event.defaultPrevented)
                setFullscreen(false);
        };
        document.addEventListener("fullscreenchange", onChange);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("fullscreenchange", onChange);
            document.removeEventListener("keydown", onKey);
        };
    }, []);

    const toggle = () => {
        if (fullscreen) {
            setFullscreen(false);
            if (document.fullscreenElement) void document.exitFullscreen();
        } else {
            setFullscreen(true);
            void document.documentElement.requestFullscreen?.().catch(() => {
                // not allowed (an iframe, a browser setting): the overlay still works
            });
        }
    };

    return [fullscreen, toggle];
}
