import React, { forwardRef, memo, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Video, { ViewType, type OnProgressData, type VideoRef } from 'react-native-video';

export interface ReelVideoHandle {
  seek: (seconds: number) => void;
}

interface ReelVideoProps {
  uri: string;
  /** Plays only when true. Mounted-but-paused players keep buffering (the "hot" window). */
  playing: boolean;
  muted: boolean;
  onProgress?: (currentSec: number) => void;
  onFirstFrame?: () => void;
}

// Fast start, bounded memory: begin as soon as ~0.5 s is buffered, keep at most ~8 s ahead,
// no back buffer, and let ExoPlayer cache to disk so a revisit never hits the network.
const BUFFER_CONFIG = {
  minBufferMs: 2500,
  maxBufferMs: 8000,
  bufferForPlaybackMs: 500,
  bufferForPlaybackAfterRebufferMs: 1500,
  backBufferDurationMs: 0,
  cacheSizeMB: 200,
};

/**
 * One native player. The poster image underneath stays visible until the first
 * decoded frame (`onReadyForDisplay`), so the user never sees a spinner or a
 * black rectangle: poster -> video, same pixels.
 */
const ReelVideo = forwardRef<ReelVideoHandle, ReelVideoProps>(({ uri, playing, muted, onProgress, onFirstFrame }, ref) => {
  const player = useRef<VideoRef>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useImperativeHandle(ref, () => ({ seek: (s: number) => player.current?.seek(s) }), []);

  const handleReady = useCallback(() => {
    setReady(true);
    onFirstFrame?.();
  }, [onFirstFrame]);
  const handleProgress = useCallback((e: OnProgressData) => onProgress?.(e.currentTime), [onProgress]);
  const handleError = useCallback(() => setFailed(true), []);

  if (failed) return null; // poster stays; no error UI over a reel

  return (
    <Video
      ref={player}
      source={{ uri, bufferConfig: BUFFER_CONFIG }}
      style={[StyleSheet.absoluteFill, ready ? styles.shown : styles.hidden]}
      resizeMode="cover"
      paused={!playing}
      muted={muted}
      repeat
      playInBackground={false}
      playWhenInactive={false}
      disableFocus={muted}
      controls={false}
      viewType={ViewType.TEXTURE}
      progressUpdateInterval={250}
      onReadyForDisplay={handleReady}
      onProgress={playing ? handleProgress : undefined}
      onError={handleError}
      shutterColor="transparent"
      hideShutterView
    />
  );
});
ReelVideo.displayName = 'ReelVideo';

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  shown: { opacity: 1 },
});

export default memo(ReelVideo);
