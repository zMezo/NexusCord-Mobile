# NexusCord Mobile v8.7.2 — Android branding update
Experimental Android source-build kit, based on the Endcord Mobile next branch. Original licenses and upstream credits are retained. Not a compiled APK. Desktop plugins and profile integration are not fully ported. The current Android Team plugin provides owner recognition in its own settings.

## Update your existing private development repository
Extract this ZIP directly into the existing local NexusCord-Mobile-Android-build folder, replacing existing files. The ZIP contains the project files at its root, including .github. Do not delete .git. Do not upload your private release key. From CMD inside the existing folder, run these commands separately:

```
git add .github overlay apply.mjs branding.test.mjs verify-release.mjs Generate-Release-Key.mjs README.md
git commit -m "NexusCord Mobile branding update"
git push origin main
```

If you changed your GitHub username and the old remote no longer works, use `git remote set-url origin https://github.com/YOUR_NEW_USERNAME/NexusCord-Mobile.git` before pushing. Replace YOUR_NEW_USERNAME with the real username. The existing GitHub Actions NEXUS_RELEASE_KEY secret is reused. A key disclosed outside its intended secret store should be rotated before distribution; the build still uses signed release verification. Never commit the PEM file.

## Build
Create a separate public repository (e.g. NexusCord-Mobile-Releases) with a README and default branch main. Your development repository can remain private. Open Actions > NexusCord Android experimental build > Run workflow. In the release_repository field enter the owner/repo of the PUBLIC release repository, not the private development repository. Run the workflow from main. It checks the branded package IDs and APK labels with aapt and validates signatures and hashes before uploading artifacts. A successful build verifies the produced APK labels and IDs, not runtime behavior.

## Expected artifacts
- NexusCord-Mobile.apk: installer, application ID com.nexuscord.installer; label NexusCord Installer.
- NexusCord-Loader.apk: loader, application ID com.nexuscord.loader; label NexusCord Xposed.
- nexuscord.min.js: client bundle.
- nexuscord-release.json and nexuscord-release.sig: signed manifest and signature.
- upstream-revision.txt: recorded revision.

The installed modified Discord app is configured as com.nexuscord.mobile; official Discord com.discord is unchanged. Java/Kotlin namespaces, internal framework keys, Gradle flags and actual upstream attribution may retain original names to preserve compatibility. The mobile settings headings and translated display strings are patched; some nontranslated or inherited visuals may remain. Classic is a separate upstream edition, not a NexusCord release. Do not use it to install NexusCord.

## Publish and test
Download both Actions artifacts. Keep the corresponding source and make it available to recipients as required by the inherited licenses. Publish the extracted six release files together under release/ on main in the public release repository chosen at build time. Do not rename them or edit the signed manifest. Do not upload signing secrets. The large installer APK exceeds GitHub's browser upload limit; use Git/GitHub Desktop to commit the files (GitHub's regular per-file limit still applies). The build does not automatically publish to the public repository. Until files are published at the configured URLs, the installer cannot fetch its loader/bundle.

After publication, install NexusCord-Mobile.apk on an Android test device. This is a debug-signed installer: later builds may need a reinstall unless persistent Android APK signing is configured. Its distinct package IDs mean it is not an in-place update of the previous Endcord-branded build. Do not uninstall official Discord to test. Client mods may violate Discord terms. The upstream update and loader paths require runtime testing; no full Android build or live device test was run locally for this revision.
