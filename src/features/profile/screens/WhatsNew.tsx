import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { AppBar, Text } from '@components/ui';
import type { PrivateNavigation } from '@app/navigation/navigation.types';
import { useTheme } from '@app/theme/useTheme';
import { formatUpdateMonth, WHATS_NEW } from '../data/whatsNew';

/** What's New: a month-by-month timeline of what changed in FreshBhoj, newest at the top. */
const WhatsNew = () => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<PrivateNavigation>();

  return (
    <View style={styles.screen}>
      <AppBar title="What’s New" onBack={navigation.goBack} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={[theme.text.body, styles.intro]}>
          The story of FreshBhoj so far, from day one. Every update, month by month, newest first.
        </Text>

        {WHATS_NEW.map((entry, entryIndex) => (
          <View key={entry.month} style={styles.month}>
            <View style={styles.rail}>
              <View style={[styles.dot, entryIndex === 0 ? styles.dotLatest : null]} />
              {entryIndex < WHATS_NEW.length - 1 ? <View style={styles.line} /> : null}
            </View>

            <View style={styles.monthBody}>
              <View style={styles.monthHeader}>
                <Text style={[theme.text.overline, styles.monthLabel]}>{formatUpdateMonth(entry.month)}</Text>
                {entryIndex === 0 ? (
                  <View style={styles.latest}>
                    <Text style={styles.latestText}>Latest</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[theme.text.h3, styles.headline]}>{entry.headline}</Text>

              <View style={styles.items}>
                {entry.items.map((item) => (
                  <View key={item.title} style={styles.item}>
                    <View style={styles.itemTop}>
                      <View style={[styles.tag, item.tag === 'new' ? styles.tagNew : styles.tagBetter]}>
                        <Text style={[styles.tagText, item.tag === 'new' ? styles.tagTextNew : styles.tagTextBetter]}>
                          {item.tag === 'new' ? 'New' : 'Better'}
                        </Text>
                      </View>
                      <Text style={[theme.text.h4, styles.itemTitle]}>{item.title}</Text>
                    </View>
                    <Text style={[theme.text.bodySmall, styles.itemText]}>{item.text}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

export default WhatsNew;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.surface.page },
    scroll: { padding: theme.layout.screenPadding, paddingBottom: theme.spacing.xxxl },
    intro: { color: theme.colors.text.secondary, marginBottom: theme.spacing.xl },
    month: { flexDirection: 'row', gap: theme.spacing.md },
    rail: { alignItems: 'center', width: 14 },
    dot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      marginTop: 4,
      backgroundColor: theme.colors.borders.strong,
    },
    dotLatest: { backgroundColor: theme.colors.primary[600], borderWidth: 3, borderColor: theme.colors.primary[200] },
    line: { flex: 1, width: 2, marginTop: 4, backgroundColor: theme.colors.borders.subtle },
    monthBody: { flex: 1, paddingBottom: theme.spacing.xl },
    monthHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    monthLabel: { color: theme.colors.text.tertiary },
    latest: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary[600],
    },
    latestText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
    headline: { color: theme.colors.text.primary, marginTop: 2 },
    items: {
      marginTop: theme.spacing.md,
      borderRadius: theme.radius.card,
      backgroundColor: theme.colors.surface.raised,
      borderWidth: 1,
      borderColor: theme.colors.borders.subtle,
      overflow: 'hidden',
    },
    item: {
      padding: theme.spacing.md,
      gap: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.borders.subtle,
    },
    itemTop: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    itemTitle: { flex: 1, color: theme.colors.text.primary },
    itemText: { color: theme.colors.text.secondary },
    tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: theme.radius.pill },
    tagNew: { backgroundColor: `${theme.colors.primary[600]}22` },
    tagBetter: { backgroundColor: `${theme.colors.amber[500]}26` },
    tagText: { fontSize: 10, fontWeight: '700' },
    tagTextNew: { color: theme.colors.text.brand },
    tagTextBetter: { color: theme.colors.amber[600] ?? theme.colors.amber[500] },
  });
