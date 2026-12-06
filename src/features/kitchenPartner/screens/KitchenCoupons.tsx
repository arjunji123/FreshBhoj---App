import { AppAlert } from '@components/AppAlert';
import React, { useRef, useState, useMemo } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Plus, TicketPercent } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, AppBarAction, Badge, Button, Card, Chip, ChipRow, EmptyState, Input, Screen, Sheet, Skeleton, Text } from '@components/ui';
import type { SheetHandle } from '@components/ui';
import type { KitchenPartnerNavigation } from '@app/navigation/navigation.types';
import { KitchenApiError } from '../api/kitchenClient';
import type { KitchenCoupon, KitchenCouponLimits } from '../api/kitchenPortal.api';
import {
  useDeleteKitchenCoupon,
  useKitchenCoupons,
  useSaveKitchenCoupon,
  useSetKitchenCouponActive,
} from '../hooks/useKitchenPortal';
import { couponBody, DEFAULT_LIMITS, validateCoupon, type CouponFormState } from '../utils/couponForm';

const STATUS_TONE = { ACTIVE: 'accent', INACTIVE: 'neutral', EXPIRED: 'danger', SCHEDULED: 'warning', EXHAUSTED: 'warning' } as const;
const STATUS_LABEL = { ACTIVE: 'Live', INACTIVE: 'Paused', EXPIRED: 'Expired', SCHEDULED: 'Starts later', EXHAUSTED: 'Used up' } as const;

const istDay = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const toDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const errorText = (e: unknown, fallback: string) => (e instanceof KitchenApiError ? e.message : fallback);

const blankForm = (): CouponFormState => ({ code: '', title: '', type: 'PERCENT', value: '10', minOrderValue: '0', maxDiscount: '100', validFrom: istDay(), validTill: istDay(30), usageLimit: '', perUserLimit: '1' });
const formFrom = (c: KitchenCoupon): CouponFormState => ({
  code: c.code, title: c.title, type: c.type, value: String(c.value), minOrderValue: String(c.minOrderValue),
  maxDiscount: c.maxDiscount ? String(c.maxDiscount) : '', validFrom: toDay(c.validFrom), validTill: toDay(c.validTill),
  usageLimit: c.usageLimit ? String(c.usageLimit) : '', perUserLimit: String(c.perUserLimit),
});

/**
 * Coupons a kitchen creates for its own dishes. The discount comes out of the kitchen's payout (commission is
 * charged on the discounted amount); tips are never reduced. Bounds come from the server and are shown here.
 */
