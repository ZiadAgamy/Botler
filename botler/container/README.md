# Botler test container

The built client plus the same proxy the Worker does, in one small container, with a
Cloudflare quick tunnel in front so the result has a temporary https address.

Use it to try the client before any domain work. Production is the Worker in `../worker`.

## Build and run

```sh
pnpm --filter fluxer_app build
cd botler/container
docker compose up -d --build
docker compose logs tunnel | grep trycloudflare.com
```

The tunnel prints a fresh `https://<random>.trycloudflare.com` address on every start.
Open it and the client behaves exactly as it will in production: one origin, `/api`,
`/gw`, `/media` and the discovery document all answered locally.

## Size and cleanup

The image is `node:22-alpine` plus the client and a few hundred kilobytes of server code,
roughly 120 MB on disk together with `cloudflared`. Nothing is written to the host.

```sh
docker compose down
docker image prune -f
```

## Settings

| Variable | Meaning |
| --- | --- |
| `PUBLIC_ORIGIN` | leave empty to take the address from the request, which is what the tunnel needs |
| `UPSTREAM_API` | `https://fluxer.com/api` |
| `UPSTREAM_GATEWAY_HOST` | `gateway.fluxer.com` |
| `UPSTREAM_MEDIA` | `https://fluxerusercontent.com` |
| `MEDIA_VIA_PROXY` | `1` keeps images on our origin |
