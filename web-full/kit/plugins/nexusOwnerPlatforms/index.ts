// SPDX-License-Identifier: GPL-3.0-or-later
import { findStore } from "@webpack";
import definePlugin from "@utils/types";
import { ChannelStore, PresenceStore, UserStore } from "@webpack/common";

const owner = "1516829061727649953";
const selector = ':is([data-list-id^="private-channels"],[class*="privateChannels_"],[class*="privateChannelsSidebar_"],[data-list-item-id^="private-channels"]) a[href^="/channels/@me/"],a[data-list-item-id^="private-channels"]';
const labels: Record<string, string> = { desktop: "PC", mobile: "Mobile", web: "Web" };
const badges = new Map<Element, HTMLElement>();
let observer: MutationObserver | undefined;
let frame = 0;

let settings: any;
const paths: Record<string, string> = {
    desktop: "M3 4h18v13H3zM12 17v4M8 21h8",
    mobile: "M7 2h10v20H7zM11 19h2",
    web: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20"
};

function devices(uid: string) {
    const store = PresenceStore as any;
    const pref = uid === owner ? settings?.settings?.status?.status : undefined;
    const state = pref?.value ?? pref ?? store.getStatus?.(uid);
    if (state === "invisible" && uid === owner)
        return [(window as any).DiscordNative || /Electron\//.test(navigator.userAgent) ? "desktop" : "web"];
    if (state !== "invisible") return [];
    const clients = store.getState?.()?.clientStatuses?.[uid] ?? store.getClientStatuses?.(uid);
    return Object.keys(paths).filter(key => clients?.[key] === "invisible");
}

function refresh() {
    frame = 0;
    const keep = new Set<Element>();
    function show(link: Element, target: Element, keys: string[], gray: boolean) {
        if (!keys.length) return;
        const badge = badges.get(link) ?? document.createElement("span");
        const title = (gray ? "Invisible · " : "") + keys.map(key => labels[key]).join(" · ");
        if (badge.title !== title) {
            badge.title = title;
            badge.setAttribute("aria-label", title);
            badge.style.cssText = "display:inline-flex;gap:3px;margin-inline-start:5px;vertical-align:middle;font-size:10px;color:" + (gray ? "#969ba4" : "var(--text-muted)");
            badge.replaceChildren();
            if (!gray) badge.textContent = title;
            else for (const key of keys) {
                const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                const path = document.createElementNS(svg.namespaceURI, "path");
                svg.setAttribute("viewBox", "0 0 24 24");
                svg.setAttribute("width", "15");
                svg.setAttribute("height", "15");
                path.setAttribute("d", paths[key]);
                path.setAttribute("stroke", "currentColor");
                path.setAttribute("stroke-width", "2");
                path.setAttribute("fill", "none");
                svg.append(path);
                badge.append(svg);
            }
        }
        if (badge.parentElement !== target) target.appendChild(badge);
        badges.set(link, badge);
        keep.add(link);
    }
    if (UserStore.getCurrentUser()?.id === owner) {
        const store = PresenceStore as any;
        for (const link of document.querySelectorAll(selector)) {
            const id = link.getAttribute("href")?.match(/^\/channels\/@me\/(\d{15,22})(?:[/?#]|$)/)?.[1];
            if (!id) continue;
            const dm = ChannelStore.getChannel(id) as any;
            if (dm?.type !== 1) continue;
            const recipient = dm.getRecipientId?.() ?? dm.recipients?.[0];
            const uid = recipient?.id ?? recipient;
            if (!uid) continue;
            const target = link.querySelector('[class^="name_"],[class*=" name_"]') ?? link;
            const visible = ["online", "idle", "dnd"];
            if (!visible.includes(store.getStatus?.(uid))) show(link, target, devices(uid), true);
            else {
                const clients = store.getState?.()?.clientStatuses?.[uid] ?? store.getClientStatuses?.(uid);
                show(link, target, Object.keys(labels).filter(key => visible.includes(clients?.[key])), false);
            }
        }
        for (const row of document.querySelectorAll('[data-list-item-id^="members-"],[class*="userProfileInner_"],[class*="userProfileOuter_"],[class*="accountProfileCard_"]')) {
            const target = row.querySelector('[class*="nameAndDecorators_"],[class*="nickname_"],[class*="displayName_"],[class*="username_"]');
            if (!target || keep.has(target)) continue;
            const src = row.querySelector('img[class*="avatar_"],[class*="avatar_"] img')?.getAttribute("src");
            const uid = row.getAttribute("data-list-item-id")?.match(/___(\d{15,22})$/)?.[1]
                ?? src?.match(/\/users\/(\d+)\/avatars\/|\/avatars\/(\d+)\//)?.slice(1).find(Boolean);
            if (uid) show(target, target, devices(uid), true);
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
    description: "Show DM platforms and confirmed Invisible device icons for the configured account.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    enabledByDefault: true,
    tags: ["Friends"],
    requiresRestart: true,
    start() {
        settings = findStore("UserSettingsProtoStore");
        settings?.addChangeListener?.(schedule);
        observer = new MutationObserver(schedule);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "data-list-item-id", "src"] });
        for (const store of stores) store.addChangeListener(schedule);
        refresh();
    },
    stop() {
        settings?.removeChangeListener?.(schedule);
        observer?.disconnect();
        for (const store of stores) store.removeChangeListener(schedule);
        cancelAnimationFrame(frame);
        frame = 0;
        for (const badge of badges.values()) badge.remove();
        badges.clear();
    }
});
