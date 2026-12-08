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
        const ignored = (id: string) => typeof relationships.isIgnored === "function"
            ? relationships.isIgnored(id) : (relationships.getIgnoredIDs() ?? []).includes(id);
        const filter = (list: any[]) => {
            const next = list.filter(entry => {
                const id = typeof entry === "string" ? entry : entry?.channelId ?? entry?.id ?? entry?.channel?.id;
                const channel = channels.getChannel?.(id);
                if (channel?.type !== 1) return true;
                const recipient = channel.getRecipientId?.() ?? channel.recipients?.[0];
                const userId = typeof recipient === "string" ? recipient : recipient?.id;
                return !userId || !ignored(userId);
            });
            return next.length === list.length ? list : next;
        };
        const patches = ["getPrivateChannelIds", "getSortedChannels", "getSortedPrivateChannels"]
            .map(method => rewriteResult(store, method, list => bySection(list, filter)))
            .filter(p => p !== undefined);
        if (!patches.length) throw new Error("Discord's DM list was not found");
        const refresh = () => patches.forEach(p => p?.refresh());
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
