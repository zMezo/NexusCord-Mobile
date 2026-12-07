// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusMarkdownMap", description: "Inspect headings, links and code fences locally.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-markdown-map",description:"Inspect headings, links and code fences locally",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"text",description:"Multiline Markdown",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const text=String(findOption(args,"text",""));const lines=text.split(/\r?\n/);let headings=0,fences=0,links=0,inCode=false;for(const line of lines){if(/^\s*```/.test(line)){fences++;inCode=!inCode;continue;}if(!inCode){if(/^\s{0,3}#{1,6}\s/.test(line))headings++;links+=(line.match(/\[[^\]]+\]\([^)]+\)/g)||[]).length;}}return `${headings} headings · ${links} Markdown links · ${fences} fence markers${inCode?" · unclosed code fence":""}`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
