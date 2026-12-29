#!/usr/bin/env bash
set -euo pipefail

export CARGO_PROFILE_DEV_DEBUG=none
export CARGO_INCREMENTAL=0
export BUILD_CHANNEL=stable
export BUILD_VERSION="0.1.0-${VERCEL_GIT_COMMIT_SHA:-dev}"
export PUBLIC_STATIC_CDN_ENDPOINT="https://fluxerstatic.com"

if ! command -v cargo >/dev/null 2>&1; then
	echo "installing the Rust toolchain"
	curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain 1.100.1
	. "$HOME/.cargo/env"
fi
rustup target add wasm32-unknown-unknown

if [ -z "${CC_wasm32_unknown_unknown:-}" ]; then
	echo "installing a clang that can target wasm32"
	wasi_arch="x86_64-linux"
	wasi_url="$(curl -fsSL https://api.github.com/repos/WebAssembly/wasi-sdk/releases/latest | grep -o "https://[^\"]*${wasi_arch}\.tar\.gz" | head -n 1)"
	if [ -z "$wasi_url" ]; then
		echo "could not find a wasi-sdk release for ${wasi_arch}" >&2
		exit 1
	fi
	echo "using $wasi_url"
	mkdir -p "$HOME/wasi-sdk"
	curl -fsSL "$wasi_url" | tar -xz -C "$HOME/wasi-sdk" --strip-components=1
	export CC_wasm32_unknown_unknown="$HOME/wasi-sdk/bin/clang"
	export AR_wasm32_unknown_unknown="$HOME/wasi-sdk/bin/llvm-ar"
	export PATH="$HOME/wasi-sdk/bin:$PATH"
	echo "CC_wasm32_unknown_unknown=$CC_wasm32_unknown_unknown"
	"$CC_wasm32_unknown_unknown" --version | head -n 1
fi

pnpm --filter fluxer_app build
