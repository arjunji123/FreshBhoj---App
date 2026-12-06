import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@components/ui';
import { CalendarClock, Zap } from 'lucide-react-native';
import { useTheme } from "@app/theme/useTheme";
import BrandFill from '@components/BrandFill';
import { useScheduleSlots } from '../hooks/useCheckoutConfig';

export type SlotChoice = { type: 'NOW' } | { type: 'SCHEDULED'; isoTime: string; label: string };

interface DeliverySlotPickerProps {
  value: SlotChoice;
  onChange: (choice: SlotChoice) => void;
  prepTimeMins: number;
  kitchenId?: string;
  /** The kitchen is closed right now, so "Now" is not offered. */
  kitchenClosed?: boolean;
}

const DeliverySlotPicker: React.FC<DeliverySlotPickerProps> = ({
  value,
  onChange,
  prepTimeMins,
  kitchenId,
  kitchenClosed = false,
}) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
  const isNow = value.type === 'NOW';
  const { data, isLoading, isError, refetch } = useScheduleSlots(kitchenId, !isNow);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const activeDay = data?.days.find((d) => d.date === dayKey) ?? data?.days[0] ?? null;
  const options = [
    {
      key: 'NOW' as const,
      title: 'Now',
      hint: kitchenClosed ? 'Kitchen is closed right now' : `About ${prepTimeMins + 15} min`,
      Icon: Zap,
      selected: isNow,
      onPress: () => (kitchenClosed ? undefined : onChange({ type: 'NOW' })),
    },
    {
      key: 'SCHEDULED' as const,
      title: 'Schedule',
      hint: value.type === 'SCHEDULED' && value.isoTime ? `${activeDay ? activeDay.label + ', ' : ''}${value.label}` : 'Pick a day and time',
      Icon: CalendarClock,
      selected: !isNow,
      onPress: () => {
        // Nothing is picked yet: the time pills below choose the slot.
        if (isNow) onChange({ type: 'SCHEDULED', isoTime: '', label: '' });
      },
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.options}>
        {options.map(({ key, title, hint, Icon, selected, onPress }) => (
          <Pressable
            key={key}
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: key === 'NOW' && kitchenClosed }}
            style={[styles.option, selected ? styles.optionSelected : null]}
          >
            <Icon
              size={17}
              color={selected ? theme.colors.text.brand : theme.colors.text.tertiary}
              strokeWidth={2.4}
            />
            <View style={styles.optionText}>
              <Text style={[theme.text.label, selected ? styles.optionTitleOn : styles.optionTitle]}>
                {title}
              </Text>
              <Text style={[theme.text.caption, styles.hint]} numberOfLines={1}>
                {hint}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      {!isNow ? (
        isLoading ? (
          <Text style={[theme.text.caption, styles.hint]}>Loading delivery times...</Text>
        ) : isError ? (
          <Pressable onPress={() => refetch()} accessibilityRole="button" accessibilityLabel="Retry loading delivery times">
            <Text style={[theme.text.caption, styles.error]}>Could not load delivery times. Tap to retry.</Text>
          </Pressable>
        ) : data && data.days.length === 0 ? (
          <Text style={[theme.text.caption, styles.hint]}>
            No delivery times are available for this kitchen in the next {data.maxDaysAhead} days.
          </Text>
        ) : data ? (
          <View style={styles.container}>
            <Text style={[theme.text.caption, styles.hint]}>
              Up to {data.maxDaysAhead} days ahead. The kitchen needs at least {data.minLeadMins} min to prepare.
            </Text>
            <View style={styles.slotRow} accessibilityRole="radiogroup">
              {data.days.map((day) => {
                const on = activeDay?.date === day.date;
                return (
                  <Pressable
                    key={day.date}
                    onPress={() => {
                      setDayKey(day.date);
                      onChange({ type: 'SCHEDULED', isoTime: '', label: '' });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[styles.slot, on ? styles.slotSelected : null]}
                  >
                    <Text style={[theme.text.caption, { color: on ? theme.colors.text.inverse : theme.colors.text.secondary }]}>{day.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.slotRow} accessibilityRole="radiogroup">
              {(activeDay?.slots ?? []).map((slot) => {
                const isSelected = value.type === 'SCHEDULED' && value.isoTime === slot.at;
                return (
                  <Pressable
                    key={slot.at}
                    onPress={() => onChange({ type: 'SCHEDULED', isoTime: slot.at, label: slot.label })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    style={[styles.slot, isSelected ? styles.slotSelected : null]}
                  >
                    {isSelected ? <BrandFill /> : null}
                    <Text style={[theme.text.caption, { color: isSelected ? theme.colors.text.inverse : theme.colors.text.secondary }]}>{slot.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null
      ) : null}
    </View>
  );
};

export default DeliverySlotPicker;

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  container: {
    gap: theme.spacing.sm,
  },
  options: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borders.subtle,
    backgroundColor: theme.colors.surface.pageSolid,
  },
  optionSelected: {
    borderWidth: 1,
    borderColor: theme.colors.primary[600],
    backgroundColor: theme.colors.surface.brandWash,
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    color: theme.colors.text.primary,
  },
  optionTitleOn: {
    color: theme.colors.text.brand,
  },
  hint: {
    color: theme.colors.text.tertiary,
  },
  error: {
    color: theme.colors.state.error,
  },
  slotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  slot: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borders.default,
    backgroundColor: theme.colors.surface.raised,
    overflow: 'hidden',
  },
  slotSelected: {
    backgroundColor: theme.colors.primary[600],
    borderColor: theme.colors.primary[600],
  },
});
