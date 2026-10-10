# K1 Portal

A web client for remotely managing [K1](https://www.k1.sv) Bitcoin vending machines over [Nostr](https://nostr.com).

The owner of a machine should stay in control of it. K1 Portal has no server, no accounts and no
K1-held master key: it is a static web app that runs entirely in your browser, holds your
administrator key in your browser, and talks to your kiosks through Nostr relays you choose.
Read more in [About K1 Portal](docs/About%20K1%20Portal.md).

## What you can do with it

- **Enroll as an administrator.** Open the invitation link a kiosk generates (QR code or URL),
  enter your name and send the request. Someone on-site still has to approve it on the kiosk's own
  touch screen. Nobody, including K1, can add an administrator remotely.
- **Manage a fleet.** A dashboard of every kiosk you administer, with live status.
- **Operate each kiosk.** Transactions, overview, configuration, media, Wi-Fi, K1 module,
  liquidity, data sources, software updates, diagnostics, and wallet reset.
- **Keep your keys yours.** Generate a key, import one, sign with a NIP-07 browser extension, or
  restore a backup. Local keys are encrypted with a passphrase and never leave the browser.
- **English and Spanish.**

## How it works

- Commands and responses are NIP-44 encrypted, signed Nostr events relayed between the portal and
  the kiosk. Relays carry messages; they don't decide who is authorized. The kiosk does.
- Everything runs client-side. Your private key is never sent anywhere, and there is no backend to
  host. A static file server is enough.
- A kiosk that is offline, has Nostr disabled, or sits behind relays you can't reach simply
  doesn't answer. The portal treats waiting as normal rather than as a failure.
- Commands that a kiosk defers (for example while a customer is mid-transaction) are queued and
  shown as such.

The wire protocol is documented in
[`docs/kiosk-protocol/`](docs/kiosk-protocol/): the
[contract](docs/kiosk-protocol/nostr-configuration-contract.md), its
[JSON Schema](docs/kiosk-protocol/nostr-configuration-contract.schema.json), and the
[design rationale](docs/kiosk-protocol/Nostr-based%20Configuration.txt).

## Getting started

You need a current Node.js (22 or newer) and npm.

```sh
npm install
npm run dev        # dev server with hot reload
npm run build      # type-check, then build to dist/
npm run preview    # serve the production build
npx vitest run     # tests
npx oxlint         # lint
```

To try the enrollment screen, open
`/enroll?npub=<kiosk npub>&relay=<url-encoded relay URL>`, which is the link a kiosk produces from
its configuration screen.

On Windows with Node installed in WSL, `serve-local.ps1` builds the app and serves it at
`http://localhost:4321/`.

## Self-hosting

`npm run build` produces a plain static site in `dist/`. Serve it from any static host, such as
nginx, Caddy, S3 or GitHub Pages.

- It uses the browser History API, so the host must fall back to `index.html` for unknown paths
  (for example `try_files $uri /index.html;` in nginx), or `/enroll?...` links won't load.
- Fonts and every asset are bundled; the app makes no requests to third-party CDNs.
- It is built for the site root. To serve from a sub-path, build with Vite's `--base` option.

## Project layout

```
src/
  app/          React contexts: identity, command queue
  components/   shared UI: top bar, identity setup, avatar, QR code, UI kit
  lib/
    protocol/   DTOs, method table, envelope encode/decode, event kinds
    identity/   signers (NIP-07 and locally encrypted key), key storage, identity avatar
    commands/   request / response / deferred / timeout state machine
    kiosks/     IndexedDB kiosk registry and capability gating
    nostr/      relay pool, publish and subscribe
    i18n/       English and Spanish dictionaries
  routes/       pages: dashboard, enrollment, kiosk detail tabs, settings
docs/           protocol docs, information architecture, design brief
```

[`STATUS.md`](STATUS.md) records the current state, decisions made and lessons learned.
[`docs/portal-information-architecture.md`](docs/portal-information-architecture.md) lists every
screen.

## Tech stack

React 19, TypeScript, Vite, React Router, [`nostr-tools`](https://github.com/nbd-wtf/nostr-tools),
`idb` (IndexedDB), Montserrat (self-hosted), Vitest, Oxlint.

## Security

Keys are generated and used in the browser. A local key is stored in IndexedDB, encrypted with a
key derived from your passphrase. There is no recovery: forget the passphrase or clear the browser's
data and that identity is gone, and kiosks would have to trust a new key. Export a backup from the
Settings page.

Please report security issues privately rather than in a public issue.

## License

Licensed under the [Apache License 2.0](LICENSE).

The bundled Montserrat font is licensed under the SIL Open Font License 1.1 ([`public/fonts/OFL.txt`](public/fonts/OFL.txt)).

K1 and the K1 logo and kiosk photo are trademarks and assets of K1 Technology and are not
covered by the software license.
