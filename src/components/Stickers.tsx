import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { addSticker, removeSticker, toggleFav, useStickers, type Sticker } from '../lib/stickers';
import { useT } from '../lib/theme';
import { choose, haptic, notify, Seg, Sheet, tap } from './ui';

// Pick a sticker to send. "+" makes one from a photo (crop it square first); long-press to favourite or delete.
export function StickerSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (s: Sticker) => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const all = useStickers((s) => s.list);
  const favs = all.filter((s) => s.fav);
  const [tab, setTab] = useState<'fav' | 'all'>(favs.length ? 'fav' : 'all');
  const list = tab === 'fav' ? favs : all;
  const cell = (Math.min(width, 520) - 40 - 3 * 10) / 4;

  const make = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled) return;
    try {
      await addSticker(r.assets[0].uri);
      haptic.ok();
      setTab('all');
    } catch {
      notify('Couldn’t make sticker', 'Try another photo.');
    }
  };
  const hold = (s: Sticker) => {
    haptic.medium();
    choose(
      'Sticker',
      s.fav ? 'It’s in your favourites.' : 'Favourites show first when you open stickers.',
      [s.fav ? 'Remove from favourites' : 'Add to favourites', () => toggleFav(s.id)],
      ['Delete sticker', () => removeSticker(s.id)],
    );
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Stickers">
      <View style={{ gap: 12 }}>
        <Seg
          options={[
            ['fav', `★ Favourites${favs.length ? ` ${favs.length}` : ''}`],
            ['all', `All${all.length ? ` ${all.length}` : ''}`],
          ]}
          value={tab}
          onChange={setTab}
        />
        <ScrollView style={{ maxHeight: cell * 3 + 40 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {tab === 'all' && (
            <Pressable
              onPress={() => (tap(), make())}
              accessibilityLabel="Make a sticker from a photo"
              style={({ pressed }) => ({
                width: cell,
                height: cell,
                borderRadius: 18,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: t.accent,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Ionicons name="add" size={26} color={t.accent} />
              <Text style={{ color: t.accent, fontSize: 11.5, fontWeight: '700' }}>From photo</Text>
            </Pressable>
          )}
          {list.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => (tap(), onPick(s))}
              onLongPress={() => hold(s)}
              accessibilityLabel={s.fav ? 'Favourite sticker' : 'Sticker'}
              style={({ pressed }) => ({ width: cell, height: cell, transform: [{ scale: pressed ? 0.9 : 1 }] })}
            >
              <Image source={{ uri: s.uri }} contentFit="contain" style={{ flex: 1 }} />
              {s.fav && <Ionicons name="star" size={13} color={t.amber} style={{ position: 'absolute', right: 2, top: 2 }} />}
            </Pressable>
          ))}
        </ScrollView>
        {!list.length && (
          <Text style={{ color: t.sub, textAlign: 'center', paddingBottom: 8 }}>
            {tab === 'fav' ? 'Long-press a sticker to add it to favourites.' : 'Make stickers from your photos, or long-press one in a chat to save it.'}
          </Text>
        )}
      </View>
    </Sheet>
  );
}
