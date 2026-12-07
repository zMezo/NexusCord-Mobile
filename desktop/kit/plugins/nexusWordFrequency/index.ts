// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusWordFrequency", description: "Count recurring words in supplied text locally.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-word-frequency",description:"Count recurring words in supplied text locally",inputType:ApplicationCommandInputType.BUILT_IN,options:[{name:"text",description:"Text to analyze",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const words=String(findOption(args,"text","")).slice(0,50000).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];const counts=new Map<string,number>();for(const w of words)counts.set(w,(counts.get(w)||0)+1);const top=[...counts.values()].sort((a,b)=>b-a).slice(0,5);const content=`${words.length} words · ${counts.size} distinct · top five frequency counts: ${top.join(", ")||"none"}`;sendBotMessage(ctx.channel.id,{content});}}]
});
