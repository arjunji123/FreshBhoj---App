import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@app/theme/useTheme';
import { BHOJU_3D_HTML } from '../bhoju3d/bhoju3dHtml';

const BHOJU_IMG = require('../../../../assets/images/bhoju.png');

export type Bhoju3DMood = 'idle' | 'happy' | 'excited' | 'curious';

/** Bubble spots: side of the screen and how far down (fraction of the stage height). */
const SLOTS: { side: 'left' | 'right'; top: number }[] = [
  { side: 'left', top: 0.02 },
  { side: 'right', top: 0.07 },
  { side: 'left', top: 0.66 },
  { side: 'right', top: 0.72 },
];

const TAP_LINES = [
  'Hehe, that tickles!',
  'Hungry? Pick one below.',
  'Try "high protein lunch".',
  'I know every kitchen here.',
  'Ask me anything about food!',
];

interface Props {
  /** Defaults to a size derived from the device's screen. */
  height?: number;
  mood?: Bhoju3DMood;
  /** Changing this re-applies `mood`, so the same mood can fire twice in a row. */
  moodSeq?: number;
  /** Incrementing this plays a boop. */
  boopSeq?: number;
  onBoop?: () => void;
}

/**
 * The website's real three.js fur-shader Bhoju, rendered in a WebView. Falls back to the floating PNG
 * while loading and whenever the WebView or WebGL is unavailable.
 */
export default function Bhoju3D({ height: heightProp, mood = 'idle', moodSeq = 0, boopSeq = 0, onBoop }: Props) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  // Scales with the device: small phones get a smaller Bhoju, tall/large ones a bigger one.
  const height = heightProp ?? Math.max(168, Math.min(270, Math.round(winHeight * 0.27)));
  const stageWidth = Math.min(winWidth - 32, Math.round(height * 1.35));
  const [slot, setSlot] = useState(0);
  const webRef = useRef<WebView<unknown>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const tapCount = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstBoop = useRef(boopSeq);

  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => {
      cancelAnimation(y);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [y]);
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  const run = useCallback((js: string) => {
    webRef.current?.injectJavaScript(`try{${js}}catch(e){}true;`);
  }, []);

  useEffect(() => {
    if (ready && moodSeq > 0) run(`window.bhoju&&window.bhoju.setMood(${JSON.stringify(mood)});`);
  }, [ready, mood, moodSeq, run]);

  useEffect(() => {
    if (ready && boopSeq !== firstBoop.current) run('window.bhoju&&window.bhoju.boop();');
  }, [ready, boopSeq, run]);

  const showLine = useCallback(() => {
    // Hop between four spots around Bhoju so the bubble never sits in the same place twice in a row.
    setSlot((prev) => {
      const next = Math.floor(Math.random() * 3);
      return next >= prev ? next + 1 : next;
    });
    setLine(TAP_LINES[tapCount.current % TAP_LINES.length]);
    tapCount.current += 1;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setLine(null), 2600);
  }, []);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      let msg: { type?: string } | null = null;
      try {
        msg = JSON.parse(e.nativeEvent.data);
      } catch {
        return;
      }
      if (msg?.type === 'ready') setReady(true);
      else if (msg?.type === 'webglfail') setFailed(true);
      else if (msg?.type === 'boop') {
        Vibration.vibrate(12);
        showLine();
        onBoop?.();
      }
    },
    [onBoop, showLine],
  );

  const showFallback = failed || !ready;

  return (
    <View style={[styles.wrap, { height, width: stageWidth }]}>
      {line ? (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(200)}
          style={[
            styles.speech,
            SLOTS[slot].side === 'left' ? { left: 4 } : { right: 4 },
            { top: Math.round(height * SLOTS[slot].top), maxWidth: Math.round(stageWidth * 0.46) },
          ]}
          pointerEvents="none"
        >
          <Text style={styles.speechText}>{line}</Text>
          <View style={[styles.speechTail, SLOTS[slot].side === 'left' ? { right: 16 } : { left: 16 }]} />
        </Animated.View>
      ) : null}

      {failed ? null : (
        <WebView
          ref={webRef}
          style={[styles.web, { width: stageWidth, height }]}
          source={{ html: BHOJU_3D_HTML, baseUrl: 'about:blank' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled={false}
          androidLayerType="hardware"
          scrollEnabled={false}
          overScrollMode="never"
          bounces={false}
          setSupportMultipleWindows={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          onMessage={onMessage}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
          onRenderProcessGone={() => setFailed(true)}
        />
      )}

      {showFallback ? (
        <Pressable
          style={styles.fallback}
          onPress={() => {
            Vibration.vibrate(12);
            showLine();
            onBoop?.();
          }}
          accessibilityRole="button"
          accessibilityLabel="Tap Bhoju"
        >
          <Animated.View style={floatStyle}>
            <Image source={BHOJU_IMG} style={styles.img} resizeMode="contain" />
          </Animated.View>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'flex-end' },
    web: { backgroundColor: 'transparent' },
    fallback: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
    img: { width: 170, height: 170 },
    speech: {
      position: 'absolute',
      zIndex: 2,
      backgroundColor: theme.colors.surface.base,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 8,
      ...theme.elevation.sm,
    },
    speechText: { ...theme.text.bodySmall, color: theme.colors.text.primary, fontWeight: '600' },
    speechTail: {
      position: 'absolute',
      bottom: -6,
      width: 12,
      height: 12,
      backgroundColor: theme.colors.surface.base,
      transform: [{ rotate: '45deg' }],
    },
  });
