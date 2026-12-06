import { AppAlert } from '@components/AppAlert';
import React, { useEffect, useState, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { ChevronDown, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@app/theme/useTheme';
import { AppBar, Button, Card, EmptyState, Input, Screen, Skeleton, Text } from '@components/ui';
import type { KitchenPartnerNavigation } from '@app/navigation/navigation.types';
import { KitchenApiError } from '../api/kitchenClient';
import {
  useAddClosure,
  useAddHoliday,
  useRemoveClosure,
  useKitchenProfile,
  useOperatingHours,
  useRemoveHoliday,
  useSetAcceptingOrders,
  useUpdateWeeklyHours,
} from '../hooks/useKitchenPortal';
import { TIME_RE, timingProblem } from '../utils/timing';
import type { DayOfWeek, KitchenClosure, OperatingHoursHoliday, OperatingHoursWeeklyRow } from '../kitchenPartner.types';

const DAY_ORDER: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const DAY_NAMES: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

/** `YYYY-MM-DD` that is a real calendar day (rejects 2026-02-31). Pure UTC maths so the device time zone can't skew it. */
function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

/** Today's date in the device's local zone as YYYY-MM-DD (`toISOString()` is UTC, which is yesterday for part of every IST morning). */
function localDateString(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function summarizeDay(day: { isClosed: boolean; session1Start: string | null; session1End: string | null; session2Start: string | null; session2End: string | null }) {
  if (day.isClosed) return 'Closed';
  const parts: string[] = [];
  if (day.session1Start && day.session1End) parts.push(`${day.session1Start}–${day.session1End}`);
  if (day.session2Start && day.session2End) parts.push(`${day.session2Start}–${day.session2End}`);
  return parts.length ? parts.join(', ') : 'No hours set';
}

const KitchenTimings = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<KitchenPartnerNavigation>();
  const profile = useKitchenProfile();
  const setAccepting = useSetAcceptingOrders();
  const hours = useOperatingHours();

  return (
    <Screen background="page" edges={[]}>
      <AppBar title="Operating Hours" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={hours.isRefetching}
            onRefresh={() => {
              hours.refetch();
              profile.refetch();
            }}
            tintColor={theme.colors.primary[600]}
          />
        }
      >
        <Card style={styles.emergencyCard} padding="md" bordered>
          <View style={styles.emergencyRow}>
            <View style={styles.emergencyText}>
              <Text variant="label">{profile.data?.isAcceptingOrders === false ? 'Orders paused (emergency close)' : 'Accepting orders'}</Text>
              <Text variant="caption" color="secondary" style={styles.emergencyHint}>
                Switch off to stop all incoming orders immediately.
              </Text>
            </View>
            <Switch
            thumbColor={theme.colors.palette.white}
              value={profile.data?.isAcceptingOrders ?? true}
              onValueChange={(value) =>
                setAccepting.mutate(value, {
                  onError: (error) =>
                    AppAlert.alert('Could not update status', error instanceof KitchenApiError ? error.message : 'Please try again.'),
                })
              }
              disabled={setAccepting.isPending || profile.isLoading}
              trackColor={{ true: theme.colors.brand.primary }}
            />
          </View>
        </Card>

        <Text variant="overline" color="tertiary" style={styles.sectionLabel}>
          Weekly hours
        </Text>
        {hours.isError ? (
          <EmptyState title="Couldn't load hours" description="Check your connection and try again." actionLabel="Retry" onAction={() => hours.refetch()} />
        ) : hours.isLoading || !hours.data ? (
          <>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={56} radius={theme.radius.card} style={styles.rowSkeleton} />
            ))}
          </>
        ) : (
          [...hours.data.weekly]
            .sort((a, b) => DAY_ORDER.indexOf(a.dayOfWeek) - DAY_ORDER.indexOf(b.dayOfWeek))
            .map((day) => <DayCard key={day.id} day={day} />)
        )}

        <Text variant="overline" color="tertiary" style={styles.sectionLabel}>
          Temporary closure
        </Text>
        {hours.data ? <ClosuresSection closures={hours.data.closures ?? []} /> : null}

        <Text variant="overline" color="tertiary" style={styles.sectionLabel}>
          Holidays
        </Text>
        {hours.data ? <HolidaysSection holidays={hours.data.holidays} /> : null}
      </ScrollView>
    </Screen>
  );
};

