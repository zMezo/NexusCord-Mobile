// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ChannelStore, RelationshipStore, UserStore } from "@webpack/common";

const scope = ':is([data-list-id^="private-channels"],[class*="privateChannels_"],nav[aria-label="Private channels"],[class*="privateChannelsSidebar_"])';
const selector = scope + ' a[href^="/channels/@me/"],[data-list-item-id^="private-channels"]';
const marker = "data-nexus-ignored";
let observer: MutationObserver | undefined;
let style: HTMLStyleElement | undefined;
let frame = 0;
const hidden = new Set<Element>();

function refresh() {
    frame = 0;
    const next = new Set<Element>();
    const relationships = RelationshipStore as any;
    const ignored = new Set<string>();
    const dmIds = new Set<string>();
    if (UserStore.getCurrentUser()?.id) {
        try {
            const ids = relationships.getIgnoredIDs?.() ?? relationships.getIgnoredIds?.() ?? [];
            for (const id of ids) {
                ignored.add(id);
                const dm = ChannelStore.getDMFromUserId?.(id);
                if (dm) dmIds.add(dm);
            }
        } catch { /* Use the recipient check below on other builds. */ }
        for (const el of document.querySelectorAll(selector)) {
            const id = el.getAttribute("href")?.match(/^\/channels\/@me\/(\d{15,22})(?:[/?#]|$)/)?.[1]
                ?? el.getAttribute("data-list-item-id")?.match(/___(\d{15,22})$/)?.[1];
            if (!id) continue;
            try {
                const channel = ChannelStore.getChannel(id) as any;
                if (channel?.type !== 1) continue;
                const recipient = channel.getRecipientId?.() ?? channel.recipients?.[0];
                const uid = recipient?.id ?? recipient;
                if (!dmIds.has(id) && !(uid && (ignored.has(uid) || relationships.isIgnored?.(uid)))) continue;
                const row = el.closest('li,[role="listitem"],[class^="channel_"]') ?? el;
                if (!row.querySelector('[data-list-id^="private-channels"]')) next.add(row);
            } catch { /* Skip a stale channel during account changes. */ }
        }
    }
    for (const el of hidden) if (!next.has(el)) el.removeAttribute(marker);
    hidden.clear();
    for (const el of next) {
        el.setAttribute(marker, "");
        hidden.add(el);
    }
}

function schedule() {
    if (!frame) frame = requestAnimationFrame(refresh);
}

const stores = [UserStore, ChannelStore, RelationshipStore];
export default definePlugin({
    name: "NexusBetterIgnore",
    description: "Hide ignored one-to-one conversations from the DM sidebar.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Friends", "Privacy"],
    enabledByDefault: false,
    requiresRestart: true,
    start() {
        style = document.createElement("style");
        style.textContent = "[" + marker + "] { display: none !important; }";
        document.head.append(style);
        observer = new MutationObserver(schedule);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "data-list-item-id"] });
        for (const store of stores) store.addChangeListener(schedule);
        refresh();
    },
    stop() {
        observer?.disconnect();
        for (const store of stores) store.removeChangeListener(schedule);
        cancelAnimationFrame(frame);
        frame = 0;
        for (const el of hidden) el.removeAttribute(marker);
        hidden.clear();
        style?.remove();
    }
});
