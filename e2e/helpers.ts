import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
    expect,
    type FrameLocator,
    type Locator,
    type Page,
} from "@playwright/test";
import type {
    ExamplesConfig,
    Manifest,
    ProjectInfo,
} from "../lib/contract/types";

// What the specs are written against: the fixtures (fixtures/), read the way the site reads them.

const FIXTURES = join(import.meta.dirname, "..", "fixtures");
const readJson = <T>(file: string): T =>
    JSON.parse(readFileSync(join(FIXTURES, file), "utf-8")) as T;

export function fixture(slug: string) {
    const project = readJson<ProjectInfo>(`${slug}/project.json`);
    const examples = readJson<ExamplesConfig>(`${slug}/examples.json`);
    const manifests = Object.fromEntries(
        project.frameworks.map((framework) => [
            framework,
            readJson<Manifest>(`${slug}/embed/${framework}/manifest.json`),
        ]),
    );
    const levels = examples.levels.map((level) => level.id);
    /** the default framework's examples, in gallery order */
    const ordered = [
        ...(manifests[project.defaultFramework]?.examples ?? []),
    ].sort(
        (a, b) =>
            levels.indexOf(a.level) - levels.indexOf(b.level) ||
            a.order - b.order,
    );
    return { project, examples, manifests, ordered };
}

export const DOCKABLE = fixture("dockable");
export const UI = fixture("ui");
export const DATA_GRID = fixture("data-grid");
export const GRID_LAYOUT = fixture("grid-layout");
export const DND = fixture("dnd");
export const TREE = fixture("tree");
export const SPLITTER = fixture("splitter");
export const FLOW = fixture("flow");
export const PRIMITIVES = fixture("primitives");
export const CALENDAR = fixture("calendar");
export const GANTT = fixture("gantt");
export const QUERY_BUILDER = fixture("query-builder");
export const PIVOT_TABLE = fixture("pivot-table");
export const COMMAND_BUS = fixture("command-bus");
export const CHARTS = fixture("charts");
/** Every project, in projects.json order. */
export const PROJECTS = [
    UI,
    DOCKABLE,
    DATA_GRID,
    GRID_LAYOUT,
    DND,
    TREE,
    SPLITTER,
    FLOW,
    PRIMITIVES,
    CALENDAR,
    GANTT,
    QUERY_BUILDER,
    PIVOT_TABLE,
    COMMAND_BUS,
    CHARTS,
];

/** Records the `fragiola:example:*` messages every window of the page receives. */
export async function recordMessages(page: Page) {
    await page.addInitScript(() => {
        const log: unknown[] = [];
        (window as unknown as { messages: unknown[] }).messages = log;
        window.addEventListener("message", (event) => {
            const data = event.data as { type?: unknown } | null;
            if (
                typeof data?.type === "string" &&
                data.type.startsWith("fragiola:example:")
            ) {
                log.push(data);
            }
        });
    });
}

export const messages = (page: Page) =>
    page.evaluate(
        () => (window as unknown as { messages: unknown[] }).messages,
    );

/** The embed of the first example frame inside `scope` (the gallery's stage by default). */
export function embed(scope: Page | Locator): FrameLocator {
    return scope
        .locator('[data-testid="example-frame"] iframe')
        .first()
        .contentFrame();
}

/** Opens an example in the gallery and waits for its embed to be ready. */
export async function openExample(
    page: Page,
    slug: string,
    id: string,
    options: { theme?: string; code?: boolean; framework?: string } = {},
) {
    const params = new URLSearchParams();
    if (options.theme) params.set("theme", options.theme);
    if (options.code) params.set("code", "1");
    if (options.framework) params.set("framework", options.framework);
    const query = params.toString();
    await page.goto(`${slug}/examples/${id}/${query ? `?${query}` : ""}`);
    const stage = page.getByTestId("stage");
    if (options.theme) {
        await expect(stage).toHaveAttribute(
            "data-example-theme",
            options.theme,
        );
    }
    await expectReady(stage);
    return stage;
}

/** Waits for the first example frame inside `scope` to be ready and visible. */
export async function expectReady(scope: Locator) {
    const frame = scope.getByTestId("example-frame").first();
    await expect(frame).toHaveAttribute("data-ready", "");
    await expect(frame.locator("iframe")).toHaveCSS("opacity", "1");
    return frame;
}

/** Collects console errors and uncaught exceptions for the page's lifetime. */
export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(String(error)));
    return errors;
}

/** Marks a window: a reload loses the mark. */
export async function mark(page: Page) {
    await page.evaluate(() => {
        (window as unknown as { marker: boolean }).marker = true;
    });
}

