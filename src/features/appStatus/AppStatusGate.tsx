import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { RefreshCw, Wrench, Download } from 'lucide-react-native';
import { appStatusApi } from '@api';
import { useTheme } from '@app/theme/useTheme';
import { Button, Text } from '@components/ui';
import { mmkv } from '@utils/mmkvStorage';
import { APP_VERSION } from '@utils/appInfo';
import { evaluateAppStatus, type GateState } from './appStatus.logic';

const DISMISSED_KEY = 'appStatus.dismissedUpdateVersion';
/** Re-check at most this often while the app stays in the foreground, and on every return to foreground. */
const POLL_MS = 5 * 60_000;

/**
 * Checks `GET /config/app-status` on launch and every time the app returns to the foreground.
 * Maintenance and "update required" take over the whole screen; "update available" is a dismissible
 * prompt shown once per version. If the request fails the app stays usable (fail open).
 */
export const AppStatusGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [state, setState] = useState<GateState>({ kind: 'ok' });
  const [checking, setChecking] = useState(false);
  const [promptHidden, setPromptHidden] = useState(false);
  const inFlight = useRef(false);

  const check = useCallback(async (manual = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (manual) setChecking(true);
    try {
      const status = await appStatusApi.get();
      const dismissed = mmkv.getString(DISMISSED_KEY) ?? null;
      setState(evaluateAppStatus(status, Platform.OS === 'ios' ? 'ios' : 'android', APP_VERSION, dismissed));
    } catch {
      /* fail open: keep whatever we last knew (a maintenance screen stays until a check succeeds) */
    } finally {
      inFlight.current = false;
      if (manual) setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    const t = setInterval(() => void check(), POLL_MS);
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, [check]);

  const openStore = (url: string | null) => {
    if (url) void Linking.openURL(url).catch(() => undefined);
  };

  if (state.kind === 'maintenance') {
    const back = state.endsAt ? new Date(state.endsAt) : null;
    return (
      <View style={styles.full} testID="maintenance-screen" accessibilityRole="alert">
        <View style={styles.iconWrap}><Wrench size={36} color={theme.colors.text.brand} strokeWidth={2} /></View>
        <Text style={[theme.text.h2, styles.title]}>We will be right back</Text>
        <Text style={[theme.text.body, styles.body]}>{state.message}</Text>
        {back && !Number.isNaN(back.getTime()) ? (
          <Text style={[theme.text.caption, styles.eta]}>
            Expected back around {back.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          </Text>
        ) : null}
        <Button title="Try again" onPress={() => check(true)} loading={checking} leftIcon={<RefreshCw size={18} color={theme.colors.brand.onPrimary} />} style={styles.cta} />
      </View>
    );
  }

  if (state.kind === 'update-required') {
    return (
      <View style={styles.full} testID="update-required-screen" accessibilityRole="alert">
        <View style={styles.iconWrap}><Download size={36} color={theme.colors.text.brand} strokeWidth={2} /></View>
        <Text style={[theme.text.h2, styles.title]}>Update required</Text>
        <Text style={[theme.text.body, styles.body]}>
          This version of FreshBhoj is no longer supported. Please update to keep ordering fresh food{state.latestVersion ? ` (version ${state.latestVersion})` : ''}.
        </Text>
        <Button title="Update now" onPress={() => openStore(state.storeUrl)} disabled={!state.storeUrl} style={styles.cta} />
        <Button title="I have updated, check again" variant="ghost" onPress={() => check(true)} loading={checking} style={styles.cta} />
      </View>
    );
  }

  return (
    <>
      {children}
      {state.kind === 'update-available' && !promptHidden ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setPromptHidden(true)}>
          <View style={styles.scrim}>
            <View style={styles.card} testID="update-available-prompt">
              <Text style={[theme.text.h3, styles.cardTitle]}>A new version is here</Text>
              <Text style={[theme.text.body, styles.cardBody]}>Version {state.latestVersion} has improvements and fixes. Update when you are ready.</Text>
              <Button title="Update" onPress={() => { openStore(state.storeUrl); setPromptHidden(true); }} disabled={!state.storeUrl} style={styles.cta} />
              <Button
                title="Not now"
                variant="ghost"
                onPress={() => { mmkv.set(DISMISSED_KEY, state.latestVersion); setPromptHidden(true); }}
                style={styles.cta}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
};

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    full: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: theme.colors.surface.pageSolid },
    iconWrap: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.brand.primarySubtle, marginBottom: 24 },
    title: { color: theme.colors.text.primary, textAlign: 'center' },
    body: { color: theme.colors.text.secondary, textAlign: 'center', marginTop: 12, maxWidth: 320 },
    eta: { color: theme.colors.text.brand, marginTop: 10, textAlign: 'center' },
    cta: { marginTop: 24, alignSelf: 'stretch' },
    scrim: { flex: 1, backgroundColor: theme.colors.surface.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
    card: { width: '100%', maxWidth: 360, borderRadius: 20, padding: 24, backgroundColor: theme.colors.surface.raised },
    cardTitle: { color: theme.colors.text.primary, textAlign: 'center' },
    cardBody: { color: theme.colors.text.secondary, textAlign: 'center', marginTop: 8 },
  });
