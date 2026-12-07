// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusTimeGrid", description: "Compare local time across IANA time zones.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-time-grid",description:"Compare local time across IANA time zones",inputType:ApplicationCommandInputType.BUILT_IN, options:[{name:"zones",description:"Comma-separated zones (e.g. Africa/Cairo,Europe/London)",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const content=(()=>{const zones=String(findOption(args,"zones","")).split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);const now=new Date();return zones.map(z=>{try{return z+": "+new Intl.DateTimeFormat("en-GB",{timeZone:z,dateStyle:"medium",timeStyle:"short"}).format(now);}catch{return z+": invalid time zone";}}).join("\n")||"Enter at least one time zone.";})();sendBotMessage(ctx.channel.id,{content});}}]
});
