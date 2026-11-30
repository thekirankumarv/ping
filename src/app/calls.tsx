import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { confirm, Empty, haptic, Header, IconBtn } from '../components/ui';
import * as core from '../lib/core';
import { useLive } from '../lib/db';
import { duration, when } from '../lib/time';
import { useT } from '../lib/theme';

const OUTCOME: Record<core.CallInfo['outcome'], string> = {
  done: '',
  missed: 'Missed',
  declined: 'Declined',
  'no-answer': 'No answer',
  busy: 'Busy',
};

function CallItem({ m }: { m: core.CallRow }) {
  const t = useT();
  const c = core.callInfo(m);
  const missed = !c.out && c.outcome !== 'done';
  const detail = [c.out ? 'Outgoing' : 'Incoming', OUTCOME[c.outcome], c.dur ? duration(c.dur) : ''].filter(Boolean).join(' · ');
  const callBack = () => router.push({ pathname: '/call/[id]', params: { id: m.chat, ...(c.video ? { video: '1' } : {}) } });
  return (
    <Pressable
      onPress={() => router.push(`/chat/${m.chat}`)}
      onLongPress={() => (
        haptic.medium(),
        confirm('Delete this call?', 'It’s also removed from the chat, on this phone only.', 'Delete', () => core.deleteCalls([m.id]), true)
      )}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: 18,
        paddingVertical: 11,
        backgroundColor: pressed ? t.surface : 'transparent',
      })}
    >
      <Avatar seed={m.pub} label={m.label} size={50} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={1} style={{ color: missed ? t.red : t.text, fontSize: 16.5, fontWeight: '700' }}>
          {m.label}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Ionicons
            name={c.out ? 'arrow-up' : 'arrow-down'}
            size={14}
            color={missed ? t.red : c.outcome === 'done' ? t.green : t.sub}
            style={{ transform: [{ rotate: '45deg' }] }}
          />
          <Ionicons name={c.video ? 'videocam' : 'call'} size={13} color={t.sub} />
          <Text numberOfLines={1} style={{ flex: 1, color: t.sub, fontSize: 13.5 }}>
            {when(m.ts)} · {detail}
          </Text>
        </View>
      </View>
      <IconBtn name={c.video ? 'videocam-outline' : 'call-outline'} color={t.accent} label={c.video ? 'Video call back' : 'Call back'} onPress={callBack} />
    </Pressable>
  );
}

export default function Calls() {
  const t = useT();
  const ins = useSafeAreaInsets();
  const all = useLive(core.calls, '');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = term
    ? all.filter((m) => {
        const c = core.callInfo(m);
        return [m.label, c.video ? 'video' : 'voice', c.out ? 'outgoing' : 'incoming', OUTCOME[c.outcome]].join(' ').toLowerCase().includes(term);
      })
    : all;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: ins.top + 8 }}>
      <View style={{ paddingHorizontal: 18 }}>
        <Header
          title="Calls"
          back
          right={
            all.length ? (
              <IconBtn
                name="trash-outline"
                label="Clear call history"
                onPress={() =>
                  confirm(
                    'Clear all calls?',
                    'Every call is removed from history and from your chats, on this phone only.',
                    'Clear all',
                    () => core.deleteCalls(),
                    true,
                  )
                }
              />
            ) : null
          }
        />
      </View>
      {all.length > 0 && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginHorizontal: 16,
            marginBottom: 8,
            paddingHorizontal: 14,
            borderRadius: 16,
            backgroundColor: t.surface,
          }}
        >
          <Ionicons name="search" size={18} color={t.dim} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search name, missed, video…"
            placeholderTextColor={t.dim}
            selectionColor={t.accent}
            style={{ flex: 1, color: t.text, fontSize: 16, paddingVertical: 10 }}
          />
          {!!q && <IconBtn name="close-circle" size={18} color={t.dim} label="Clear search" onPress={() => setQ('')} />}
        </View>
      )}
      <FlashList
        data={list}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <CallItem m={item} />}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Empty
            icon="call-outline"
            title={q ? 'No matching calls' : 'No calls yet'}
            text={q ? 'Try a name, “missed” or “video”.' : 'Voice and video calls you make or get show here.'}
          />
        }
      />
    </View>
  );
}
