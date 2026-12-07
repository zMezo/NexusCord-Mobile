## v8.8.0 updater
The local preview has no publisher trust key and cannot fetch updates. The GitHub Windows publisher workflow creates a keyed, prebuilt installer and signed update manifest. Use that installer once to enroll. The update panel checks on opening; it does not silently install or run background updates.

# NexusCord v8.8.0 — Windows online installer
Unofficial GPL-3.0-or-later fork of Endcord, with inherited Vencord and Equicord contributions. Copyright and attribution retained. Discord client modifications can violate Discord terms.

## Setup
Open NexusCord-v8.8.0.exe on Windows x64, with Git, Node.js 22+ and pnpm installed. Choose 1 for the first installation. Internet is needed to download upstream source and build dependencies. Discord Stable is selected automatically; close it completely including its tray icon, and confirm. PTB and Canary are not scanned or modified. The program is unsigned and builds locally; it is not an offline precompiled Discord client. Common Git, Node and npm PATH locations are checked by the launcher. It reuses the v7 managed checkout under `%LOCALAPPDATA%\NexusCordBuild\v7`; pnpm can reuse its existing store. Earlier NexusCord settings in `%APPDATA%\NexusCord\data` are retained. Old Vencord, Equicord and Endcord settings are left intact; active recognized injections are parked, not deleted. Required credits remain. Branding patching is broader in v8.0, but complete live verification is still pending.

## Menu
1. Install / Update NexusCord: fetch upstream HEAD, build, verify and install. Internet and build dependencies required.
2. Repair NexusCord: reinstall the latest verified cached build, without a rebuild or download. If no usable cache exists, use option 1.
3. Uninstall NexusCord: remove recognized NexusCord loaders, preserving settings.
4. Exit.

The launcher intentionally exposes only these four options. The dedicated safe-mode switch and Recovery tab have been removed; internal transaction rollback and cache integrity checks remain. Advanced v7 maintenance scripts other than safe mode remain in the source kit, not in the executable menu. They have not been migrated to the in-app dashboard. Option 1 is necessary to compile the changed dashboard; repairing an old v7 cache does not update its UI. The same cache and setup lock are shared with v7.

Install and repair modify only the newest detected Discord Stable installation. Uninstall removes recognized NexusCord loaders from Discord Stable only. Unknown layouts are rejected. A process lock prevents concurrent executable operations of this version; after a crash, remove the indicated setup.lock only if no v7 setup processes remain. Runtime cache copies are content-addressed and checked before reuse. Corrupt caches fail closed when selected for installation; rebuilding identical content quarantines and replaces a corrupt cache. A verified build can also replace a corrupt installed runtime copy. Builds and prior runtime directories remain on disk for recovery; no automatic deletion of old backups. Checksums detect accidental corruption, not malicious changes to all local files. Every build restores tracked source in the managed checkout before applying patches; untracked user plugins and dependencies are retained. The upstream automatic updater is disabled; this project has no hosted update service.

## Control center and plugins
Tabbed overview, plugins and about UI; local favorite plugins, additive custom-plugin packs, disabled-plugin filter, native summed process working-set measurement and on-demand trim using inherited API. Three visual profiles, persistent frame-time baseline, frame gap count, renderer heap and startup measurements, diagnostic copy, optional compact reading, background memory trim switch, paged searchable plugin inventory. No always-on telemetry or frame sampler. Frame cadence is not GPU FPS; JS heap is not whole-app RAM; native summed working sets can double-count shared pages. A trim may briefly cause stutter. No measured CPU/RAM or FPS gain has been established.

25 original optional plugins (all default off). Four new: Checklist, NumberStats, Duration, LineFilter. Original means independently written here, not verified globally unique. Upstream plugin parity is not guaranteed and some plugins are platform-specific. Individual plugin CPU/RAM attribution is not implemented. All custom plugin tests use mocked APIs.

## Verification
This is a branding and stability maintenance release focused on UI renaming, the custom settings page and safer rendering. The installer/cache tests and script syntax are checked locally; Windows x64 executable cross-compiled. Upstream build and live Windows/Discord integration were not run. The installer remains experimental. Source archive contains the launcher and patch kit; upstream is fetched from https://github.com/Endcord/Endcord.git and each build manifest records its revision.

## v8.0 hotfix
Accepts the revised dashboard heading in the compiled output. Reports each missing verification marker independently, and still requires the upstream updater-disabled marker. Choose Install / Update to build and cache this release. Existing cached builds and settings are preserved.

## v8.0 startup hotfix
Reinstates the native main settings tab, moves the custom dashboard to Performance Center, uses the framework's lazy ErrorBoundary, and removes the unsafe blanket string rewrite. Internal plugin IDs and patch strings are unchanged. Some upstream visible labels and mascot artwork may remain. Run option 1 to rebuild; repair alone may reinstall the earlier cached build.

