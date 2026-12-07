// SPDX-License-Identifier: GPL-3.0-or-later
// Shared identity model. Never infer ownership from a username, profile text or custom artwork.
export const NEXUS_OWNER_IDS = Object.freeze(["1516829061727649953", "1050356793219493968", "588018851812212779"] as const);
export function isNexusOwner(userId: unknown): boolean {
    return typeof userId === "string" && (NEXUS_OWNER_IDS as readonly string[]).includes(userId);
}
