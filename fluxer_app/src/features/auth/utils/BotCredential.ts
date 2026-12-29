// SPDX-License-Identifier: AGPL-3.0-or-later

const BOT_TOKEN_PATTERN = /^[1-9]\d{14,19}\.[A-Za-z0-9_-]{43}$/u;

const BOT_AUTHORIZATION_PREFIX = 'Bot ';

export function normalizeBotToken(input: string): string {
	const trimmed = input.trim();
	return trimmed.startsWith(BOT_AUTHORIZATION_PREFIX)
		? trimmed.slice(BOT_AUTHORIZATION_PREFIX.length).trim()
		: trimmed;
}

export function isBotToken(input: string): boolean {
	return BOT_TOKEN_PATTERN.test(normalizeBotToken(input));
}

export function botAuthorizationValue(token: string): string {
	return `${BOT_AUTHORIZATION_PREFIX}${normalizeBotToken(token)}`;
}

export function isBotCredential(credential: string): boolean {
	return credential.startsWith(BOT_AUTHORIZATION_PREFIX);
}

export function gatewayCredential(credential: string): string {
	return isBotCredential(credential) ? normalizeBotToken(credential) : credential;
}
