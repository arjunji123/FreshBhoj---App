import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@app/theme/useTheme';
import GreenView from '@components/GreenView';

interface Props {
  text: string;
}

type Block = { kind: 'lead' | 'bullet' | 'closing'; text: string };

/** Splits a Bhoju reply into lead line, "- " bullets and a closing line. */
export function parseBhojuReply(text: string): Block[] {
  const blocks: Block[] = [];
  let seenBullet = false;
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line) => {
      if (/^[-•]\s+/.test(line)) {
        seenBullet = true;
        blocks.push({ kind: 'bullet', text: line.replace(/^[-•]\s+/, '') });
      } else {
        blocks.push({ kind: seenBullet ? 'closing' : 'lead', text: line });
      }
    });
  return blocks;
}

const BhojuMessageText = ({ text }: Props) => {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const blocks = useMemo(() => parseBhojuReply(text), [text]);

  return (
    <View>
      {blocks.map((b, i) => {
        if (b.kind === 'bullet') {
          const idx = b.text.indexOf(':');
          const hasLabel = idx > 0 && idx <= 40 && idx < b.text.length - 1;
          return (
            <View key={i} style={styles.bulletRow}>
              <GreenView style={styles.bulletDot} />
              <Text style={styles.body}>
                {hasLabel ? (
                  <>
                    <Text style={styles.bold}>{b.text.slice(0, idx + 1)}</Text>
                    {b.text.slice(idx + 1)}
                  </>
                ) : (
                  b.text
                )}
              </Text>
            </View>
          );
        }
        return (
          <Text
            key={i}
            style={[styles.body, b.kind === 'closing' ? styles.closing : null, i > 0 ? styles.gap : null]}
          >
            {b.text}
          </Text>
        );
      })}
    </View>
  );
};

export default BhojuMessageText;

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    body: { ...theme.text.body, color: theme.colors.text.primary, flexShrink: 1 },
    bold: { fontWeight: '700' },
    gap: { marginTop: theme.spacing.xs },
    closing: { color: theme.colors.text.secondary },
    bulletRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      marginTop: 8,
      marginRight: 10,
      backgroundColor: theme.colors.brand.primary,
    },
  });
