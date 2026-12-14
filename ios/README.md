# NexusCord iOS beta

This iOS 16+ iPhone and iPad app embeds Discord Web and reuses the NexusCord Web Lite stylesheet and fox icon from this repository. Swipe horizontally between channels and chat on supported narrow layouts. Use Settings → Full desktop layout if Discord changes its layout. Close Settings to apply changes.

## Build and install

Copy ios and .github/workflows/nexus-ios.yml into the NexusCord-Mobile repository, preserving its existing web-lite folder. Push both folders together. Under Actions → NexusCord iOS, open the completed build and extract the NexusCord-iOS-unsigned artifact. The IPA requires signing before installation.

On a Mac with Xcode and XcodeGen installed, run `bash ios/build.sh` from the repository root. Open ios/NexusCord.xcodeproj, select your Apple development team, use an available bundle identifier, and run on your connected device. No Apple signing keys belong in the repository.

## Scope

No Android loader, native push service, desktop plugins or background calls. Discord can restrict embedded login or change layout selectors. Test login, keyboard, channel navigation, external links, settings persistence and sign-out on a real device before sharing. Client modifications may conflict with Discord's terms. This build does not publish a release or update the other platforms.

SPDX-License-Identifier: GPL-3.0-or-later. See ../web-lite/extension/LICENSE.
