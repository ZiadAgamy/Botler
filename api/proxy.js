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

const DROPPED_RESPONSE_HEADERS = new Set([
	'content-security-policy',
	'content-security-policy-report-only',
	'strict-transport-security',
	'set-cookie',
	'clear-site-data',
	'content-encoding',
	'content-length',
	'transfer-encoding',
	'connection',
]);

const DISCOVERY_PATHS = new Set(['/.well-known/fluxer', '/api/.well-known/fluxer', '/fx/.well-known/fluxer']);

let discoveryCache = {at: 0, body: null};

function trimTrailingSlash(value) {
	return value.replace(/\/+$/u, '');
}

function forwardedHeaders(req, upstreamOrigin, withBrowserContext) {
	const headers = {};
	for (const name of API_FORWARD_HEADERS) {
		const value = req.headers[name];
		if (value !== undefined) headers[name] = Array.isArray(value) ? value.join(', ') : value;
	}
	if (withBrowserContext) {
		headers.origin = upstreamOrigin;
		headers.referer = `${upstreamOrigin}/`;
	}
	return headers;
}

async function readBody(req) {
	const chunks = [];
	for await (const chunk of req) chunks.push(chunk);
	return chunks.length === 0 ? undefined : Buffer.concat(chunks);
}

async function proxy(req, res, targetUrl, upstreamOrigin, withBrowserContext) {
	const init = {
		method: req.method,
		headers: forwardedHeaders(req, upstreamOrigin, withBrowserContext),
		redirect: 'manual',
	};
	if (req.method !== 'GET' && req.method !== 'HEAD') {
		init.body = await readBody(req);
	}
	const upstream = await fetch(targetUrl, init);
	res.statusCode = upstream.status;
	upstream.headers.forEach((value, name) => {
		if (!DROPPED_RESPONSE_HEADERS.has(name)) res.setHeader(name, value);
	});
	res.setHeader('access-control-allow-origin', '*');
	res.setHeader('access-control-allow-credentials', 'true');
	const body = Buffer.from(await upstream.arrayBuffer());
	res.setHeader('content-length', String(body.length));
	res.end(body);
}

async function serveDiscovery(req, res, origin) {
	const now = Date.now();
	if (discoveryCache.body === null || now - discoveryCache.at > 300000) {
		const upstream = await fetch(UPSTREAM_DISCOVERY, {headers: {accept: 'application/json'}});
		if (!upstream.ok) {
			res.statusCode = 502;
			return res.end('upstream discovery failed');
		}
		discoveryCache = {at: now, body: await upstream.json()};
	}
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
	res.statusCode = 200;
	res.setHeader('content-type', 'application/json');
	res.setHeader('cache-control', 'no-store');
	res.setHeader('access-control-allow-origin', '*');
	res.end(JSON.stringify(document));
}

export default async function handler(req, res) {
	const proto = req.headers['x-forwarded-proto'] ?? 'https';
	const host = req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost';
	const origin = `${proto}://${host}`;
	const url = new URL(req.url, origin);
	const target = url.searchParams.get('p') ?? url.pathname;
	const params = new URLSearchParams(url.search);
	params.delete('p');
	const query = params.toString();
	const search = query === '' ? '' : `?${query}`;

	if (req.method === 'OPTIONS') {
		res.statusCode = 204;
		res.setHeader('access-control-allow-origin', origin);
		res.setHeader('access-control-allow-credentials', 'true');
		res.setHeader('access-control-allow-headers', '*');
		res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
		return res.end();
	}

	if (DISCOVERY_PATHS.has(target)) return serveDiscovery(req, res, origin);

	if (target.startsWith('/api/media/') || target.startsWith('/media/')) {
		const rest = target.startsWith('/api/media/') ? target.slice('/api/media'.length) : target.slice('/media'.length);
		return proxy(req, res, `${trimTrailingSlash(UPSTREAM_MEDIA)}${rest}${search}`, new URL(UPSTREAM_MEDIA).origin, false);
	}

	for (const prefix of ['/api/fx/', '/api/', '/fx/']) {
		if (target.startsWith(prefix)) {
			const rest = target.slice(prefix.length);
			return proxy(req, res, `${trimTrailingSlash(UPSTREAM_API)}/${rest}${search}`, new URL(UPSTREAM_API).origin, true);
		}
	}

	res.statusCode = 404;
	res.end('not found');
}
