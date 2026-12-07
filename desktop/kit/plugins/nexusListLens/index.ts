// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusListLens", description: "Count and deduplicate lines without sending text.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-list-lens",description:"Count and deduplicate lines without sending text",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"Multiline text",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const lines=String(findOption(args,"text","")).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);const unique=new Set(lines);return `${lines.length} nonempty lines · ${unique.size} unique · ${lines.length-unique.size} duplicates`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
