// SPDX-License-Identifier: GPL-3.0-or-later
import { React, UserStore } from "@webpack/common";
import "./NexusNavigation.css";
import { isNexusOwner } from "./NexusOwnerIdentity";
export { isNexusOwner } from "./NexusOwnerIdentity";
export function NexusOwnerSection({ userId }: { userId: string }) {
    if (!isNexusOwner(userId)) return null;
    return <section className="nexus-owner-identity" aria-label="NexusCord project owner">
        <div className="nexus-owner-emblem" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none"><path d="M12 2 21 6v6c0 5-6 9-9 10-3-1-9-5-9-10V6z" stroke="currentColor" strokeWidth="1.5"/><path d="M8 16V8l8 8V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
        <div className="nexus-owner-copy"><small>NEXUSCORD</small><strong>NexusCord Owner</strong><span>Core leadership</span></div>
        <span className="nexus-owner-check" aria-hidden="true">✦</span>
    </section>;
}
export function NexusOwnerLabel({ userId }: { userId: unknown }) {
    if (!isNexusOwner(userId)) return null;
    return <span className="nexus-owner-label" title="NexusCord project owner" aria-label="NexusCord project owner">NexusCord Owner</span>;
}

// Compact profile and account menu use the profile-collection hook, not nickname icons.
// Only the explicit account-menu context may fall back to the signed-in user's ID.
export function NexusOwnerPopout({ profile }: { profile?: { user?: { id?: string }; currentUser?: { id?: string }; isSideBar?: boolean; nexusAccountPopout?: boolean } }) {
    if (!profile || profile.isSideBar) return null; // Full sidebar uses the existing ProfileSections hook.
    let id = profile.user?.id;
    if (!id && profile.nexusAccountPopout === true) {
        try { id = profile.currentUser?.id ?? UserStore.getCurrentUser()?.id; } catch {}
    }
    if (!isNexusOwner(id)) return null;
    return <div className="nexus-owner-popout"><NexusOwnerSection userId={id!} /></div>;
}
