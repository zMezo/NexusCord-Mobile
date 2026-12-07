// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
let style: HTMLStyleElement | undefined;
export default definePlugin({
    name: "NexusReadingLane",
    description: "Optional chat text width and line-spacing aid for long messages, without changing message data.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Accessibility", "Appearance"],
    enabledByDefault: false,
    requiresRestart: false,
    start() {
        style = document.createElement("style");
        style.dataset.nexus = "reading-lane";
        style.textContent = `[id^="message-content-"] { max-inline-size: 85ch; line-height: 1.55; overflow-wrap: anywhere; } [id^="message-content-"] pre { max-inline-size: 100%; }`;
        document.head.append(style);
    },
    stop() { style?.remove(); style = undefined; }
});
