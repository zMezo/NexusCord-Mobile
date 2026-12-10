// SPDX-License-Identifier: GPL-3.0-or-later
import { isSafeMode } from "@core/debug/safeMode";
import { instead } from "@lib/api/patcher";
import { settings } from "@lib/api/settings";
import { findByStoreName } from "@metro";

// Discord owns the picker, authentication and session lifecycle.
let detach: (() => void) | undefined;
let retry: ReturnType<typeof setTimeout> | undefined;

function stop() {
    if (retry !== undefined) clearTimeout(retry);
    retry = undefined;
    const undo = detach;
    detach = undefined;
    undo?.();
}

function refresh(store: any) {
    try { store.emitChange?.(); } catch { /* Discord may still be starting. */ }
}

function attach(remaining: number): boolean {
    if (isSafeMode() || settings.nexusAccountSwitcher === false) return false;
    if (detach) return true;
    try {
        const store = findByStoreName("MultiAccountStore") as any;
        const method = "getCanUseMultiAccountMobile";
        if (typeof store?.[method] === "function") {
            const undo = instead(method, store, () => true);
            detach = () => {
                try { undo(); } finally { refresh(store); }
            };
            refresh(store);
            return true;
        }
    } catch { /* Leave the normal account menu usable on unsupported builds. */ }
    if (remaining > 0 && retry === undefined) {
        retry = setTimeout(() => {
            retry = undefined;
            attach(remaining - 1);
        }, 1500);
    }
    return false;
}

export function startAccounts() {
    attach(6);
    return stop;
}

export function accountsAvailable() {
    return Boolean(detach);
}

export function setAccountSwitcher(enabled: boolean) {
    settings.nexusAccountSwitcher = enabled;
    if (!enabled) stop();
    else attach(6);
}
