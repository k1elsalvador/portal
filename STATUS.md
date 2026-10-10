# K1 Portal — Status & Implementation Handoff

Read this before touching code. It's written for whoever (human or a fresh Claude Code session)
picks up next. The visual-design pass has been applied on top of the working protocol plumbing —
what remains is mostly kiosk-team coordination and a real-hardware end-to-end pass (see
"Recommended next step"). `README.md` has the background (why this project exists, hard constraints, doc pointers) —
this document is the "what actually happened, and what's next" layer on top of it.

## Where things stand

The protocol plumbing is built, tested, and has survived two real production incidents (see
"Hard-won lessons" below) — it's no longer an experiment, it's working infrastructure. **The
design pass has now been applied end-to-end**: the design output (built from the [design brief](docs/ui-design-brief.md)) has been implemented
across every screen — brand palette (`#272B58`/`#5576FF`/`#EBA656`/`#F8CF55`), self-hosted
Montserrat, dark-navy top bar + kiosk-detail sidebar, card/pill/badge vocabulary, and real
per-feature screens replacing the old raw-JSON command runner. The design's mock assets
(`k1-logo.png`, the default kiosk photo) are in `public/`;

## Tech stack & running things

React 19 + TypeScript + Vite, `react-router-dom`, `nostr-tools`, `idb` (IndexedDB), `qrcode`,
`@fontsource/montserrat` (brand typeface, bundled so the static build stays self-contained — no
font CDN at runtime). The Transactions charts are hand-rolled (stacked divs + one SVG path) to match the design exactly, so there is no charting library.
Vitest for tests. No backend, static build only — see the hard constraints in `README.md`, still all in force.

**Environment note:** the author develops from Windows with Node installed inside WSL (via `nvm`),
so `serve-local.ps1` shells out to WSL. On a normal machine with Node 22+ you just run `npm install`,
`npm run build`, `npx vitest run`, `npx tsc -b` and `npx oxlint` directly, plus `npx vite` for the
dev server.

Current state: all tests passing, `tsc -b` clean, `oxlint` clean (one pre-existing benign
fast-refresh warning on `IdentityContext.tsx`'s `useIdentity` export; `docs/**` is excluded from
lint via `.oxlintrc.json`).

## Code layout

```
src/
  lib/
    protocol/   # DTOs, method table, envelope encode/decode, event kind constants
    identity/   # Signer interface: NIP-07 adapter + local encrypted-key adapter (WebCrypto)
    commands/   # sendCommand() — the request/response/deferred/timeout state machine
    kiosks/     # IndexedDB-backed kiosk registry, capability (supportedMethods) gating
    nostr/      # SimplePool wrapper, publish/subscribe, relay connection diagnostics
    storage/    # shared IndexedDB schema (idb)
    format.ts   # small display formatters (shortNpub, bytes/duration/ago/sats)
  app/
    IdentityContext.tsx       # operator identity state (unchanged)
    commandQueue.ts           # context + useCommandQueue() for portal-wide deferred tracking
    CommandQueueContext.tsx   # provider + ToastStack ("N queued" chip, queued/applied toasts)
  routes/       # one file per page (see below)
    kiosk/      # the kiosk-detail feature tabs (one file each) + shared.tsx + useKioskLoad.ts
  components/   # TopBar, IdentitySetupForm, QrCode, kit.tsx (Pill/Dot/KioskPhoto)
```

Design-system notes: all visual tokens live as CSS variables + classes in `src/index.css`
(translated from the design deliverable, one class vocabulary instead of nine re-derivations).
`routes/kiosk/shared.tsx` holds the three protocol-mandated states every tab renders the same
way: `LoadingNotice` ("waiting is normal"), `NoResponseNotice` (the deliberately ambiguous
non-response copy), `NotSupportedNotice` (capability gating), plus `TabLoad` to wrap them;
`useKioskLoad.ts` is the load-on-mount/reload hook every read-only tab uses.

