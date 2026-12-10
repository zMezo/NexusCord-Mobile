// SPDX-License-Identifier: GPL-3.0-or-later
// Run with node --test on Node 22.13+.
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import assert from "node:assert/strict";
import test from "node:test";

const source = readFileSync(new URL("./nexusAccounts.ts", import.meta.url), "utf8");
function fixture({ safe = false, settings = {}, ready = true } = {}) {
    const store = { getCanUseMultiAccountMobile: () => false };
    let pending, installs = 0;
    const context = {
        settings, isSafeMode: () => safe,
        findByStoreName: name => ready && name === "MultiAccountStore" ? store : undefined,
        instead(key, target, fn) {
            installs++;
            const saved = target[key];
            target[key] = fn;
            return () => { target[key] = saved; };
        },
        setTimeout(fn) { pending = fn; return 1; },
        clearTimeout() { pending = undefined; }
    };
    const js = stripTypeScriptTypes(source.replace(/^import .*$/gm, "").replaceAll("export function", "function"));
    const api = Function(...Object.keys(context), js + "\nreturn {startAccounts,accountsAvailable,setAccountSwitcher}")(...Object.values(context));
    return { ...api, store, settings, installs: () => installs, waiting: () => Boolean(pending),
        tick(loaded) { ready = loaded; const callback = pending; pending = undefined; callback?.(); } };
}

test("enabled on first launch, one hook, reversible without touching account data", () => {
    const x = fixture();
    const stop = x.startAccounts();
    x.startAccounts();
    assert.equal(x.installs(), 1);
    assert.equal(x.store.getCanUseMultiAccountMobile(), true);
    x.setAccountSwitcher(false);
    assert.equal(x.store.getCanUseMultiAccountMobile(), false);
    assert.deepEqual(x.settings, { nexusAccountSwitcher: false });
    x.startAccounts();
    assert.equal(x.installs(), 1);
    x.setAccountSwitcher(true);
    assert(x.accountsAvailable());
    stop();
    assert.equal(x.store.getCanUseMultiAccountMobile(), false);
});

test("delayed store, unsupported build, safe mode and cancellation", () => {
    const x = fixture({ ready: false });
    x.startAccounts();
    assert(x.waiting());
    x.tick(true);
    assert(x.accountsAvailable());
    const y = fixture({ ready: false });
    y.startAccounts();
    y.setAccountSwitcher(false);
    y.tick(true);
    assert(!y.accountsAvailable());
    const z = fixture({ safe: true });
    z.startAccounts();
    assert(!z.accountsAvailable() && !z.waiting());
    const old = fixture();
    delete old.store.getCanUseMultiAccountMobile;
    old.startAccounts();
    for (let i = 0; i < 6; i++) old.tick(true);
    assert(!old.accountsAvailable() && !old.waiting());
});
