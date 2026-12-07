// SPDX-License-Identifier: GPL-3.0-or-later
import { tx } from "@core/i18n";
import { definePlugin } from "../api";
import { currentUserId, getStore } from "../common";
import { View, Text } from "react-native";
import { NexusOwnerCard, NexusTeam } from "./NexusOwnerCard";
import { NEXUS_OWNER_IDS } from "./NexusOwnerIdentity";
function TeamPage() {
    const users: Record<string, {username: string; avatarURL?: string}> = {};
    try {
        const store = getStore("UserStore");
        for (const id of NEXUS_OWNER_IDS) {
            const user = store?.getUser?.(id);
            if (user?.id !== id || typeof user.username !== "string") continue;
            const avatar = typeof user.avatar === "string" && /^[a-zA-Z0-9_]+$/.test(user.avatar)
                ? `https://cdn.discordapp.com/avatars/${id}/${user.avatar}.png?size=64` : undefined;
            users[id] = { username: user.username, avatarURL: avatar };
        }
    } catch {}
    let me: string | undefined;
    try { me = currentUserId(); } catch {}
    return <View><NexusOwnerCard userId={me}/><NexusTeam users={users}/><Text style={{color:"#aaaaaa",padding:12}}>NexusCord 8.8.0 · Signed mobile updates are checked on app restart. Routine bundle releases do not require replacing the APK.</Text></View>;
}
export default definePlugin({
    id: "nexuscord.team",
    name: "NexusCord Team",
    description: tx("NexusCord project owners and local account recognition."),
    tags: ["Utility"],
    enabledByDefault: true,
    SettingsComponent: TeamPage,
    start() {},
});
