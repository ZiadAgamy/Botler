<img src="fluxer_app/src/media/branding/icon-192.png" width="88" align="right" alt="Botler">

# Botler

A client for [Fluxer](https://fluxer.com) that signs in with a **bot token** instead of an
email address and password.

Botler is this fork of [fluxerapp/fluxer](https://github.com/fluxerapp/fluxer). The client
is the whole program, not a wrapper: servers, channels, messages, threads, reactions,
search and settings all come from the real client code.

Not affiliated with Fluxer Platform AB. Botler uses its own name and marks; Fluxer's are
not bundled. The code is AGPL-3.0-or-later, as upstream.

## Status

| Milestone | What it means | State |
| --- | --- | --- |
| M0 | fork, build, run, log in with a normal Fluxer account | done |
| M1 | the proxy on Botler's own origin | code written, not deployed |
| M2 | sign in with a bot token | done |
| M3 | reading servers, channels and messages | done |
| M4 | sending messages | done |
| M5 | removing the account screens | done |
| M6 | upstream sync on a bot-mode branch | done |
| M7 | publishing and versioning 0.1.0 | not started |

Voice is out of scope for the first version: Fluxer refuses voice sessions for bots, so the
voice button stays where it is and does nothing.

Attachments up to 25 MB send and land in the channel. A send that has to be retried cannot post
twice: the client keeps one nonce per message, and Fluxer answers a repeated nonce with the
message it already made. The client updates itself: every build carries its commit, so the
service worker's address and caches change, and the next load asks the network for the shell
before falling back to the cached copy.

## What this fork changes

| Area | Change |
| --- | --- |
| Branding | every bundled Fluxer mark and wordmark is replaced by the Botler mark, the favicon and web manifest icons are ours, and the page title and app names read Botler |
| Hosting | `botler/worker` answers `/api`, `/fx`, `/gw`, `/media` and `/.well-known/fluxer` on Botler's own origin and serves the built client |
| Build | `.github/workflows/botler-build.yaml` builds the web client on GitHub's machines and uploads `fluxer_app/dist` |

## Build

Needs Rust with the `wasm32-unknown-unknown` target, Node 26 and pnpm. The repository's own
build tool is a Rust program, so a plain Node install is not enough.

```sh
git clone git@github.com:ZiadAgamy/Botler.git
cd Botler
pnpm install --frozen-lockfile
pnpm --filter fluxer_app build
```

The result is `fluxer_app/dist`. Pushing to `main` also builds it on GitHub Actions.

## Run

```sh
cd botler/worker
npx wrangler dev
```

`wrangler dev` serves the built client and proxies the API, the gateway and images, so the
client sees a single origin exactly as it will in production.

## Settings

Build time:

| Variable | Meaning |
| --- | --- |
| `BUILD_CHANNEL` | `stable` or `canary` |
| `BUILD_VERSION` | the version string the client shows |
| `PUBLIC_STATIC_CDN_ENDPOINT` | where the shared static bundle (emoji, avatars) is served from |

Worker, in `botler/worker/wrangler.toml`:

| Variable | Meaning |
| --- | --- |
| `UPSTREAM_API` | Fluxer's API, `https://fluxer.com/api` |
| `UPSTREAM_GATEWAY` | Fluxer's gateway, `wss://gateway.fluxer.com` |
| `UPSTREAM_MEDIA` | Fluxer's user content host |
| `PUBLIC_ORIGIN` | the origin Botler is served from |
| `MEDIA_VIA_PROXY` | `1` keeps images on our origin, `0` leaves them on Fluxer's CDN |

## Licence

AGPL-3.0-or-later, inherited from upstream. Botler is a modified version of Fluxer; the
source of this fork is the corresponding source. Fluxer's own trademarks and artwork belong
to Fluxer Platform AB and are not used here.
