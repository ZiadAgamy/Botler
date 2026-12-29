import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const PORT = Number(process.env.PORT || 8080);
const DIST = process.env.DIST_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const API_URL = process.env.UPSTREAM_API || 'https://web.fluxer.app/api';
const API_ORIGIN = new URL(API_URL);
const DISCOVERY_URL = process.env.UPSTREAM_DISCOVERY || 'https://fluxer.com/.well-known/fluxer';
const GATEWAY_HOST = process.env.UPSTREAM_GATEWAY_HOST || 'gateway.fluxer.com';
const MEDIA_ORIGIN = new URL(process.env.UPSTREAM_MEDIA || 'https://fluxerusercontent.com');
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN || '';
const MEDIA_VIA_PROXY = (process.env.MEDIA_VIA_PROXY || '1') === '1';

const DISCOVERY_PATHS = new Set(['/.well-known/fluxer', '/api/.well-known/fluxer', '/fx/.well-known/fluxer', '/fx/well-known/fluxer']);
const API_PREFIXES = ['/api/', '/fx/'];

const CONTENT_TYPES = new Map(Object.entries({
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon',
	'.wasm': 'application/wasm',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.txt': 'text/plain; charset=utf-8',
	'.xml': 'application/xml',
	'.map': 'application/json; charset=utf-8',
}));

let discoveryCache = {at: 0, body: null};

function originFor(req) {
	if (PUBLIC_ORIGIN) return PUBLIC_ORIGIN.replace(/\/+$/, '');
	const proto = req.headers['x-forwarded-proto'] || 'http';
	return `${proto}://${req.headers.host}`;
}

function forwardHeaders(req, origin, dropBrowserContext = false) {
	const headers = {};
	for (const [name, value] of Object.entries(req.headers)) {
		if (['host', 'connection', 'content-length', 'accept-encoding'].includes(name)) continue;
		headers[name] = value;
	}
	headers.host = origin.host;
	if (dropBrowserContext) {
		delete headers.origin;
		delete headers.referer;
		return headers;
	}
	headers.origin = origin.origin;
	headers.referer = origin.origin + '/';
	return headers;
}

function proxyHttp(req, res, targetUrl, origin, dropBrowserContext = false) {
	const target = new URL(targetUrl);
	const upstream = https.request({
		hostname: target.hostname,
		port: 443,
		path: target.pathname + target.search,
		method: req.method,
		headers: forwardHeaders(req, origin, dropBrowserContext),
	}, (upstreamRes) => {
		const headers = {...upstreamRes.headers};
		delete headers['set-cookie'];
		delete headers['content-security-policy'];
		delete headers['strict-transport-security'];
		res.writeHead(upstreamRes.statusCode || 502, headers);
		upstreamRes.pipe(res);
	});
	upstream.on('error', () => {
		res.writeHead(502, {'content-type': 'text/plain'});
		res.end('upstream error');
	});
	req.pipe(upstream);
}

async function serveDiscovery(req, res) {
	const now = Date.now();
	if (!discoveryCache.body || now - discoveryCache.at > 300000) {
		const upstream = await fetch(DISCOVERY_URL);
		if (!upstream.ok) {
			res.writeHead(502, {'content-type': 'text/plain'});
			res.end('discovery failed');
			return;
		}
		discoveryCache = {at: now, body: await upstream.json()};
	}
	const origin = originFor(req);
	const document = JSON.parse(JSON.stringify(discoveryCache.body));
	document.endpoints = {
		...document.endpoints,
		api: `${origin}/api`,
		api_client: `${origin}/api`,
		api_public: `${origin}/api`,
		api_transport: null,
		gateway: `${origin.replace(/^http/, 'ws')}/gw`,
		media: MEDIA_VIA_PROXY ? `${origin}/media` : document.endpoints.media,
		marketing: origin,
		webapp: origin,
	};
	res.writeHead(200, {'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*'});
	res.end(JSON.stringify(document));
}

