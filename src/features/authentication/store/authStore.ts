import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { mmkvZustandStorage } from '@utils/mmkvStorage';
import { addressesApi, queryClient, setSessionExpiredHandler, tokenStore } from '@api';
import { mergeGuestCartIntoAccount } from '@features/cart/store/guestCartStore';
import { AppAlert } from '@components/AppAlert';
import { removePushToken } from '@features/notifications/push/pushRegistration';
import { AuthStoreState } from '../auth.types';

const initialAuthState = {
	isAuthenticated: false,
	isProfilePending: false,
	isGuest: false,
	user: null,
	phoneNumber: '',
	rememberMe: false,
	fullName: '',
	email: '',
	location: {
		address: '',
		latitude: 0,
		longitude: 0,
		locality: '',
		city: '',
		pincode: '',
	},
};

type RestoredLocation = NonNullable<AuthStoreState['location']>;

async function restoreLocation(user: AuthStoreState['user']): Promise<Partial<RestoredLocation> | null> {
	try {
		const address = await addressesApi.getDefault();
		if (address?.latitude != null && address?.longitude != null) {
			return {
				address: [address.line1, address.locality, address.city].filter(Boolean).join(', '),
				latitude: address.latitude,
				longitude: address.longitude,
				locality: address.locality ?? '',
				city: address.city ?? '',
				pincode: address.pincode ?? '',
			};
		}
	} catch {
		// Fall through to the profile's own location.
	}
	if (user?.latitude != null && user?.longitude != null) {
		return {
			address: user.address ?? '',
			latitude: user.latitude,
			longitude: user.longitude,
			city: user.city ?? '',
		};
	}
	return null;
}

export const useAuthStore = create<AuthStoreState>()(
	persist(
		(set) => ({
			...initialAuthState,
			setisAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
			setPhoneNumber: (phoneNumber) => set({ phoneNumber }),
			setRememberMe: (rememberMe) => set({ rememberMe }),
			setFullName: (fullName) => set({ fullName }),
			setEmail: (email) => set({ email }),
			setLocation: (location) => set((state) => ({ location: { ...state.location, ...location } })),
			setUser: (user) => set({ user }),

			continueAsGuest: () => set({ isGuest: true }),

			signIn: async ({ accessToken, refreshToken, user, isNewUser }) => {
				tokenStore.setTokens(accessToken, refreshToken);
				// Replay the guest cart into the real one before the private app can
				// render as authenticated, so the first fetch already has it — no
				// empty-cart flash, and nothing needs clearing.
				await mergeGuestCartIntoAccount();
				// The delivery location is persisted on the phone only; after a
				// re-login restore it from the saved default address (or the
				// profile's own coordinates) so Home does not ask again.
				const restored = await restoreLocation(user);
				set({
					...(restored ? { location: { ...useAuthStore.getState().location, ...restored } } : {}),
					user,
					phoneNumber: user.phone?.replace('+91', '') ?? '',
					fullName: user.fullName ?? '',
					email: user.email ?? '',
					// A returning user with a completed profile lands straight on Home;
					// a new one is routed through the profile + location steps first.
					isProfilePending: isNewUser || user.status === 'PENDING_PROFILE',
					isAuthenticated: !isNewUser && user.status !== 'PENDING_PROFILE',
					isGuest: false,
				});
			},

			signOut: () => {
				// Stop pushes for this account on this phone. Must run before the session is cleared (it reads the token synchronously).
				void removePushToken('customer');
				tokenStore.clear();
				// Cached carts and orders belong to the previous session.
				queryClient.clear();
				set({ ...initialAuthState });
			},

			reset: () => set(initialAuthState),
		}),
		{
			name: 'auth-store',
			storage: createJSONStorage(() => mmkvZustandStorage),
			partialize: (state) => ({
				isAuthenticated: state.isAuthenticated,
				isProfilePending: state.isProfilePending,
				isGuest: state.isGuest,
				user: state.user,
				rememberMe: state.rememberMe,
				phoneNumber: state.phoneNumber,
				fullName: state.fullName,
				email: state.email,
				location: state.location,
			}),
			// "Remember me" left unchecked means the session shouldn't survive a
			// cold start — sign out the moment the persisted state comes back,
			// before anything renders off it. Checked-and-authenticated state is
			// left untouched, which is the only other case this can hydrate into.
			onRehydrateStorage: () => (state) => {
				if (state?.isAuthenticated && !state.rememberMe) {
					tokenStore.clear();
					// MMKV is synchronous, so zustand rehydrates *during* `create()`,
					// before `useAuthStore` is assigned — touching it here would hit
					// the const's temporal dead zone, leave the persisted
					// "authenticated" flag set, and strand the user in a logged-in UI
					// with no tokens. Defer the reset by a tick.
					void Promise.resolve().then(() => useAuthStore.setState({ ...initialAuthState }));
				}
			},
		},
	),
);

/**
 * When a refresh token finally expires the API client can't navigate, so it
 * calls back here and the navigation gate does the rest.
 */
setSessionExpiredHandler((reason) => {
	useAuthStore.getState().signOut();
	if (reason) {
		AppAlert.alert('Signed out', reason, [{ text: 'OK' }]);
	}
});
