// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
let panel: HTMLDivElement | undefined;
let handle: number | undefined;
let end = 0;
function clear() { if (handle !== undefined) window.clearInterval(handle); handle = undefined; panel?.remove(); panel = undefined; }
function paint() {
    if (!panel) return;
    const left = Math.max(0, Math.ceil((end-Date.now())/1000));
    panel.textContent = left ? `Focus ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}` : "Focus sprint complete";
    if (!left && handle !== undefined) { window.clearInterval(handle); handle = undefined; }
}
export default definePlugin({
    name: "NexusFocusSprint",
    description: "Run a local focus countdown with a small accessible timer and no background polling when idle.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Organisation", "Utility"],
    enabledByDefault: false,
    requiresRestart: false,
    stop() { clear(); },
    commands: [{ name: "nexus-focus", description: "Start a focus sprint, or enter 0 to stop", inputType: ApplicationCommandInputType.BUILT_IN,
        options: [{ name: "minutes", description: "0 to 120 minutes", type: ApplicationCommandOptionType.INTEGER, required: true }],
        execute(args, ctx) {
            const n = Number(findOption(args, "minutes", 0));
            if (!Number.isInteger(n) || n < 0 || n > 120) { sendBotMessage(ctx.channel.id, {content: "Choose a whole number from 0 to 120."}); return; }
            clear();
            if (!n) { sendBotMessage(ctx.channel.id, {content: "Focus sprint stopped."}); return; }
            end = Date.now() + n * 60000;
            panel = document.createElement("div");
            panel.setAttribute("role", "timer");
            panel.style.cssText = "position:fixed;bottom:84px;right:16px;z-index:1000;background:#202225;color:#fff;padding:9px 14px;border-radius:8px;font:600 13px system-ui;pointer-events:none;";
            document.body.append(panel);
            paint();
            handle = window.setInterval(paint, 1000);
            sendBotMessage(ctx.channel.id, {content: `Focus sprint started for ${n} minutes. Use /nexus-focus 0 to stop.`});
        }
    }]
});
