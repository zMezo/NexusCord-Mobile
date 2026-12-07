// SPDX-License-Identifier: GPL-3.0-or-later
import { React, UserStore, UserUtils } from "@webpack/common";
import { NEXUS_OWNER_IDS } from "./NexusOwnerIdentity";
import "./NexusNavigation.css";
type Owner = { id: string; username: string; avatar?: string };
const cache = new Map<string, Owner>();
const attempts = new Map<string, Promise<Owner | undefined>>();
function cachedUser(id: string): Owner | undefined {
    try { const user = UserStore.getUser(id); if (user?.id === id && user.username) return { id, username: user.username, avatar: user.getAvatarURL?.(undefined, 64, false) }; } catch {}
    return cache.get(id);
}
async function lookup(id: string): Promise<Owner | undefined> {
    const existing = cachedUser(id); if (existing) return existing;
    let pending = attempts.get(id); if (pending) return pending;
    pending = Promise.resolve().then(async () => {
        try { const user = await UserUtils.getUser(id); if (user?.id === id && user.username) { const result = { id, username: user.username, avatar: user.getAvatarURL?.(undefined, 64, false) }; cache.set(id, result); return result; } } catch {}
        return undefined;
    });
    // Only one network lookup per owner per renderer session, even on repeated plugin opens.
    attempts.set(id, pending); return pending;
}
export function NexusTeam() {
    const [people, setPeople] = React.useState(() => NEXUS_OWNER_IDS.map(cachedUser));
    React.useEffect(() => { let live = true; void Promise.all(NEXUS_OWNER_IDS.map(lookup)).then(result => { if (live) setPeople(result); }); return () => { live = false; }; }, []);
    return <section className="nexus-team"><h3>NexusCord project owners</h3><div className="nexus-team-grid">{NEXUS_OWNER_IDS.map((id, i) => <div className="nexus-team-person" key={id}>{people[i]?.avatar ? <img src={people[i]!.avatar} alt="" width={32} height={32} /> : <span className="nexus-team-placeholder" aria-hidden="true">N</span>}<div><strong>{people[i]?.username ?? (i === 0 ? "zzzmezo" : i === 1 ? "blantric" : "Owner · …" + id.slice(-4))}</strong><small>Project owner</small></div></div>)}</div></section>;
}
