#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bt="${BT:-${ANDROID_HOME:-}/build-tools/35.0.0}"
if [[ -n "${DCI_KEYSTORE:-}" && ! "${DCI_CERT_SHA256:-}" =~ ^[[:xdigit:]]{64}$ ]]; then
    echo 'Set DCI_CERT_SHA256 to the expected 64-digit certificate digest.' >&2
    exit 1
fi
mkdir -p build
work=$(mktemp -d "$PWD/build/compile-XXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/assets"
python3 tools/prepare_catalog.py
python3 standalone.py
python3 data/compact_pack.py "$work/assets/parameters.pack"
cp build/K9K-Obd2-Doctor.html "$work/assets/index.html"

# AndroidX merges its resources and service metadata with the phone app.
# Optionally consume a verified native-only APK from a trusted private CI run.
if [[ -n "${DCI_NATIVE_APK:-}" ]]; then
    [[ "${DCI_NATIVE_SHA256:-}" =~ ^[a-f0-9]{64}$ ]]
    [[ "$(sha256sum "$DCI_NATIVE_APK" | cut -d' ' -f1)" == "$DCI_NATIVE_SHA256" ]]
    cp "$DCI_NATIVE_APK" "$work/base.apk"
else
    gradle -p car assembleRelease
    cp car/build/outputs/apk/release/*-release-unsigned.apk "$work/base.apk"
fi
"$bt/aapt2" dump xmltree "$work/base.apk" --file AndroidManifest.xml > "$work/manifest.txt"
for required in DoctorCarService androidx.car.app.CarAppService androidx.car.app.category.IOT com.google.android.gms.car.application; do
    grep -Fq "$required" "$work/manifest.txt"
done
python3 - "$work" <<'PYAPK'
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
import sys
wd=Path(sys.argv[1])
with ZipFile(wd/'base.apk','a') as apk:
    for name in ('assets/index.html','assets/parameters.pack'):
        if name in apk.namelist(): raise ValueError('Native build should not contain '+name)
        apk.write(wd/name,name,compress_type=ZIP_STORED if name.endswith('.pack') else ZIP_DEFLATED)
PYAPK
"$bt/zipalign" -f -p 4 "$work/base.apk" "$work/aligned.apk"
"$bt/zipalign" -c 4 "$work/aligned.apk"
if [[ -z "${DCI_KEYSTORE:-}" ]]; then
    cp "$work/aligned.apk" build/Dci-Doctor-unsigned.apk
    echo 'Έτοιμο χωρίς υπογραφή στο build/Dci-Doctor-unsigned.apk'
    exit 0
fi
# If DCI_STOREPASS is absent apksigner prompts privately at the terminal.
password_args=()
if [[ -n "${DCI_STOREPASS:-}" ]]; then
    password_args=(--ks-pass env:DCI_STOREPASS --key-pass env:DCI_STOREPASS)
fi
alias_args=()
if [[ -n "${DCI_KEY_ALIAS:-}" ]]; then
    alias_args=(--ks-key-alias "$DCI_KEY_ALIAS")
fi
"$bt/apksigner" sign --ks "$DCI_KEYSTORE" "${alias_args[@]}" \
    "${password_args[@]}" --out "$work/signed.apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$work/signed.apk" > "$work/cert.txt"
if ! grep -Fxiq "Signer #1 certificate SHA-256 digest: $DCI_CERT_SHA256" "$work/cert.txt"; then
    echo 'Unexpected signing certificate.' >&2
    exit 1
fi
grep -Fxq "Number of signers: 1" "$work/cert.txt"
"$bt/zipalign" -c 4 "$work/signed.apk"
mv "$work/signed.apk" build/Dci-Doctor.apk
echo 'Υπογεγραμμένο APK στο build/Dci-Doctor.apk'