const KitchenCoupons = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const query = useKitchenCoupons();
  const setActive = useSetKitchenCouponActive();
  const remove = useDeleteKitchenCoupon();
  const sheetRef = useRef<SheetHandle>(null);
  const [editing, setEditing] = useState<KitchenCoupon | null>(null);
  const [nonce, setNonce] = useState(0);

  const limits = query.data?.limits ?? DEFAULT_LIMITS;
  const open = (c: KitchenCoupon | null) => {
    setEditing(c);
    setNonce((n) => n + 1);
    sheetRef.current?.open();
  };

  const toggle = (c: KitchenCoupon) =>
    setActive.mutate({ id: c.id, isActive: !c.isActive }, { onError: (e) => AppAlert.alert('Could not update', errorText(e, 'Please try again.')) });

  const confirmDelete = (c: KitchenCoupon) =>
    AppAlert.alert(`Delete ${c.code}?`, 'It has never been used, so nothing is lost. This cannot be undone.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove.mutate(c.id, { onError: (e) => AppAlert.alert('Could not delete', errorText(e, 'If customers already used it, pause it instead.')) }),
      },
    ]);

  return (
    <Screen background="page" edges={[]}>
      <AppBar
        title="Coupons"
        onBack={() => navigation.goBack()}
        right={
          <AppBarAction accessibilityLabel="New coupon" onPress={() => open(null)}>
            <Plus size={20} color={theme.colors.text.primary} strokeWidth={2.4} />
          </AppBarAction>
        }
      />
      {query.isLoading ? (
        <View style={styles.listPadding}>
          {[0, 1].map((i) => (
            <Skeleton key={i} height={150} radius={theme.radius.card} style={{ marginBottom: theme.spacing.paddings.sm }} />
          ))}
        </View>
      ) : query.isError ? (
        <View style={styles.emptyPadding}>
          <EmptyState title="Something went wrong" description="We couldn't load your coupons." actionLabel="Retry" onAction={() => query.refetch()} />
        </View>
      ) : (
        <FlatList
          data={query.data?.items ?? []}
          keyExtractor={(c) => c.id}
          contentContainerStyle={query.data?.items.length ? styles.listPadding : styles.emptyListPadding}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} tintColor={theme.colors.primary[600]} />}
          ListHeaderComponent={
            <Text style={styles.note}>
              The discount comes out of your payout: you receive the dish price after the discount, less the usual commission on that amount. Tips are never reduced. Percent offers go up to {limits.maxPercent}% and flat offers up to ₹{limits.maxFlatRs}.
            </Text>
          }
          ListEmptyComponent={
            // Centre the empty state under the note (centring the whole list pushed the note to the middle of the screen).
            <View style={styles.emptyCenter}>
              <EmptyState
                icon={<TicketPercent size={28} color={theme.colors.text.tertiary} />}
                title="No coupons yet"
                description="Create a code like WELCOME10 to bring first-time customers to your kitchen."
                actionLabel="New coupon"
                onAction={() => open(null)}
              />
            </View>
          }
          renderItem={({ item: c }) => (
            <Card style={styles.card}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.code}>{c.code}</Text>
                  <Text style={styles.sub} numberOfLines={1}>{c.title}</Text>
                </View>
                <Badge label={STATUS_LABEL[c.status]} tone={STATUS_TONE[c.status]} size="sm" />
              </View>
              <Text style={styles.offer}>
                {c.type === 'PERCENT' ? `${c.value}% off` : `₹${c.value} off`}
                {c.type === 'PERCENT' && c.maxDiscount ? ` · up to ₹${c.maxDiscount}` : ''}
              </Text>
              <Text style={styles.sub}>
                {c.minOrderValue ? `Min order ₹${c.minOrderValue} · ` : ''}{fmt(c.validFrom)} to {fmt(c.validTill)}
              </Text>
              <Text style={styles.sub}>Used {c.usedCount}{c.usageLimit ? ` of ${c.usageLimit}` : ''} · {c.perUserLimit} per customer</Text>
              <View style={styles.actions}>
                <Button title="Edit" variant="outline" size="sm" fullWidth={false} onPress={() => open(c)} />
                {c.redemptions === 0 ? <Button title="Delete" variant="outline" size="sm" fullWidth={false} onPress={() => confirmDelete(c)} /> : null}
                <View style={styles.flex} />
                <Text style={styles.sub}>{c.isActive ? 'Live' : 'Paused'}</Text>
                <Switch
            thumbColor={theme.colors.palette.white}
                  value={c.isActive}
                  onValueChange={() => toggle(c)}
                  disabled={setActive.isPending && setActive.variables?.id === c.id}
                  accessibilityLabel={`${c.code} live`}
                  trackColor={{ true: theme.colors.primary[600] }}
                />
              </View>
            </Card>
          )}
        />
      )}

      <Sheet ref={sheetRef} title={editing ? `Edit ${editing.code}` : 'New coupon'} heightRatio={0.94}>
        <CouponForm key={`${editing?.id ?? 'new'}-${nonce}`} coupon={editing} limits={limits} onDone={() => sheetRef.current?.close()} />
      </Sheet>
    </Screen>
  );
};

