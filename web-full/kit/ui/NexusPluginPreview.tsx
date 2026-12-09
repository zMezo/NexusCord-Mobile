// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from "@webpack/common";

const examples: Record<string, readonly [string, string]> = {
    "NexusBetterIgnore": [
        "DM list · Alex, Jamie, Taylor",
        "DM list · Alex, Taylor"
    ],
    "NexusChecklist": [
        "- [x] Draft\n- [ ] Review",
        "1 of 2 tasks complete · 50%"
    ],
    "NexusColorCheck": [
        "#000000 on #FFFFFF",
        "21:1 contrast · WCAG AAA"
    ],
    "NexusDeleteForMe": [
        "Jamie: I’ll send the notes here.",
        "Message hidden on this device."
    ],
    "NexusDraftLens": [
        "Meet at six by the library.",
        "27 characters · 6 words · 27 UTF-8 bytes"
    ],
    "NexusDuration": [
        "1h  30m  15s",
        "Total · 1h 30m 15s"
    ],
    "NexusFocusSprint": [
        "Focus session ready · 25:00",
        "Focus session running · 24:59"
    ],
    "NexusFramePulse": [
        "Sample renderer frames",
        "60 FPS · 16.7 ms per frame"
    ],
    "NexusJsonCheck": [
        "{ \"ready\": true }",
        "Valid JSON · object · 1 key"
    ],
    "NexusLineFilter": [
        "cat arrives\ndog waits\ncat leaves",
        "2 lines contain “cat”"
    ],
    "NexusLinkScrub": [
        "https://example.com/?utm_source=chat",
        "https://example.com/ · Removed utm_source"
    ],
    "NexusListLens": [
        "apples\npears\napples",
        "3 lines · 2 unique\napples\npears"
    ],
    "NexusMarkdownMap": [
        "# Notes\n[Read more](https://example.com)",
        "1 heading · 1 link · 0 code fences"
    ],
    "NexusNumberStats": [
        "2, 4, 6, 8",
        "Count 4 · mean 5 · min 2 · max 8"
    ],
    "NexusReadingLane": [
        "Long messages use the full chat width.",
        "Long messages use a narrower reading column."
    ],
    "NexusRenderGovernor": [
        "Standard interface motion",
        "Reduced interface motion"
    ],
    "NexusSessionShelf": [
        "Current channel · #project-notes",
        "Saved shortcut · #project-notes"
    ],
    "NexusSharedBadges": [
        "Select badge.png",
        "Preview · badge.png"
    ],
    "NexusSnowflakeClock": [
        "Discord ID · 175928847299117063",
        "Created · 30 April 2016"
    ],
    "NexusTextBudget": [
        "Hello! · 2,000-character limit",
        "6 used · 1,994 remaining"
    ],
    "NexusTextDelta": [
        "Meet at seven. → Meet at eight.",
        "Removed “seven” · added “eight”"
    ],
    "NexusTextHygiene": [
        "Hello[zero-width space]world",
        "1 invisible character · U+200B"
    ],
    "NexusTextShape": [
        "First line\nSecond line",
        "2 lines · longest line 11 characters"
    ],
    "NexusTimeGrid": [
        "12:00 UTC",
        "London · 12:00 in winter\nTokyo · 21:00"
    ],
    "NexusTimestampLab": [
        "2025-01-01T00:00:00Z",
        "<t:1735689600:f>"
    ],
    "NexusWhitespace": [
        "Notes[space][space]\n\nDone",
        "1 line with trailing spaces · 1 blank line"
    ],
    "NexusWordFrequency": [
        "cat dog cat bird dog cat",
        "cat ×3 · dog ×2 · bird ×1"
    ]
};

export function hasNexusPreview(name: string) {
    return Object.hasOwn(examples, name);
}

export function NexusPluginPreview({ name }: { name: string; }) {
    const [showResult, setShowResult] = useState(false);
    const example = examples[name];
    if (!hasNexusPreview(name)) return null;

    return (
        <figure style={{ margin: "0 0 16px", padding: 16, borderRadius: 10, background: "var(--background-secondary)" }}>
            <figcaption style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}>
                <span aria-label="NexusCord" style={{ color: "#9ee2d7" }}>NC</span>
                {name} preview
            </figcaption>
            <pre style={{ margin: "12px 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} aria-live="polite">
                {example[showResult ? 1 : 0]}
            </pre>
            <button type="button" onClick={() => setShowResult(!showResult)}>
                {showResult ? "Show example input" : "Show example result"}
            </button>
        </figure>
    );
}