function DayCard({ day }: { day: OperatingHoursWeeklyRow }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const updateDay = useUpdateWeeklyHours();
  const [expanded, setExpanded] = useState(false);
  const [isClosed, setIsClosed] = useState(day.isClosed);
  const [s1Start, setS1Start] = useState(day.session1Start ?? '');
  const [s1End, setS1End] = useState(day.session1End ?? '');
  const [s2Start, setS2Start] = useState(day.session2Start ?? '');
  const [s2End, setS2End] = useState(day.session2End ?? '');
  const [overnight, setOvernight] = useState(day.isOvernight ?? false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setOvernight(day.isOvernight ?? false);
    setIsClosed(day.isClosed);
    setS1Start(day.session1Start ?? '');
    setS1End(day.session1End ?? '');
    setS2Start(day.session2Start ?? '');
    setS2End(day.session2End ?? '');
  }, [day.isOvernight, day.isClosed, day.session1Start, day.session1End, day.session2Start, day.session2End]);

  const isDirty =
    isClosed !== day.isClosed ||
    overnight !== (day.isOvernight ?? false) ||
    s1Start !== (day.session1Start ?? '') ||
    s1End !== (day.session1End ?? '') ||
    s2Start !== (day.session2Start ?? '') ||
    s2End !== (day.session2End ?? '');

  const validate = (): string | null => {
    if ((s1Start && !s1End) || (!s1Start && s1End)) return 'Session 1 needs both a start and end time.';
    if ((s2Start && !s2End) || (!s2Start && s2End)) return 'Session 2 needs both a start and end time.';
    for (const value of [s1Start, s1End, s2Start, s2End]) {
      if (value && !TIME_RE.test(value)) return 'Use 24-hour HH:mm format, e.g. 09:00.';
    }
    if (isClosed) return null;
    if (s1Start && s1End) {
      const problem = timingProblem(s1Start, s1End, overnight);
      if (problem) return `Session 1: ${problem}`;
    }
    if (s2Start && s2End) {
      // Only the last session of the day can run past midnight.
      const problem = timingProblem(s2Start, s2End, overnight && !!s2Start);
      if (problem) return `Session 2: ${problem}`;
    }
    return null;
  };

  const handleSave = () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    updateDay.mutate(
      {
        dayOfWeek: day.dayOfWeek,
        input: {
          isClosed,
          session1Start: s1Start || undefined,
          session1End: s1End || undefined,
          session2Start: s2Start || undefined,
          session2End: s2End || undefined,
          isOvernight: overnight,
        },
      },
      {
        onSuccess: () => setExpanded(false),
        onError: (apiError) =>
          AppAlert.alert('Could not save', apiError instanceof KitchenApiError ? apiError.message : 'Please try again.'),
      },
    );
  };

  return (
    <Card style={styles.dayCard} bordered>
      <Pressable onPress={() => setExpanded((e) => !e)} style={styles.dayHeaderRow} accessibilityRole="button">
        <Text variant="label">{DAY_NAMES[day.dayOfWeek] ?? day.dayOfWeek}</Text>
        <View style={styles.dayHeaderRight}>
          <Text variant="caption" color={isClosed ? 'danger' : 'secondary'}>
            {summarizeDay(day)}
          </Text>
          <ChevronDown
            size={16}
            color={theme.colors.text.tertiary}
            style={expanded ? styles.chevronOpen : undefined}
          />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.dayBody}>
          <View style={styles.closedRow}>
            <Text variant="label">Closed all day</Text>
            <Switch
            thumbColor={theme.colors.palette.white} value={isClosed} onValueChange={setIsClosed} trackColor={{ true: theme.colors.brand.primary }} />
          </View>

          {!isClosed ? (
            <>
              <SessionInputs label="Session 1" start={s1Start} end={s1End} onStart={setS1Start} onEnd={setS1End} />
              <SessionInputs label="Session 2 (optional)" start={s2Start} end={s2End} onStart={setS2Start} onEnd={setS2End} />
              <View style={styles.closedRow}>
                <Text variant="label">Closes after midnight</Text>
                <Switch
            thumbColor={theme.colors.palette.white}
                  value={overnight}
                  onValueChange={setOvernight}
                  accessibilityLabel="Closes after midnight"
                  trackColor={{ true: theme.colors.brand.primary }}
                />
              </View>
            </>
          ) : null}

          {error ? (
            <Text variant="caption" color="danger" style={styles.errorText}>
              {error}
            </Text>
          ) : null}

          <Button
            title={updateDay.isPending ? 'Saving…' : 'Save'}
            size="sm"
            fullWidth={false}
            loading={updateDay.isPending}
            disabled={!isDirty || updateDay.isPending}
            onPress={handleSave}
            style={styles.saveButton}
          />
        </View>
      ) : null}
    </Card>
  );
}

function SessionInputs({
  label,
  start,
  end,
  onStart,
  onEnd,
}: {
  label: string;
  start: string;
  end: string;
  onStart: (v: string) => void;
  onEnd: (v: string) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.sessionWrap}>
      <Text variant="caption" color="secondary" style={styles.sessionLabel}>
        {label}
      </Text>
      <View style={styles.sessionRow}>
        <Input value={start} onChangeText={onStart} placeholder="09:00" maxLength={5} containerStyle={styles.sessionField} size="md" />
        <Text variant="bodySmall" color="tertiary">
          to
        </Text>
        <Input value={end} onChangeText={onEnd} placeholder="14:00" maxLength={5} containerStyle={styles.sessionField} size="md" />
      </View>
    </View>
  );
}

