// SPDX-License-Identifier: GPL-3.0-or-later
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { Menu, React, UserStore } from "@webpack/common";

const valid = (id: unknown): id is string => typeof id === "string" && /^\d{15,22}$/.test(id);
const settings = definePluginSettings({
    hiddenIds: { type: OptionType.STRING, description: "Locally hidden message IDs, by account.", default: "{}", hidden: true }
});
let sheet: HTMLStyleElement | undefined;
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
function redraw() {
    if (!sheet) return;
    sheet.textContent = ids().map(id =>
        '[id^="chat-messages-"][id$="-' + id + '"], [data-list-item-id^="chat-messages___"][data-list-item-id$="-' + id + '"], li[id^="chat-messages-"]:has([id="message-content-' + id + '"]) {display:none!important;}'
    ).join("\n");
}
export default definePlugin({
    name: "NexusDeleteForMe",
    description: "Hide another user's message on this client, including after restarting Discord.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Chat", "Privacy"],
    enabledByDefault: false,
    requiresRestart: false,
    settings,
    start() {
        sheet = document.createElement("style");
        sheet.dataset.nexus = "delete-for-me";
        document.head.append(sheet);
        UserStore?.addChangeListener(redraw);
        redraw();
    },
    stop() {
        UserStore?.removeChangeListener(redraw);
        sheet?.remove();
        sheet = undefined;
    },
    contextMenus: {
        message(children, { message }) {
            const me = account();
            if (!sheet || !valid(me) || !valid(message?.id) || !valid(message.author?.id) || message.author.id === me || ids().includes(message.id)) return;
            children.push(React.createElement(Menu.MenuItem, {
                id: "nexus-delete-for-me",
                label: "Delete for Me",
                color: "danger",
                action: () => {
                    if (!sheet || account() !== me || !window.confirm("Delete this message for you only? It will stay hidden after restarting Discord.")) return;
                    const saved = all();
                    saved[me] = [...new Set([...ids(), message.id])];
                    settings.store.hiddenIds = JSON.stringify(saved);
                    redraw();
                }
            }));
        }
    }
});
