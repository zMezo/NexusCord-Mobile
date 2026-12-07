// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusTextShape", description: "Inspect text layout without sending the text.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-text-shape",description:"Inspect text layout without sending the text",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"Text to inspect",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const lines=String(findOption(args,"text","")).split(/\r?\n/);const sizes=lines.map(l=>Array.from(l).length);const max=sizes.reduce((a,b)=>Math.max(a,b),0);return `${lines.length} lines · longest: ${max} characters · mean: ${(sizes.reduce((a,b)=>a+b,0)/lines.length).toFixed(1)} characters`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
