import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library/legacy';
import * as ScreenCapture from 'expo-screen-capture';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic, IconBtn, notify, toast } from '../../components/ui';
import * as core from '../../lib/core';
import { clock, dayLabel } from '../../lib/time';

const ease = Easing.out(Easing.cubic);

// Oldest first. A view-once photo stays on its own.
function chatPhotos(id: string) {
  const m = core.message(id);
  if (!m || m.once) return [id];
  const ids = core
    .media(m.chat)
    .filter((p) => p.kind === 'image' && core.metaOf(p).local)
    .map((p) => p.id)
    .reverse();
  return ids.includes(id) ? ids : [id];
}

export default function Viewer() {
  const params = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Opens on the tapped photo; swiping sideways moves through the chat's other photos.
  const [ids] = useState(() => chatPhotos(params.id));
  const [at, setAt] = useState(() => Math.max(0, ids.indexOf(params.id)));
  const id = ids[at];
  const m = useMemo(() => core.message(id), [id]);
  const x = m ? core.metaOf(m) : {};
  const once = !!m?.once && !m.mine;
  const [left, setLeft] = useState(10);

  // Size of the photo on screen at 1×, so panning stops at its edges.
  const r = x.w && x.h ? x.h / x.w : height / width;
  const fitW = Math.min(width, height / r);
  const fitH = fitW * r;

  const scale = useSharedValue(1);
  const base = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const fx = useSharedValue(0);
  const fy = useSharedValue(0);
  const dim = useSharedValue(1);

  // View once: no screenshots while open, gone for good on close, closes itself after 10 s.
  useEffect(() => {
    if (!once) return;
    ScreenCapture.preventScreenCaptureAsync('once').catch(() => {});
    const iv = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => {
      clearInterval(iv);
      ScreenCapture.allowScreenCaptureAsync('once').catch(() => {});
      core.openOnce(id);
    };
  }, [once, id]);
  useEffect(() => {
    if (once && left <= 0) router.back();
  }, [once, left]);

  const close = () => router.back();
  // Write-only: Android 13+ asks nothing; older phones ask once for storage.
  const save = async () => {
    try {
      if (!(await requestPermissionsAsync(true)).granted) return notify('Can’t save', 'Allow storage access for PING in Android settings.');
      await saveToLibraryAsync(x.local!);
      haptic.ok();
      toast('Saved to gallery', 'download');
    } catch {
      notify('Couldn’t save', 'Try again, or use Share to save it.');
    }
  };
  const step = (d: number) => setAt((i) => Math.max(0, Math.min(ids.length - 1, i + d)));
  const clamp = (v: number, size: number, screen: number, s: number) => {
    'worklet';
    const max = Math.max(0, (size * s - screen) / 2);
    return Math.max(-max, Math.min(max, v));
  };
  // Zoom to `s` keeping the screen point (px, py) under the fingers.
  const zoomAt = (s: number, px: number, py: number, ox: number, oy: number, from: number) => {
    'worklet';
    const k = s / from;
    return [clamp(px - (px - ox) * k, fitW, width, s), clamp(py - (py - oy) * k, fitH, height, s)];
  };

  const pinch = usePinchGesture({
    onActivate: (e) => {
      'worklet';
      base.value = scale.value;
      sx.value = tx.value;
      sy.value = ty.value;
      fx.value = e.focalX - width / 2;
      fy.value = e.focalY - height / 2;
    },
    onUpdate: (e) => {
      'worklet';
      const s = Math.max(1, Math.min(5, base.value * e.scale));
      const [nx, ny] = zoomAt(s, fx.value, fy.value, sx.value, sy.value, base.value);
      scale.value = s;
      // Fingers moving together while pinching drag the photo too.
      tx.value = clamp(nx + e.focalX - width / 2 - fx.value, fitW, width, s);
      ty.value = clamp(ny + e.focalY - height / 2 - fy.value, fitH, height, s);
    },
    onDeactivate: () => {
      'worklet';
      if (scale.value > 1.02) return;
      scale.value = withTiming(1, { duration: 200, easing: ease });
      tx.value = withTiming(0);
      ty.value = withTiming(0);
    },
  });
  const pan = usePanGesture({
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      sx.value = tx.value;
      sy.value = ty.value;
    },
    onUpdate: (e) => {
      'worklet';
      if (scale.value > 1) {
        tx.value = clamp(sx.value + e.translationX, fitW, width, scale.value);
        ty.value = clamp(sy.value + e.translationY, fitH, height, scale.value);
      } else if (ids.length > 1 && Math.abs(e.translationX) > Math.abs(e.translationY)) {
        tx.value = e.translationX;
      } else {
        ty.value = e.translationY;
        dim.value = Math.max(0.2, 1 - Math.abs(e.translationY) / 500);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (scale.value > 1) return;
      if (Math.abs(e.translationY) > 140 || Math.abs(e.velocityY) > 1200) return runOnJS(close)();
      if (Math.abs(tx.value) > 80) runOnJS(step)(tx.value < 0 ? 1 : -1);
      tx.value = withTiming(0, { duration: 220, easing: ease });
      ty.value = withTiming(0, { duration: 220, easing: ease });
      dim.value = withTiming(1);
    },
  });
  const double = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      'worklet';
      const next = scale.value > 1 ? 1 : 2.5;
      const [nx, ny] = next === 1 ? [0, 0] : zoomAt(next, e.x - width / 2, e.y - height / 2, 0, 0, 1);
      scale.value = withTiming(next, { duration: 240, easing: ease });
      base.value = next;
      tx.value = withTiming(nx, { duration: 240, easing: ease });
      ty.value = withTiming(ny, { duration: 240, easing: ease });
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, double);
  const img = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }] }));
  const bg = useAnimatedStyle(() => ({ opacity: dim.value }));

  if (!m || !x.local) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: '#000' }, bg]} />
      <GestureDetector gesture={gesture}>
        <Animated.View style={[{ flex: 1 }, img]}>
          <Image source={{ uri: x.local }} contentFit="contain" style={{ width, height }} />
        </Animated.View>
      </GestureDetector>
      <Animated.View
        entering={FadeIn.duration(250)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          paddingTop: ins.top + 4,
          paddingHorizontal: 6,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,0.35)',
        }}
      >
        <IconBtn name="close" color="#fff" label="Close" onPress={close} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{m.mine ? 'You' : (core.contact(m.chat)?.label ?? '')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12.5 }}>
            {dayLabel(m.ts)}, {clock(m.ts)}
            {ids.length > 1 ? ` · ${at + 1} of ${ids.length}` : ''}
          </Text>
        </View>
        {once ? (
          <Text style={{ color: '#fff', fontWeight: '800', paddingHorizontal: 14 }}>{left}s</Text>
        ) : (
          <>
            <IconBtn name="download-outline" color="#fff" label="Save to gallery" onPress={save} />
            <IconBtn name="share-outline" color="#fff" label="Share" onPress={() => Sharing.shareAsync(x.local!, { mimeType: 'image/jpeg' })} />
          </>
        )}
      </Animated.View>
      {!!m.body && !once && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, paddingBottom: ins.bottom + 18, backgroundColor: 'rgba(0,0,0,0.45)' }}>
          <Text style={{ color: '#fff', fontSize: 15.5, lineHeight: 21 }}>{m.body}</Text>
        </View>
      )}
    </View>
  );
}
