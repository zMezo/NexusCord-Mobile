// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
const trackers = new Set(["fbclid", "gclid", "dclid", "msclkid", "igshid", "mc_cid", "mc_eid", "ttclid", "twclid"]);
export function cleanLink(value: string) {
    const url = new URL(value.trim());
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("Invalid URL");
    const removed: string[] = [];
    for (const key of new Set(url.searchParams.keys())) {
        const lower = key.toLowerCase();
        if (lower.startsWith("utm_") || trackers.has(lower)) { removed.push(key); url.searchParams.delete(key); }
    }
    return { url: removed.length ? url.toString() : value.trim(), removed };
}
export default definePlugin({
    name: "NexusLinkScrub",
    description: "Preview a cleaned web link and the removed tracking parameter names without contacting the site.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Privacy", "Utility"],
    enabledByDefault: false,
    requiresRestart: false,
    commands: [{ name: "nexus-link", description: "Remove common tracking parameters from a web link locally", inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "url", description: "HTTP or HTTPS link", type: ApplicationCommandOptionType.STRING, required: true }],
        execute(args, ctx) {
            try {
                const { url, removed } = cleanLink(String(findOption(args, "url", "")));
                // Clipboard stays untouched; angle brackets suppress Discord embeds.
                sendBotMessage(ctx.channel.id, { content: `Cleaned link: <${url}>\nRemoved: ${removed.join(", ") || "none"}. Signed links may break; keep the original if needed.` });
            } catch { sendBotMessage(ctx.channel.id, { content: "Enter a valid HTTP(S) link without embedded credentials." }); }
        }
    }]
});
