import { useCallback, useEffect, useRef, useState } from 'react';
import { DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

const LOCALE = 'en-IN';
const UNAVAILABLE = "Voice input isn't available";
const NO_PERMISSION = 'Allow microphone access to talk to Bhoju';

interface BhojuSpeechNative {
  isAvailable(): Promise<boolean>;
  start(locale: string): void;
  stop(): void;
  cancel(): void;
}
// Native bridge lives in android/.../BhojuSpeechModule.kt. Absent on iOS, where the mic stays unavailable.
const Speech: BhojuSpeechNative | undefined = NativeModules.BhojuSpeech;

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

  useEffect(() => {
    const subs = [
      DeviceEventEmitter.addListener('bhojuSpeechStart', () => setListening(true)),
      DeviceEventEmitter.addListener('bhojuSpeechPartial', (e: { text?: string }) => {
        if (e.text && activeRef.current) cbRef.current(e.text);
      }),
      DeviceEventEmitter.addListener('bhojuSpeechResult', (e: { text?: string }) => {
        if (e.text) cbRef.current(e.text);
      }),
      DeviceEventEmitter.addListener('bhojuSpeechEnd', () => {
        activeRef.current = false;
        setListening(false);
      }),
      DeviceEventEmitter.addListener('bhojuSpeechError', (e: { code?: number }) => {
        activeRef.current = false;
        setListening(false);
        // SpeechRecognizer codes: 9 = no permission; 6/7 = silence / no match, 5 = client (our own cancel).
        if (e.code === 9) setMessage(NO_PERMISSION);
        else if (![5, 6, 7, 8].includes(e.code ?? 0)) setMessage(UNAVAILABLE);
      }),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      activeRef.current = false;
      Speech?.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    activeRef.current = false;
    setListening(false);
    Speech?.stop();
  }, []);

  const start = useCallback(async () => {
    setMessage(null);
    try {
      if (!Speech || !(await Speech.isAvailable())) {
        setMessage(UNAVAILABLE);
        return;
      }
      if (Platform.OS === 'android') {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
        if (res !== PermissionsAndroid.RESULTS.GRANTED) {
          setMessage(NO_PERMISSION);
          return;
        }
      }
      activeRef.current = true;
      setListening(true);
      Speech.start(LOCALE);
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
