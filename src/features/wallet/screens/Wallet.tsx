import Loader from '@components/ui/Loader';
import { AppAlert } from '@components/AppAlert';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowDownLeft, ArrowDownToLine, ArrowUpRight, CircleAlert, CircleCheckBig, Clock, Plus } from 'lucide-react-native';
import Animated from 'react-native-reanimated';
import { enterRise } from '@animations/motion';
import { WalletIcon } from '@components/icons';
import { IconBadge } from '@features/profile/components/ProfileBlocks';
import { formatCurrency, formatDateTime } from '@utils/format';
import { ApiError } from '@api';
import { AppBar, Badge, Button, Card, Chip, EmptyState, Input, Screen, Sheet, Skeleton, Text } from '@components/ui';
import type { SheetHandle } from '@components/ui';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { flattenPages } from '@features/meals/hooks/useMeals';
import type { WalletTransactionReason } from '@api/types';
import { usePaymentsEnabled } from '@features/profile/hooks/useAppConfig';
import { useRequestWithdrawal, useTopUpWallet, useWalletSummary, useWalletTransactions, useWalletWithdrawals } from '../hooks/useWallet';
import { useTheme } from "@app/theme/useTheme";
import BrandFill from '@components/BrandFill';

const PRESET_AMOUNTS = [200, 500, 1000, 2000];

type FilterTab = 'ALL' | 'PAYMENTS' | 'TOPUPS';

const TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'PAYMENTS', label: 'Payments' },
  { key: 'TOPUPS', label: 'Top-ups' },
];

const REASON_LABEL: Record<WalletTransactionReason, string> = {
  TOPUP: 'Wallet top-up',
  ORDER_PAYMENT: 'Order payment',
  SUBSCRIPTION_PAYMENT: 'Subscription payment',
  WITHDRAWAL: 'Withdrawal',
  REFUND: 'Refund',
  ADMIN_ADJUSTMENT: 'Adjustment by FreshBhoj',
};

function matchesTab(tab: FilterTab, reason: WalletTransactionReason): boolean {
  if (tab === 'ALL') return true;
  if (tab === 'TOPUPS') return reason === 'TOPUP';
  return reason === 'ORDER_PAYMENT' || reason === 'SUBSCRIPTION_PAYMENT';
}

/**
 * Customer prepaid wallet — balance, Add Money (instant), Withdraw (genuinely
 * pending on ops), and a transaction list. Deliberately not merged with the
 * separate FreshBhoj Coins ledger, which stays `ReferralScreen`'s territory.
 */