export const marked = (page: Page) =>
    page.evaluate(() => (window as unknown as { marker?: boolean }).marker);

/** Marks the first example frame's window. */
export async function markFrame(scope: Locator) {
    await scope
        .locator('[data-testid="example-frame"] iframe')
        .first()
        .evaluate((iframe) => {
            const target = (iframe as HTMLIFrameElement).contentWindow as
                | (Window & { marker?: boolean })
                | null;
            if (target) target.marker = true;
        });
}

export const frameMarked = (scope: Locator) =>
    scope
        .locator('[data-testid="example-frame"] iframe')
        .first()
        .evaluate(
            (iframe) =>
                (
                    (iframe as HTMLIFrameElement).contentWindow as
                        | (Window & { marker?: boolean })
                        | null
                )?.marker,
        );

/** Switches the site's own theme (Fumadocs' toggle, next-themes). */
export async function setSiteTheme(page: Page, theme: "light" | "dark") {
    await page.addInitScript((value) => {
        // the page only: an embed loading later (Reset) would set it back, and next-themes
        // follows another document's write
        if (window !== window.top) return;
        try {
            localStorage.setItem("@fragiola:theme", value);
        } catch {}
    }, theme);
}

/**
 * A popup's keyframe exit, frame by frame (fragiola/ui's examples/react/scripts/check-embeds.ts):
 * `open` opens it, Escape closes it, and its opacity is sampled every animation frame until it
 * unmounts. Once it starts falling it must never rise again: a rise is the popup shown again for
 * a frame (tw-animate-css's `animate-out` fills `none`, so without `data-closed:fill-mode-forwards`
 * an element still mounted after its exit is back at opacity 1), the exit slowed down so that
 * no frame budget can skip it. Then it is reopened during its
 * exit and must end open and fully shown (the forwards fill is gated on `data-closed`).
 */
export async function expectCleanExit(
    page: Page,
    popup: string,
    open: () => Promise<unknown>,
) {
    const openPopup = async () => {
        await open();
        await page.locator(popup).first().waitFor({ state: "visible" });
        // let the entrance end
        await page.waitForTimeout(400);
    };

    await openPopup();
    // the exit played at a quarter speed (Chromium's animation timeline, through CDP): a busy page
    // (the landing's WebGL scene, parallel workers) can starve the frames, and a 150ms fade then
    // ends between two samples. The base still unmounts when the animation ends, so a late
    // unmount shows the same way.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.25 });
    // sample from before the Escape, so the exit's first frame is seen
    await page.evaluate((selector) => {
        const el = document.querySelector<HTMLElement>(selector);
        (window as unknown as { exit?: Promise<unknown> }).exit = (async () => {
            if (!el) return null;
            const opacities: number[] = [];
            const start = performance.now();
            while (el.isConnected && performance.now() - start < 4000) {
                await new Promise(requestAnimationFrame);
                if (el.isConnected)
                    opacities.push(Number(getComputedStyle(el).opacity));
            }
            return { opacities, gone: !el.isConnected };
        })();
    }, popup);
    await page.keyboard.press("Escape");
    const exit = (await page.evaluate(
        () => (window as unknown as { exit: Promise<unknown> }).exit,
    )) as { opacities: number[]; gone: boolean } | null;
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await cdp.detach();
    expect(exit, `no ${popup}`).not.toBeNull();
    if (!exit) return;
    const frames = exit.opacities.map((o) => o.toFixed(2)).join(" ");
    expect(exit.gone, `${popup} still mounted after 4s`).toBe(true);
    // once falling, never rising: monotonic, not timed, so a slow frame cannot fail it
    let lowest = Number.POSITIVE_INFINITY;
    let started = false;
    for (const [i, opacity] of exit.opacities.entries()) {
        if (opacity < 0.99) started = true;
        if (started) {
            expect(
                opacity,
                `opacity rose at frame ${i} after falling (${frames})`,
            ).toBeLessThanOrEqual(lowest + 0.01);
            lowest = Math.min(lowest, opacity);
        }
    }
    expect(started, `opacity never fell before unmounting (${frames})`).toBe(
        true,
    );

    // reopened during its exit: it animates in and ends fully shown
    await openPopup();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(40);
    await open();
    await expect
        .poll(() =>
            page.evaluate(
                (selector) =>
                    [...document.querySelectorAll<HTMLElement>(selector)].some(
                        (el) =>
                            el.hasAttribute("data-open") &&
                            Number(getComputedStyle(el).opacity) > 0.99,
                    ),
                popup,
            ),
        )
        .toBe(true);
    await page.keyboard.press("Escape");
}
