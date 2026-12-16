import type {
  Approval,
  DeliveredRound,
  Result,
  TakeApprovalError,
  TakeUndeliveredRoundError,
} from '@pairview/core';

export type QuitReason = TakeUndeliveredRoundError | TakeApprovalError | 'agent-gone' | 'replaced';

export type WaitOutcome =
  | { readonly kind: 'deliver'; readonly markdown: string }
  | { readonly kind: 'approved'; readonly message: string }
  | { readonly kind: 'idle' }
  | { readonly kind: 'quit'; readonly reason: QuitReason };

export interface WaitDependencies {
  readonly takeUndeliveredRound: () => Promise<
    Result<DeliveredRound | null, TakeUndeliveredRoundError>
  >;
  readonly takeApproval: () => Promise<Result<Approval | null, TakeApprovalError>>;
  readonly exportRound: (delivered: DeliveredRound) => Promise<string>;
  readonly stopListening: () => Promise<void>;
  readonly isAgentAlive: () => boolean;
  readonly isStillWaiter: () => boolean;
  readonly now: () => number;
  readonly sleep: (milliseconds: number) => Promise<void>;
}

export interface WaitLimits {
  readonly idleMs: number;
  readonly pollMs: number;
}

export async function waitForDelivery(
  dependencies: WaitDependencies,
  { idleMs, pollMs }: WaitLimits,
): Promise<WaitOutcome> {
  const startedAt = dependencies.now();

  for (;;) {
    const quitReason = findQuitReason(dependencies);

    if (quitReason !== null) return { kind: 'quit', reason: quitReason };

    const taken = await dependencies.takeUndeliveredRound();

    if (!taken.ok) return { kind: 'quit', reason: taken.error };

    if (taken.value !== null) {
      const markdown = await dependencies.exportRound(taken.value);

      return { kind: 'deliver', markdown };
    }

    const approval = await dependencies.takeApproval();

    if (!approval.ok) return { kind: 'quit', reason: approval.error };

    if (approval.value !== null) return { kind: 'approved', message: approval.value.message };

    if (dependencies.now() - startedAt >= idleMs) {
      await dependencies.stopListening();

      return { kind: 'idle' };
    }

    await dependencies.sleep(pollMs);
  }
}

function findQuitReason({ isAgentAlive, isStillWaiter }: WaitDependencies): QuitReason | null {
  if (!isStillWaiter()) return 'replaced';

  if (!isAgentAlive()) return 'agent-gone';

  return null;
}
