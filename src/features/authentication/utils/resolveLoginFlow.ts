import { authApi, ApiError } from '@api';

export type LoginFlow =
  | { kind: 'blocked' }
  | { kind: 'choose' }
  | { kind: 'send'; accountType: 'KITCHEN' | 'CUSTOMER' };

/**
 * Decides what the Login screen does after "Continue". Pure of UI so it can be tested:
 *  - banned customer / suspended kitchen (and no other account to use) -> blocked, no OTP
 *  - number is both a customer and a kitchen -> chooser
 *  - otherwise send an OTP for the kitchen, or for a (possibly new) customer
 * An older backend without `/auth/identify` (404) falls back to `/auth/account-type`;
 * any other identify failure is rethrown for the caller to show.
 */
export async function resolveLoginFlow(
  phone: string,
  api: Pick<typeof authApi, 'identify' | 'accountType'> = authApi,
): Promise<LoginFlow> {
  let isUser = false;
  let isKitchen = false;
  let isBlocked = false;
  try {
    ({ isUser, isKitchen, isBlocked } = await api.identify(phone));
  } catch (identifyError) {
    if (!(identifyError instanceof ApiError) || identifyError.statusCode !== 404) throw identifyError;
    isKitchen = (await api.accountType(phone)).accountType === 'KITCHEN';
  }
  if (isBlocked && !(isUser && isKitchen)) return { kind: 'blocked' };
  if (isUser && isKitchen) return { kind: 'choose' };
  return { kind: 'send', accountType: isKitchen ? 'KITCHEN' : 'CUSTOMER' };
}
