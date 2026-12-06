import Loader from '@components/ui/Loader';
import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { launchImageLibrary } from 'react-native-image-picker';
import { Camera, ChevronRight, MapPin } from 'lucide-react-native';
import { ApiError } from '@api';
import { AppBar, Avatar, Button, Input, Text } from '@components/ui';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useDefaultAddress, useProfile, useUpdateProfile, useUpdateProfileImage } from '../hooks/useProfile';
import { useTheme } from "@app/theme/useTheme";
import GreenView from '@components/GreenView';

const EditProfile = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { bottom } = useSafeAreaInsets();
  const storedUser = useAuthStore((s) => s.user);
  const { data: user } = useProfile();
  const profile = user ?? storedUser;
  const { data: defaultAddress, isLoading: isAddressLoading } = useDefaultAddress();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [error, setError] = useState<string | null>(null);

  const updateProfile = useUpdateProfile();
  const updateProfileImage = useUpdateProfileImage();

  const handlePickPhoto = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.8,
      selectionLimit: 1,
    });
    if (result.didCancel || !result.assets?.[0]) return;

    const asset = result.assets[0];
    if (!asset.uri) return;

    updateProfileImage.mutate(
      {
        uri: asset.uri,
        name: asset.fileName ?? 'profile.jpg',
        type: asset.type ?? 'image/jpeg',
        size: asset.fileSize,
      },
      {
        onError: (apiError) =>
          AppAlert.alert(
            'Could not update photo',
            apiError instanceof ApiError ? apiError.message : 'Please try again.',
          ),
      },
    );
  };

  const handleSave = () => {
    if (fullName.trim().length < 2) {
      setError('Please enter your name');
      return;
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address, or leave it blank');
      return;
    }

    setError(null);
    updateProfile.mutate(
      { fullName: fullName.trim(), email: email.trim() || undefined },
      {
        onSuccess: () => navigation.goBack(),
        onError: (apiError) =>
          AppAlert.alert(
            'Could not save',
            apiError instanceof ApiError ? apiError.message : 'Please try again.',
          ),
      },
    );
  };

  return (
    <View style={styles.screen}>
      <AppBar title="Edit profile" onBack={navigation.goBack} />

      <KeyboardAwareScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: theme.spacing.xxl + bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View style={styles.avatarWrap}>
          <Pressable
            onPress={handlePickPhoto}
            disabled={updateProfileImage.isPending}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            style={({ pressed }) => [styles.avatarPressable, pressed ? styles.avatarPressed : null]}
          >
            <View style={styles.avatarRing}>
              <Avatar uri={profile?.profileImage} name={fullName || profile?.fullName} size={104} />
            </View>
            {updateProfileImage.isPending ? (
              <View style={styles.avatarOverlay}>
                <Loader color={theme.colors.palette.white} />
              </View>
            ) : (
              <GreenView style={styles.cameraBadge}>
                <Camera size={14} color={theme.colors.palette.white} strokeWidth={2.4} />
              </GreenView>
            )}
          </Pressable>
          <Pressable onPress={handlePickPhoto} disabled={updateProfileImage.isPending} hitSlop={8}>
            <Text style={[theme.text.label, styles.changePhoto]}>Change photo</Text>
          </Pressable>
        </View>

        <Input
          label="Full name"
          value={fullName}
          onChangeText={(value) => {
            setError(null);
            setFullName(value);
          }}
          placeholder="e.g. Rahul Sharma"
          autoCapitalize="words"
          containerStyle={styles.field}
        />

        <Input
          label="Email (optional)"
          value={email}
          onChangeText={(value) => {
            setError(null);
            setEmail(value);
          }}
          placeholder="rahul@freshbhoj.com"
          keyboardType="email-address"
          autoCapitalize="none"
          error={error ?? undefined}
          containerStyle={styles.field}
        />

        <Input
          label="Phone number"
          value={profile?.phone ?? ''}
          editable={false}
          helperText="Your phone number is your login and cannot be changed here."
          containerStyle={styles.field}
        />

        <View style={styles.field}>
          <Text style={[theme.text.label, styles.addressLabel]}>Primary Delivery Address</Text>
          <Pressable
            onPress={() => navigation.navigate('Addresses', { selectMode: false })}
            accessibilityRole="button"
            accessibilityLabel={
              defaultAddress ? 'Primary delivery address, tap to change' : 'Add a delivery address'
            }
            style={({ pressed }) => [styles.addressBox, pressed ? styles.addressBoxPressed : null]}
          >
            <View style={styles.addressIconWrap}>
              <MapPin size={16} color={theme.colors.text.brand} strokeWidth={2.4} />
            </View>
            <Text
              style={[theme.text.body, defaultAddress ? styles.addressText : styles.addressPrompt]}
              numberOfLines={2}
            >
              {isAddressLoading
                ? 'Loading address…'
                : defaultAddress
                ? [defaultAddress.line1, defaultAddress.locality, defaultAddress.city]
                    .filter(Boolean)
                    .join(', ')
                : 'Add a delivery address'}
            </Text>
            <ChevronRight size={18} color={theme.colors.text.tertiary} strokeWidth={2.2} />
          </Pressable>
        </View>

        <Button
          title="Save changes"
          onPress={handleSave}
          loading={updateProfile.isPending}
          style={styles.saveButton}
        />
      </KeyboardAwareScrollView>
    </View>
  );
};

export default EditProfile;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.surface.page,
  },
  scroll: {
    padding: theme.layout.screenPadding,
    flexGrow: 1,
  },
  avatarWrap: {
    alignItems: 'center',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  avatarPressable: {
    width: 116,
    height: 116,
    borderRadius: 58,
  },
  avatarRing: {
    width: 116,
    height: 116,
    borderRadius: 58,
    padding: 4,
    borderWidth: 2,
    borderColor: theme.colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhoto: {
    color: theme.colors.text.brand,
  },
  saveButton: {
    marginTop: theme.spacing.xxl,
  },
  avatarPressed: {
    opacity: 0.85,
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 58,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.surface.pageSolid,
  },
  field: {
    marginTop: theme.spacing.lg,
  },
  addressLabel: {
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderWidth: 1.5,
    borderRadius: theme.radius.control,
    borderColor: theme.colors.borders.subtle,
    backgroundColor: theme.colors.neutral[100],
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  addressBoxPressed: {
    opacity: 0.85,
  },
  addressIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressText: {
    flex: 1,
    color: theme.colors.text.primary,
  },
  addressPrompt: {
    flex: 1,
    color: theme.colors.text.brand,
  },
});
