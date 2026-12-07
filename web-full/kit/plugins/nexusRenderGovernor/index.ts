// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
type Profile = "off" | "balanced" | "low-motion";
let profile: Profile = "balanced";
let sheet: HTMLStyleElement | undefined;
const balanced = `
[class^="chat_"] > [class^="backdrop_"] , .ec-control-root { backdrop-filter: none !important; }
`;
const lowMotion = `
[class*="typing_"] [class*="dots_"], [class*="typing_"] svg { animation: none !important; transition: none !important; }
[class*="scroller_"] { scroll-behavior: auto !important; }
`;
function apply() {
    sheet?.remove();
    sheet = undefined;
    if (profile === "off") return;
    sheet = document.createElement("style");
    sheet.dataset.nexus = "render-governor";
    sheet.textContent = balanced + (profile === "low-motion" ? lowMotion : "");
    document.head.append(sheet);
}
export default definePlugin({
    name: "NexusRenderGovernor",
    description: "Optional lighter interface motion, with profile effects and decorations preserved.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Appearance", "Utility"],
    enabledByDefault: false,
    requiresRestart: false,
    start() {
        apply();
    },
    stop() {
        sheet?.remove();
        sheet = undefined;
    },
    commands: [{
        name: "nexus-render",
        description: "Choose a local rendering profile",
        inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "profile", description: "off, balanced or low-motion", type: ApplicationCommandOptionType.STRING, required: true, choices: [{name: "Off", value: "off"}, {name: "Balanced", value: "balanced"}, {name: "Low motion", value: "low-motion"}] }],
        execute(args, ctx) {
            const requested = findOption(args, "profile", "balanced");
            if (requested !== "off" && requested !== "balanced" && requested !== "low-motion") return;
            profile = requested;
            apply();
            sendBotMessage(ctx.channel.id, { content: `Nexus rendering profile: ${profile}. Changes are local and last until restart.` });
        }
    }]
});
