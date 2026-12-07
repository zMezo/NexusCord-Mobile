// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusTextBudget", description: "Estimate message length and remaining space for Discord limits.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-text-budget",description:"Estimate message length and remaining space for Discord limits",inputType:ApplicationCommandInputType.BUILT_IN,options:[{name:"text",description:"Draft to measure",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const value=String(findOption(args,"text",""));const n=value.length;const content=`${n} UTF-16 units · 2,000 budget: ${2000-n} remaining · 4,000 budget: ${4000-n} remaining. Limits may vary by account and context.`;sendBotMessage(ctx.channel.id,{content});}}]
});
