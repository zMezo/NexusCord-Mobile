// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export function delta(before: string, after: string) {
    const a = Array.from(before), b = Array.from(after);
    const min = Math.min(a.length,b.length);
    let prefix = 0, suffix = 0;
    while (prefix < min && a[prefix] === b[prefix]) prefix++;
    while (suffix < min-prefix && a[a.length-1-suffix] === b[b.length-1-suffix]) suffix++;
    return { equal: before === after, prefix, suffix, oldSpan:a.length-prefix-suffix, newSpan:b.length-prefix-suffix };
}
export default definePlugin({
    name: "NexusTextDelta",
    description: "Compare two drafts locally and report edit boundaries without storing either draft.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Chat", "Utility"],
    enabledByDefault: false,
    requiresRestart: false,
    commands: [{ name: "nexus-diff", description: "Compare two drafts without sending them", inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "before", description: "Original draft", type: ApplicationCommandOptionType.STRING, required: true }, { name: "after", description: "Edited draft", type: ApplicationCommandOptionType.STRING, required: true }],
        execute(args, ctx) {
            const result = delta(String(findOption(args,"before","")), String(findOption(args,"after","")));
            sendBotMessage(ctx.channel.id, {content: result.equal ? "Drafts are identical." : `Unchanged prefix: ${result.prefix} code points | unchanged suffix: ${result.suffix} | old changed span: ${result.oldSpan} | new changed span: ${result.newSpan}. This reports a changed range, not a minimal edit distance.`});
        }
    }]
});
