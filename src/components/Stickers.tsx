import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { canSearchGifs, downloadGif, searchGifs, type Gif } from '../lib/gifs';
import { addSticker, removeSticker, toggleFav, useStickers, type Sticker } from '../lib/stickers';
import { useT } from '../lib/theme';
import { choose, haptic, notify, Seg, Sheet, tap, toast } from './ui';

export function StickerSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (uri: string) => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const all = useStickers((s) => s.list);
  const favs = all.filter((s) => s.fav);
  const [tab, setTab] = useState<'fav' | 'all' | 'gif'>(favs.length ? 'fav' : 'all');
  const list = tab === 'fav' ? favs : all;
  const inner = Math.min(width, 520) - 42;
  const cell = Math.floor((inner - 3 * 10) / 4);
  const [q, setQ] = useState('');
  const [gifs, setGifs] = useState<Gif[] | null>(null);
  const [getting, setGetting] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'gif' || !visible) return;
    let live = true;
    const t = setTimeout(
      () =>
        searchGifs(q)
          .then((g) => live && setGifs(g))
          .catch(() => live && setGifs([])),
      q ? 400 : 0,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, tab, visible]);

  const fetchGif = async (g: Gif, then: (uri: string) => unknown) => {
    if (getting) return;
    setGetting(g.id);
    try {
      await then(await downloadGif(g));
    } catch {
      notify('Couldn’t get that GIF', 'Check your connection and try again.');
    } finally {
      setGetting(null);
    }
  };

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
            ...(canSearchGifs ? [['gif', 'GIFs'] as ['gif', string]] : []),
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'gif' ? (
          <>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search GIFs"
              placeholderTextColor={t.dim}
              selectionColor={t.accent}
              returnKeyType="search"
              style={{ color: t.text, fontSize: 15.5, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: t.surface }}
            />
            <ScrollView
              style={{ maxHeight: cell * 3 + 40 }}
              contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
              keyboardShouldPersistTaps="handled"
            >
              {gifs === null && <ActivityIndicator color={t.accent} style={{ flex: 1, padding: 24 }} />}
              {gifs?.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => (tap(), fetchGif(g, onPick))}
                  onLongPress={() => (haptic.medium(), fetchGif(g, (uri) => addSticker(uri, true).then(() => toast('Added to favourites', 'star'))))}
                  accessibilityLabel="GIF"
                  style={{
                    width: Math.floor((inner - 6) / 2),
                    height: 110,
                    borderRadius: 10,
                    overflow: 'hidden',
                    backgroundColor: t.surface2,
                  }}
                >
                  <Image source={{ uri: g.thumb }} contentFit="cover" autoplay style={{ flex: 1, opacity: getting === g.id ? 0.4 : 1 }} />
                  {getting === g.id && <ActivityIndicator color="#fff" style={{ position: 'absolute', inset: 0 }} />}
                </Pressable>
              ))}
              {gifs?.length === 0 && <Text style={{ color: t.sub, textAlign: 'center', flex: 1, padding: 16 }}>No GIFs found.</Text>}
            </ScrollView>
            <Text style={{ color: t.dim, fontSize: 11, textAlign: 'right' }}>Powered by GIPHY · long-press to favourite</Text>
          </>
        ) : (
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
                onPress={() => (tap(), onPick(s.uri))}
                onLongPress={() => hold(s)}
                accessibilityLabel={s.fav ? 'Favourite sticker' : 'Sticker'}
                style={({ pressed }) => ({ width: cell, height: cell, transform: [{ scale: pressed ? 0.9 : 1 }] })}
              >
                <Image source={{ uri: s.uri }} contentFit="contain" style={{ flex: 1 }} />
                {s.fav && <Ionicons name="star" size={13} color={t.amber} style={{ position: 'absolute', right: 2, top: 2 }} />}
              </Pressable>
            ))}
          </ScrollView>
        )}
        {tab !== 'gif' && !list.length && (
          <Text style={{ color: t.sub, textAlign: 'center', paddingBottom: 8 }}>
            {tab === 'fav' ? 'Long-press a sticker to add it to favourites.' : 'Make stickers from your photos, or long-press one in a chat to save it.'}
          </Text>
        )}
      </View>
    </Sheet>
  );
}
