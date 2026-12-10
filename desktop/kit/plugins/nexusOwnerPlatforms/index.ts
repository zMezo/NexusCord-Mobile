// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ChannelStore, PresenceStore, UserStore } from "@webpack/common";

const owner = "1516829061727649953";
const selector = ':is([data-list-id^="private-channels"],[class*="privateChannels_"],[class*="privateChannelsSidebar_"],[data-list-item-id^="private-channels"]) a[href^="/channels/@me/"],a[data-list-item-id^="private-channels"]';
const labels: Record<string, string> = { desktop: "PC", mobile: "Mobile", web: "Web" };
const badges = new Map<Element, HTMLElement>();
let observer: MutationObserver | undefined;
let frame = 0;

function refresh() {
    frame = 0;
    const keep = new Set<Element>();
    if (UserStore.getCurrentUser()?.id === owner) {
        const store = PresenceStore as any;
        const all = store.getState?.()?.clientStatuses;
        for (const link of document.querySelectorAll(selector)) {
            const id = link.getAttribute("href")?.match(/^\/channels\/@me\/(\d{15,22})(?:[/?#]|$)/)?.[1];
            if (!id) continue;
            const dm = ChannelStore.getChannel(id) as any;
            if (dm?.type !== 1) continue;
            const recipient = dm.getRecipientId?.() ?? dm.recipients?.[0];
            const uid = recipient?.id ?? recipient;
            if (!uid || !["online", "idle", "dnd"].includes(store.getStatus?.(uid))) continue;
            const platforms = all?.[uid] ?? store.getClientStatuses?.(uid);
            if (!platforms) continue;
            const label = Object.keys(labels).filter(key => ["online", "idle", "dnd"].includes(platforms[key])).map(key => labels[key]).join(" · ");
            if (!label) continue;
            const target = link.querySelector('[class^="name_"],[class*=" name_"]') ?? link;
            const badge = badges.get(link) ?? document.createElement("span");
            badge.style.cssText = "margin-inline-start:5px;font-size:10px;font-weight:600;color:var(--text-muted);pointer-events:none";
            if (badge.textContent !== label) badge.textContent = label;
            if (badge.parentElement !== target) target.appendChild(badge);
            badges.set(link, badge);
            keep.add(link);
        }
    }
    for (const [link, badge] of badges) if (!keep.has(link)) {
        badge.remove();
        badges.delete(link);
    }
}

function schedule() {
    if (!frame) frame = requestAnimationFrame(refresh);
}

const stores = [UserStore, ChannelStore, PresenceStore];
export default definePlugin({
    name: "NexusOwnerPlatforms",
    description: "Show reported platforms beside one-to-one DMs for the configured account.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    enabledByDefault: true,
    tags: ["Friends"],
    requiresRestart: true,
    start() {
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
        for (const badge of badges.values()) badge.remove();
        badges.clear();
    }
});
