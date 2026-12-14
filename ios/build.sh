#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
cp ../web-lite/extension/icons/128.png fox.png
mkdir -p Assets.xcassets/AppIcon.appiconset
sips -z 1024 1024 fox.png --out Assets.xcassets/AppIcon.appiconset/icon.png
echo '{"info":{"author":"xcode","version":1}}' > Assets.xcassets/Contents.json
echo '{"images":[{"filename":"icon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > Assets.xcassets/AppIcon.appiconset/Contents.json
xcodegen generate
xcodebuild -project NexusCord.xcodeproj -scheme NexusCord -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
stage=$(mktemp -d)
mkdir "$stage/Payload"
app="$stage/Payload/NexusCord.app"
ditto build/Build/Products/Release-iphoneos/NexusCord.app "$app"
for resource in NexusCord Info.plist navigation.css mobile.js fox.png Assets.car; do test -s "$app/$resource"; done
plutil -lint "$app/Info.plist"
ditto -c -k --keepParent "$stage/Payload" NexusCord-unsigned.ipa
unzip -t NexusCord-unsigned.ipa
