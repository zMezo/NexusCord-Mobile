# NexusCord 8.8.0 — publisher setup

Use the existing public `zMezo/NexusCord-Mobile` repository. This kit adds a Windows publisher and updates the Android publisher. It does not include a live-tested APK or a publisher-keyed precompiled EXE; GitHub builds those. Upstream source and attribution remain intact. Windows remains Discord Stable only, with existing settings and plugin pack. Mobile is still an experimental separate mod; desktop plugin parity is not claimed.

## One-time setup
1. Extract this ZIP into a new folder, then copy ONLY the included files into the existing `NexusCord-Mobile-Android-build` Git working directory. Keep its `.git` and existing `release` directory. No `.git` or private keys are in the ZIP.
2. In CMD in the existing folder run `node Generate-Update-Key.mjs`. It saves the new private key outside the repo. The earlier release key was disclosed; do not use it for this trust channel. Back up the new key securely; do not regenerate for each build.
3. Run `powershell -NoProfile -Command "Get-Content -Raw '%USERPROFILE%\NexusCord-update-v88-private.pem' | Set-Clipboard"`. Add its full contents to a NEW repository Actions secret `NEXUS_UPDATE_KEY` at https://github.com/zMezo/NexusCord-Mobile/settings/secrets/actions. Never commit the PEM. Keep the old secret only if needed for historical builds, not for new trusted updates.
4. Run these separately from CMD:
   `git add .github .gitattributes desktop overlay apply.mjs branding.test.mjs verify-release.mjs Generate-Release-Key.mjs Generate-Update-Key.mjs prepare-pc.mjs sign-pc.mjs README.md`
   `git commit -m "NexusCord 8.8.0 signed updater"`
   `git push origin main`
5. In Actions, run **NexusCord Windows signed publisher**, then **NexusCord Android signed publisher** (leave bundle_only unchecked, repository default). Explicitly running these workflows publishes to main after verification. They need Actions write permission and a non-protected branch that permits the token push. Do not launch both at once; the shared concurrency group serializes publication. GitHub raw URL caching may delay delivery; signature/hash mismatch fails closed.
6. After both succeed, the PC installer is at https://github.com/zMezo/NexusCord-Mobile/raw/main/release/NexusCord-PC.exe and Android at https://github.com/zMezo/NexusCord-Mobile/raw/main/release/NexusCord-Mobile.apk. GitHub Releases also contains corresponding source for distribution. If publication fails, do not share incomplete files.

## PC users
Install the publisher-built EXE once using option 1 with Discord fully closed. Node.js 22+ is required. The automatic updater checks at launch, downloads a newer signed installer, and applies it when Discord exits completely. It only updates an existing NexusCord-only Discord Stable installation and retains user settings. Performance Center > Updates also offers a manual check and download. Installations from before this change need one manual upgrade to enable the new behavior.

## Web Full users
Run NexusCord-Web-Full-Updater.exe and choose Install / Check for updates. This enables signed update checks at Windows sign-in by default. Load the installed extension folder once in Chrome or Edge. After an update, reload the extension if the browser is already open. You can turn off sign-in checks in the updater menu.

## Android users
Install the v8.8.0 APK once to establish the new release trust key. The previous debug-signed APK or patched client may require reinstall; back up settings first. The inherited loader checks signed JS updates on app launch. For future JS-only releases, use **bundle_only** after the first full v8.8.0 publication: it pins the previously published upstream native revision, checks the previous manifest and trusted public key, keeps the existing APK files and signs the new JS. Native changes still require a compatible APK signature and Android confirmation. Persistent native APK signing was not added: the full workflow still uses debug signing. Android behavior must be tested on a device before public distribution. No phone or emulator needed to run the CI builds, but a successful build does not prove installation or runtime behavior. Client mods may violate Discord's terms.

## Maintainer notes
For each new PC release update the version markers in the desktop source, tests, publisher scripts/workflow and embedded-build directory. The current PC publisher is fixed to v8.8.1 and does not publish automatically on every commit. The update client refuses to install versions that are not newer, invalid signatures, incorrect platform/path, oversized files and invalid hashes. The fresh release key is pinned at compile time. Do not rotate a trusted key without a deliberate migration. Keep corresponding complete source accessible for every distributed build. Never give signing secrets to contributors or third-party workflows. Review upstream changes before signing. Mobile loader/installer and desktop integration not exercised locally.

## Proposed 8.8.4 local privacy plugin update
NexusDeleteForMe and NexusBetterIgnore are optional (off by default). They hide content locally without deleting server messages or changing relationships. Hidden IDs are stored per account on the device, not synced across devices. Disabling the plugins can show hidden content again; clearing local settings loses saved IDs. Windows and Web Full are proposed as 8.8.4; Android uses the existing signed JS bundle publisher with bundle_only. Do not publish before testing on the intended clients. Web Lite is unchanged. Keep the existing NEXUS_UPDATE_KEY and release URLs.
