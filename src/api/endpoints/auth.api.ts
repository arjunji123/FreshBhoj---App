import { ApiError, apiClient } from '../client';
import { uploadFileDirect, type DirectSignResult, type UploadedFile } from '../../utils/directUpload';
import type { AuthTokens, UserProfile, VerifyOtpResult } from '../types';

/** Backend validates with `IsMobilePhone('en-IN')`, which wants E.164. */
export const toE164 = (phone: string): string => {
  const digits = phone.replace(/\D/g, '').slice(-10);
  return `+91${digits}`;
};

export const authApi = {
  /** Single-screen login: resolves which OTP flow a phone belongs to before any OTP is sent. */
  accountType: (phone: string) =>
    apiClient.post<{ accountType: 'KITCHEN' | 'CUSTOMER' }>(
      '/auth/account-type',
      { phone: toE164(phone) },
      { skipAuth: true },
    ),

  /** Unified lookup: which accounts exist for this phone (a number can be both a customer and a kitchen). */
  identify: (phone: string) =>
    apiClient.post<{ isUser: boolean; isKitchen: boolean; isBlocked: boolean; kitchenStatus?: string }>(
      '/auth/identify',
      { phone: toE164(phone) },
      { skipAuth: true },
    ),

  sendOtp: (phone: string) =>
    apiClient.post<{ expiresInMinutes: number; devOtp?: string }>(
      '/auth/otp/send',
      { phone: toE164(phone) },
      { skipAuth: true },
    ),

  verifyOtp: (phone: string, otp: string) =>
    apiClient.post<VerifyOtpResult>(
      '/auth/otp/verify',
      { phone: toE164(phone), otp },
      { skipAuth: true },
    ),

  refresh: (refreshToken: string) =>
    apiClient.post<AuthTokens>('/auth/token/refresh', { refreshToken }, { skipAuth: true }),

  logout: (refreshToken?: string) => apiClient.post<null>('/auth/logout', { refreshToken }),

  me: () => apiClient.get<UserProfile>('/auth/me'),

  /** Same OTP-ownership-proof flow as login, re-used to confirm a destructive account deletion. */
  requestAccountDeletion: (phone: string) =>
    apiClient.post<{ expiresInMinutes: number; devOtp?: string }>(
      '/auth/account-deletion/request',
      { phone: toE164(phone) },
      { skipAuth: true },
    ),

  confirmAccountDeletion: (phone: string, otp: string) =>
    apiClient.post<null>('/auth/account-deletion/confirm', { phone: toE164(phone), otp }, { skipAuth: true }),
};

export const usersApi = {
  profile: () => apiClient.get<UserProfile>('/customer/profile'),

  /**
   * Multipart because the profile photo rides along. The boundary header is set
   * by fetch itself — `apiClient` deliberately omits Content-Type for FormData.
   */
  completeProfile: (input: {
    fullName: string;
    email?: string;
    profileImage?: { uri: string; name: string; type: string };
  }) => {
    const form = new FormData();
    form.append('fullName', input.fullName);
    if (input.email) form.append('email', input.email);
    if (input.profileImage) form.append('profileImage', input.profileImage as any);
    return apiClient.post<UserProfile>('/customer/profile/complete', form);
  },

  /** Avatar-only update, used from Edit Profile — swaps the photo without touching name/email. */
  updateProfileImage: async (
    profileImage: { uri: string; name: string; type: string; size?: number },
    onProgress?: (percent: number) => void,
  ): Promise<{ profileImage: string }> => {
    // Direct-to-Cloudinary (no 4.5 MB serverless body cap); multipart is the fallback when storage isn't Cloudinary.
    let savedByFallback = false;
    const result = await uploadFileDirect(
      { uri: profileImage.uri, mimeType: profileImage.type, name: profileImage.name, size: profileImage.size },
      {
        sign: (info) => apiClient.post<DirectSignResult>('/uploads/sign', info),
        confirm: (info) => apiClient.post<UploadedFile>('/uploads/confirm', info),
        multipart: async () => {
          const form = new FormData();
          form.append('profileImage', profileImage as any);
          const r = await apiClient.patch<{ profileImage: string }>('/customer/profile/image', form);
          savedByFallback = true;
          return { url: r.profileImage };
        },
        makeError: (message, status = 0) => new ApiError(message, status),
      },
      { onProgress },
    );
    if (savedByFallback) return { profileImage: result.url };
    return apiClient.patch<{ profileImage: string }>('/customer/profile/image-url', { url: result.url });
  },

  updateLocation: (input: {
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }) => apiClient.patch<UserProfile>('/customer/profile/location', input),

  updateFcmToken: (fcmToken: string) =>
    apiClient.patch<null>('/customer/profile/fcm-token', { fcmToken }),
};
