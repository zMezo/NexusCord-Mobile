# NexusCord Web Full v8.8.2

This is an additive source/publishing kit, NOT an unpacked extension. It replaces the independent Lite design with the full upstream browser renderer plus NexusCord's 25 custom plugins, profile-owner integration, fox branding, settings, themes, Performance Center, backup/restore and diagnostics. Only web-compatible upstream plugins build; desktop-native memory trimming and desktop-only features are excluded. Shared badges need a configured registry. The upstream browser permissions and original author credits remain. Inspect the manifest before installing. Discord mods may violate Discord terms.

## Publish using the existing repository
Extract to `Downloads\NexusCord-Web-Full-v8.8.2`. Run each command separately:

```cmd
cd /d "%USERPROFILE%\Downloads\NexusCord-Mobile-Android-build"
```
```cmd
 git pull --ff-only origin main
```
```cmd
robocopy "%USERPROFILE%\Downloads\NexusCord-Web-Full-v8.8.2" "." /E /XD .git
```
```cmd
 git add web-full .github/workflows/web-full.yml WEB-FULL-SETUP.md
```
```cmd
 git commit -m "Add NexusCord Web Full v8.8.2"
```
```cmd
 git push origin main
```
Do not force push if pull or push fails. Robocopy exit codes 0–7 are normal. No private keys in Git. Configure the existing **NEXUS_UPDATE_KEY** GitHub secret from PC/mobile v8.8.0 (a new, never shared P-256 private key; keep it stable). Open Actions → NexusCord Web Full signed publisher → Run workflow. Leave publish checked for signed updates; uncheck for a compile-only test if you have not configured the secret. If compilation fails send the exact failed step. The workflow will not publish a build that fails the custom plugin/bundle checks.

## Install with updater (once)
After successful signed publication, download `NexusCord-Web-Full-Updater.exe` from the `web-full-v8.8.2` release. Launch, choose option 1; the helper checks a pinned signature and exact package hash. It installs to `%LOCALAPPDATA%\NexusCord-Web-Full\Extension`. Open `chrome://extensions`, enable Developer mode, disable/remove the old Lite extension, then Load unpacked and choose the installed Extension folder. Refresh Discord, open User Settings and look near the top for NexusCord Settings. Option 2 enables Windows sign-in checks; option 3 disables them. For routine updates, use option 1 or sign-in checks and reload the extension in Chrome, then refresh Discord. Do not load the build kit itself. The first migration from Lite does not carry over Lite's different storage; later full updates keep the same directory and browser storage. The updater itself is not Authenticode-signed and does not silently update Chrome.

If testing without the signing key, download the `NexusCord-Web-Full-8.8.2` artifact, extract its inner `nexuscord-web-full-8.8.2.zip`, and load the folder that directly contains `manifest.json`. This manual method does not set up the updater. Use only builds from your trusted repository.

## Future updates
Edit web-full/kit and bump web-full/version.json. Commit and push the patch, then rerun the same workflow. The full updater uses its own `web-full-release` channel and does not touch the Lite, desktop or Android builds. Don't overwrite an existing release version or change signing keys. The workflow publishes corresponding modified upstream source with the release. If a GitHub push fails after release creation, inspect the release and repository before retrying; increment the version or reconcile the partial release manually.

## Verification
Go updater tests and Windows x64 cross-compilation passed locally. The full extension has not been built or tested live: this environment cannot clone upstream or install its dependencies. The GitHub build must succeed before distributing. The browser integration checks require all 25 custom plugin names and settings labels to appear in the built bundle; presence is not a runtime guarantee. The upstream revision is recorded in the artifact. GPL-3.0-or-later.
