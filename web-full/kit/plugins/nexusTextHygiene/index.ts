// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusTextHygiene", description: "Inspect pasted text for invisible characters.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-text-hygiene",description:"Inspect pasted text for invisible characters",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"Text to inspect",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const s=String(findOption(args,"text",""));const hidden=Array.from(s).filter(c=>/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/u.test(c));return `${hidden.length} invisible formatting characters; ${Array.from(s).length} code points. Nothing changed or sent.`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
