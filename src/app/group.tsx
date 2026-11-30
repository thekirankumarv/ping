import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { Empty, haptic, Header, tap } from '../components/ui';
import * as core from '../lib/core';
import { useLive } from '../lib/db';
import { useT } from '../lib/theme';

// New group, or (with ?add=<group>) more people for an existing one. Only your own contacts can be added.
export default function NewGroup() {
  const t = useT();
  const ins = useSafeAreaInsets();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const already = new Set(add ? core.membersOf(add).map((m) => m.id) : []);
  const people = useLive(() => core.connected().map((id) => core.contact(id)!), '').filter((c) => !already.has(c.id));
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const ready = picked.length > 0 && (!!add || !!name.trim());

  const done = () => {
    haptic.ok();
    if (add) {
      core.setMembers(add, picked);
      router.back();
    } else router.replace(`/chat/${core.createGroup(name.trim(), picked)}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: ins.top + 8 }}>
      <View style={{ paddingHorizontal: 18 }}>
        <Header
          title={add ? 'Add members' : 'New group'}
          back
          right={
            ready ? (
              <Pressable
                onPress={done}
                accessibilityLabel={add ? 'Add' : 'Create group'}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: t.accent,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Ionicons name="checkmark" size={18} color={t.onAccent} />
                <Text style={{ color: t.onAccent, fontWeight: '800' }}>
                  {add ? 'Add' : 'Create'} · {picked.length}
                </Text>
              </Pressable>
            ) : null
          }
        />
      </View>
      {!add && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder="Group name"
            placeholderTextColor={t.dim}
            selectionColor={t.accent}
            style={{ color: t.text, fontSize: 18, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: t.surface }}
          />
        </View>
      )}
      {people.length ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {people.map((c) => {
            const on = picked.includes(c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => (tap(), setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id])))}
                accessibilityState={{ checked: on }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  backgroundColor: pressed ? t.surface : 'transparent',
                })}
              >
                <Avatar seed={c.pub} label={c.label} size={46} />
                <Text style={{ flex: 1, color: t.text, fontSize: 16.5, fontWeight: '700' }}>{c.label}</Text>
                <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? t.accent : t.dim} />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Empty
          icon="people-outline"
          title={add ? 'Everyone’s already in' : 'No contacts yet'}
          text={add ? 'All your contacts are in this group.' : 'Connect with people first, then make a group with them.'}
        />
      )}
    </View>
  );
}