Every non-obvious protocol decision has a comment at its point of use explaining *why*, not just
what — read those in place rather than assuming this document repeats them all. The summaries below
are pointers, not the full explanation.

## Current routes (functional AND designed)

- `/onboarding` — identity setup, restyled to the design's create/unlock screens: option cards
  (create new key / connect NIP-07 extension / import nsec) with the passphrase form and
  no-recovery warning; returning visitors get the centered "Welcome back" unlock card.
- `/` — the **Fleet overview**: card grid, auto-queries every kiosk's `nostr.status` in parallel
  on load, each card resolving independently through Checking… (pulsing, dashed border) →
  Responding (software/remote-mgmt/admins/features stats) or No response (ambiguous copy + "Ask
  again" / "Open anyway"). Per-kiosk photo shown (always the stock K1 photo for now — see "Open
  items"). Empty state points at the invite link as the primary way in, manual add as secondary.
- `/add-kiosk` — manual pubkey/npub + relay entry, with a live `nostr.status` check before saving.
  Restyled; timeout copy stays deliberately ambiguous.
- `/kiosk/:pubkey` — **fully built out.** Navy sidebar (desktop) / hamburger tab strip (mobile),
  tab in the `?tab=` search param, each tab gated via `supportsMethod()` (disabled nav item +
  in-tab NotSupportedNotice). Tabs, one file each under `src/routes/kiosk/`:
  - **Overview** — photo, identity & status, read-only relay list, read-only trusted-admin list
    (with "(you)" marker and last-seen), supported-features chips, portal-URL-mismatch banner,
    pending-admin-request card.
  - **Configuration** — full `config.get`/`config.save` batch form (device fields, disabled
    server-preserved fields, brightness-in-batch per the design's resolution of that open
    question, language chips with min-one enforcement, coin/bill pulse tables with add/remove
    caps) + the separate apply-immediately **Volume** card (`volume.get/set/test`).
  - **Media** — add-by-URL form (explicitly not an upload), library list with enable/disable/
    delete, per-row queued/no-response/error states.
  - **WiFi** — read-only SSID/IP/status; the local page's "tap helper" is deliberately absent.
  - **K1 Module** — serial status tiles, four hardware toggles via `k1.command`, serial log with
    refresh/clear.
  - **Liquidity** — Lightning/on-chain balance cards, client-side QR from the address text,
    rescan with progress (address count) and auto-poll while a scan runs.
  - **Transactions** — 7-day stacked volume bars + 30-day cumulative fee chart (hand-rolled,
    `transactions.dashboard`), path/status/date filters, paginated table (mobile: cards),
    click-to-expand row detail, client-side CSV export that pages through the full list.
  - **Software** — version card, update check (safe), "Download on kiosk" (gated), download
    status/progress fields.
  - **Wallet reset** — danger-zone card: fetches the real balance via `liquidity.get`, requires
    typing the exact sats amount, request + status poll; completion stays kiosk-local.
  The old raw-JSON command runner is gone.
- `/settings` — operator's own pubkey/npub + QR display, as a general identity reference (not part
  of any pairing flow — see below). Restyled.
- `/enroll?npub=...&relay=...` — the remote-enrollment/pairing-request flow (kind 3912), restyled
  to the design's "Remote management invitation" screen. First-time visitors skip identity setup:
  a key is generated in memory (never stored unencrypted; lost on reload) and the passphrase is
  asked for on the approved screen. Fields: Kiosk label, Your name, Your identity (circle = last 2
  npub chars on one of 8 colors, see `src/lib/identity/avatar.ts` — the kiosk app must use the same
  palette and `palette[firstByteOfPubkey % 8]` rule), one Advanced area. All states preserved
  (compose/sending/waiting/approved/already-enrolled/timed-out/error).