function CouponForm({ coupon, limits, onDone }: { coupon: KitchenCoupon | null; limits: KitchenCouponLimits; onDone: () => void }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const save = useSaveKitchenCoupon();
  const [f, setF] = useState<CouponFormState>(() => (coupon ? formFrom(coupon) : blankForm()));
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof CouponFormState) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const digits = (k: keyof CouponFormState) => (v: string) => set(k)(v.replace(/\D/g, ''));

  const submit = () => {
    const problem = validateCoupon(f, limits, Boolean(coupon));
    if (problem) return setError(problem);
    setError(null);
    save.mutate({ id: coupon?.id, input: couponBody(f, Boolean(coupon)) }, { onSuccess: onDone, onError: (e) => setError(errorText(e, 'Could not save this coupon, please try again')) });
  };

  return (
    // The form is taller than the sheet (Starts/Ends/Save were unreachable), so it scrolls; the bottom padding keeps the last fields clear of the keyboard.
    <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} nestedScrollEnabled>
      <Input label="Code" value={f.code} onChangeText={(v) => set('code')(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} editable={!coupon} maxLength={16} autoCapitalize="characters" placeholder="WELCOME10" />
      <Input label="Title" value={f.title} onChangeText={set('title')} maxLength={60} placeholder="10% off your first order" />
      <ChipRow>
        <Chip label="Percent off" selected={f.type === 'PERCENT'} onPress={() => !coupon && set('type')('PERCENT')} />
        <Chip label="Flat amount off" selected={f.type === 'FLAT'} onPress={() => !coupon && set('type')('FLAT')} />
      </ChipRow>
      <Input label={f.type === 'PERCENT' ? 'Percent' : 'Amount (₹)'} value={f.value} onChangeText={digits('value')} keyboardType="number-pad" maxLength={4} />
      {f.type === 'PERCENT' ? <Input label="Max discount (₹)" value={f.maxDiscount} onChangeText={digits('maxDiscount')} keyboardType="number-pad" maxLength={4} /> : null}
      <Input label="Min order (₹)" value={f.minOrderValue} onChangeText={digits('minOrderValue')} keyboardType="number-pad" maxLength={4} />
      <Input label="Total uses (optional)" value={f.usageLimit} onChangeText={digits('usageLimit')} keyboardType="number-pad" maxLength={6} placeholder="No limit" />
      <Input label="Uses per customer" value={f.perUserLimit} onChangeText={digits('perUserLimit')} keyboardType="number-pad" maxLength={2} />
      <Input label="Starts" value={f.validFrom} onChangeText={set('validFrom')} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" />
      <Input label="Ends" value={f.validTill} onChangeText={set('validTill')} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" />
      <Text style={styles.sub}>Valid for up to {limits.maxValidityDays} days. You can have {limits.maxActive} live coupons at a time.</Text>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      <Button title={coupon ? 'Save changes' : 'Create coupon'} onPress={submit} loading={save.isPending} />
    </ScrollView>
  );
}

export default KitchenCoupons;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  flex: { flex: 1 },
  listPadding: { padding: theme.layout.screenPadding, paddingBottom: theme.spacing.xxxl },
  emptyListPadding: { flexGrow: 1, padding: theme.layout.screenPadding },
  emptyCenter: { flex: 1, justifyContent: 'center' },
  emptyPadding: { flexGrow: 1, justifyContent: 'center', padding: theme.layout.screenPadding },
  note: { color: theme.colors.text.secondary, marginBottom: theme.spacing.md, fontSize: 12, lineHeight: 18 },
  card: { marginBottom: theme.spacing.md, padding: theme.spacing.md, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  code: { color: theme.colors.text.primary, fontWeight: '800', fontSize: 15, letterSpacing: 0.5 },
  offer: { color: theme.colors.text.primary, fontWeight: '800', fontSize: 18, marginTop: 4 },
  sub: { color: theme.colors.text.tertiary, fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  form: { padding: theme.layout.screenPadding, paddingBottom: 320, gap: theme.spacing.md },
  error: { color: theme.colors.state.error, fontSize: 13 },
});
