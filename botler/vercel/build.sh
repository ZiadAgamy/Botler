#!/usr/bin/env bash
set -euo pipefail

export CARGO_PROFILE_DEV_DEBUG=none
export CARGO_INCREMENTAL=0
export BUILD_CHANNEL=stable
export BUILD_VERSION="0.1.0-${VERCEL_GIT_COMMIT_SHA:-dev}"
export PUBLIC_STATIC_CDN_ENDPOINT="https://fluxerstatic.com"

if ! command -v cargo >/dev/null 2>&1; then
	curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain 1.100.1
	. "$HOME/.cargo/env"
fi

rustup target add wasm32-unknown-unknown

pnpm --filter fluxer_app build
