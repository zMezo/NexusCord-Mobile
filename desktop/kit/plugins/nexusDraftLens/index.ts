// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";

export default definePlugin({
    name: "NexusDraftLens",
    description: "Inspect text length, reading time, UTF-8 size and message budget without sending it.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Chat", "Utility"],
    enabledByDefault: false,
    requiresRestart: false,
    commands: [{ name: "nexus-draft", description: "Analyze draft text locally", inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "text", description: "Text to inspect", type: ApplicationCommandOptionType.STRING, required: true }],
        execute(args, ctx) {
            const text = String(findOption(args, "text", ""));
            const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
            const chars = text.length;
            const codepoints = Array.from(text).length;
            const bytes = new TextEncoder().encode(text).length;
            sendBotMessage(ctx.channel.id, { content: `Draft: ${words} words | ${chars} UTF-16 units | ${codepoints} code points | ${bytes} UTF-8 bytes | ~${Math.ceil(words / 220 * 60)} sec read. 2,000-unit budget: ${2000-chars}; 4,000-unit budget: ${4000-chars}. Limits may vary by account and client.` });
        }
    }]
});
