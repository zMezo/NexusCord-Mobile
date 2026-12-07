// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusWhitespace", description: "Inspect trailing spaces and blank lines locally.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-whitespace",description:"Inspect trailing spaces and blank lines locally",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"Text to inspect",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const lines=String(findOption(args,"text","")).split(/\r?\n/);const trailing=lines.filter(l=>/[ \t]+$/.test(l)).length;const blank=lines.filter(l=>!l.trim()).length;const tabs=lines.filter(l=>l.includes("\t")).length;return `${lines.length} lines · ${trailing} with trailing whitespace · ${blank} blank · ${tabs} containing tabs`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
