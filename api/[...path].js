export const config = {runtime: 'edge'};

const UPSTREAM_API = 'https://web.fluxer.app/api';
const UPSTREAM_MEDIA = 'https://fluxerusercontent.com';
const UPSTREAM_DISCOVERY = 'https://fluxer.com/.well-known/fluxer';
const UPSTREAM_GATEWAY = 'wss://gateway.fluxer.com';

const API_FORWARD_HEADERS = [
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

const DISCOVERY_PATHS = new Set(['/.well-known/fluxer', '/api/.well-known/fluxer', '/fx/.well-known/fluxer']);

let discoveryCache = {at: 0, body: null};

function originOf(request) {
	const proto = request.headers.get('x-forwarded-proto') ?? 'https';
	const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? 'localhost';
	return `${proto}://${host}`;
}

function trimTrailingSlash(value) {
	return value.replace(/\/+$/u, '');
}

function forwardedHeaders(request, upstreamOrigin, withBrowserContext) {
	const headers = new Headers();
	for (const name of API_FORWARD_HEADERS) {
		const value = request.headers.get(name);
		if (value !== null) headers.set(name, value);
	}
	if (withBrowserContext) {
		headers.set('origin', upstreamOrigin);
		headers.set('referer', `${upstreamOrigin}/`);
	}
	return headers;
}

function cleanResponseHeaders(response) {
	const headers = new Headers(response.headers);
	for (const name of DROPPED_RESPONSE_HEADERS) headers.delete(name);
	headers.set('access-control-allow-origin', '*');
	headers.set('access-control-allow-credentials', 'true');
	return headers;
}

async function proxyHttp(request, targetUrl, upstreamOrigin, withBrowserContext) {
	const init = {
		method: request.method,
		headers: forwardedHeaders(request, upstreamOrigin, withBrowserContext),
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

async function serveDiscovery(request) {
	const now = Date.now();
	if (discoveryCache.body === null || now - discoveryCache.at > 300000) {
		const upstream = await fetch(UPSTREAM_DISCOVERY, {headers: {accept: 'application/json'}});
		if (!upstream.ok) return new Response('upstream discovery failed', {status: 502});
		discoveryCache = {at: now, body: await upstream.json()};
	}
	const origin = originOf(request);
	const document = JSON.parse(JSON.stringify(discoveryCache.body));
	document.endpoints = {
		...document.endpoints,
		api: `${origin}/api`,
		api_client: `${origin}/api`,
		api_public: `${origin}/api`,
		api_transport: null,
		gateway: UPSTREAM_GATEWAY,
		media: `${origin}/media`,
		marketing: origin,
		webapp: origin,
	};
	return new Response(JSON.stringify(document), {
		status: 200,
		headers: {
			'content-type': 'application/json',
			'cache-control': 'no-store',
			'access-control-allow-origin': '*',
		},
	});
}

export default async function handler(request) {
	const url = new URL(request.url);
	const pathname = url.pathname;

	if (request.method === 'OPTIONS') {
		return new Response(null, {
			status: 204,
			headers: {
				'access-control-allow-origin': originOf(request),
				'access-control-allow-credentials': 'true',
				'access-control-allow-headers': '*',
				'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
			},
		});
	}

	if (DISCOVERY_PATHS.has(pathname)) return serveDiscovery(request);

	if (pathname.startsWith('/api/media/')) {
		const target = `${trimTrailingSlash(UPSTREAM_MEDIA)}${pathname.slice('/api/media'.length)}${url.search}`;
		return proxyHttp(request, target, new URL(UPSTREAM_MEDIA).origin, false);
	}

	if (pathname.startsWith('/media/')) {
		const target = `${trimTrailingSlash(UPSTREAM_MEDIA)}${pathname.slice('/media'.length)}${url.search}`;
		return proxyHttp(request, target, new URL(UPSTREAM_MEDIA).origin, false);
	}

	for (const prefix of ['/api/fx/', '/api/', '/fx/']) {
		if (pathname.startsWith(prefix)) {
			const rest = pathname.slice(prefix.length);
			const target = `${trimTrailingSlash(UPSTREAM_API)}/${rest}${url.search}`;
			return proxyHttp(request, target, new URL(UPSTREAM_API).origin, true);
		}
	}

	return new Response('not found', {status: 404});
}
