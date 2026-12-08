// SPDX-License-Identifier: GPL-3.0-or-later
import { tx } from "@core/i18n";
import { awaitStorage, createMMKVBackend, createStorage, wrapSync } from "@core/vendetta/storage";
import { definePlugin } from "../api";
import { currentUserId } from "../common";
import { addMessageAction, hideLocally, onIncomingMessage } from "../hooks";
import { choose } from "../ui/dialogs";

const storage = wrapSync(createStorage<{ accounts: Record<string, string[]> }>(
    createMMKVBackend("NEXUS_DELETE_FOR_ME", { accounts: {} })
));
const valid = (id: unknown): id is string => typeof id === "string" && /^\d{15,22}$/.test(id);
function ids(me?: string): string[] {
    const saved = me && storage.accounts?.[me];
    return Array.isArray(saved) ? saved.filter(valid) : [];
}
export default definePlugin({
    id: "endcord.nexus-delete-for-me",
    name: "NexusDeleteForMe",
    description: tx("Hide another user's message locally, including after restarting Discord."),
    icon: "TrashIcon",
    tags: ["Chat", "Privacy"],
    async start({ cleanup }) {
        await awaitStorage(storage);
        let active = true;
        let cachedAccount: string | undefined;
        let cached = new Set<string>();
        function hidden() {
            const me = currentUserId();
            if (me !== cachedAccount) { cachedAccount = me; cached = new Set(ids(me)); }
            return cached;
        }
        cleanup(() => { active = false; cached.clear(); });
        cleanup(onIncomingMessage("nexus-delete-for-me", message => hidden().has(message.id) ? null : undefined));
        cleanup(addMessageAction({
            key: "nexus-delete-for-me",
            icon: "TrashIcon",
            danger: true,
            label: () => "Delete for Me",
            visible: message => valid(currentUserId()) && valid(message?.id) && valid(message.author?.id)
                && message.author.id !== currentUserId() && !hidden().has(message.id),
            onPress: (message, channel) => {
                const me = currentUserId(), id = message.id, channelId = channel?.id ?? message.channel_id;
                if (!valid(me) || !valid(id) || !valid(channelId)) return;
                choose("Delete this message for you only?", [
                    { label: "Delete for Me", value: true, danger: true },
                    { label: "Cancel", value: false }
                ], confirmed => {
                    if (!confirmed || !active || currentUserId() !== me) return;
                    const next = [...new Set([...ids(me), id])];
                    storage.accounts = { ...storage.accounts, [me]: next };
                    cachedAccount = me;
                    cached = new Set(next);
                    hideLocally(channelId, id);
                });
            }
        }));
    }
});
