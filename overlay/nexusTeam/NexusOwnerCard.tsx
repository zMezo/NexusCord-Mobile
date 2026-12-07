// SPDX-License-Identifier: GPL-3.0-or-later
// React Native component source for a future mobile integration; not an installable Discord mod.
import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { isNexusOwner, NEXUS_OWNER_IDS } from "./NexusOwnerIdentity";
export function NexusOwnerCard({userId}: {userId: unknown}) {
    if (!isNexusOwner(userId)) return null;
    return <View accessibilityLabel="NexusCord project owner" style={styles.card}><View style={styles.emblem}><Text style={styles.mark}>N</Text></View><View style={styles.copy}><Text style={styles.kicker}>NEXUSCORD</Text><Text style={styles.title}>NexusCord Owner</Text><Text style={styles.sub}>Core leadership</Text></View><Text style={styles.mark}>✦</Text></View>;
}
export function NexusOwnerLabel({userId}: {userId: unknown}) {return isNexusOwner(userId)?<Text style={styles.kicker}>NexusCord Owner</Text>:null;}
export function NexusTeam({users}: {users: Readonly<Record<string,{username:string;avatarURL?:string} | undefined>>}) {return <View><Text style={styles.title}>NexusCord project owners</Text>{NEXUS_OWNER_IDS.map((id,i)=><View key={id} style={styles.card}>{users[id]?.avatarURL?<Image source={{uri:users[id]!.avatarURL}} style={styles.avatar}/>:<View style={styles.emblem}><Text style={styles.mark}>N</Text></View>}<View style={styles.copy}><Text style={styles.title}>{users[id]?.username ?? (i===0?'zzzmezo':i===1?'blantric':'Owner · …'+id.slice(-4))}</Text><Text style={styles.sub}>Project owner</Text></View></View>)}</View>;}
const styles=StyleSheet.create({card:{flexDirection:'row',alignItems:'center',gap:12,padding:14,marginVertical:5,borderRadius:12,borderWidth:1,borderColor:'#b9925c',backgroundColor:'#19191d'},emblem:{width:42,height:46,borderRadius:10,backgroundColor:'#342b20',alignItems:'center',justifyContent:'center'},mark:{fontSize:21,fontWeight:'700',color:'#e5ba79'},copy:{flex:1,gap:3},kicker:{fontSize:10,fontWeight:'800',color:'#e5ba79',letterSpacing:1.2},title:{fontSize:15,fontWeight:'700',color:'#fff4e3'},sub:{fontSize:11,color:'#c9b9a2'},avatar:{width:42,height:42,borderRadius:21}});