Cross-cutting: gated commands that ack as deferred surface a real **queued** state three ways —
inline on the originating screen, a "N queued" chip in the top bar, and a persistent toast that
resolves to applied/failed when the final response lands (`src/app/commandQueue.ts` +
`CommandQueueContext.tsx`). Every no-response path uses the shared ambiguous wording, never a hard
error.

## Hard-won lessons (don't regress these)

- **There is exactly one supported way to start a pairing request from this app: the kiosk-generated
  `/enroll?npub=...&relay=...` link.** An earlier design had this client display the *operator's
  own* npub/QR for someone to manually type into the kiosk's local admin-request form — that flow
  is gone; don't reintroduce it. `/settings` still shows the operator's own identity, but purely as
  a reference, with no pairing role. Final approval is, and remains, kiosk-local/physical-only
  either way — only the *request*-initiation mechanism changed.
- **Event kinds are 3910 (Command) / 3911 (Response) / 3912 (Pairing Request)**, not the wire
  contract doc's original 21201/21202 placeholder — those fall in NIP-01's *ephemeral* range,
  which contradicts the contract's own "relays retain these" intent. Flagged to the kiosk team,
  not yet confirmed on their side. Single source of truth: `src/lib/protocol/kinds.ts`.
- **Gated commands can defer.** A mutating command (e.g. `config.save`) gets an immediate
  `{ok:true, deferred:true}` ack if the kiosk isn't on its Home Screen, then a second, final
  response arrives whenever it gets there — could be much later. `sendCommand()` already handles
  this (`onDeferred` callback, keeps waiting past the normal timeout). Any new per-feature screen
  needs to surface "queued, waiting for kiosk" as a real UI state, not just a loading spinner.
- **Non-response is deliberately ambiguous.** No answer from a kiosk means offline, Nostr disabled,
  wrong relay, or (silently, by design) "you're not a trusted admin" — the protocol makes these
  indistinguishable on purpose so an untrusted party can't even confirm a kiosk exists. Never word
  this as a hard error in the UI.
