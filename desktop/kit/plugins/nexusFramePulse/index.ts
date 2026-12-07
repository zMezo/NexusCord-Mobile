// SPDX-License-Identifier: GPL-3.0-or-later
// NexusCord custom plugin, 2026.
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
let generation = 0;
let frame: number | undefined;
let finish: (() => void) | undefined;
export default definePlugin({
    name: "NexusFramePulse",
    description: "Measure visible renderer frame cadence on demand without a permanent polling loop.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    tags: ["Utility", "Developers"],
    enabledByDefault: false,
    requiresRestart: false,
    stop() { generation++; if (frame !== undefined) cancelAnimationFrame(frame); frame = undefined; finish?.(); },
    commands: [{
        name: "nexus-frames", description: "Sample visible renderer frame times for two seconds", inputType: ApplicationCommandInputType.BUILT_IN,
        async execute(_args, ctx) {
            if (document.hidden) { sendBotMessage(ctx.channel.id, { content: "Keep Discord visible while sampling." }); return; }
            if (finish) { sendBotMessage(ctx.channel.id, { content: "A sample is already running." }); return; }
            const run = ++generation;
            const values: number[] = [];
            let last = 0;
            let elapsed = 0;
            await new Promise<void>(resolve => {
                const timer = window.setTimeout(done, 2400);
                function done() { window.clearTimeout(timer); if (frame !== undefined) cancelAnimationFrame(frame); frame = undefined; finish = undefined; resolve(); }
                finish = done;
                function tick(now: number) {
                    if (run !== generation || document.hidden) return done();
                    if (last) { const interval = now - last; values.push(interval); elapsed += interval; }
                    last = now;
                    if (elapsed >= 2000) return done();
                    frame = requestAnimationFrame(tick);
                }
                frame = requestAnimationFrame(tick);
            });
            if (run !== generation) return;
            if (document.hidden || values.length < 2) { sendBotMessage(ctx.channel.id, { content: "Sample incomplete. Try again while Discord is visible." }); return; }
            const avg = values.reduce((a,b) => a+b,0) / values.length;
            const sorted = values.slice().sort((a,b) => a-b);
            const p95 = sorted[Math.ceil(sorted.length * .95)-1];
            sendBotMessage(ctx.channel.id, { content: `Renderer cadence: ${(1000/avg).toFixed(1)} fps equivalent | mean ${avg.toFixed(1)} ms | p95 ${p95.toFixed(1)} ms | ${values.length} intervals. This is not GPU FPS or system RAM.` });
        }
    }]
});
