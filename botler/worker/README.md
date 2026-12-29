# Botler proxy worker

Everything the Botler client needs from Fluxer, answered on Botler's own origin.

| Path | What happens |
| --- | --- |
| `/api/*` and `/fx/*` | proxied to `UPSTREAM_API` (`https://fluxer.com/api`) |
| `/gw`, `/gw/*` | WebSocket upgrade proxied to `UPSTREAM_GATEWAY` |
| `/media/*` | proxied to `UPSTREAM_MEDIA` when `MEDIA_VIA_PROXY = "1"` |
| `/.well-known/fluxer`, `/api/.well-known/fluxer` | Fluxer's discovery document, cached 5 minutes, with every endpoint rewritten to this origin |
| anything else | the built client, from `fluxer_app/dist` |

## Why the discovery document is rewritten

The client asks its own origin for `/.well-known/fluxer` and then talks to whatever
endpoints that document names. Fluxer's real document names `web.fluxer.app`,
`gateway.fluxer.com` and `fluxerusercontent.com`. We return the same document with
`api`, `api_client`, `api_public`, `gateway` and `media` pointed back at Botler, so the
browser only ever talks to one origin. Nothing else in the document is touched, so
limits, features, captcha and branding stay exactly as the instance reports them.

## Deploy

```sh
pnpm --filter fluxer_app build          # produces fluxer_app/dist
cd botler/worker
npx wrangler deploy                      # needs CLOUDFLARE_API_TOKEN or `wrangler login`
```

Set `PUBLIC_ORIGIN` in `wrangler.toml` to the host it is actually served from, and add the
`[[routes]]` block for that host. `UPSTREAM_*` only needs changing if Fluxer moves.
