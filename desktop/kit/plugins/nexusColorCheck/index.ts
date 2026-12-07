// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusColorCheck", description: "Calculate WCAG contrast for two hex colors.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-color-check",description:"Calculate WCAG contrast for two hex colors",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"colors",description:"Two #RRGGBB colors separated by a space",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const c=String(findOption(args,"colors","")).trim().split(/\s+/);if(c.length!==2||c.some(x=>!/^#[0-9a-f]{6}$/i.test(x)))return "Enter two #RRGGBB colors.";const lum=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const a=lum(c[0]),b=lum(c[1]),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return `Contrast ${r.toFixed(2)}:1 · ${r>=4.5?"AA normal text passes":"AA normal text fails"}`;})();sendBotMessage(ctx.channel.id,{content});}}]
});
