import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import DocumentPicker, { types as DocumentPickerTypes } from 'react-native-document-picker';
import { Camera, CreditCard, FileText, Home, UserSquare2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, Badge, Button, Card, Screen } from '@components/ui';
import CancelFssaiApplicationLink from '../components/CancelFssaiApplicationLink';
import type { KitchenPartnerNavigation } from '@app/navigation/navigation.types';
import { KitchenApiError } from '../api/kitchenClient';
import { useFssaiAssistanceStatus, useKitchenUpload, useUploadFssaiAssistanceDocument } from '../hooks/useKitchenPortal';
import type { DocumentStatus, FssaiAssistanceDocument, FssaiAssistanceDocumentType } from '../kitchenPartner.types';

const STATUS_TONE: Record<DocumentStatus, 'info' | 'accent' | 'danger'> = {
  PENDING: 'info',
  VERIFIED: 'accent',
  REJECTED: 'danger',
};

const REQUIRED_TYPES: FssaiAssistanceDocumentType[] = ['IDENTITY_PROOF', 'ADDRESS_PROOF', 'KITCHEN_PHOTO', 'PASSPORT_PHOTO'];

interface Props {
  documents: FssaiAssistanceDocument[];
}

/** Step 4 — the 4 documents the government application needs. Mirrors `KitchenRegisterDocuments`'s pick-upload-register pattern. */
const FssaiAssistanceDocuments: React.FC<Props> = ({ documents }) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const insets = useSafeAreaInsets();
  const status = useFssaiAssistanceStatus();
  const upload = useKitchenUpload();
  const registerDocument = useUploadFssaiAssistanceDocument();

  const [pendingSlot, setPendingSlot] = useState<FssaiAssistanceDocumentType | null>(null);

  const findDoc = (type: FssaiAssistanceDocumentType) => documents.find((d) => d.type === type);
  const hasAllRequired = REQUIRED_TYPES.every((type) => findDoc(type));

  const registerAfterUpload = (type: FssaiAssistanceDocumentType, fileUrl: string) => {
    registerDocument.mutate(
      { type, fileUrl },
      {
        onError: (error) => AppAlert.alert('Could not save document', error instanceof KitchenApiError ? error.message : 'Please try again.'),
        onSettled: () => setPendingSlot(null),
      },
    );
  };

  const handlePickDocument = async (type: 'IDENTITY_PROOF' | 'ADDRESS_PROOF') => {
    // One upload at a time — the shared mutation only reports back for its latest call.
    if (pendingSlot) return;
    try {
      const result = await DocumentPicker.pickSingle({ type: [DocumentPickerTypes.pdf, DocumentPickerTypes.images] });
      setPendingSlot(type);
      upload.mutate(
        {
          asset: { uri: result.uri, type: result.type ?? undefined, fileName: result.name ?? undefined, fileSize: result.size ?? undefined },
          purpose: 'FSSAI_ASSISTANCE_DOCUMENT',
        },
        {
          onSuccess: (uploaded) => registerAfterUpload(type, uploaded.url),
          onError: (error) => {
            setPendingSlot(null);
            AppAlert.alert('Could not upload file', error instanceof KitchenApiError ? error.message : 'Please try again.');
          },
        },
      );
    } catch (error) {
      if (DocumentPicker.isCancel(error)) return;
      AppAlert.alert('Could not select file', 'Please try again.');
    }
  };

  const handlePickPhoto = async (type: 'KITCHEN_PHOTO' | 'PASSPORT_PHOTO') => {
    if (pendingSlot) return;
    const result = await launchImageLibrary({ mediaType: 'photo', quality: 0.8, selectionLimit: 1 });
    if (result.didCancel || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    setPendingSlot(type);
    upload.mutate(
      {
        asset: { uri: asset.uri!, type: asset.type, fileName: asset.fileName, fileSize: asset.fileSize },
        purpose: 'FSSAI_ASSISTANCE_DOCUMENT',
        fallbackType: 'image/jpeg',
      },
      {
        onSuccess: (uploaded) => registerAfterUpload(type, uploaded.url),
        onError: (error) => {
          setPendingSlot(null);
          AppAlert.alert('Could not upload photo', error instanceof KitchenApiError ? error.message : 'Please try again.');
        },
      },
    );
  };

  const handleContinue = () => {
    if (!hasAllRequired) {
      AppAlert.alert('Almost there', 'Upload all 4 documents to continue.');
      return;
    }
    status.refetch();
  };

  return (
    <Screen background="page" edges={[]}>
      <AppBar onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: theme.spacing.paddings.xxl + Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <View style={styles.iconWrap}>
            <FileText size={28} color={theme.colors.brand.primary} />
          </View>
          <Text style={styles.title}>Upload your documents</Text>
          <Text style={styles.body}>These go straight into the government application FreshBhoj files for you.</Text>
        </View>

        <DocumentSlot
          icon={<CreditCard size={20} color={theme.colors.brand.primary} />}
          title="Identity proof"
          hint="Aadhaar, PAN, or voter ID"
          doc={findDoc('IDENTITY_PROOF')}
          isUploading={pendingSlot === 'IDENTITY_PROOF'}
          onPress={() => handlePickDocument('IDENTITY_PROOF')}
        />
        <DocumentSlot
          icon={<Home size={20} color={theme.colors.brand.primary} />}
          title="Address proof"
          hint="Utility bill, rent agreement, or similar"
          doc={findDoc('ADDRESS_PROOF')}
          isUploading={pendingSlot === 'ADDRESS_PROOF'}
          onPress={() => handlePickDocument('ADDRESS_PROOF')}
        />
        <DocumentSlot
          icon={<Camera size={20} color={theme.colors.brand.primary} />}
          title="Kitchen photo"
          hint="A clear photo of your kitchen"
          doc={findDoc('KITCHEN_PHOTO')}
          isUploading={pendingSlot === 'KITCHEN_PHOTO'}
          onPress={() => handlePickPhoto('KITCHEN_PHOTO')}
        />
        <DocumentSlot
          icon={<UserSquare2 size={20} color={theme.colors.brand.primary} />}
          title="Passport-size photo"
          hint="A recent photo of yourself"
          doc={findDoc('PASSPORT_PHOTO')}
          isUploading={pendingSlot === 'PASSPORT_PHOTO'}
          onPress={() => handlePickPhoto('PASSPORT_PHOTO')}
        />

        <Button
          title={status.isRefetching ? 'Checking…' : 'Continue'}
          onPress={handleContinue}
          loading={status.isRefetching}
          disabled={!hasAllRequired || status.isRefetching}
          style={styles.continueButton}
        />
        <CancelFssaiApplicationLink />
      </ScrollView>
    </Screen>
  );
};

