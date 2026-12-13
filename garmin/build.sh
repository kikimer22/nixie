#!/usr/bin/env bash
set -euo pipefail

GARMIN_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
DEVICE="${CONNECTIQ_DEVICE:-fenix9pro47mm}"
DEVELOPER_KEY="${CONNECTIQ_DEVELOPER_KEY:-$GARMIN_DIR/developer_key.der}"
SDK="${CONNECTIQ_SDK:-}"

if [[ -z "$SDK" ]]; then
    SDK_ROOT="${CONNECTIQ_SDK_ROOT:-$HOME/Library/Application Support/Garmin/ConnectIQ/Sdks}"
    LATEST_COMPILER="$(
        find "$SDK_ROOT" -maxdepth 3 -path '*/connectiq-sdk-mac-*/bin/monkeyc' -type f -perm -111 2>/dev/null \
            | { sort -V 2>/dev/null || sort; } \
            | tail -n 1 || true
    )"
    if [[ -n "$LATEST_COMPILER" ]]; then
        SDK="${LATEST_COMPILER%/bin/monkeyc}"
    fi
fi

if [[ -z "$SDK" || ! -x "$SDK/bin/monkeyc" ]]; then
    printf 'Connect IQ SDK not found. Set CONNECTIQ_SDK to the SDK directory.\n' >&2
    exit 1
fi

if [[ ! -f "$DEVELOPER_KEY" ]]; then
    printf 'Developer key not found at %s. Set CONNECTIQ_DEVELOPER_KEY or add garmin/developer_key.der.\n' "$DEVELOPER_KEY" >&2
    exit 1
fi

mkdir -p "$GARMIN_DIR/bin"
cd "$GARMIN_DIR"
"$SDK/bin/monkeyc" -f monkey.jungle -d "$DEVICE" -o bin/NixiePro.prg -y "$DEVELOPER_KEY" -l 3