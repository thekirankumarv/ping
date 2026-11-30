import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ringing } from '../../modules/ping-call';
import { useCall } from '../lib/call';
import * as core from '../lib/core';
import { useT } from '../lib/theme';
import { Avatar } from './Avatar';

// Opened from the call notification, the call itself can take a few seconds to arrive over the network.
// Meanwhile this shows who is calling, from the push, so it doesn't look like the call was lost.
export function RingingBanner() {
  const t = useT();
  const ins = useSafeAreaInsets();
  const phase = useCall((c) => c.phase);
  const [who, setWho] = useState(ringing);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setWho(ringing()));
    return () => sub.remove();
  }, []);
  // Hides within a second when the caller gives up or the ring times out.
  useEffect(() => {
    if (!who) return;
    const iv = setInterval(() => setWho(ringing()), 1000);
    return () => clearInterval(iv);
  }, [who]);

  const c = who && core.contact(who.chat);
  if (!c || (phase !== 'idle' && phase !== 'ended')) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(180)}
      style={{
        position: 'absolute',
        top: ins.top + 8,
        left: 12,
        right: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 20,
        backgroundColor: t.surface2,
        borderWidth: 1,
        borderColor: t.line,
        elevation: 8,
      }}
    >
      <Avatar seed={c.pub} label={c.label} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }} numberOfLines={1}>
          {c.label}
        </Text>
        <Text style={{ color: t.sub, fontSize: 13.5 }}>{who.video ? 'Incoming video call' : 'Incoming voice call'} · connecting…</Text>
      </View>
      <ActivityIndicator color={t.accent} />
    </Animated.View>
  );
}
