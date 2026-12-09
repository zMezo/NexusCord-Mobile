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

    return (
        <View style={{ padding: 16, gap: 12 }}>
            <Text variant="heading-md/semibold" color="text-strong">{`NC · ${name} preview`}</Text>
            <Text variant="text-md/medium" color="text-strong">{examples[name][showResult ? 1 : 0]}</Text>
            <Pressable accessibilityRole="button" onPress={() => setShowResult(!showResult)}>
                <Text variant="text-sm/semibold" color="text-strong">{showResult ? "Show example input" : "Show example result"}</Text>
            </Pressable>
        </View>
    );
}
