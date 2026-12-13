#!/usr/bin/env bash
set -euo pipefail

GARMIN_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
DEVICE="${CONNECTIQ_DEVICE:-fenix9pro47mm}"
SIMULATOR_DEVICE="${CONNECTIQ_SIMULATOR_DEVICE:-${DEVICE}_sim}"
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

if [[ -z "$SDK" || ! -x "$SDK/bin/monkeyc" || ! -x "$SDK/bin/connectiq" || ! -x "$SDK/bin/monkeydo" ]]; then
    printf 'Connect IQ SDK with simulator tools not found. Set CONNECTIQ_SDK to the SDK directory.\n' >&2
    exit 1
fi

if [[ ! -f "$DEVELOPER_KEY" ]]; then
    printf 'Developer key not found at %s. Set CONNECTIQ_DEVELOPER_KEY or add garmin/developer_key.der.\n' "$DEVELOPER_KEY" >&2
    exit 1
fi

mkdir -p "$GARMIN_DIR/bin"
cd "$GARMIN_DIR"
"$SDK/bin/monkeyc" -f monkey.jungle -d "$SIMULATOR_DEVICE" -o bin/NixiePro-simulator.prg -y "$DEVELOPER_KEY" -l 3

"$SDK/bin/connectiq"
SIMULATOR_READY=0
for attempt in {1..30}; do
    for port in 1234 1235 1236 1237 1238; do
        if nc -z -w 1 127.0.0.1 "$port" >/dev/null 2>&1; then
            SIMULATOR_READY=1
            break 2
        fi
    done
    sleep 1
done

if [[ "$SIMULATOR_READY" -ne 1 ]]; then
    printf 'Connect IQ Simulator did not become ready. Check its window, then retry.\n' >&2
    exit 1
fi

"$SDK/bin/monkeydo" "$GARMIN_DIR/bin/NixiePro-simulator.prg" "$DEVICE"