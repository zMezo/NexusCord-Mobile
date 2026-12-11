// SPDX-License-Identifier: GPL-3.0-or-later
import type { NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin from "@utils/types";
import { ChannelStore, Menu, React, RelationshipStore, UserStore } from "@webpack/common";

const scope = ':is([data-list-id^="private-channels"],[class*="privateChannels_"],[class*="privateChannelsSidebar_"],nav[aria-label="Private channels"])';
const item = '[data-list-item-id^="private-channels"]';
const selector = scope + ' a[href^="/channels/@me/"],' + item;
const marker = "data-nexus-ignored";
const valid = (id: unknown): id is string => typeof id === "string" && /^\d{15,22}$/.test(id);
const hidden = new Set<Element>();
let observer: MutationObserver | undefined;
let style: HTMLStyleElement | undefined;
let frame = 0;
let account = "";
let manual = new Set<string>();
let known = new Map<string, string>();
let last = "";

function save() {
    if (!account) return;
    const data = JSON.stringify({ manual: [...manual], known: [...known] });
    if (data === last) return;
    try {
        localStorage.setItem("NexusBetterIgnore.v3." + account, data);
        last = data;
    } catch (error) {
        console.warn("[NexusBetterIgnore] Changes are temporary", error);
    }
}

function sync() {
    const current = UserStore.getCurrentUser()?.id ?? "";
    if (current === account) return;
    account = current;
    manual = new Set();
    known = new Map();
    last = "";
    if (!account) return;
    try {
        const raw = localStorage.getItem("NexusBetterIgnore.v3." + account);
        if (!raw) return;
        const data = JSON.parse(raw);
        for (const uid of data.manual) if (valid(uid)) manual.add(uid);
        for (const [id, uid] of data.known) if (valid(id) && valid(uid)) known.set(id, uid);
        last = raw;
    } catch (error) {
        console.warn("[NexusBetterIgnore] Could not read saved DMs", error);
    }
}

function ignoredIds() {
    const ids = new Set<string>();
    let complete = false;
    const store = RelationshipStore as any;
    for (const method of ["getIgnoredIDs", "getIgnoredIds", "getIgnoredUsers", "getIgnoredRelationships"]) {
        try {
            const value = store[method]?.();
            if (!value) continue;
            complete = true;
            const entries = value instanceof Map ? value.keys() : value[Symbol.iterator] ? value : Object.keys(value);
            for (const entry of entries) {
                const uid = entry?.user?.id ?? entry?.id ?? entry;
                if (valid(uid)) ids.add(uid);
            }
        } catch { /* Some forks only expose per-user checks. */ }
    }
    return { ids, complete };
}

function ignored(uid: string, ids: Set<string>) {
    if (ids.has(uid)) return true;
    const store = RelationshipStore as any;
    for (const method of ["isIgnored", "isUserIgnored", "isIgnoredUser"]) {
        try {
            const result = store[method]?.(uid);
            if (typeof result === "boolean") return result;
        } catch { /* Try another accessor. */ }
    }
    return undefined;
}

// Snapshot before Discord removes the channel from its store on close.
function beforeClose(event: Event) {
    if (!(event.target instanceof Element) || !event.target.closest(scope + "," + item)) return;
    cancelAnimationFrame(frame);
    refresh();
}

function refresh() {
    frame = 0;
    sync();
    const next = new Set<Element>();
    if (account) {
        const { ids, complete } = ignoredIds();
        for (const uid of ids) {
            try {
                const dm = ChannelStore.getDMFromUserId?.(uid);
                if (valid(dm)) known.set(dm, uid);
            } catch { /* Channel may be closed. */ }
        }
        for (const el of document.querySelectorAll(selector)) {
            const id = el.getAttribute("href")?.match(/^\/channels\/@me\/(\d{15,22})(?:[/?#]|$)/)?.[1]
                ?? el.getAttribute("data-list-item-id")?.match(/___(?:channel-)?(\d{15,22})$/)?.[1];
            if (!id) continue;
            let uid = known.get(id);
            try {
                const dm = ChannelStore.getChannel(id) as any;
                if (dm && dm.type !== 1) continue;
                const recipient = dm?.getRecipientId?.() ?? dm?.recipients?.[0] ?? dm?.rawRecipients?.[0];
                uid = recipient?.id ?? recipient ?? uid;
            } catch { /* Keep the cached recipient after X closes a DM. */ }
            if (!valid(uid)) continue;
            const row = el.closest('li,[class^="channel_"],[class*=" channel_"]') ?? el.closest('[role="listitem"]') ?? el;
            if (row.querySelector('[data-list-id^="private-channels"]')) continue;
            const state = ignored(uid, ids);
            const icon = row.querySelector('[aria-label="Ignored"],[aria-label="User Ignored"],[class*="ignoredIcon_"]');
            if (state || icon || manual.has(uid) || (state === undefined && !complete && known.get(id) === uid)) {
                known.set(id, uid);
                next.add(row);
            } else known.delete(id);
        }
        save();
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

const userMenu: NavContextMenuPatchCallback = (children, props) => {
    sync();
    const uid = props?.user?.id;
    const owner = account;
    if (!owner || !valid(uid) || uid === owner || props?.channel?.type === 3) return;
    const remove = manual.has(uid);
    children.push(React.createElement(Menu.MenuItem, {
        id: "nexus-hide-dm",
        label: remove ? "Undo manual DM hide" : "Hide DM for me",
        action() {
            sync();
            if (owner !== account) return;
            if (remove) {
                manual.delete(uid);
                for (const [id, user] of known) if (user === uid) known.delete(id);
            } else manual.add(uid);
            save();
            schedule();
        }
    }));
};

const stores = [UserStore, ChannelStore, RelationshipStore];
export default definePlugin({
    name: "NexusBetterIgnore",
    description: "Hide ignored direct messages and manually hidden chats from the DM sidebar.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Friends", "Privacy"],
    enabledByDefault: true,
    requiresRestart: true,
    contextMenus: { "user-context": userMenu },
    start() {
        style = document.createElement("style");
        style.textContent = "[" + marker + "] { display: none !important; }";
        document.head.appendChild(style);
        document.addEventListener("pointerdown", beforeClose, true);
        observer = new MutationObserver(schedule);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "data-list-item-id", "aria-label", "class"] });
        for (const store of stores) store.addChangeListener(schedule);
        refresh();
    },
    stop() {
        document.removeEventListener("pointerdown", beforeClose, true);
        observer?.disconnect();
        for (const store of stores) store.removeChangeListener(schedule);
        cancelAnimationFrame(frame);
        frame = 0;
        for (const el of hidden) el.removeAttribute(marker);
        hidden.clear();
        style?.remove();
        account = "";
        known.clear();
        manual.clear();
    }
});