- **Relay connections need `enablePing`/`enableReconnect` explicitly** — both default off in
  `nostr-tools`, and without them a WebSocket can go silently "zombie" (looks connected, isn't) with
  no error surfaced anywhere. Cost us a real production incident before this was found. See
  `src/lib/nostr/relayPool.ts`.
- **The response-subscription `since` filter is deliberately loose (5 minutes), not tight.** A
  second incident: the portal's own clock running a few seconds off from a kiosk's clock caused a
  tight filter to silently exclude valid, already-delivered responses. Correctness comes entirely
  from matching the decrypted envelope `id`, not from `since` — don't tighten this without
  re-reading the comment in `src/lib/commands/sendCommand.ts`.
- **Capability discovery matters.** Not every kiosk supports every method — `nostr.status`'s
  `supportedMethods` varies by installed software version. `src/lib/kiosks/registry.ts` has
  `supportsMethod()` for this; new screens should gate on it rather than assume uniformity.
- **Kiosk JSON omits empty fields: `undefined`, not `null`.** The DTOs type optional fields as
  `T | null` (mirroring the schema), but a real kiosk's serializer drops null-valued fields from
  the JSON entirely, so they arrive as `undefined`. A strict `=== null` guard lets `undefined`
  through — this crashed the Transactions tab against real hardware
  (`undefined.toLocaleString()`). UI code must use nullish checks (`== null` / `?? fallback`) on
  every optional kiosk-sent value, and treat kiosk-sent arrays as possibly missing. Display
  helpers in `src/lib/format.ts` accept `null | undefined` for the same reason.
- **This app and the kiosk's own local Configuration page are deliberately two separate
  codebases**, not a shared-runtime/swappable-connector design — different tech stack (vanilla JS
  vs. React) and different transport/interaction models (synchronous single-session vs.
  async/deferred/multi-kiosk) made that not worth forcing. The local page was used as a
  **style/pattern reference only**, secondary to the official K1 brand guidelines.

## Design input

- [`docs/ui-design-brief.md`](docs/ui-design-brief.md) — the actual design brief: product context,
  users, information architecture (Fleet overview + shared Kiosk detail page), brand references
  (official manual takes priority; local kiosk app is secondary style/pattern reference), full
  feature/data inventory per screen, and the Nostr-specific interaction states every screen needs
  to account for (deferred commands, ambiguous non-response, capability gating, "waiting is
  normal"). Written deliberately as inputs for a designer to decide from, not pre-made decisions —
  worth preserving that distinction when translating it into actual UI.
- Brand: Montserrat, `#272B58`/`#5576FF`/`#EBA656`/`#F8CF55`, K1 logo/icon, K1.mini/K1.plus lockup
  convention (from K1's brand guidelines, which are not part of this repo).
- **Working name: "K1 Portal."**
- **The design output has been applied** (August 2026): a design mock (covering fleet/detail/enroll/create/unlock screens
  plus all nine detail tabs). Its assets are now `public/k1-logo.png` and `public/kiosk-photo.png`.
  One deliberate deviation: the design's Overview tab had a "Replace photo…"
  button with copy describing the photo as the kiosk's public Nostr profile picture — that
  presumes the kind-0 mechanism, which is still an open protocol decision (below), so the
  implemented photo card shows the default photo with honest "not available yet" copy and no
  replace action.

## Open items / not yet decided

- **Kiosk profile photo — how the data actually gets from kiosk to portal is still undecided.**
  The design brief now states the requirement (admin-provided photo per kiosk, default stock K1
  photo fallback when none is set — see its "Kiosk photo" section) but *not* the mechanism, since
  that's an engineering call, not a design one:
  - **Option A — NIP-01 kind-0 metadata** (`picture` field), published by the kiosk's own key.
    Idiomatic, replaceable (relay keeps only the latest), and publicly queryable with no trust
    requirement and no live round-trip to the kiosk — a good fit for instant fleet-page loading.
    Downside: it's public/unencrypted, which cuts against this project's otherwise deliberate
    "don't reveal a kiosk's existence to untrusted parties" posture. Requires a new kiosk-side
    remote method (something like `nostr.setProfile`) since only the kiosk can validly sign its own
    kind-0 event — not buildable from the portal side alone.
  - **Option B — a new field in the existing encrypted channel** (e.g. `NostrStatusDto` or
    `DeviceConfigDto`), fetched over the normal trusted Command/Response flow. Keeps it private and
    trust-gated like everything else, at the cost of requiring a live round-trip (can't show a
    photo for a kiosk that isn't currently responding, and can't show one before you're trusted).
  - Either way: **this needs a joint contract change with the kiosk team**, not just portal-side
    work — flag it before assuming it's implementable now.
  - Also worth checking with the kiosk team: `DeviceConfigDto` already has an unused
    `BackgroundImage` field. Its intended purpose isn't confirmed — don't assume it's free to
    repurpose for this without asking.
- ~~**Brightness: live-apply vs. batched with Save**~~ — **resolved by the design**: brightness
  is part of the batched Save (the design's Configuration screen says so explicitly), with copy
  noting there's no live preview remotely. Implemented that way. Volume, by contrast, applies
  immediately (matches both the local page and the design).

## Recommended next step

The design implementation is done (all screens; verified with a headless-browser walkthrough —
zero runtime errors — plus `tsc -b`, 46/46 vitest, `oxlint`). What's left is the stuff that needs
other people:

- **Kiosk team decisions**: the photo transport mechanism (Option A vs. B above), the unused
  `DeviceConfigDto.BackgroundImage` field's purpose, and confirmation of the 3910/3911/3912 event
  kinds.
- **Real-kiosk end-to-end pass**: every screen has been exercised against the no-response path
  (no kiosk was reachable during implementation), but the happy paths — loaded Configuration
  form, media library, live charts, deferred-then-applied flows — should be walked once against
  actual hardware.
