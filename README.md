<div align="center">

# LEONARDO BAILEYS

<p align="center">
  <img src="https://raw.githubusercontent.com/Ditthtzyriness/Ditthtzyriness/refs/heads/main/hands.jpeg" width="220" alt="Leonardo Baileys" />
</p>

[![npm version](https://img.shields.io/npm/v/leonardo-baileys?color=cb3837&logo=npm)](https://www.npmjs.com/package/leonardo-baileys)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/source-GitHub-black.svg)](https://github.com/Ditthtzyriness/leonardo-baileys)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)

A high-performance WebSockets library for interacting with WhatsApp Web, maintained by **Leonardo**.  
Built on top of [Baileys](https://github.com/WhiskeySockets/Baileys) by WhiskeySockets with Next-Gen resilience, anti-connection-closed heartbeat, universal message support, and extended messaging helpers.

</div>

---

## Installation

Requires **Node.js 20+** (ESM-only package; see [Import](#import)).

### 1. From npm Registry (Recommended)
```bash
npm install leonardo-baileys@latest
```

### 2. Alias `@whiskeysockets/baileys` (Drop-in Replacement)
Already have a bot built on `@whiskeysockets/baileys` and do not want to rewrite every `require`/`import` across your project? Point the original package name directly to `leonardo-baileys`:
```json
"dependencies": {
  "@whiskeysockets/baileys": "npm:leonardo-baileys@latest"
}
```

### 3. Directly from GitHub
```bash
npm install github:Ditthtzyriness/leonardo-baileys#main
```

---

## Import

**ESM** (recommended for all Node.js 20+ versions):
```javascript
import makeWASocket, { Browsers, DisconnectReason } from 'leonardo-baileys';
```

**CommonJS** (supported on Node.js 20.19+ and 22.12+ via `require(esm)`):
```javascript
const { default: makeWASocket, Browsers, DisconnectReason } = require('leonardo-baileys');
```

---

## Connecting To WhatsApp

### Connect With QR Code
```javascript
import makeWASocket, { Browsers } from 'leonardo-baileys';

const client = makeWASocket({
  browser: Browsers.leonardo('Chrome')
});

client.ev.on('connection.update', ({ connection, qr }) => {
  if (qr) console.log('Scan this QR string:', qr);
  if (connection === 'open') console.log('Connected to WhatsApp');
});
```

### Connect With Pairing Code
```javascript
import makeWASocket, { fetchLatestWaWebVersion, Browsers } from 'leonardo-baileys';

async function start() {
  const { version } = await fetchLatestWaWebVersion();
  const client = makeWASocket({
    browser: Browsers.leonardo('Chrome'),
    printQRInTerminal: false,
    version,
    aiLabel: false
  });
  const code = await client.requestPairingCode('628XXXXXXXXXX');
  console.log('Your pairing code:', code);
}
start();
```

---

## Storing Data

```javascript
import makeWASocket, { makeInMemoryStore } from 'leonardo-baileys';
import pino from 'pino';

const store = makeInMemoryStore({
  logger: pino().child({ level: 'silent', stream: 'store' })
});

const client = makeWASocket({});
store.bind(client.ev);
```

---

## Leonardo Next-Gen Features (v2.6.0)

### 1. Resilience & Anti-Connection Closed
```javascript
const client = makeWASocket({
  browser: Browsers.leonardo('Chrome'),
  antiConnectionClosed: true,
  useMemoryCache: true,
  dedupMessages: true,
  antiCrashGuard: true,
  autoCleanSessionDir: './session',
  rateLimitMs: 350
});
```

### 2. Automation & Anti-Spam
- **Auto-Status:** `autoViewStatus: true` & `autoReactStatus: '🔥'`
- **Auto-Read Chat:** `autoReadChat: true`
- **Humanizer Presence:** `humanizePresence: true` (auto-typing / auto-recording before replies)
- **Anti-Call:** `antiCall: true` & `antiCallMessage`
- **Anti-Delete:** `antiDelete: true` & `antiDeleteForwardTo` (emits `messages.delete.recovered`)
- **Anti-Tag All:** `antiTagAll: true` & `antiTagAutoDelete: true`

### 3. Universal Messaging & Group Helpers
- **Universal All-Version Unwrapper:** `msg.unwrapped`, `msg.bodyText`, `sock.unwrapMessage(msg)`, and `sock.sendUniversal(jid, payload)` (supports `viewOnce` V1/V2, `ephemeral`, `edited`, media, buttons, list & carousel)
- **Interactive Buttons:** `sock.sendButton(jid, { text, footer, buttons })` (`quick_reply`, `url`, `copy`)
- **Single Select List:** `sock.sendList(jid, { text, buttonText, sections })`
- **Carousel Cards:** `sock.sendCarousel(jid, cards, { body, footer })`
- **Group Shortcuts:** `sock.sendHidetag(jid, text)`, `sock.onGroupMember(handler)`, `sock.getInviteCode(jid)`, `sock.revokeInvite(jid)`
- **Utilities:** `sock.sendSafeMessage(...)`, `sock.downloadMedia(msg)`, `sock.fakeVerified(text)`, `sock.resolveJid(jid, groupJid)`, `sock.setBio(text)`, `sock.getAvatar(jid)`

---

## Sending Messages

### Send / Relay With `noSelfSync`
`noSelfSync` controls whether private 1-on-1 messages are synced to your **other linked devices**:
- `noSelfSync: true` — delivered to the recipient, not synced to your other devices.
- `noSelfSync: false` *(default)* — delivered and synced across all your linked devices.

```javascript
await client.sendMessage(m.chat, { text: 'Hello from Leonardo Baileys' }, { noSelfSync: true });
```

### Quick `sendMessage` Helpers
```javascript
await client.sendText(m.chat, 'Hello!');
await client.sendImage(m.chat, { url: './assets/image.jpg' }, 'Caption');
await client.sendVideo(m.chat, { url: './assets/video.mp4' }, 'Caption');
await client.sendAudio(m.chat, { url: './assets/audio.mp3' });
await client.sendLocation(m.chat, 'Caption', -6.2088, 106.8456);
await client.sendPoll(m.chat, 'Pick one', ['Option A', 'Option B'], true);
await client.sendQuiz(m.chat, 'Quiz question', ['1', '2', '3'], '2');
await client.statusMention(m.chat, { extendedTextMessage: { text: 'Mentioned in status' } });
```

---

## Development

```bash
npm test
npm run lint
```

---

## Credits & Disclaimer

- **Maintainer**: [Leonardo (Ditthtzyriness)](https://github.com/Ditthtzyriness)
- **Upstream Foundation**: Built on [Baileys](https://github.com/WhiskeySockets/Baileys), originally created by [Adhiraj Singh](https://github.com/adiwajshing) and the WhiskeySockets community. See [LICENSE](LICENSE) for full copyright notices.
- **Disclaimer**: This project is **not** affiliated with or endorsed by WhatsApp. Use responsibly.