## v8.0 interface release
The dark minimal appearance is enabled by default and can be switched off in Performance Center. It styles Discord navigation, chat surfaces, composer and user controls without targeting profile effects, avatar decorations, banners, badges or message media. The inherited mod pages and toolbar use a separate graphite/teal palette. The built-in theme preset and shared branding artwork are patched, as are plugin-card display labels and translated descriptions; real plugin IDs are retained for saved settings. The upstream support links are explicitly identified as upstream credits. The end-of-list mascot popup is suppressed at its source. Preference persistence uses the inherited DataStore API, with an in-memory fallback if it is unavailable. Build output is summarized in the console; full unmodified diagnostics are kept in build-details.log. Full Discord rendering is not verified; theme overrides and upstream changes may affect coverage. This is a CSS redesign, not a replacement Discord renderer.

## v8.2 UI cleanup
Removes the promotional donation/star card from General settings while preserving the upstream source link, contributor recognition, About credits and licenses. Adds spacing after the mascot header and between the mascot title and subtitle. Use Install / Update, not Repair, to rebuild the UI.

## v8.2 appearance and changelog cleanup
Removes the automatic Discord-wide minimal stylesheet and its preference/toggle, including rules affecting Friends, Active Now, chat, member list, channels and composer. The earlier default skin is no longer applied even if it was enabled in v8.1. The separate mod settings palette remains. Theme Studio, QuickCSS and manually installed themes are retained; choose Back to Discord's look in Theme Studio if you want to reset an existing chosen design. The redesigned Studio retains presets, colors, fonts, corners, glass, scrollbars, flat mode, sharing and export. Its sliders are controlled by the current design rather than initial values. The Patch Helper entry is removed from settings navigation. What's New shows NexusCord's own v8.2 changes rather than upstream release announcements. Upstream source and credits remain in About/source. This is a locally tested patch kit; actual Discord render and upstream build remain unverified.

## v8.5 shared badges
Adds NexusSharedBadges, an optional profile-badge renderer with PNG, GIF and WebP support and a separate static, administrator-managed registry. No hosted registry is supplied or assumed. See `badge-registry/README.md` for publication and client setup. This feature does not unlock any paid upstream or Discord entitlement. All other appearance and installer behavior is unchanged from v8.2.

## Badge file picker
Enable NexusSharedBadges, open its settings and choose a local PNG, GIF or WebP. Up to three local badges per account (48 KiB, 128 × 128). Local badges are visible only on your client; Export for sharing produces an entry for an administrator to merge into a published registry. No automatic upload or paid service.

## v8.5
Verified repeat-build reuse checks the upstream revision, patch-kit files, user plugins and Node/pnpm versions. New builds require the exact dashboard release marker. Repair still permits an earlier verified build. Badge settings add local rename, manual registry refresh and status. Local badge parsing is cached; shared data from another registry URL is not displayed. No hosted registry or automatic upload is included. Dashboard adds inventory refresh, filter reset and a selectable diagnostics report. Existing Discord themes and profile features are preserved. The notice translation removes the exact English promotional phrase while retaining license and source attribution; localized or differently structured notices are not verified.

## v8.8.0 — core profile recognition and navigation
The built-in profile-section API renders a separate text card only for Discord IDs 1516829061727649953, 1050356793219493968 and 588018851812212779. It is not an uploaded badge, not a banner, not a Discord staff credential, and does not use a registry. The upstream profile-section API is marked required; the renderer still depends on upstream Discord module patches and respects the inherited mod visibility control. Local modifications to the client can fake its own rendering; other unmodified clients use the fixed ID list.
A standalone stylesheet is imported by the core settings module and loaded with the renderer, with no plugin toggle. It shortens animation and transition delays on channel/server navigation containers and rows only and disables smooth scrolling on selected navigation list containers. No colors, borders, avatars, profile decorations, banners, badges, chat contents or message/network/cache behavior are changed. This is a visual responsiveness optimization, not measured latency reduction or guaranteed faster server responses.

## v8.8.0 owner and project credits
Full profile owner cards use a charcoal/gold design. A core nickname-renderer text label is added for compact profiles; self-account menu coverage depends on Discord using that renderer. Project owners are separately shown in every plugin detail modal, General and Performance Center/About, resolving usernames and avatars from Discord when available (at most one lookup per owner per renderer session). Original plugin authors remain credited; no authorship reassignment. The separate mobile folder contains React Native source components, not a working mobile app. Mobile and live Discord integration require additional testing.

## v8.8.0 profile correction
Uses the upstream profile-collections hooks for member and account popouts, with the existing full-profile section kept for modal/DM sidebar. Only the explicit account context may fall back to the current account. No live Discord test was possible.