function ClosuresSection({ closures }: { closures: KitchenClosure[] }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const addClosure = useAddClosure();
  const removeClosure = useRemoveClosure();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');

  const handleAdd = () => {
    if (addClosure.isPending) return;
    const f = from.trim();
    const t = (to.trim() || f);
    if (!isRealCalendarDate(f) || !isRealCalendarDate(t)) {
      AppAlert.alert('Invalid date', 'Use YYYY-MM-DD, e.g. 2026-12-24.');
      return;
    }
    if (f < localDateString()) {
      AppAlert.alert('Pick today or a future date', 'A closure cannot start in the past.');
      return;
    }
    if (t < f) {
      AppAlert.alert('Check the dates', 'The last closed day must be on or after the first.');
      return;
    }
    addClosure.mutate(
      { from: f, to: t, message: message.trim() || undefined },
      {
        onSuccess: () => {
          setFrom('');
          setTo('');
          setMessage('');
        },
        onError: (error) => AppAlert.alert('Could not schedule closure', error instanceof KitchenApiError ? error.message : 'Please try again.'),
      },
    );
  };

  return (
    <Card style={styles.dayCard} bordered>
      <View style={styles.closureBody}>
        <Text variant="caption" color="secondary">
          Going away? Close for a date range. Customers see "Closed until ..." and your message. Subscription deliveries on those days are skipped. Enter dates as YYYY-MM-DD.
        </Text>
        {closures.map((c) => (
          <View key={`${c.from}-${c.to}`} style={styles.closedRow}>
            <View style={styles.emergencyText}>
              <Text variant="label">{c.from === c.to ? c.from : `${c.from} to ${c.to}`}</Text>
              {c.message ? (
                <Text variant="caption" color="secondary">
                  {c.message}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Cancel closure ${c.from} to ${c.to}`}
              onPress={() =>
                removeClosure.mutate(
                  { from: c.from, to: c.to },
                  { onError: (e) => AppAlert.alert('Could not cancel', e instanceof KitchenApiError ? e.message : 'Please try again.') },
                )
              }
              hitSlop={8}
            >
              <Trash2 size={18} color={theme.colors.text.tertiary} />
            </Pressable>
          </View>
        ))}
        <View style={styles.sessionRow}>
          <Input value={from} onChangeText={setFrom} placeholder="From date" maxLength={10} containerStyle={styles.sessionField} size="md" />
          <Input value={to} onChangeText={setTo} placeholder="To date" maxLength={10} containerStyle={styles.sessionField} size="md" />
        </View>
        <Input value={message} onChangeText={setMessage} placeholder="Message for customers (optional)" maxLength={200} size="md" />
        <Button
          title={addClosure.isPending ? 'Scheduling…' : 'Schedule closure'}
          size="sm"
          fullWidth={false}
          loading={addClosure.isPending}
          disabled={!from.trim() || addClosure.isPending}
          onPress={handleAdd}
          style={styles.saveButton}
        />
      </View>
    </Card>
  );
}

function HolidaysSection({ holidays }: { holidays: OperatingHoursHoliday[] }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const addHoliday = useAddHoliday();
  const removeHoliday = useRemoveHoliday();

  const [date, setDate] = useState('');
  const [isClosed, setIsClosed] = useState(true);
  const [s1Start, setS1Start] = useState('');
  const [s1End, setS1End] = useState('');
  const [s2Start, setS2Start] = useState('');
  const [s2End, setS2End] = useState('');
  const [note, setNote] = useState('');

  const handleAdd = () => {
    if (addHoliday.isPending) return;
    const dateValue = date.trim();
    if (!isRealCalendarDate(dateValue)) {
      AppAlert.alert('Invalid date', 'Use YYYY-MM-DD, e.g. 2026-10-02.');
      return;
    }
    if (dateValue < localDateString()) {
      AppAlert.alert('Pick today or a future date', 'Holidays and overrides can only be added from today onwards.');
      return;
    }
    if ((s1Start && !s1End) || (!s1Start && s1End) || (s2Start && !s2End) || (!s2Start && s2End)) {
      AppAlert.alert('Incomplete hours', 'Fill in both the start and end time for a session, or clear both.');
      return;
    }
    if ([s1Start, s1End, s2Start, s2End].some((value) => value && !TIME_RE.test(value))) {
      AppAlert.alert('Invalid time', 'Use 24-hour HH:mm format, e.g. 09:00.');
      return;
    }
    addHoliday.mutate(
      {
        date: dateValue,
        isClosed,
        session1Start: !isClosed ? s1Start || undefined : undefined,
        session1End: !isClosed ? s1End || undefined : undefined,
        session2Start: !isClosed ? s2Start || undefined : undefined,
        session2End: !isClosed ? s2End || undefined : undefined,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          setDate('');
          setS1Start('');
          setS1End('');
          setS2Start('');
          setS2End('');
          setNote('');
          setIsClosed(true);
        },
        onError: (error) =>
          AppAlert.alert('Could not add holiday', error instanceof KitchenApiError ? error.message : 'Please try again.'),
      },
    );
  };

  const handleRemove = (holiday: OperatingHoursHoliday) => {
    AppAlert.alert('Remove this holiday?', holiday.date, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          removeHoliday.mutate(holiday.date, {
            onError: (error) =>
              AppAlert.alert('Could not remove holiday', error instanceof KitchenApiError ? error.message : 'Please try again.'),
          }),
      },
    ]);
  };

  return (
    <>
      {holidays.length === 0 ? (
        <Text variant="bodySmall" color="secondary" style={styles.noHolidaysText}>
          No holidays added yet.
        </Text>
      ) : (
        holidays.map((holiday) => (
          <Card key={holiday.id} style={styles.holidayRow} padding="md" bordered>
            <View style={styles.holidayTextWrap}>
              <Text variant="bodyMedium">{holiday.date}</Text>
              <Text variant="caption" color="secondary">
                {summarizeDay(holiday)}
                {holiday.note ? ` · ${holiday.note}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => handleRemove(holiday)}
              hitSlop={theme.layout.hitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Remove holiday ${holiday.date}`}
              style={styles.removeHolidayButton}
            >
              <Trash2 size={16} color={theme.colors.text.danger} />
            </Pressable>
          </Card>
        ))
      )}

      <Card style={styles.addHolidayCard} bordered>
        <Text variant="label" style={styles.addHolidayTitle}>
          Add a holiday
        </Text>
        <Input label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" maxLength={10} containerStyle={styles.field} />
        <View style={styles.closedRow}>
          <Text variant="label">Closed all day</Text>
          <Switch
            thumbColor={theme.colors.palette.white} value={isClosed} onValueChange={setIsClosed} trackColor={{ true: theme.colors.brand.primary }} />
        </View>
        {!isClosed ? (
          <>
            <SessionInputs label="Session 1" start={s1Start} end={s1End} onStart={setS1Start} onEnd={setS1End} />
            <SessionInputs label="Session 2 (optional)" start={s2Start} end={s2End} onStart={setS2Start} onEnd={setS2End} />
          </>
        ) : null}
        <Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Diwali" maxLength={200} containerStyle={styles.field} />
        <Button title={addHoliday.isPending ? 'Adding…' : 'Add holiday'} size="sm" fullWidth={false} loading={addHoliday.isPending} onPress={handleAdd} />
      </Card>
    </>
  );
}

export default KitchenTimings;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  scroll: { paddingHorizontal: theme.layout.screenPadding, paddingTop: theme.spacing.paddings.sm, paddingBottom: theme.spacing.paddings.xxl },
  emergencyCard: { marginBottom: theme.spacing.paddings.lg, backgroundColor: theme.colors.state.warningBg },
  emergencyRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm },
  emergencyText: { flex: 1 },
  emergencyHint: { marginTop: 2 },
  sectionLabel: { marginBottom: theme.spacing.paddings.sm, marginTop: theme.spacing.paddings.xs },
  rowSkeleton: { marginBottom: theme.spacing.paddings.sm },
  dayCard: { marginBottom: theme.spacing.paddings.sm },
  dayHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.xs },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  dayBody: { marginTop: theme.spacing.paddings.md, paddingTop: theme.spacing.paddings.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borders.subtle },
  closureBody: { gap: theme.spacing.paddings.sm },
  closedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.paddings.sm },
  sessionWrap: { marginBottom: theme.spacing.paddings.sm },
  sessionLabel: { marginBottom: theme.spacing.paddings.xs },
  sessionRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.paddings.sm },
  sessionField: { flex: 1 },
  errorText: { marginTop: theme.spacing.paddings.xs },
  saveButton: { marginTop: theme.spacing.paddings.sm, alignSelf: 'flex-end' },
  noHolidaysText: { marginBottom: theme.spacing.paddings.sm },
  holidayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.paddings.sm },
  removeHolidayButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  holidayTextWrap: { flex: 1 },
  addHolidayCard: { marginTop: theme.spacing.paddings.xs },
  addHolidayTitle: { marginBottom: theme.spacing.paddings.sm },
  field: { marginBottom: theme.spacing.paddings.md },
});
