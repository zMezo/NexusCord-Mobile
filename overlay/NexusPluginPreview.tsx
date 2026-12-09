// SPDX-License-Identifier: GPL-3.0-or-later
import { Text } from "@metro/common/components";
import { useState } from "react";
import { Pressable, View } from "react-native";

const examples: Record<string, readonly [string, string]> = {
    NexusBetterIgnore: ["DM list · Alex, Jamie, Taylor", "DM list · Alex, Taylor"],
    NexusDeleteForMe: ["Jamie: I’ll send the notes here.", "Message hidden on this device."],
    "NexusCord Team": ["Open a team member’s profile.", "The NexusCord team label appears on the profile."],
};

export function hasNexusPreview(name: string) {
    return Object.hasOwn(examples, name);
}

export function NexusPluginPreview({ name }: { name: string }) {
    const [showResult, setShowResult] = useState(false);
    if (!hasNexusPreview(name)) return null;

    const dm = name === "NexusBetterIgnore";
    const hide = name === "NexusDeleteForMe";
    const action = dm ? "Hide Jamie" : hide ? "Hide message" : "Open sample profile";
    return (
        <View style={{ padding: 16, gap: 12 }}>
            <Text variant="heading-md/semibold" color="text-strong">{`NexusCord · ${name} preview`}</Text>
            <View accessibilityLiveRegion="polite" style={{ padding: 14, gap: 10, borderRadius: 12, backgroundColor: "rgba(43,173,156,0.13)" }}>
                <Text variant="text-sm/semibold" color="text-strong">{dm ? "Direct messages" : hide ? "# general" : "Sample profile"}</Text>
                {hide && <Text variant="text-md/medium" color="text-strong">Alex: Where are the notes?</Text>}
                <Text variant="text-md/medium" color="text-strong">{dm
                    ? (showResult ? "●  Alex\n●  Taylor" : "●  Alex\n●  Jamie\n●  Taylor")
                    : hide ? examples[name][showResult ? 1 : 0] : showResult ? "zzzmezo · NexusCord Team" : "zzzmezo"}</Text>
            </View>
            <Pressable accessibilityRole="button" style={{ minHeight: 46, justifyContent: "center", alignItems: "center", borderRadius: 10, backgroundColor: "rgba(43,173,156,0.24)" }} onPress={() => setShowResult(!showResult)}>
                <Text variant="text-sm/semibold" color="text-strong">{showResult ? "Reset preview" : action}</Text>
            </Pressable>
        </View>
    );
}
