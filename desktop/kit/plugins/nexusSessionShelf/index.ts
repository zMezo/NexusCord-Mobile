// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
const saved = new Map<string,string>();
export default definePlugin({
    name: "NexusSessionShelf",
    description: "Keep up to twelve explicitly saved current channel shortcuts in memory until Discord reloads.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Organisation", "Shortcuts"],
    enabledByDefault: false,
    requiresRestart: false,
    stop() { saved.clear(); },
    commands: [{ name: "nexus-shelf", description: "Save, list or remove local session channel shortcuts", inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "action", description: "save, list, remove or clear", type: ApplicationCommandOptionType.STRING, required: true, choices: [{name:"Save current",value:"save"},{name:"List",value:"list"},{name:"Remove",value:"remove"},{name:"Clear all",value:"clear"}] }, { name: "label", description: "Short label for save or remove", type: ApplicationCommandOptionType.STRING, required: false }],
        execute(args, ctx) {
            const action = findOption(args,"action", "list");
            const label = String(findOption(args,"label", "")).trim();
            let content = "Choose a valid action.";
            if (action === "clear") { saved.clear(); content = "Session shelf cleared."; }
            if (action === "list") content = Array.from(saved, ([name,path]) => `${name}: <https://discord.com${path}>`).join("\n") || "Session shelf is empty.";
            if (action === "remove") content = saved.delete(label) ? "Shortcut removed." : "No shortcut with that label.";
            if (action === "save") {
                const match = location.pathname.match(/^\/channels\/(?:@me|\d+)\/\d+$/);
                if (!match) content = "Open a channel or DM first.";
                else if (!/^[\p{L}\p{N} _-]{1,32}$/u.test(label)) content = "Use 1–32 letters, digits, spaces, underscores or hyphens as the label.";
                else if (saved.size >= 12 && !saved.has(label)) content = "Shelf full. Remove a shortcut first.";
                else { saved.set(label,match[0]); content = `Saved ${label} for this session.`; }
            }
            sendBotMessage(ctx.channel.id, {content});
        }
    }]
});