const AUTH_ENTRY_ROOTS = ['/login', '/register', '/forgot', '/reset', '/verify', '/authorize-ip', '/wasntme'];
const AUTH_ENTRY_CODE_ROOTS = ['/invite/', '/gift/', '/theme/'];

function isAuthEntryPath(pathname) {
	const path = pathname.replace(/\/+$/, '') || '/';
	for (const root of AUTH_ENTRY_ROOTS) {
		if (path === root || path.startsWith(root + '/')) return true;
	}
	for (const root of AUTH_ENTRY_CODE_ROOTS) {
		if (!path.startsWith(root)) continue;
		const rest = path.slice(root.length);
		const [code, tail] = rest.includes('/') ? [rest.slice(0, rest.indexOf('/')), rest.slice(rest.indexOf('/') + 1)] : [rest, ''];
		if (code !== '' && (tail === '' || tail === 'login')) return true;
	}
	return false;
}

function serveStatic(req, res, pathname) {
	let filePath = path.join(DIST, decodeURIComponent(pathname));
	if (!filePath.startsWith(DIST)) {
		res.writeHead(403);
		res.end('forbidden');
		return;
	}
	if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
		if (path.extname(pathname) !== '') {
			res.writeHead(404, {'content-type': 'text/plain'});
			res.end('not found');
			return;
		}
		filePath = path.join(DIST, isAuthEntryPath(pathname) ? 'auth-index.html' : 'index.html');
	}
	const ext = path.extname(filePath).toLowerCase();
	const type = CONTENT_TYPES.get(ext) || 'application/octet-stream';
	const body = fs.readFileSync(filePath);
	const immutable = pathname.startsWith('/assets/');
	res.writeHead(200, {'content-type': type, 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache'});
	res.end(body);
}

function proxyWebSocket(req, socket, head) {
	const gatewayUrl = new URL(req.url, 'http://localhost');
	const gatewayPath = gatewayUrl.pathname.startsWith('/gw') ? gatewayUrl.pathname.slice(3) || '/' : gatewayUrl.pathname;
	const pathname = `${gatewayPath}${gatewayUrl.search}`;
	const upstream = tls.connect({host: GATEWAY_HOST, port: 443, servername: GATEWAY_HOST}, () => {
		const headers = Object.entries(req.headers)
			.filter(([name]) => name !== 'host')
			.map(([name, value]) => `${name}: ${value}`)
			.join('\r\n');
		upstream.write(`${req.method} ${pathname} HTTP/1.1\r\nhost: ${GATEWAY_HOST}\r\n${headers}\r\n\r\n`);
		if (head && head.length) upstream.write(head);
		upstream.pipe(socket);
		socket.pipe(upstream);
	});
	upstream.on('error', () => socket.destroy());
	socket.on('error', () => upstream.destroy());
}

const server = http.createServer((req, res) => {
	const url = new URL(req.url, 'http://localhost');
	if (req.method === 'OPTIONS') {
		res.writeHead(204, {
			'access-control-allow-origin': originFor(req),
			'access-control-allow-credentials': 'true',
			'access-control-allow-headers': '*',
			'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
		});
		res.end();
		return;
	}
	if (DISCOVERY_PATHS.has(url.pathname)) {
		serveDiscovery(req, res).catch(() => {
			res.writeHead(502);
			res.end('discovery failed');
		});
		return;
	}
	if (url.pathname.startsWith('/media/') && MEDIA_VIA_PROXY) {
		proxyHttp(req, res, `${MEDIA_ORIGIN.origin}${url.pathname.slice(6)}${url.search}`, MEDIA_ORIGIN, true);
		return;
	}
	for (const prefix of API_PREFIXES) {
		if (url.pathname.startsWith(prefix)) {
			proxyHttp(req, res, `${API_URL}${url.pathname.slice(prefix.length - 1)}${url.search}`, API_ORIGIN);
			return;
		}
	}
	serveStatic(req, res, url.pathname);
});

server.on('upgrade', (req, socket, head) => proxyWebSocket(req, socket, head));

server.listen(PORT, () => {
	console.log(`botler listening on ${PORT}`);
});
