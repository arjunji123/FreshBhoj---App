import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import Voice, {
  type SpeechErrorEvent,
  type SpeechResultsEvent,
} from '@react-native-voice/voice';

const LOCALE = 'en-IN';
const UNAVAILABLE = "Voice input isn't available";
const NO_PERMISSION = 'Allow microphone access to talk to Bhoju';

interface Options {
  /** Receives the live transcript (partial and final). */
  onTranscript: (text: string) => void;
}

/** Speech-to-text for the Bhoju composer. Never throws; surfaces a short `message` instead. */
export function useVoiceInput({ onTranscript }: Options) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const cbRef = useRef(onTranscript);
  cbRef.current = onTranscript;
  const activeRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const safe = (fn: () => void) => {
      if (mountedRef.current) fn();
    };
    Voice.onSpeechStart = () => safe(() => setListening(true));
    Voice.onSpeechEnd = () =>
      safe(() => {
        activeRef.current = false;
        setListening(false);
      });
    const onText = (e: SpeechResultsEvent) => {
      const t = e.value?.[0];
      if (t && activeRef.current) safe(() => cbRef.current(t));
    };
    Voice.onSpeechPartialResults = onText;
    Voice.onSpeechResults = (e) => {
      const t = e.value?.[0];
      if (t) safe(() => cbRef.current(t));
    };
    Voice.onSpeechError = (e: SpeechErrorEvent) =>
      safe(() => {
        activeRef.current = false;
        setListening(false);
        const code = String(e.error?.code ?? '');
        // 5/7/8: client/no-match/busy; 6: no speech. Stay quiet for those.
        if (code === '9') setMessage(NO_PERMISSION);
        else if (!['5', '6', '7', '8', '11'].includes(code) && Platform.OS === 'android') {
          setMessage(UNAVAILABLE);
        }
      });
    return () => {
      mountedRef.current = false;
      activeRef.current = false;
      Voice.destroy()
        .catch(() => undefined)
        .finally(() => Voice.removeAllListeners());
    };
  }, []);

  const stop = useCallback(async () => {
    activeRef.current = false;
    setListening(false);
    try {
      await Voice.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const start = useCallback(async () => {
    setMessage(null);
    try {
      if (Platform.OS === 'android') {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
        if (res !== PermissionsAndroid.RESULTS.GRANTED) {
          setMessage(NO_PERMISSION);
          return;
        }
      }
      const available = await Voice.isAvailable();
      if (!available) {
        setMessage(UNAVAILABLE);
        return;
      }
      activeRef.current = true;
      setListening(true);
      await Voice.start(LOCALE);
    } catch {
      activeRef.current = false;
      setListening(false);
      setMessage(UNAVAILABLE);
    }
  }, []);

  const toggle = useCallback(() => (listening ? stop() : start()), [listening, start, stop]);
  const clearMessage = useCallback(() => setMessage(null), []);

  return { listening, message, start, stop, toggle, clearMessage };
}
