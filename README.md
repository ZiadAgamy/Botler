<p align="center">
  <img src="fluxer_app/src/media/branding/icon-192.png" width="96" alt="Botler">
</p>

<h1 align="center">Botler</h1>

<p align="center">A Fluxer client that signs in with a bot token.</p>

<p align="center">
  <a href="https://github.com/ZiadAgamy/Botler/actions/workflows/botler-build.yaml"><img src="https://github.com/ZiadAgamy/Botler/actions/workflows/botler-build.yaml/badge.svg?branch=main" alt="Build status"></a>
  <img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="AGPL-3.0-or-later">
  <img src="https://img.shields.io/badge/version-0.1.0-blue.svg" alt="0.1.0">
</p>

## What it is

Botler is this fork of [fluxerapp/fluxer](https://github.com/fluxerapp/fluxer), with the email and
password sign-in replaced by a bot token.

The client is the whole program, not a wrapper. Servers, channels, messages, threads, reactions,
search and settings all come from the real client code, talking to Fluxer's own API.

## Using it

Open [botler.fluxer.my](https://botler.fluxer.my), paste a bot token, press Sign in.

A bot token is the application id and the bot secret from your application's Bot page on Fluxer,
written as `id.secret`. Botler signs in as that bot, so the servers, channels and messages it shows
are what the bot can see, and anything it sends comes from the bot. The token stays in the browser.

Voice is out of scope. Fluxer refuses voice sessions for bots, so the voice button is there and does
nothing.

## How it is built and served

The build and the serving are split, on purpose.

**GitHub Actions builds the client.** Every push to `main` runs
`.github/workflows/botler-build.yaml`. It installs the Rust toolchain with the
`wasm32-unknown-unknown` target, Node 26 and pnpm, builds the wasm packages, runs the production
build, and then force-pushes the result to the `vercel-dist` branch.

**Vercel only serves it.** The Vercel project tracks `vercel-dist` as its production branch, with no
build command and no install command, so a push there is a deployment of files that already exist.

The reason for the split: the client's wasm is produced by the repository's own Rust build tool, and
that needs a clang which targets wasm32. Vercel's build image has no such clang, so a build there
cannot produce the real client. Building in Actions and serving the output keeps the client exactly
what it is when you build it locally.

A deployment is three things:

- the built client at the root of `vercel-dist`
- `api/proxy.js`, one small function that answers `/.well-known/fluxer` with this origin's endpoints
  so the client learns where its API is, and forwards `/api`, `/media` and `/fx` to Fluxer with this
  origin standing in for Fluxer's own web origin
- `vercel.json`, which routes `/api`, `/media` and `/fx` to that function, maps the auth routes onto
  the auth shell, and sends every other path to the client

The API goes through the function rather than a plain rewrite because Fluxer rejects every request
that is not a `GET` unless its `Origin` is one of Fluxer's own web origins. The function rewrites
`Origin` and `Referer` to `https://web.fluxer.app` before forwarding, so writes from this origin are
accepted.

The gateway is not proxied. The client opens `wss://gateway.fluxer.com` directly.

The repository also carries two earlier ways to serve the client, a Cloudflare Worker in
`botler/worker` and a Node server in `botler/container`. The live site uses neither.

### Building it yourself

Needs Rust with the `wasm32-unknown-unknown` target, Node 26 and pnpm. The repository's own build
tool is a Rust program, so a plain Node install is not enough.

```sh
git clone git@github.com:ZiadAgamy/Botler.git
cd Botler
pnpm install --frozen-lockfile
pnpm --filter fluxer_app build
```

The result is `fluxer_app/dist`. Pushing to `main` builds it on GitHub's machines as well.

Build-time settings:

| Variable | Meaning |
| --- | --- |
| `BUILD_CHANNEL` | `stable` or `canary` |
| `BUILD_VERSION` | the version string the client shows, and the one its service worker is stamped with |
| `PUBLIC_STATIC_CDN_ENDPOINT` | where the shared static bundle (emoji, avatars) is served from |

## What this fork changes

| Area | Change |
| --- | --- |
| Sign-in | the email and password form and the account screens are gone; one bot-token field replaces them |
| Branding | every bundled Fluxer mark and wordmark is replaced by the Botler mark, the favicon and web manifest icons are ours, and the page title and app names read Botler |
| API | the client talks to Fluxer through its own origin, so it is one address with no cross-origin requests |
| Hosting | built on GitHub Actions, served by Vercel from the `vercel-dist` branch |
| Attachments | files up to 25 MB send; a send that has to be retried keeps one nonce, and Fluxer answers a repeated nonce with the message it already made, so nothing posts twice |
| Self-update | every build carries its commit, so the service worker's address and caches change and the next load asks the network for the shell before falling back to the cached copy |

## Licence

AGPL-3.0-or-later, inherited from upstream. Botler is a modified version of Fluxer; the source of
this fork is the corresponding source.

Not affiliated with Fluxer Platform AB. Botler uses its own name and marks; Fluxer's own trademarks
and artwork belong to Fluxer Platform AB and are not used here.
