import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Btn, IconBtn } from '../../components/ui';
import * as core from '../../lib/core';
import { useLive } from '../../lib/db';
import { stopSharing } from '../../lib/location';
import { clock, when } from '../../lib/time';
import { useT } from '../../lib/theme';

// Full map for a shared location: OpenStreetMap through Leaflet, following live updates as they arrive.
export default function MapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const ins = useSafeAreaInsets();
  const chat = core.message(id)?.chat;
  const m = useLive(() => core.message(id), id, chat);
  const loc = m && core.metaOf(m).loc;
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(iv);
  }, []);

  const start = loc ?? { lat: 0, lng: 0, acc: 0 };
  // Built once; later fixes move the pin through move() instead of reloading the page.
  const html = useMemo(
    () => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0;background:${t.bg}}</style></head><body><div id="m"></div><script>
var map=L.map('m',{zoomControl:false}).setView([${start.lat},${start.lng}],16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
var ring=L.circle([${start.lat},${start.lng}],{radius:${start.acc ?? 0},color:'${t.accent}',weight:1,fillOpacity:0.12}).addTo(map);
var pin=L.circleMarker([${start.lat},${start.lng}],{radius:9,color:'#fff',weight:3,fillColor:'${t.accent}',fillOpacity:1}).addTo(map);
function move(a,b,r){pin.setLatLng([a,b]);ring.setLatLng([a,b]);ring.setRadius(r||0);map.panTo([a,b]);}
</script></body></html>`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id],
  );
  useEffect(() => {
    if (loc) web.current?.injectJavaScript(`move(${loc.lat},${loc.lng},${loc.acc ?? 0});true;`);
  }, [loc]);

  if (!m || !loc) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  const live = !!loc.until;
  const on = live && loc.until! > now;
  const who = m.mine ? 'You' : m.author ? core.memberName(m.author) : (core.contact(m.chat)?.label ?? '');
  const status = !live
    ? `Shared ${when(m.ts)}`
    : on
      ? `Live until ${clock(loc.until!)} · updated ${clock(loc.at)}`
      : `Live location ended · last seen ${clock(loc.at)}`;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <WebView ref={web} source={{ html }} originWhitelist={['*']} style={{ flex: 1, backgroundColor: t.bg }} />
      <View
        style={{
          position: 'absolute',
          top: ins.top + 8,
          left: 12,
          right: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          padding: 6,
          borderRadius: 18,
          backgroundColor: t.surface2,
        }}
      >
        <IconBtn name="chevron-back" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{who}</Text>
          <Text style={{ color: on ? t.green : t.sub, fontSize: 12.5 }}>{status}</Text>
        </View>
      </View>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 16, gap: 10 }}>
        {m.mine && on && <Btn label="Stop sharing" kind="danger" icon="stop-circle-outline" onPress={() => stopSharing(m.id)} />}
        <Btn label="Open in Maps" kind="ghost" icon="navigate-outline" onPress={() => Linking.openURL(`geo:${loc.lat},${loc.lng}?q=${loc.lat},${loc.lng}`)} />
      </View>
    </View>
  );
}
