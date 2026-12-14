<div align="center">

# LEONARDO BAILEYS

<p align="center">
  <img src="https://raw.githubusercontent.com/Ditthtzyriness/Ditthtzyriness/refs/heads/main/hands.jpeg" width="220" alt="Leonardo Baileys" />
</p>

</div>

<div align="center">

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/source-GitHub-black.svg)](https://github.com/Ditthtzyriness/leonardo-baileys)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)

A high-performance WebSockets library for interacting with WhatsApp Web, maintained by **Leonardo**.
Built on top of [Baileys](https://github.com/WhiskeySockets/Baileys) by WhiskeySockets with Next-Gen resilience, observability, and extended messaging helpers.

</div>

---

## Installation

Requires **Node.js 20+** (ESM-only package; see [Import](#import)).

Directly from GitHub:
```bash
npm install github:Ditthtzyriness/leonardo-baileys
```

Or add it to your `package.json`:
```json
"dependencies": {
  "leonardo-baileys": "github:Ditthtzyriness/leonardo-baileys"
}
```

Already have a bot built on `@whiskeysockets/baileys` and don't want to rewrite every `require`/`import` across your project? Alias the dependency name so the original package name points to this repository:
```json
"dependencies": {
  "@whiskeysockets/baileys": "github:Ditthtzyriness/leonardo-baileys"
}
```
With this alias, keep using `require('@whiskeysockets/baileys')` or `import makeWASocket from '@whiskeysockets/baileys'` as-is.

Pin to a specific branch or commit:
```bash
npm install github:Ditthtzyriness/leonardo-baileys#main
```

## Import

**ESM** (recommended for all Node.js 20+ versions):
```javascript
import makeWASocket, { Browsers, DisconnectReason } from 'leonardo-baileys';
```

**CommonJS** (supported on Node.js 20.19+ and 22.12+ via `require(esm)`):
```javascript
const {
  default: makeWASocket,
  Browsers,
  DisconnectReason
} = require('leonardo-baileys');
```

---

## Connecting To WhatsApp

### Connect With QR Code
```javascript
import makeWASocket, { Browsers } from 'leonardo-baileys';

const client = makeWASocket({
  browser: Browsers.leonardo("Chrome")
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
    browser: Browsers.leonardo("Chrome"),
    printQRInTerminal: false,
    version,
    aiLabel: false
  });

  const number = '628XXXXXXXXXX';
  const code = await client.requestPairingCode(number.trim());
  console.log('Your pairing code:', code);
}

start();
```

---

## Storing Data

```javascript
import makeWASocket, { makeInMemoryStore } from 'leonardo-baileys';
import pino from 'pino');

const store = makeInMemoryStore({
  logger: pino().child(x level: 'silent', stream: 'store' })
});

const client = makeWASocket({});
store.bind(client.ev);
```

Persistence helpers included in `makeInMemoryStore`: `writeToFile`, `readFromFile`, and `writeToFileInterval`.

---

## Sending Messages

### Send / Relay With `noSelfSync`

``noSelfSync` controls whether private 1-on-1 messages are synced to your **other linked devices**:
- ``noSelfSync: true`` — delivered to the recipient, not synced to your other devices.
- ``noSelfSync: false`` *((default)** — delivered and synced across all your linked devices.

```javascript
await client.relayMessage(m.chat, {
  conversation: 'Hello from Leonardo Baileys'
  }, {
  noSelfSync: true
});

await client.sendMessage(m.chat, {
  text: 'Hello from Leonardo Baileys'
}, {
  noSelfSync: true
});
```

### Send Order, Product, Poll, Interactive & Group Label
```javascript
import fs from 'fs';

await client.sendMessage(m.chat, {
  thumbnail: fs.readFileSync('./assets/thumb.jpg'),
  message: 'Order summary',
  orderTitle: 'Leonardo Store',
  totalAmount1000: 72502,
  totalCurrencyCode: 'IDR'
}, { quoted: m });

await client.sendMessage(m.chat, {
  pollResultMessage: {
    name: 'Community Poll',
    options: [{ optionName: 'Option 1' }, { optionName: 'Option 2' }],
    newsletter: { newsletterName: 'Leonardo Updates', newsletterJid: '120363424944937940@newsletter' }
  }
});

await client.sendMessage(m.chat, {
  image: { url: './assets/banner.jpg' },
  text: 'Body text',
  title: 'Header Title',
  footer: 'Footer text',
  interactiveButtons: [{ name: 'single_select', buttonParamsJson: JSON.stringify({ title: '\0' }) }]
});

await client.sendMessage(m.chat, { groupLabel: { labelText: 'VIP Member' } });
await client.sendMessageMembers(m.chat, { extendedTextMessage: { text: 'Hello members' } }, {});
```

### Quick @sendMessage` helpers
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

## Next-Gen Toolkit (2.1.0)

```javascript
import makeWASocket, { Resilience, Observability, Validation } from 'leonardo-baileys';

const limiter = new Resilience.TokenBucket({ capacity: 20, refillPerSecond: 5 });
if (limiter.take()) {
  // Execute rate-limited operation
}

const metrics = new Observability.Metrics();
metrics.increment('outbound.messages');
console.log(metrics.snapshot());

const phone = Validation.normalizePhoneNumber('+62 812-3456-7890');
```

Available utility namespaces: `Resilience`, `Observability`, `Validation`, `Runtime`, `Plugins`, `Middleware`, `Storage`, and `Diagnostics`.
See [Architecture](docs/ARCHITECTURE.md), [Reliability](docs/RELIABILITY.md), and [Upgrade Notes](docs/UPGRADE-NOTES.md).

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

---

## Leonardo Gacor Features (2.6.0)

- `Browsers.leonardo("Chrome")` custom device fingerprint
- `autoViewStatus: true` & `autoReactStatus: "🔥"`
- `antiCall: true` & `antiCallMessage`
- `sock.sendHidetag(jid, text)`
- `sock.sendCarousel(jid, cards, options)`
- `autoCleanSessionDir: "./session"`
- `antiDelete: true` & `antiDeleteForwardTo` (recover revoked messages)
- `humanizePresence: true` (auto-typing/recording before reply)
- `autoReadChat: true`
- `sock.sendButton(...)` & `sock.sendList(...)` (CTA copy, URL, quick reply & select menu)
- `sock.fakeVerified(...)` & `sock.sendFakeQuoted(...)`
- `sock.resolveJid(jid, groupJid)` (LID <-> JID converter)
- `sock.onGroupMember(...)` (`join`, `leave`, `promote`, `demote`)
- `sock.setBio(text)` & `sock.getAvatar(jid)`
- `sock.unwrapMessage(msg)` & `sock.sendUniversal(jid, payload)` (universal all-version message wrapper/unwrapper: viewOnce V1/V2, ephemeral, edited, buttons, list, carousel, media & text)
