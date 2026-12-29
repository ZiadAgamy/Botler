interface Env {
	UPSTREAM_API: string;
	UPSTREAM_GATEWAY: string;
	UPSTREAM_MEDIA: string;
	PUBLIC_ORIGIN: string;
	MEDIA_VIA_PROXY: string;
	ASSETS: {fetch: (request: Request) => Promise<Response>};
}

const DISCOVERY_PATHS = new Set(['/.well-known/fluxer', '/api/.well-known/fluxer', '/fx/.well-known/fluxer', '/fx/well-known/fluxer']);
const API_PREFIXES = ['/api/', '/fx/'];
const GATEWAY_PATHS = new Set(['/gw', '/gw/']);
const MEDIA_PREFIX = '/media/';

const FORWARDED_REQUEST_HEADERS = [
	'accept',
	'accept-language',
	'authorization',
	'content-type',
	'user-agent',
	'x-fluxer-locale',
	'x-fluxer-client-version',
	'x-super-properties',
	'if-none-match',
	'range',
];

const DROPPED_RESPONSE_HEADERS = [
	'content-security-policy',
	'content-security-policy-report-only',
	'strict-transport-security',
	'set-cookie',
	'clear-site-data',
	'content-encoding',
	'content-length',
	'transfer-encoding',
	'connection',
];

function trimTrailingSlash(value: string): string {
	return value.replace(/\/+$/u, '');
}

function originOf(env: Env): string {
	return trimTrailingSlash(env.PUBLIC_ORIGIN);
}

function gatewayOrigin(env: Env): string {
	return originOf(env).replace(/^https:/u, 'wss:').replace(/^http:/u, 'ws:');
}

function proxyRequestHeaders(request: Request, upstreamOrigin: string): Headers {
	const headers = new Headers();
	for (const name of FORWARDED_REQUEST_HEADERS) {
		const value = request.headers.get(name);
		if (value !== null) {
			headers.set(name, value);
		}
	}
	headers.set('origin', upstreamOrigin);
	headers.set('referer', `${upstreamOrigin}/`);
	return headers;
}

function cleanResponseHeaders(response: Response): Headers {
	const headers = new Headers(response.headers);
	for (const name of DROPPED_RESPONSE_HEADERS) {
		headers.delete(name);
	}
	return headers;
}

async function proxyHttp(request: Request, targetUrl: string, upstreamOrigin: string): Promise<Response> {
	const init: RequestInit = {
		method: request.method,
		headers: proxyRequestHeaders(request, upstreamOrigin),
		redirect: 'manual',
	};
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		init.body = await request.arrayBuffer();
	}
	const upstream = await fetch(targetUrl, init);
	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: cleanResponseHeaders(upstream),
	});
}

async function proxyWebSocket(request: Request, targetUrl: string, upstreamOrigin: string): Promise<Response> {
	const headers = new Headers(request.headers);
	headers.set('origin', upstreamOrigin);
	headers.delete('host');
	const upstream = await fetch(targetUrl, {method: 'GET', headers});
	if (upstream.webSocket === null) {
		return new Response('gateway did not accept the websocket upgrade', {status: 502});
	}
	return new Response(null, {status: 101, webSocket: upstream.webSocket});
}

interface DiscoveryDocument {
	endpoints: Record<string, unknown>;
	[key: string]: unknown;
}

function rewriteDiscovery(document: DiscoveryDocument, env: Env): DiscoveryDocument {
	const origin = originOf(env);
	const media = env.MEDIA_VIA_PROXY === '1' ? `${origin}/media` : trimTrailingSlash(env.UPSTREAM_MEDIA);
	const endpoints: Record<string, unknown> = {
		...document.endpoints,
		api: `${origin}/api`,
		api_client: `${origin}/api`,
		api_public: `${origin}/api`,
		api_transport: null,
		gateway: `${gatewayOrigin(env)}/gw`,
		media,
		upload_relay: null,
		marketing: origin,
		webapp: origin,
		admin: null,
		docs: null,
	};
	return {...document, endpoints};
}

async function serveDiscovery(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
	const cacheKey = new Request(`${originOf(env)}/__botler_discovery_cache`, {method: 'GET'});
	const cached = await caches.default.match(cacheKey);
	let document: DiscoveryDocument | null = null;
	if (cached !== null) {
		document = (await cached.json()) as DiscoveryDocument;
	} else {
		const upstreamUrl = `${trimTrailingSlash(env.UPSTREAM_API).replace(/\/api$/u, '')}/.well-known/fluxer`;
		const upstream = await fetch(upstreamUrl, {headers: {accept: 'application/json'}});
		if (!upstream.ok) {
			return new Response('upstream discovery failed', {status: 502});
		}
		document = (await upstream.json()) as DiscoveryDocument;
		const toCache = new Response(JSON.stringify(document), {
			headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=300'},
		});
		ctx.waitUntil(caches.default.put(cacheKey, toCache));
	}
	const body = JSON.stringify(rewriteDiscovery(document, env));
	return new Response(body, {
		status: 200,
		headers: {
			'content-type': 'application/json',
			'cache-control': 'no-store',
			'access-control-allow-origin': '*',
		},
	});
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		const upstreamApi = trimTrailingSlash(env.UPSTREAM_API);
		const upstreamOrigin = new URL(upstreamApi).origin;

		if (request.method === 'OPTIONS') {
			return new Response(null, {
				status: 204,
				headers: {
					'access-control-allow-origin': originOf(env),
					'access-control-allow-credentials': 'true',
					'access-control-allow-headers': '*',
					'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
				},
			});
		}

		if (DISCOVERY_PATHS.has(url.pathname)) {
			return serveDiscovery(request, env, ctx);
		}

		if (GATEWAY_PATHS.has(url.pathname) || url.pathname.startsWith('/gw/')) {
			const gatewayPath = url.pathname.replace(/^\/gw/u, '') || '/';
			const target = `${trimTrailingSlash(env.UPSTREAM_GATEWAY)}${gatewayPath}${url.search}`;
			return proxyWebSocket(request, target, new URL(trimTrailingSlash(env.UPSTREAM_GATEWAY).replace(/^wss:/u, 'https:').replace(/^ws:/u, 'http:')).origin);
		}

		if (url.pathname.startsWith(MEDIA_PREFIX) && env.MEDIA_VIA_PROXY === '1') {
			const target = `${trimTrailingSlash(env.UPSTREAM_MEDIA)}${url.pathname.slice(MEDIA_PREFIX.length - 1)}${url.search}`;
			return proxyHttp(request, target, new URL(trimTrailingSlash(env.UPSTREAM_MEDIA)).origin);
		}

		for (const prefix of API_PREFIXES) {
			if (url.pathname.startsWith(prefix)) {
				const target = `${upstreamApi}${url.pathname.slice(prefix.length - 1)}${url.search}`;
				return proxyHttp(request, target, upstreamOrigin);
			}
		}

		return env.ASSETS.fetch(request);
	},
};
