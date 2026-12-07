// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusTimestampLab", description: "Convert an ISO date with timezone into a Discord timestamp.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-timestamp",description:"Convert an ISO date with timezone into a Discord timestamp",inputType:ApplicationCommandInputType.BUILT_IN,options:[{name:"date",description:"ISO date with explicit timezone",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const raw=String(findOption(args,"date",""));const ms=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)?Date.parse(raw):NaN;const content=Number.isFinite(ms)?`Discord timestamp syntax: \`<t:${Math.floor(ms/1000)}:F>\` · Relative: \`<t:${Math.floor(ms/1000)}:R>\``:"Use an ISO date such as 2026-12-07T14:30+02:00.";sendBotMessage(ctx.channel.id,{content});}}]
});
