// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ChannelStore, RelationshipStore } from "@webpack/common";

let sheet: HTMLStyleElement | undefined;
let frame: number | undefined;
const valid = (id: unknown): id is string => typeof id === "string" && /^\d{15,22}$/.test(id);
function redraw() {
    if (!sheet) return;
    const ignored = RelationshipStore?.getIgnoredIDs?.() ?? [];
    const channels = ignored.map(userId => ChannelStore?.getDMFromUserId?.(userId))
        .filter(valid).filter(id => ChannelStore?.getChannel(id)?.type === 1);
    const css = [...new Set(channels)].map(id =>
        '[data-list-item-id="private-channels___' + id + '"], [data-list-id="private-channels"] li:has(a[href="/channels/@me/' + id + '"]), [data-list-id="private-channels"] a[href="/channels/@me/' + id + '"] {display:none!important;}'
    ).join("\n");
    if (sheet.textContent !== css) sheet.textContent = css;
}

function scheduleRedraw() {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
        frame = undefined;
        redraw();
    });
}
export default definePlugin({
    name: "NexusBetterIgnore",
    description: "Hide ignored users' one-to-one conversations in the DM list; unignore to show them again.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Friends", "Privacy"],
    enabledByDefault: false,
    requiresRestart: true,
    start() {
        sheet = document.createElement("style");
        sheet.dataset.nexus = "better-ignore";
        document.head.append(sheet);
        RelationshipStore?.addChangeListener(scheduleRedraw);
        ChannelStore?.addChangeListener(scheduleRedraw);
        redraw();
    },
    stop() {
        RelationshipStore?.removeChangeListener(scheduleRedraw);
        ChannelStore?.removeChangeListener(scheduleRedraw);
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
        sheet?.remove();
        sheet = undefined;
    }
});
