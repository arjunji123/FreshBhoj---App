import type { OrderStatus } from '@api/types';

export const POLL_BASE_MS = 10_000;
export const POLL_MAX_MS = 60_000;

/** DELIVERED and CANCELLED never change again, so polling stops for good. */
export const isTerminalStatus = (status?: OrderStatus | null) => status === 'DELIVERED' || status === 'CANCELLED';

/**
 * Delay before the next tracking poll: 10 s, growing x1.5 for every poll that found nothing new, doubling for
 * every consecutive failure, never above 60 s. Anything new resets `unchanged` to 0, so it snaps back to 10 s.
 */
export function nextPollDelay(unchanged: number, failures = 0): number {
  const grown = POLL_BASE_MS * Math.pow(1.5, Math.max(0, unchanged));
  const penalised = grown * Math.pow(2, Math.max(0, failures));
  return Math.min(POLL_MAX_MS, Math.round(penalised));
}

/** Cheap fingerprint of what the screen shows, to tell "changed" from "same again". */
export function trackingSignature(data: { status: OrderStatus; tracking?: { steps?: Array<{ isDone: boolean }> }; deliveryPartner?: { id: string } | null; hasUnreadKitchenMessages?: boolean }): string {
  const done = data.tracking?.steps?.filter((s) => s.isDone).length ?? 0;
  return `${data.status}|${done}|${data.deliveryPartner?.id ?? ''}|${data.hasUnreadKitchenMessages ? 1 : 0}`;
}
