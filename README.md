<p align="center">
  <img src="assets/icon.png" width="96" alt="PING icon">
</p>

<h1 align="center">PING</h1>

<p align="center">
  <b>Private chat for a few people.</b><br>
  No phone number, no name, no email. Connect by code, link or QR.<br>
  Chats live on the phone, everything on the wire is end-to-end encrypted, and the whole thing runs on free tiers.
</p>

<p align="center">
  <img alt="Android" src="https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white">
  <img alt="React Native" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="End-to-end encrypted" src="https://img.shields.io/badge/E2E-X25519%20%2B%20XChaCha20--Poly1305-C6FF3A">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-blue">
</p>

<p align="center">
  <img src="docs/screenshots/home.jpg" width="200" alt="Chat list with stories">
  <img src="docs/screenshots/chat.jpg" width="200" alt="Conversation with replies and reactions">
  <img src="docs/screenshots/chat-media.jpg" width="200" alt="GIF, voice note and live location">
  <img src="docs/screenshots/voice-call.jpg" width="200" alt="Encrypted voice call">
</p>

---

## Contents

- [Why PING](#why-ping)
- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [What the server can and can't see](#what-the-server-can-and-cant-see)
- [Stack](#stack)
- [Project layout](#project-layout)
- [Setup](#setup)
- [Release build](#release-build)
- [Checks](#checks)
- [Limits](#limits)
- [License](#license)

## Why PING

Most messengers want your phone number and keep a copy of who you talk to. PING is built for a small circle of people who want none of that:

- **No account details.** You get a random 8-character code. Share it, someone sends a request, you accept.
- **Your phone is the database.** Messages, contacts and stories are stored in SQLite on the device. The relay only holds sealed messages until the other phone collects them, then deletes them.
- **Free to run.** Supabase, Firebase Cloud Messaging, Metered TURN and GIPHY all on their free tiers.

## Screenshots

<table>
  <tr>
    <th>Welcome</th>
    <th>Chats</th>
    <th>Connect</th>
    <th>Conversation</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/welcome.jpg" width="200" alt="Welcome"></td>
    <td><img src="docs/screenshots/home.jpg" width="200" alt="Chats"></td>
    <td><img src="docs/screenshots/connect.jpg" width="200" alt="Connect by code or QR"></td>
    <td><img src="docs/screenshots/chat.jpg" width="200" alt="Conversation"></td>
  </tr>
  <tr>
    <th>Media and location</th>
    <th>Message actions</th>
    <th>Live location</th>
    <th>GIF search</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/chat-media.jpg" width="200" alt="GIF, voice note and live location"></td>
    <td><img src="docs/screenshots/message-menu.jpg" width="200" alt="Reactions and message actions"></td>
    <td><img src="docs/screenshots/live-location.jpg" width="200" alt="Live location map"></td>
    <td><img src="docs/screenshots/gifs.jpg" width="200" alt="GIF search"></td>
  </tr>
  <tr>
    <th>New group</th>
    <th>Group chat</th>
    <th>Group info</th>
    <th>Story</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/new-group.jpg" width="200" alt="New group"></td>
    <td><img src="docs/screenshots/group.jpg" width="200" alt="Group chat"></td>
    <td><img src="docs/screenshots/group-info.jpg" width="200" alt="Group info"></td>
    <td><img src="docs/screenshots/story.jpg" width="200" alt="Viewing a story"></td>
  </tr>
  <tr>
    <th>New story</th>
    <th>Incoming call</th>
    <th>Voice call</th>
    <th>Call history</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/story-new.jpg" width="200" alt="Writing a story"></td>
    <td><img src="docs/screenshots/incoming-call.jpg" width="200" alt="Incoming video call"></td>
    <td><img src="docs/screenshots/voice-call.jpg" width="200" alt="Voice call"></td>
    <td><img src="docs/screenshots/calls.jpg" width="200" alt="Call history"></td>
  </tr>
  <tr>
    <th>Settings</th>
    <th>Light theme</th>
    <th>Light chat</th>
    <th></th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/settings.jpg" width="200" alt="Settings and themes"></td>
    <td><img src="docs/screenshots/home-light.jpg" width="200" alt="Chats in light theme"></td>
    <td><img src="docs/screenshots/chat-light.jpg" width="200" alt="Conversation in light theme"></td>
    <td></td>
  </tr>
</table>

## Features

**Chat**

- Pair by 8-character code, QR or link; codes can be regenerated
- Text with markdown, replies, reactions, edit, delete for everyone, share
- Typing indicator, online status, read receipts
- Disappearing messages per chat
- Pinned messages, scheduled send, silent send, reminders on any message
- Notes to self
- Search across all chats
- Per-chat colour, wallpaper and screenshot blocking
- Clear chat, delete chat, block
- Groups: name, add or remove members (owner), leave; sender names in colour
- Home filters: All, Unread, Groups

**Media**

- Photos (compressed, blurred preview while loading), documents up to 20 MB, voice notes with waveform and 1× / 1.5× / 2× playback
- View-once photos with screenshots blocked and a 10 second timer
- Link previews; YouTube, Shorts and Instagram reels play inside the app
- Shared media, files and links gallery per contact
- Storage overview and cleanup
- Stickers made from your photos, favourites, and GIF search (GIPHY); gallery GIFs stay animated
- Share current location or live location for 15 min, 1 hour or 8 hours (OpenStreetMap)

**Stories**

- Text or photo stories that last 24 hours
- Ring on the avatar in chat list, chat header and profile
- Seen-by list, reply to a story, delete your story

**Calls**

- Voice and video calls over WebRTC, peer to peer
- Mute, speaker, camera on/off, flip camera, call log in the chat
- Rings with the screen locked or the app closed; pick your own ringtone
- Call history with search, delete one or clear all
- TURN relay for networks that block direct connections

**Look and feel**

- Auto, Dark, Black and Light themes
- Six accent colours and three bubble shapes

**Privacy**

- App lock with biometrics
- Encrypted backup file (password protected) to move to a new phone

## How it works

```mermaid
sequenceDiagram
    participant A as Phone A
    participant R as Supabase relay
    participant P as Expo / FCM
    participant B as Phone B
    A->>A: seal(text, X25519 + HKDF key) with XChaCha20-Poly1305
    A->>R: insert ciphertext into queue
    A->>P: "New message" (no content)
    P->>B: wake up
    B->>R: fetch ciphertext
    B->>B: open with shared key, save to SQLite
    B->>R: delete row
```

- **Identity:** anonymous Supabase sign-in plus an X25519 keypair generated on the phone. The private key stays in secure storage.
- **Messages:** sealed with XChaCha20-Poly1305 using a key derived from both parties' keys (X25519 + HKDF). Supabase only holds encrypted rows in a queue until the other phone picks them up, then deletes them.
- **Media:** each file is encrypted with its own random key, uploaded to a private storage bucket, and the key travels inside the encrypted message. The receiver downloads, decrypts and deletes the remote copy.
- **Calls:** WebRTC with Google STUN and a Metered TURN relay. Signalling goes over an encrypted Supabase Realtime channel.
- **Notifications:** content-free "New message" / "Incoming call" pushes through Expo and Firebase Cloud Messaging. Push tokens are exchanged inside the encrypted channel.
- **Storage:** chats, contacts and stories live in SQLite on the phone.
- **Backup:** PBKDF2-SHA256 + XChaCha20-Poly1305. Contains identity, contacts and messages; photos and files are not included.

## What the server can and can't see

|                                           | Relay (Supabase)                                                          | Push (Expo / FCM)               |
| ----------------------------------------- | ------------------------------------------------------------------------- | ------------------------------- |
| Message text, media, reactions, locations | No, ciphertext only                                                       | No                              |
| Who is messaging whom                     | Anonymous sender and recipient IDs on a queued row, until it is delivered | That a push was sent to a token |
| Online status                             | Last-seen time on your anonymous profile                                  | No                              |
| Names you give contacts                   | No, stored only on your phone                                             | No                              |
| Phone number, email, real name            | Never asked for                                                           | Never asked for                 |
| Message history                           | No, rows are deleted after delivery                                       | No                              |

Other services see only what they need to work: OpenStreetMap sees the map area you open, GIPHY sees what you search for, and Metered sees the IP addresses of a call when it has to relay it.

## Stack

| Area                 | Choice                                                                              |
| -------------------- | ----------------------------------------------------------------------------------- |
| App                  | Expo SDK 58, React Native 0.88, TypeScript, expo-router                             |
| Storage              | expo-sqlite, expo-secure-store                                                      |
| UI                   | Reanimated, Gesture Handler, react-native-keyboard-controller                       |
| Crypto               | @noble/curves (X25519), @noble/ciphers (XChaCha20-Poly1305), @noble/hashes          |
| Realtime and storage | Supabase (auth, realtime, postgres, storage)                                        |
| Calls                | react-native-webrtc, Google STUN, Metered TURN                                      |
| Push                 | Expo push service + Firebase Cloud Messaging                                        |
| Maps and GIFs        | Leaflet with OpenStreetMap tiles, GIPHY API                                         |
| Native               | Kotlin module for the call service, ringer, ringtone picker and background location |

## Project layout

```
src/app/            screens (expo-router): chats, chat, calls, stories, map, settings
src/components/     UI pieces: bubbles, composer, stickers, media, avatar
src/lib/            core chat engine, crypto, relay, media, calls, location, backup
modules/ping-call/  native Android module: call service, ringer, live location
plugins/            Expo config plugins: release signing, call ringing, ringtone
supabase/           schema, policies and storage bucket
docs/               invite link page (GitHub Pages) and screenshots
plan.md             feature plan, status and open items
```

## Setup

1. Create a Supabase project, enable anonymous sign-ins and run `supabase/schema.sql` in the SQL editor.
2. Put your project URL and publishable key in `src/lib/relay.ts`.
3. For notifications while the app is closed: create a Firebase project, add an Android app with your package name, put its `google-services.json` in the project root, run `npx eas init`, and upload a Firebase service account key with `npx eas credentials -p android` (Google Service Account → FCM V1).
4. Optional keys go in `.env.local` (gitignored), read at build time:

```
EXPO_PUBLIC_GIPHY_KEY=...       # GIF search; the GIFs tab is hidden without it
EXPO_PUBLIC_TURN_USER=...       # Metered TURN credential; calls fall back to STUN without it
EXPO_PUBLIC_TURN_PASS=...
```

5. Install and run on a device or emulator:

```bash
npm install
npx expo run:android
```

## Release build

Add a signing key to `~/.gradle/gradle.properties`:

```
PING_STORE_FILE=/path/to/release.keystore
PING_STORE_PASSWORD=...
PING_KEY_ALIAS=...
PING_KEY_PASSWORD=...
```

Then:

```bash
npm run apk
```

The signed APK is written to `PING.apk`.

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

## Limits

- On a closed phone an incoming call shows as a notification; tapping it opens PING and the call rings.
- TURN relay runs on Metered's free tier (500 MB a month); past that, blocked networks fall back to STUN only.
- GIF search uses a GIPHY beta key, limited to 100 searches an hour.
- Restoring a backup moves the account; the old phone should uninstall PING.

## License

[MIT](LICENSE)
