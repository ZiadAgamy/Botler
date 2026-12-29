// SPDX-License-Identifier: AGPL-3.0-or-later

import {BotTokenForm} from '@app/features/auth/components/pages/BotTokenPage';
import type {AccountSwitcherAuthPurpose} from '@app/features/auth/components/accounts/account_switcher_modal/AccountSwitcherAuthTypes';
import type {StepTitleChangeHandler} from '@app/features/auth/flow/useReportStepTitle';
import type {LoginSuccessPayload} from '@app/features/auth/state/AuthFlow';
import {AuthRuntimeTargetProvider, type AuthRuntimeTarget} from '@app/features/auth/state/AuthRuntimeTarget';
import type React from 'react';

interface AccountSwitcherLoginStepProps {
	readonly purpose: AccountSwitcherAuthPurpose;
	readonly redirectAfterLogin: string | null;
	readonly runtimeTarget: AuthRuntimeTarget;
	readonly title: string | null;
	readonly onBackActionChange: (action: (() => void) | null) => void;
	readonly onStepTitleChange: StepTitleChangeHandler | null;
	readonly onForgotPassword: () => void;
	readonly onLoginComplete: (payload: LoginSuccessPayload) => Promise<void> | void;
	readonly onRegister: () => void;
}

export function AccountSwitcherLoginStep({
	runtimeTarget,
	onLoginComplete,
}: AccountSwitcherLoginStepProps): React.ReactElement | null {
	const runtimeSnapshot = runtimeTarget.snapshot;
	if (runtimeSnapshot == null) {
		return null;
	}
	return (
		<AuthRuntimeTargetProvider target={runtimeTarget}>
			<BotTokenForm runtimeSnapshot={runtimeSnapshot} onLoginComplete={onLoginComplete} />
		</AuthRuntimeTargetProvider>
	);
}