const Wallet = () => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();
  const summary = useWalletSummary();
  const transactions = useWalletTransactions();
  const withdrawals = useWalletWithdrawals();
  const paymentsEnabled = usePaymentsEnabled();

  const [tab, setTab] = useState<FilterTab>('ALL');
  const addMoneySheetRef = useRef<SheetHandle>(null);
  const withdrawSheetRef = useRef<SheetHandle>(null);

  const items = useMemo(() => flattenPages(transactions.data?.pages), [transactions.data]);
  const filteredItems = useMemo(() => items.filter((item) => matchesTab(tab, item.reason)), [items, tab]);

  const pendingWithdrawals = useMemo(
    () =>
      flattenPages(withdrawals.data?.pages).filter(
        (w) => w.status === 'REQUESTED' || w.status === 'PROCESSING',
      ),
    [withdrawals.data],
  );

  return (
    <Screen background="page" edges={[]}>
      <AppBar title="Wallet" onBack={navigation.goBack} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={summary.isRefetching && !summary.isLoading}
            onRefresh={() => {
              summary.refetch();
              transactions.refetch();
              withdrawals.refetch();
            }}
            tintColor={theme.colors.text.brand}
          />
        }
      >
        {summary.isError && !summary.data ? (
          <EmptyState
            title="Couldn't load your wallet"
            description="Check your connection and try again."
            actionLabel="Retry"
            onAction={() => summary.refetch()}
          />
        ) : summary.isLoading || !summary.data ? (
          <Skeleton height={140} radius={theme.radius.card} />
        ) : (
          <Animated.View entering={enterRise(0)}>
          <Card padding="lg" elevation="md" style={styles.balanceCard}>
            <View style={styles.balanceIcon}>
              <IconBadge icon={WalletIcon} size={48} />
            </View>
            <Text style={[theme.text.caption, styles.balanceLabel]}>FreshBhoj balance</Text>
            <Text style={theme.text.h1}>{formatCurrency(summary.data.balanceRs)}</Text>

            {paymentsEnabled ? (
            <View style={styles.balanceActions}>
              <Button
                title="Add Money"
                leftIcon={<Plus size={16} color={theme.colors.text.inverse} strokeWidth={2.4} />}
                onPress={() => addMoneySheetRef.current?.open()}
                fullWidth={false}
                style={styles.balanceButton}
              />
              <Button
                title="Withdraw"
                variant="outline"
                leftIcon={<ArrowDownToLine size={16} color={theme.colors.text.primary} strokeWidth={2.4} />}
                onPress={() => withdrawSheetRef.current?.open()}
                fullWidth={false}
                style={styles.balanceButton}
              />
            </View>
            ) : null}
          </Card>
          </Animated.View>
        )}

        {summary.data ? (
          <Animated.View entering={enterRise(1)} style={styles.statsRow}>
            <Card padding="md" elevation="sm" style={styles.statCard}>
              <Text style={theme.text.h3}>{formatCurrency(summary.data.totalCreditsRs)}</Text>
              <Text style={[theme.text.caption, styles.statLabel]}>Total credits</Text>
            </Card>
            <Card padding="md" elevation="sm" style={styles.statCard}>
              <Text style={theme.text.h3}>{formatCurrency(summary.data.thisMonthSpentRs)}</Text>
              <Text style={[theme.text.caption, styles.statLabel]}>This month spent</Text>
            </Card>
          </Animated.View>
        ) : null}

        {pendingWithdrawals.length > 0 ? (
          <Card padding="md" elevation="xs" style={styles.pendingCard}>
            <View style={styles.pendingHeader}>
              <Clock size={15} color={theme.colors.amber[600]} strokeWidth={2.2} />
              <Text style={[theme.text.label, styles.pendingTitle]}>Withdrawal in progress</Text>
            </View>
            {pendingWithdrawals.map((w) => (
              <View key={w.id} style={styles.pendingRow}>
                <Text style={theme.text.bodySmall}>{formatCurrency(w.amountRs)}</Text>
                <Badge label={w.status === 'PROCESSING' ? 'Processing' : 'Requested'} tone="warning" size="sm" />
              </View>
            ))}
          </Card>
        ) : null}

        <Text style={[theme.text.h3, styles.sectionLabel]}>Transactions</Text>

        <View style={styles.segment} accessibilityRole="tablist">
          {TABS.map(({ key, label }) => {
            const selected = tab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected ? styles.segmentItemActive : null]}
              >
                {selected ? <BrandFill /> : null}
                <Text style={[theme.text.label, selected ? styles.segmentTextActive : styles.segmentText]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {transactions.isError ? (
          <EmptyState title="Couldn't load transactions" actionLabel="Retry" onAction={() => transactions.refetch()} />
        ) : transactions.isLoading ? (
          <View style={styles.txSkeletonWrap}>
            <Skeleton height={64} radius={theme.radius.card} />
            <Skeleton height={64} radius={theme.radius.card} />
          </View>
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon={<WalletIcon size={44} color={theme.colors.text.brand} />}
            title="No transactions yet"
            description="Top-ups and payments will show up here."
          />
        ) : (
          <>
            <Card padding="none" elevation="xs" style={styles.txCard}>
              {filteredItems.map((item, index) => {
                const isCredit = item.type === 'CREDIT';
                const DirectionIcon = isCredit ? ArrowDownLeft : ArrowUpRight;
                return (
                  <View key={item.id} style={[styles.txRow, index > 0 ? styles.txRowDivider : null]}>
                    <View style={[styles.txIcon, isCredit ? styles.txIconCredit : styles.txIconDebit]}>
                      <DirectionIcon
                        size={18}
                        color={isCredit ? theme.colors.text.brand : theme.colors.state.error}
                        strokeWidth={2.4}
                      />
                    </View>
                    <View style={styles.txText}>
                      <Text style={theme.text.bodyMedium} numberOfLines={1}>
                        {item.description || REASON_LABEL[item.reason] || (isCredit ? 'Credit' : 'Debit')}
                      </Text>
                      <Text style={[theme.text.caption, styles.txDate]} numberOfLines={1}>
                        {formatDateTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text style={[theme.text.numeric, isCredit ? styles.txPositive : styles.txNegative]}>
                      {isCredit ? '+' : '−'}
                      {formatCurrency(item.amountRs)}
                    </Text>
                  </View>
                );
              })}
            </Card>

            {transactions.hasNextPage ? (
              <View style={styles.loadMoreWrap}>
                {transactions.isFetchingNextPage ? (
                  <Loader color={theme.colors.text.brand} />
                ) : (
                  <Button
                    title="Load more"
                    variant="outline"
                    size="sm"
                    fullWidth={false}
                    onPress={() => transactions.fetchNextPage()}
                  />
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {paymentsEnabled ? <AddMoneySheet sheetRef={addMoneySheetRef} /> : null}
      {paymentsEnabled ? <WithdrawSheet sheetRef={withdrawSheetRef} balanceRs={summary.data?.balanceRs ?? 0} /> : null}
    </Screen>
  );
};

function AddMoneySheet({ sheetRef }: { sheetRef: React.RefObject<SheetHandle | null> }) {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const topUp = useTopUpWallet();
  const [amountInput, setAmountInput] = useState('');

  const reset = () => {
    setAmountInput('');
    topUp.reset();
  };

  const handleSubmit = () => {
    const amountRs = Number(amountInput);
    if (!Number.isFinite(amountRs) || amountRs <= 0) {
      AppAlert.alert('Enter an amount', 'Enter an amount greater than ₹0.');
      return;
    }
    topUp.mutate(amountRs);
  };

  return (
    <Sheet ref={sheetRef} title="Add Money" heightRatio={0.55} onClose={reset}>
      <View style={styles.sheetContent}>
        {topUp.isSuccess && topUp.data ? (
          <View style={styles.resultWrap}>
            <View style={[styles.resultIcon, styles.resultIconSuccess]}>
              <CircleCheckBig size={30} color={theme.colors.accent[600]} strokeWidth={2} />
            </View>
            <Text style={[theme.text.h3, styles.resultTitle]}>{formatCurrency(topUp.data.transaction.amountRs)} added</Text>
            <Text style={[theme.text.bodySmall, styles.resultSub]}>
              New balance: {formatCurrency(topUp.data.wallet.balanceRs)}
            </Text>
            <Button title="Done" onPress={() => sheetRef.current?.close()} style={styles.resultButton} />
          </View>
        ) : topUp.isError ? (
          <View style={styles.resultWrap}>
            <View style={[styles.resultIcon, styles.resultIconError]}>
              <CircleAlert size={30} color={theme.colors.state.error} strokeWidth={2} />
            </View>
            <Text style={[theme.text.h3, styles.resultTitle]}>Could not add money</Text>
            <Text style={[theme.text.bodySmall, styles.resultSub]}>
              {topUp.error instanceof ApiError ? topUp.error.message : 'Please try again.'}
            </Text>
            <Button title="Try again" onPress={() => topUp.reset()} style={styles.resultButton} />
          </View>
        ) : (
          <>
            <Text style={[theme.text.label, styles.sheetLabel]}>Amount</Text>
            <Input value={amountInput} onChangeText={setAmountInput} placeholder="e.g. 500" keyboardType="number-pad" prefix="₹" autoFocus />
            <View style={styles.presetRow}>
              {PRESET_AMOUNTS.map((amt) => (
                <Chip key={amt} label={`₹${amt}`} selected={amountInput === String(amt)} onPress={() => setAmountInput(String(amt))} />
              ))}
            </View>
            <Button
              title={topUp.isPending ? 'Adding…' : 'Add Money'}
              onPress={handleSubmit}
              loading={topUp.isPending}
              disabled={topUp.isPending || !amountInput}
              style={styles.sheetSubmit}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}

function WithdrawSheet({
  sheetRef,
  balanceRs,
}: {
  sheetRef: React.RefObject<SheetHandle | null>;
  balanceRs: number;
}) {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const withdraw = useRequestWithdrawal();
  const [amountInput, setAmountInput] = useState('');
  const [upiId, setUpiId] = useState('');

  const reset = () => {
    setAmountInput('');
    setUpiId('');
    withdraw.reset();
  };

  const handleSubmit = () => {
    const amountRs = Number(amountInput);
    if (!Number.isFinite(amountRs) || amountRs <= 0) {
      AppAlert.alert('Enter an amount', 'Enter an amount greater than ₹0.');
      return;
    }
    if (amountRs > balanceRs) {
      AppAlert.alert('Not enough balance', `You can withdraw up to ${formatCurrency(balanceRs)}.`);
      return;
    }
    if (!upiId.trim()) {
      AppAlert.alert('Enter a UPI ID', 'We need somewhere to send the money.');
      return;
    }
    withdraw.mutate({ amountRs, destination: { upiId: upiId.trim() } });
  };

  return (
    <Sheet ref={sheetRef} title="Withdraw" heightRatio={0.6} onClose={reset}>
      <View style={styles.sheetContent}>
        {withdraw.isSuccess && withdraw.data ? (
          <View style={styles.resultWrap}>
            <View style={[styles.resultIcon, styles.resultIconPending]}>
              <Clock size={30} color={theme.colors.amber[600]} strokeWidth={2} />
            </View>
            <Text style={[theme.text.h3, styles.resultTitle]}>Withdrawal requested</Text>
            <Text style={[theme.text.bodySmall, styles.resultSub]}>
              {formatCurrency(withdraw.data.amountRs)} will be sent to your UPI ID once our team processes it —
              usually within 2-3 business days.
            </Text>
            <Button title="Done" onPress={() => sheetRef.current?.close()} style={styles.resultButton} />
          </View>
        ) : withdraw.isError ? (
          <View style={styles.resultWrap}>
            <View style={[styles.resultIcon, styles.resultIconError]}>
              <CircleAlert size={30} color={theme.colors.state.error} strokeWidth={2} />
            </View>
            <Text style={[theme.text.h3, styles.resultTitle]}>Could not request withdrawal</Text>
            <Text style={[theme.text.bodySmall, styles.resultSub]}>
              {withdraw.error instanceof ApiError ? withdraw.error.message : 'Please try again.'}
            </Text>
            <Button title="Try again" onPress={() => withdraw.reset()} style={styles.resultButton} />
          </View>
        ) : (
          <>
            <Text style={[theme.text.label, styles.sheetLabel]}>Amount</Text>
            <Input
              value={amountInput}
              onChangeText={setAmountInput}
              placeholder={`Up to ${formatCurrency(balanceRs)}`}
              keyboardType="number-pad"
              prefix="₹"
              containerStyle={styles.sheetField}
            />
            <Text style={[theme.text.label, styles.sheetLabel]}>UPI ID</Text>
            <Input
              value={upiId}
              onChangeText={setUpiId}
              placeholder="yourname@upi"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Button
              title={withdraw.isPending ? 'Requesting…' : 'Request Withdrawal'}
              onPress={handleSubmit}
              loading={withdraw.isPending}
              disabled={withdraw.isPending || !amountInput || !upiId}
              style={styles.sheetSubmit}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}

export default Wallet;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  scroll: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xxxl,
  },
  balanceCard: {
    alignItems: 'center',
  },
  balanceIcon: {
    marginBottom: theme.spacing.sm,
  },
  balanceLabel: {
    color: theme.colors.text.tertiary,
    marginBottom: 4,
  },
  balanceActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  balanceButton: {
    minWidth: 140,
  },
  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    color: theme.colors.text.tertiary,
    marginTop: 2,
  },
  pendingCard: {
    marginTop: theme.spacing.md,
    backgroundColor: theme.colors.state.warningBg,
  },
  pendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.sm,
  },
  pendingTitle: {
    color: theme.colors.state.warningBg === theme.colors.amber[50] ? theme.colors.amber[700] : theme.colors.amber[300], // light : dark
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  sectionLabel: {
    color: theme.colors.text.tertiary,
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.sm,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    marginBottom: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface.raised,
    borderWidth: 1,
    borderColor: theme.colors.borders.subtle,
  },
  segmentItem: {
    flex: 1,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmentItemActive: {
    backgroundColor: theme.colors.primary[600],
  },
  segmentText: {
    color: theme.colors.text.secondary,
  },
  segmentTextActive: {
    color: theme.colors.palette.white,
  },
  txSkeletonWrap: {
    gap: theme.spacing.sm,
  },
  txCard: {
    paddingHorizontal: theme.spacing.lg,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  txRowDivider: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borders.subtle,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconCredit: {
    backgroundColor: theme.colors.surface.brandWash,
  },
  txIconDebit: {
    backgroundColor: theme.colors.state.errorBg,
  },
  txText: {
    flex: 1,
  },
  txDate: {
    color: theme.colors.text.tertiary,
    marginTop: 2,
  },
  txPositive: {
    color: theme.colors.text.brand,
  },
  txNegative: {
    color: theme.colors.state.error,
  },
  loadMoreWrap: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
  },
  sheetContent: {
    paddingHorizontal: theme.layout.screenPadding,
  },
  sheetLabel: {
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  sheetField: {
    marginBottom: theme.spacing.lg,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  sheetSubmit: {
    marginTop: theme.spacing.xl,
  },
  resultWrap: {
    alignItems: 'center',
    paddingTop: theme.spacing.xl,
  },
  resultIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  resultIconSuccess: {
    backgroundColor: theme.colors.brand.accentSubtle,
  },
  resultIconError: {
    backgroundColor: theme.colors.state.errorBg,
  },
  resultIconPending: {
    backgroundColor: theme.colors.state.warningBg,
  },
  resultTitle: {
    textAlign: 'center',
  },
  resultSub: {
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
  },
  resultButton: {
    marginTop: theme.spacing.xl,
    alignSelf: 'stretch',
  },
});
