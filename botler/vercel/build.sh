#!/usr/bin/env bash
set -euo pipefail

export CARGO_PROFILE_DEV_DEBUG=none
export CARGO_INCREMENTAL=0
export BUILD_CHANNEL=stable
export BUILD_VERSION="0.1.0-${VERCEL_GIT_COMMIT_SHA:-dev}"
export PUBLIC_STATIC_CDN_ENDPOINT="https://fluxerstatic.com"

if [ -d botler/prebuilt/pkgs ] && [ -n "$(ls -A botler/prebuilt/pkgs 2>/dev/null)" ]; then
	echo "using the wasm packages built on GitHub Actions"
	mkdir -p fluxer_app/pkgs
	cp -R botler/prebuilt/pkgs/. fluxer_app/pkgs/
	exec pnpm --filter fluxer_app build:prebuilt-wasm
fi

echo "no prebuilt wasm packages, building them here"
if ! command -v cargo >/dev/null 2>&1; then
	curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain 1.100.1
	. "$HOME/.cargo/env"
fi
rustup target add wasm32-unknown-unknown
if [ -z "${CC_wasm32_unknown_unknown:-}" ]; then
	wasi_url="$(curl -fsSL https://api.github.com/repos/WebAssembly/wasi-sdk/releases/latest | grep -o 'https://[^"]*x86_64-linux\.tar\.gz' | head -n 1)"
	mkdir -p "$HOME/wasi-sdk"
	curl -fsSL "$wasi_url" | tar -xz -C "$HOME/wasi-sdk" --strip-components=1
	export CC_wasm32_unknown_unknown="$HOME/wasi-sdk/bin/clang"
	export AR_wasm32_unknown_unknown="$HOME/wasi-sdk/bin/llvm-ar"
	export PATH="$HOME/wasi-sdk/bin:$PATH"
fi
exec pnpm --filter fluxer_app build
