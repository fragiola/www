import { describe, expect, it } from "vitest";
import { defaultTheme, exampleTheme } from "@/components/example-theme";

// The example theme always belongs to the site's scheme (AGENTS.md rule 4): a preferred theme
// (a page's `theme=`, the gallery's `?theme=` or remembered one, a picked swatch) only within it.

const themes = [
    { name: "light", scheme: "light" as const },
    { name: "dark", scheme: "dark" as const },
    { name: "ide", scheme: "dark" as const },
    { name: "paper", scheme: "light" as const },
    { name: "terminal", scheme: "dark" as const },
];

describe("exampleTheme", () => {
    it("waits for the site's scheme", () => {
        expect(exampleTheme(themes, undefined, "ide")).toBeUndefined();
    });

    it("is the scheme's default without a preference", () => {
        expect(exampleTheme(themes, "light")).toBe("light");
        expect(exampleTheme(themes, "dark")).toBe("dark");
        expect(exampleTheme(themes, "dark", null)).toBe("dark");
    });

    it("keeps a preferred theme of the site's scheme", () => {
        expect(exampleTheme(themes, "light", "paper")).toBe("paper");
        expect(exampleTheme(themes, "dark", "terminal")).toBe("terminal");
    });

    it("sets aside a preferred theme of the other scheme", () => {
        expect(exampleTheme(themes, "light", "ide")).toBe("light");
        expect(exampleTheme(themes, "dark", "light")).toBe("dark");
        expect(exampleTheme(themes, "dark", "paper")).toBe("dark");
    });

    it("takes the first preference of the site's scheme, in order", () => {
        // the swatch picked (paper, light), then the page's theme (terminal, dark)
        expect(exampleTheme(themes, "light", "paper", "terminal")).toBe(
            "paper",
        );
        expect(exampleTheme(themes, "dark", "paper", "terminal")).toBe(
            "terminal",
        );
        expect(exampleTheme(themes, "dark", undefined, "ide")).toBe("ide");
        expect(exampleTheme(themes, "light", "ide", "terminal")).toBe("light");
    });

    it("ignores an unknown preferred theme", () => {
        expect(exampleTheme(themes, "dark", "sepia")).toBe("dark");
    });

    it("falls back like defaultTheme when a scheme has no theme", () => {
        const lightOnly = [{ name: "paper", scheme: "light" as const }];
        expect(exampleTheme(lightOnly, "dark", "paper")).toBe(
            defaultTheme(lightOnly, "dark"),
        );
    });
});
