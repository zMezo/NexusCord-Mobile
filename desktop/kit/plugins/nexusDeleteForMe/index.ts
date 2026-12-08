// SPDX-License-Identifier: GPL-3.0-or-later
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { FluxDispatcher, Menu, MessageStore, React, SelectedChannelStore, UserStore } from "@webpack/common";

const valid = (id: unknown): id is string => typeof id === "string" && /^\d{15,22}$/.test(id);
const settings = definePluginSettings({
    hiddenIds: { type: OptionType.STRING, description: "Locally hidden message IDs, by account.", default: "{}", hidden: true }
});
let active = false;
let timer: number | undefined;
let attempted = new WeakSet<object>();
let lastAccount: string | undefined;
function all(): Record<string, string[]> {
    try {
        const value = JSON.parse(settings.store.hiddenIds);
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch { return {}; }
}
function account() { return UserStore?.getCurrentUser()?.id; }
function ids(): string[] {
    const me = account();
    const saved = me && all()[me];
    return Array.isArray(saved) ? saved.filter(valid) : [];
}
function removeLocal(channelId: string, id: string) {
    const message = MessageStore?.getMessage(channelId, id);
    if (!message || attempted.has(message)) return;
    attempted.add(message);
    // Same client-only Flux action used by Endcord HideMessages. No REST request.
    // Discord rebuilds message groups; mlDeleted also bypasses MessageLogger.
    FluxDispatcher.dispatch({ type: "MESSAGE_DELETE", id, channelId, mlDeleted: true });
}
function prune() {
    timer = undefined;
    if (!active) return;
    const me = account();
    if (me !== lastAccount) {
        lastAccount = me;
        attempted = new WeakSet();
    }
    const channelId = SelectedChannelStore?.getChannelId();
    if (!valid(me) || !valid(channelId)) return;
    const hidden = new Set(ids());
    if (!hidden.size) return;
    const messages = MessageStore?.getMessages(channelId)?._array;
    if (!Array.isArray(messages)) return;
    // Snapshot the IDs before dispatching, as Discord may replace the cache on deletion.
    for (const id of messages.filter(m => hidden.has(m.id)).map(m => m.id)) removeLocal(channelId, id);
}
function schedule() {
    if (active && timer === undefined) timer = window.setTimeout(prune, 0);
}
export default definePlugin({
    name: "NexusDeleteForMe",
    description: "Hide your own or another user's messages locally, including after restarting Discord.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Chat", "Privacy"],
    enabledByDefault: false,
    requiresRestart: true,
    settings,
    start() {
        active = true;
        attempted = new WeakSet();
        UserStore?.addChangeListener(schedule);
        MessageStore?.addChangeListener(schedule);
        SelectedChannelStore?.addChangeListener(schedule);
        schedule();
    },
    stop() {
        active = false;
        UserStore?.removeChangeListener(schedule);
        MessageStore?.removeChangeListener(schedule);
        SelectedChannelStore?.removeChangeListener(schedule);
        if (timer !== undefined) window.clearTimeout(timer);
        timer = undefined;
        attempted = new WeakSet();
    },
    contextMenus: {
        message(children, { message }) {
            const me = account();
            if (!active || !valid(me) || !valid(message?.id) || !valid(message.channel_id) || !valid(message.author?.id) || ids().includes(message.id)) return;
            children.push(React.createElement(Menu.MenuItem, {
                id: "nexus-delete-for-me",
                label: "Delete for Me",
                color: "danger",
                action: () => {
                    if (!active || account() !== me) return;
                    const saved = all();
                    saved[me] = [...new Set([...ids(), message.id])];
                    settings.store.hiddenIds = JSON.stringify(saved);
                    // Defer to avoid dispatching inside another Flux action.
                    window.setTimeout(() => {
                        if (active && account() === me) removeLocal(message.channel_id, message.id);
                    }, 0);
                    schedule();
                }
            }));
        }
    }
});
