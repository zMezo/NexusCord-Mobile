// SPDX-License-Identifier: GPL-3.0-or-later
import { tx } from "@core/i18n";
import { definePlugin } from "../api";
import { getStore, subscribe } from "../common";
import { bySection } from "../shared/lists";
import { rewriteResult } from "../shared/navigation";

export default definePlugin({
    id: "endcord.nexus-better-ignore",
    name: "NexusBetterIgnore",
    description: tx("Hide ignored users' one-to-one conversations from the DM list."),
    icon: "EyeSlashIcon",
    tags: ["Friends", "Privacy"],
    start({ cleanup }) {
        const store = getStore("PrivateChannelSortStore");
        const relationships = getStore("RelationshipStore");
        const channels = getStore("ChannelStore");
        if (!relationships || !channels || (typeof relationships.isIgnored !== "function" && typeof relationships.getIgnoredIDs !== "function"))
            throw new Error("Discord's ignored-user store was not found");
        const users = getStore("UserStore");
        const remembered = new Map<string, string>();
        let account: string | undefined;
        const filter = (list: any[]) => {
            const current = users?.getCurrentUser?.()?.id;
            if (!current || current !== account) remembered.clear();
            account = current;
            const ignoredIds = new Set<string>(relationships.getIgnoredIDs?.() ?? []);
            for (const uid of ignoredIds) {
                const dm = channels.getDMFromUserId?.(uid);
                if (typeof dm === "string") remembered.set(dm, uid);
            }
            const next = list.filter(entry => {
                const id = typeof entry === "string" ? entry : entry?.channelId ?? entry?.id ?? entry?.channel?.id;
                if (!id) return true;
                const channel = channels.getChannel?.(id) ?? entry?.channel;
                if (channel && channel.type !== 1) return true;
                const recipient = channel?.getRecipientId?.() ?? channel?.recipients?.[0] ?? channel?.rawRecipients?.[0];
                const userId = (typeof recipient === "string" ? recipient : recipient?.id) ?? remembered.get(id);
                if (!userId) return true;
                const hidden = ignoredIds.has(userId) || relationships.isIgnored?.(userId);
                if (hidden) remembered.set(id, userId);
                else remembered.delete(id);
                return !hidden;
            });
            return next.length === list.length ? list : next;
        };
        const patches = ["getPrivateChannelIds", "getSortedChannels", "getSortedPrivateChannels"]
            .map(method => rewriteResult(store, method, list => bySection(list, filter)))
            .filter(p => p !== undefined);
        if (!patches.length) throw new Error("Discord's DM list was not found");
        let active = true;
        let pending = false;
        const refresh = () => {
            if (!active || pending) return;
            pending = true;
            void Promise.resolve().then(() => {
                pending = false;
                if (active) patches.forEach(patch => patch.refresh());
            });
        };
        cleanup(() => { active = false; });
        cleanup(() => store?.emitChange?.(), () => patches.forEach(p => p?.unpatch()));
        cleanup(subscribe("RELATIONSHIP_ADD", refresh), subscribe("RELATIONSHIP_REMOVE", refresh),
            subscribe("RELATIONSHIP_UPDATE", refresh), subscribe("CONNECTION_OPEN", refresh));
        if (typeof relationships.addChangeListener === "function") {
            relationships.addChangeListener(refresh);
            cleanup(() => relationships.removeChangeListener?.(refresh));
        }
        refresh();
    }
});
