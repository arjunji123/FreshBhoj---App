import { AppAlert } from '@components/AppAlert';
import React, { useState, useMemo } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronUp, Clock, Mail, MessageCircle, Phone } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, Card, EmptyState, Screen, Skeleton, Text } from '@components/ui';
import type { KitchenPartnerNavigation } from '@app/navigation/navigation.types';
import { useKitchenFaqs, useKitchenSupportContact } from '../hooks/useKitchenPortal';

/** Contact options and FAQs — same `/config/support` and `/config/faqs` data as the website's Help & support page. */
const KitchenSupport = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const contact = useKitchenSupportContact();
  const faqs = useKitchenFaqs();
  const [openId, setOpenId] = useState<string | null>(null);

  const open = (url: string) =>
    Linking.openURL(url).catch(() => AppAlert.alert('Could not open this', 'Please try again or use another option.'));

  const c = contact.data;
  const channels = [
    c?.whatsapp?.url ? { key: 'wa', icon: MessageCircle, label: 'WhatsApp us', value: c.whatsapp.number || 'Chat on WhatsApp', url: c.whatsapp.url } : null,
    c?.phone ? { key: 'tel', icon: Phone, label: 'Call us', value: c.phone, url: `tel:${c.phone.replace(/\s/g, '')}` } : null,
    c?.email ? { key: 'mail', icon: Mail, label: 'Email us', value: c.email, url: `mailto:${c.email}` } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  const refresh = () => {
    contact.refetch();
    faqs.refetch();
  };

  return (
    <Screen background="page" edges={[]}>
      <AppBar title="Help & Support" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={theme.colors.primary[600]} />}
      >
        <Text variant="bodySmall" color="secondary" style={styles.intro}>
          Questions about orders, payouts or your kitchen? We are here.
        </Text>

        {contact.isLoading ? (
          <Skeleton height={72} radius={theme.radius.card} style={styles.gap} />
        ) : contact.isError && channels.length === 0 ? (
          <EmptyState title="Something went wrong" description="We couldn't load the support details." actionLabel="Retry" onAction={refresh} />
        ) : (
          <>
            {channels.map(({ key, icon: Icon, label, value, url }) => (
              <Card key={key} style={styles.gap} onPress={() => open(url)} padding="md">
                <View style={styles.channelRow}>
                  <View style={styles.iconWrap}>
                    <Icon size={18} color={theme.colors.brand.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="label">{label}</Text>
                    <Text variant="bodySmall" color="secondary">
                      {value}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
            {c?.hours ? (
              <View style={[styles.channelRow, styles.hours]}>
                <Clock size={14} color={theme.colors.text.secondary} />
                <Text variant="caption" color="secondary">
                  {c.hours}
                </Text>
              </View>
            ) : null}
          </>
        )}

        {(faqs.data ?? []).length > 0 ? (
          <>
            <Text variant="overline" color="tertiary" style={styles.section}>
              Common questions
            </Text>
            {(faqs.data ?? []).map((f) => {
              const isOpen = openId === f.id;
              return (
                <Card key={f.id} style={styles.gap} padding="md">
                  <Pressable
                    onPress={() => setOpenId(isOpen ? null : f.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    style={styles.faqHead}
                  >
                    <Text variant="label" style={styles.flex}>
                      {f.question}
                    </Text>
                    {isOpen ? (
                      <ChevronUp size={16} color={theme.colors.brand.primary} />
                    ) : (
                      <ChevronDown size={16} color={theme.colors.brand.primary} />
                    )}
                  </Pressable>
                  {isOpen ? (
                    <Text variant="bodySmall" color="secondary" style={styles.answer}>
                      {f.answer}
                    </Text>
                  ) : null}
                </Card>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

export default KitchenSupport;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  scroll: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.paddings.sm, paddingBottom: theme.spacing.paddings.xxl },
  intro: { marginBottom: theme.spacing.paddings.md },
  gap: { marginBottom: theme.spacing.paddings.sm },
  flex: { flex: 1 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm },
  hours: { marginTop: theme.spacing.paddings.xs },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.brand.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: theme.spacing.paddings.lg, marginBottom: theme.spacing.paddings.sm },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm },
  answer: { marginTop: theme.spacing.paddings.sm },
});
