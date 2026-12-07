// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusJsonCheck", description: "Validate JSON and report its top-level shape locally.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-json-check",description:"Validate JSON and report its top-level shape locally",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"JSON to validate",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{try{const value=JSON.parse(String(findOption(args,"text","")));const kind=value===null?"null":Array.isArray(value)?"array":typeof value;const count=Array.isArray(value)?` · ${value.length} items`:kind==="object"?` · ${Object.keys(value).length} keys`:"";return `Valid JSON · ${kind}${count}`;}catch{return "Invalid JSON. Check commas, quotation marks and brackets.";}})();sendBotMessage(ctx.channel.id,{content});}}]
});