function DocumentSlot({
  icon,
  title,
  hint,
  doc,
  isUploading,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  doc?: { status: DocumentStatus };
  isUploading: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Card style={styles.slotCard} onPress={isUploading ? undefined : onPress}>
      <View style={styles.slotIconWrap}>{icon}</View>
      <View style={styles.slotTextWrap}>
        <Text style={styles.slotTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.slotHint} numberOfLines={2}>
          {isUploading ? 'Uploading…' : doc ? 'Uploaded — tap to replace' : hint}
        </Text>
      </View>
      {doc ? (
        <Badge label={doc.status === 'VERIFIED' ? 'Verified' : doc.status === 'REJECTED' ? 'Rejected' : 'Pending review'} tone={STATUS_TONE[doc.status]} size="sm" />
      ) : null}
    </Card>
  );
}

export default FssaiAssistanceDocuments;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  scroll: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.paddings.sm },
  headerBlock: { alignItems: 'center', marginBottom: theme.spacing.paddings.lg },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.round,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.paddings.lg,
  },
  title: { ...theme.text.h2, color: theme.colors.text.primary, textAlign: 'center' },
  body: { ...theme.text.bodySmall, color: theme.colors.text.secondary, textAlign: 'center', marginTop: theme.spacing.paddings.sm },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.paddings.sm,
    marginBottom: theme.spacing.paddings.md,
  },
  slotIconWrap: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotTextWrap: { flex: 1 },
  slotTitle: { ...theme.text.bodyMedium, color: theme.colors.text.primary, fontWeight: '700' as const },
  slotHint: { ...theme.text.caption, color: theme.colors.text.secondary, marginTop: 2 },
  continueButton: { marginTop: theme.spacing.paddings.sm },
});
