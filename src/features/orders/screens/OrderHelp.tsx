import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { AlertCircle, LifeBuoy } from 'lucide-react-native';
import { ApiError } from '@api';
import type { SupportIssueType } from '@api/endpoints/orderSupport.api';
import { AppBar, Button, EmptyState, Input, Skeleton, Text } from '@components/ui';
import type { PrivateNavigation, PrivateStackParamList } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import { formatDateTime } from '@utils/format';
import { HELP_MAX_LENGTH, validateHelp } from '../helpValidation';
import { useOrderSupport, useSendOrderSupport } from '../hooks/useOrderSupport';

type Route = RouteProp<PrivateStackParamList, 'OrderHelp'>;

/** "Get help with this order": pick an issue, describe it, and chat with FreshBhoj support on the same screen. */
const OrderHelp = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const { orderId, orderNumber } = useRoute<Route>().params;

  const { data, isLoading, isError, refetch } = useOrderSupport(orderId);
  const send = useSendOrderSupport(orderId);
  const [issue, setIssue] = useState<SupportIssueType | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const ticket = data?.ticket ?? null;

  const submit = () => {
    const problem = validateHelp(Boolean(ticket), issue, message);
    if (problem) return setError(problem);
    setError(null);
    send.mutate(
      { issueType: issue ?? undefined, message: message.trim(), hasTicket: Boolean(ticket) },
      {
        onSuccess: () => setMessage(''),
        onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not send your message. Please try again.'),
      },
    );
  };

  if (isError && !data) {
    return (
      <View style={styles.screen}>
        <AppBar title="Get help" onBack={navigation.goBack} />
        <EmptyState
          icon={<AlertCircle size={36} color={theme.colors.state.error} strokeWidth={1.8} />}
          title="Could not load help"
          description="Check your connection and try again."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppBar title="Get help" subtitle={orderNumber ? `Order #${orderNumber}` : undefined} onBack={navigation.goBack} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {isLoading || !data ? (
            <Skeleton height={140} radius={theme.radius.card} />
          ) : (
            <>
              <View style={styles.hero}>
                <View style={styles.heroIcon}>
                  <LifeBuoy size={20} color={theme.colors.text.brand} strokeWidth={2.2} />
                </View>
                <View style={styles.flex}>
                  <Text style={theme.text.h4}>
                    {ticket ? (ticket.status === 'OPEN' ? 'Your help request is open' : 'Your help request was resolved') : 'What went wrong?'}
                  </Text>
                  <Text style={[theme.text.caption, styles.muted]}>
                    {ticket ? 'Our team replies here.' : 'Pick the closest option and tell us more.'}
                  </Text>
                </View>
              </View>

              {ticket ? (
                <View style={styles.thread} accessibilityLiveRegion="polite">
                  {ticket.messages.map((m) => {
                    const mine = m.sender === 'CUSTOMER';
                    return (
                      <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                        <Text style={[theme.text.caption, mine ? styles.mineMeta : styles.theirsMeta]}>
                          {mine ? 'You' : 'FreshBhoj support'}
                        </Text>
                        <Text style={[theme.text.bodySmall, mine ? styles.mineText : styles.theirsText]}>{m.body}</Text>
                        <Text style={[theme.text.caption, mine ? styles.mineMeta : styles.muted]}>{formatDateTime(m.createdAt)}</Text>
                      </View>
                    );
                  })}
                  {ticket.status === 'RESOLVED' && ticket.resolutionNote ? (
                    <Text style={[theme.text.caption, styles.resolved]}>Resolved: {ticket.resolutionNote}</Text>
                  ) : null}
                </View>
              ) : (
                <View style={styles.issueWrap} accessibilityRole="radiogroup">
                  {data.issueTypes.map((it) => {
                    const selected = issue === it.value;
                    return (
                      <Pressable
                        key={it.value}
                        onPress={() => setIssue(it.value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[styles.issue, selected ? styles.issueOn : null]}
                      >
                        <Text style={[theme.text.label, selected ? styles.issueTextOn : styles.issueText]}>{it.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {data.canOpen !== false ? (
                <View style={styles.form}>
                  <Input
                    label={ticket ? 'Your message' : 'Tell us more'}
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    maxLength={HELP_MAX_LENGTH}
                    error={error ?? undefined}
                    helperText={`${message.length}/${HELP_MAX_LENGTH}`}
                    inputStyle={styles.multiline}
                  />
                  <Button title="Send" onPress={submit} loading={send.isPending} />
                </View>
              ) : (
                <Text style={[theme.text.caption, styles.muted]}>This order is too old to open a new help request.</Text>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export default OrderHelp;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.surface.page },
    flex: { flex: 1 },
    scroll: { padding: theme.layout.screenPadding, gap: theme.spacing.md, paddingBottom: theme.spacing.xxl },
    muted: { color: theme.colors.text.tertiary },
    hero: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, padding: theme.spacing.md, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface.raised },
    heroIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface.brandWash },
    issueWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    issue: { minHeight: 44, paddingHorizontal: theme.spacing.md, justifyContent: 'center', borderRadius: theme.radius.pill, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.borders.default, backgroundColor: theme.colors.surface.raised },
    issueOn: { backgroundColor: theme.colors.primary[600], borderColor: theme.colors.primary[600] },
    issueText: { color: theme.colors.text.secondary },
    issueTextOn: { color: theme.colors.text.inverse },
    thread: { gap: theme.spacing.sm },
    bubble: { maxWidth: '88%', padding: theme.spacing.md, borderRadius: theme.radius.lg, gap: 2 },
    mine: { alignSelf: 'flex-end', backgroundColor: theme.colors.primary[600] },
    theirs: { alignSelf: 'flex-start', backgroundColor: theme.colors.surface.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.borders.default },
    mineText: { color: theme.colors.text.inverse },
    mineMeta: { color: theme.colors.text.inverse, opacity: 0.75 },
    theirsText: { color: theme.colors.text.primary },
    theirsMeta: { color: theme.colors.text.brand },
    resolved: { color: theme.colors.text.secondary, padding: theme.spacing.sm },
    form: { gap: theme.spacing.md },
    multiline: { minHeight: 90, textAlignVertical: 'top' },
  });
