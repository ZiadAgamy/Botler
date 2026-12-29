// SPDX-License-Identifier: AGPL-3.0-or-later

import {Routes} from '@app/app/Routes';
import type {RuntimeConfigSnapshot} from '@app/features/app/state/InstanceSnapshotStore';
import * as AuthenticationCommands from '@app/features/auth/commands/AuthenticationCommands';
import AuthFormField from '@app/features/auth/flow/AuthFormField';
import {AuthRuntimeTargetGate} from '@app/features/auth/flow/AuthRuntimeTargetGate';
import {AuthActions, AuthStep} from '@app/features/auth/flow/AuthStep';
import {QuietButton} from '@app/features/auth/flow/QuietButton';
import {useAuthPresentation} from '@app/features/auth/flow/useAuthPresentation';
import {AuthCardVariant} from '@app/features/auth/state/AuthLayoutContext';
import {useAuthRuntimeTarget} from '@app/features/auth/state/AuthRuntimeTarget';
import {isBotToken, normalizeBotToken} from '@app/features/auth/utils/BotCredential';
import {SIGN_IN_EASTER_EGG_URL} from '@app/features/auth/utils/SignInEasterEgg';
import type {LoginSuccessPayload} from '@app/features/auth/state/AuthFlow';
import {HttpError} from '@app/features/platform/types/EndpointError';
import {instanceTargetFromSnapshot} from '@app/features/platform/transport/InstanceHTTP';
import {Button} from '@app/features/ui/button/Button';
import * as FormUtils from '@app/lib/forms';
import {msg} from '@lingui/core/macro';
import type {I18n} from '@lingui/core';
import {Trans, useLingui} from '@lingui/react/macro';
import {observer} from 'mobx-react-lite';
import {type FormEvent, useState} from 'react';

const TOKEN_LABEL_DESCRIPTOR = msg({
	message: 'Bot token',
	comment: 'Label of the field where someone pastes their Fluxer application bot token.',
});

const TOKEN_PLACEHOLDER_DESCRIPTOR = msg({
	message: 'application id and secret',
	comment: 'Placeholder hint for the bot token field. The token looks like an application id, a dot, then a secret.',
});

const RATE_LIMITED_DESCRIPTOR = msg({
	message: 'Fluxer is limiting sign-ins from this client right now. Try again in about a minute.',
	comment: 'Error shown when Fluxer rate limits the request that checks a bot token.',
});

const RATE_LIMITED_FOR_DESCRIPTOR = msg({
	message: 'Fluxer is limiting sign-ins from this client right now. Try again in about {minutes} minutes.',
	comment: 'Error shown when Fluxer rate limits a bot token check and says how long to wait. minutes is a whole number.',
});

function rateLimitMessage(i18n: I18n, failure: HttpError): string {
	const retryAfter = Number(failure.responseHeaders?.['retry-after']);
	if (!Number.isFinite(retryAfter) || retryAfter <= 0) {
		return i18n._(RATE_LIMITED_DESCRIPTOR);
	}
	const minutes = Math.max(1, Math.ceil(retryAfter / 60));
	return i18n._(RATE_LIMITED_FOR_DESCRIPTOR, {minutes});
}

const TOKEN_REFUSED_DESCRIPTOR = msg({
	message: 'Fluxer refused that token. Check that it is the current token for the application, and that the application still exists.',
	comment: 'Error shown when Fluxer answers that a bot token is not valid.',
});

const INVALID_TOKEN_DESCRIPTOR = msg({
	message: 'That does not look like a bot token. It should look like an application id, a dot, then a long secret.',
	comment: 'Error shown when the pasted bot token does not have the expected shape.',
});

interface BotTokenFormProps {
	readonly runtimeSnapshot: RuntimeConfigSnapshot;
	readonly onLoginComplete?: (payload: LoginSuccessPayload) => Promise<void> | void;
	readonly redirectPath?: string | null;
}

const BotTokenContent = observer(function BotTokenContent({
	runtimeSnapshot,
	onLoginComplete,
	redirectPath = Routes.ME,
}: BotTokenFormProps) {
	const {i18n} = useLingui();
	const runtimeTarget = useAuthRuntimeTarget();
	const [token, setToken] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const handleEasterEgg = () => {
		if (SIGN_IN_EASTER_EGG_URL === '') return;
		window.open(SIGN_IN_EASTER_EGG_URL, '_blank', 'noopener,noreferrer');
	};
	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (busy) return;
		const value = normalizeBotToken(token);
		if (!isBotToken(value)) {
			setError(i18n._(INVALID_TOKEN_DESCRIPTOR));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			const payload = await AuthenticationCommands.loginWithBotToken(
				value,
				instanceTargetFromSnapshot(runtimeSnapshot),
			);
			if (onLoginComplete != null) {
				await onLoginComplete(payload);
			} else {
				await AuthenticationCommands.completeLogin({...payload, runtimeSnapshot}, {redirectPath});
				runtimeTarget.reset();
			}
		} catch (failure) {
			if (!AuthenticationCommands.showAccountRestriction(failure)) {
				if (failure instanceof HttpError && failure.status === 429) {
					setError(rateLimitMessage(i18n, failure));
				} else if (failure instanceof HttpError && (failure.status === 401 || failure.status === 403)) {
					setError(i18n._(TOKEN_REFUSED_DESCRIPTOR));
				} else {
					setError(FormUtils.extractErrorMessage(i18n, failure));
				}
			}
		} finally {
			setBusy(false);
		}
	};
	return (
		<AuthStep
			title={<Trans>Sign in with a bot token</Trans>}
			subtitle={
				<Trans>
					Paste the token from your application's Bot page. Botler signs in as that bot, so everything it can see and do
					is what the bot can see and do.
				</Trans>
			}
			focusHeading
			data-flx="auth.bot-token-page.step"
		>
			<form onSubmit={handleSubmit} data-flx="auth.bot-token-page.form">
				<AuthFormField
					name="bot_token"
					label={i18n._(TOKEN_LABEL_DESCRIPTOR)}
					value={token}
					error={error ?? undefined}
					placeholder={i18n._(TOKEN_PLACEHOLDER_DESCRIPTOR)}
					autoComplete="off"
					autoCapitalize="off"
					autoCorrect="off"
					spellCheck={false}
					onChange={setToken}
					data-flx="auth.bot-token-page.token-field"
				/>
				<AuthActions
					primary={
						<Button type="submit" submitting={busy} fitContainer data-flx="auth.bot-token-page.submit">
							<Trans>Sign in</Trans>
						</Button>
					}
					secondary={
						<QuietButton onClick={handleEasterEgg} data-flx="auth.bot-token-page.other-ways">
							<Trans>Other ways to sign in</Trans>
						</QuietButton>
					}
					data-flx="auth.bot-token-page.actions"
				/>
			</form>
		</AuthStep>
	);
});

export const BotTokenForm = observer(function BotTokenForm({runtimeSnapshot, onLoginComplete}: BotTokenFormProps) {
	return <BotTokenContent runtimeSnapshot={runtimeSnapshot} onLoginComplete={onLoginComplete} />;
});

export const BotTokenPage = observer(function BotTokenPage() {
	useAuthPresentation({variant: AuthCardVariant.COMPACT});
	return (
		<AuthRuntimeTargetGate data-flx="auth.bot-token-page.runtime-target-gate">
			{(runtimeSnapshot) => (
				<BotTokenContent runtimeSnapshot={runtimeSnapshot} />
			)}
		</AuthRuntimeTargetGate>
	);
});
