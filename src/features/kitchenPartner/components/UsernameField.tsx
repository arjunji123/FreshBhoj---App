import React, { useEffect, useRef, useState, useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@app/theme/useTheme';
import { Input } from '@components/ui';
import { kitchenOnboardingApi } from '../api/kitchenPortal.api';

export type UsernameStatus = 'idle' | 'invalid' | 'checking' | 'available' | 'unchanged' | 'taken' | 'error';

const USERNAME_RE = /^[a-z0-9]([a-z0-9._]*[a-z0-9])?$/;

/** Local mirror of the backend rules. Returns an error message, or null when valid. */
export function validateUsername(value: string): string | null {
  if (value.length < 3) return 'Use at least 3 characters.';
  if (value.length > 30) return 'Use at most 30 characters.';
  if (!/^[a-z0-9._]+$/.test(value)) return 'Only letters, numbers, dots and underscores.';
  if (!/^[a-z0-9]/.test(value) || !/[a-z0-9]$/.test(value)) return 'Must start and end with a letter or number.';
  if (/[._]{2}/.test(value)) return 'No two dots or underscores in a row.';
  return USERNAME_RE.test(value) ? null : 'Invalid username.';
}

/** "Annapurna Kitchen" -> "annapurna_kitchen" (empty when nothing usable). */
export function suggestUsername(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30)
    .replace(/_+$/g, '');
  return base.length >= 3 ? base : '';
}

/**
 * Shared username state: lowercases input, validates locally first (no request
 * for obvious errors), then debounces a server availability check and drops
 * stale responses. `original` is the saved username; it is always acceptable.
 */
export function useUsernameField(original?: string | null) {
  const [value, setValueState] = useState(original ?? '');
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<UsernameStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const requestId = useRef(0);

  const setValue = (next: string) => {
    setTouched(true);
    setValueState(next.toLowerCase().replace(/\s/g, ''));
  };
  /** Set without marking as user-edited (prefills, suggestions). */
  const prefill = (next: string) => setValueState(next);

  useEffect(() => {
    const id = ++requestId.current;
    if (!value) {
      setStatus('idle');
      setMessage(null);
      return undefined;
    }
    if (original && value === original) {
      setStatus('unchanged');
      setMessage(null);
      return undefined;
    }
    const localError = validateUsername(value);
    if (localError) {
      setStatus('invalid');
      setMessage(localError);
      return undefined;
    }
    setStatus('checking');
    setMessage(null);
    const timer = setTimeout(async () => {
      try {
        const result = await kitchenOnboardingApi.usernameAvailable(value);
        if (id !== requestId.current) return;
        if (result.available) {
          setStatus('available');
          setMessage(`@${value} is available`);
        } else {
          setStatus('taken');
          setMessage(result.reason || `@${value} is already taken`);
        }
      } catch {
        if (id !== requestId.current) return;
        setStatus('error');
        setMessage("Couldn't check availability right now.");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [value, original]);

  /** True when the value may be submitted (network errors defer to the server's 409). */
  const canSubmit = status === 'available' || status === 'unchanged' || status === 'error';
  const changed = value !== (original ?? '');

  return { value, setValue, prefill, touched, status, message, canSubmit, changed };
}

export type UsernameFieldState = ReturnType<typeof useUsernameField>;

interface Props {
  field: UsernameFieldState;
  containerStyle?: React.ComponentProps<typeof Input>['containerStyle'];
}

const HINT = 'Unique to your kitchen. Shown under your name and your stories.';

export default function UsernameField({ field, containerStyle }: Props) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { status, message } = field;
  const isError = status === 'invalid' || status === 'taken';
  const hasStatusLine = status === 'checking' || status === 'available' || status === 'error';
  return (
    <>
      <Input
        label="Username"
        prefix="@"
        value={field.value}
        onChangeText={field.setValue}
        placeholder="your_kitchen"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={30}
        error={isError ? message ?? undefined : undefined}
        helperText={isError ? undefined : HINT}
        containerStyle={[hasStatusLine ? styles.input : styles.inputSpaced, containerStyle]}
      />
      {status === 'checking' ? <Text style={styles.neutral}>Checking availability…</Text> : null}
      {status === 'available' || status === 'error' ? (
        <Text style={status === 'available' ? styles.ok : styles.neutral}>
          {status === 'available' ? `✓ ${message}` : message}
        </Text>
      ) : null}
    </>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  inputSpaced: { marginBottom: theme.spacing.paddings.md },
  input: { marginBottom: theme.spacing.paddings.xs },
  neutral: { ...theme.text.caption, color: theme.colors.text.tertiary, marginBottom: theme.spacing.paddings.md },
  ok: { ...theme.text.caption, color: theme.colors.state.success, fontWeight: '600' as const, marginBottom: theme.spacing.paddings.md },
});
