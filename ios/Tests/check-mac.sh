#!/bin/bash
# Unsigned local simulator build. No Apple account or signing key is needed.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 ../tools/prepare_catalog.py --ios
plutil -lint App/Info.plist App/PrivacyInfo.xcprivacy DciDoctor.xcodeproj/project.pbxproj
xcodebuild -project DciDoctor.xcodeproj -list
derived="$(mktemp -d)"
trap 'rm -rf "$derived"' EXIT
xcodebuild -project DciDoctor.xcodeproj -scheme DciDoctor -configuration Debug \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$derived" \
    CODE_SIGNING_ALLOWED=NO build
app="$derived/Build/Products/Debug-iphonesimulator/DciDoctor.app"
cmp Web/index.html "$app/Web/index.html"
cmp parameters.pack "$app/parameters.pack"
cmp allowed.txt "$app/allowed.txt"
echo "Dci Doctor · Ολοκληρώθηκε η μεταγλώττιση για τον προσομοιωτή iOS."
