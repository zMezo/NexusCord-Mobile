// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin from "@utils/types";
import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
export default definePlugin({
 name: "NexusSnowflakeClock", description: "Decode the creation timestamp of a supplied Discord ID.", authors: [{name:"NexusCord contributors",id:0n}], enabledByDefault: false, requiresRestart: false,
 commands: [{name:"nexus-snowflake-clock",description:"Decode the creation timestamp of a supplied Discord ID",inputType:ApplicationCommandInputType.BUILT_IN,options:[{name:"id",description:"Discord snowflake ID",type:ApplicationCommandOptionType.STRING,required:true}],execute(args,ctx){const id=String(findOption(args,"id",""));let content="Enter a valid unsigned Discord snowflake ID.";if(/^\d{1,20}$/.test(id)){const n=BigInt(id);if(n>0n&&n<=18446744073709551615n){const ms=Number((n>>22n)+1420070400000n);content=`ID timestamp: ${new Date(ms).toISOString()}`;}}sendBotMessage(ctx.channel.id,{content});}}]
});
