# K1 Portal — UI Design Brief

## Purpose of this document

This is a handoff document for whoever designs the UI for **K1 Portal** (working name, confirmed
— see "Naming" below): the web-based Nostr management client for K1 Bitcoin vending machines. It exists
to give a designer everything they need to make good decisions, without making those decisions
here. Where this document describes a constraint, a data shape, or a situation the UI must handle,
that's deliberate and non-negotiable (usually rooted in the wire protocol or the project's security
model). Where it's silent on layout, visual treatment, component choice, or information density,
that's also deliberate — those are the designer's call.

Engineering references (wire protocol, JSON Schema, etc.) are linked at the bottom for exact
field-level detail. Don't start there — start here, and drop into those only when a specific data
shape needs confirming.

## Product context

K1 Bitcoin vending machines (Android tablets running the K1 kiosk app) can be configured locally by
physically opening the machine, or remotely over Nostr once an administrator key has been paired
to that kiosk in person. K1 Portal is the remote side: a client an operator (or an organization
managing many kiosks) uses to view kiosk status and push configuration changes without being
physically present.

Hard constraints that shape everything else:

- **All cryptographic operations happen client-side.** The operator's private key never leaves
  their browser — never sent to, or stored on, any server, including whatever infrastructure hosts
  this app itself.
- **No backend is assumed or required.** This must work as a static, client-side app that an
  organization can self-host on their own infrastructure if they want full control. There is no
  "your account, synced across devices" concept — if an operator opens the app on a different
  browser or device, their key and their list of known kiosks aren't there unless they set them up
  again. This is a real limitation the UI needs to be honest about, not paper over.
- **Pairing a new administrator can never be *completed* from this app** — final approval is
  kiosk-local-only, always requires the operator to physically tap Approve on the kiosk's own
  screen, and is out of scope here. This app's role is to *send the request*: a kiosk generates a
  link (its own npub + relay(s), from its local Configuration screen) that a candidate
  administrator opens here to request trust (see "Remote enrollment" below) — that link is the only
  supported way to start this; there's no separate "display your own npub for someone to type in
  elsewhere" flow.
- **Multiple relays, any mix of operator/K1-operated/public, and "kiosk has Nostr disabled
  entirely"** are all normal, expected configurations. The app has to degrade gracefully — a kiosk
  that isn't responding is a normal state, not an error state.

## Users

Two usage patterns, given directly rather than left open:

- **Single-kiosk owner** — one machine, checking in occasionally.
- **Fleet operator** — manages many kiosks, wants an at-a-glance view of fleet health before
  drilling into any one machine.

Both need to land on functionally the same kiosk-detail page; the fleet operator additionally needs
an overview page that lists/summarizes every kiosk before drilling down. (Confirmed out of scope:
no multi-operator/team-account design is needed — each person's identity lives in their own
browser; if multiple staff manage the same kiosks, each independently pairs their own key to each
kiosk. There's no shared-dashboard or "who else has access" concept to design for.)

## Information architecture (given)

These structural decisions are already made; how they're executed visually is not:

1. **Fleet overview page** — lists every kiosk the operator has added. On load, the page
   automatically queries every kiosk's status in parallel (no manual "refresh" needed to see
   anything) and opens in a loading state, with each kiosk's row/card updating independently as
   its own response arrives (or doesn't — see "Kiosk reachability" below). Kiosks don't all
   resolve at once; a fast-responding kiosk and a slow/unreachable one are both normal
   simultaneously on the same screen.
2. **Kiosk detail page** — a single page design shared between two contexts: the fleet operator's
   drill-down destination, and the single-kiosk owner's main/landing view. It needs to work well
   standalone (someone with one kiosk might functionally never see the fleet overview) and as a
   drill-down (someone with forty kiosks needs to get in, do one thing, and get back out).
3. **Style should stay consistent with the kiosk's own local Configuration web page** as far as
   sensible (see "Style references" below for what that means concretely, and where it stops
   applying).
4. **Functionality should match the local Configuration page as far as possible and sensible.**
   Several things genuinely can't or shouldn't match 1:1 because the transport is fundamentally
   different (async, not session-based, multi-kiosk) — those are called out explicitly per-feature
   below rather than left for the designer to discover by digging into the protocol.

## Naming & brand

- **Working product name: "K1 Portal."** Not fully finalized, but treat it as the name for design
  purposes.
- K1 has an existing product-lockup convention: **"K1.mini"** and **"K1.plus"** — a "K1." prefix in
  the brand navy/white, followed by the sub-product name in a matching rounded display face,
  available in multiple color/background combinations (navy-on-white, white-on-blue,
  white-on-navy). Whether "K1 Portal" should follow that exact lockup pattern (e.g. "K1.portal") or
  something else is a real open design decision — the convention is provided as available
  precedent, not a mandate to replicate exactly.
- **The official brand manual takes priority as the visual foundation** (confirmed): typeface
  **Montserrat** (regular + bold), and this color palette:
  - `#272B58` — dark navy
  - `#5576FF` — blue
  - `#EBA656` — orange
  - `#F8CF55` — yellow/gold
- Source: K1 brand guidelines (logo, icon, and the K1.mini/K1.plus lockup examples above); not included in this repo.

## Style references

Two references, with an explicit priority order (per the above): brand compliance first, local-app
consistency second, and only where the two don't conflict.

**Primary — the official brand manual** (Montserrat, the four colors above, the K1 logo/icon).

**Secondary — the local kiosk config page's actual look**, useful for layout/component patterns
(sidebar nav + content area, card-based sections, data tables, status badges, field-row form
layout) but **not brand-compliant itself** — worth knowing explicitly so it isn't mistaken for an
extension of the official palette:

- Typeface: system font stack (`-apple-system, "Segoe UI", Roboto`), not Montserrat.
- Colors in actual use: `#1565C0` (blue, accents/links/primary buttons), `#1a2634` (dark sidebar),
  `#f0f2f5`/`#f5f5f5` (light backgrounds), `#d0d0d0`/`#e0e0e0` (borders) — none of these are the
  brand-manual blue/navy.
- Status badges are color-coded per state: pending (amber), approved/success (green),
  rejected/failed (red), abandoned (purple), in-progress (blue-gray), on-chain (blue),
  lightning (orange).
- Component vocabulary already in use: a persistent left sidebar for section navigation, bordered
  white cards with a heading per section, small border-radius (2–5px, boxy rather than soft/round),
  simple two-column field-label rows for forms, plain HTML tables for tabular data (pulses,
  transactions).
- Source: the kiosk's own local Configuration page (Dashboard, Configuration, Media, WiFi, K1 Module,
  Liquidity, Software, Transactions sections), which is part of the kiosk app and not included in this repo.

## Feature & data inventory

Every screen below, phrased in operator-facing terms. Exact field types/nullability are in the
JSON Schema linked at the bottom — this section is "what exists and what it's for," not exact
shapes. Anywhere the Nostr version can't just mirror the local kiosk page 1:1, that's called out —
these are given constraints, not gaps for the designer to guess around.

### Fleet overview
- Per kiosk: label, pubkey/npub, a **photo** (see "Kiosk photo" below), and (once it responds)
  software version, whether Nostr is enabled on it, whether it currently has a live relay
  connection, how many trusted admins it has, and how many methods/features it supports.
- Actions: add a kiosk, open a kiosk's detail page.
- The photo is available immediately, independent of whether the kiosk has responded yet — it
  doesn't wait on the same live status check the rest of the row does.

### Kiosk photo
Each kiosk has a photo used as its quick-glance visual identifier, shown on the fleet overview and
on its own detail page. An admin can provide/update a specific photo for a given kiosk; until one's
been set, a **default stock K1 photo** is shown instead — every kiosk always has *some* photo, never
a blank/broken-image state. (How this photo is actually fetched/stored is an engineering decision
with a real public-vs-private tradeoff, not a design one — see the implementation handoff doc if
relevant; treat it here as "this data is available, with a guaranteed fallback.")

### Kiosk detail — status & identity
- Kiosk's photo (see "Kiosk photo" above — same data, same fallback), pubkey/npub, software
  version, Nostr enabled/connected state.
- Its relay list, each with: URL, whether it's enabled, whether it's the kiosk's default, whether
  it's currently connected.
- Its trusted-administrator list, each with: label, pubkey, when added, when last seen (an admin's
  most recent validly-signed, trusted event — useful for "is this operator still actively using
  their access").
- The kiosk's own configured portal URL (useful to flag if it doesn't match this app's own origin
  — e.g. an operator using the wrong portal deployment for this kiosk).
- The list of methods/features this specific kiosk's software actually supports (see "Capability
  gating" below — this isn't the same for every kiosk).
- **Not present, by design, and shouldn't be**: any way to edit this kiosk's relay list or
  trusted-admin list from here. That's local-kiosk-screen-only, deliberately not exposed remotely
  (see "Identity and trust model" in the wire contract) — this page can only *read* it.

### Kiosk detail — Configuration
Persisted device settings, edited as a batch ("Save" applies everything at once, matching the local
page's model): device name, currency code + symbol, maximum deposit amount, commission percentage,
screen brightness (0–100), which customer-facing languages are offered (multi-select from
English/Spanish/German/Italian/Japanese, at least one required), a coin-pulse table (up to 6 rows,
mapping a pulse count to a credited value) and a bill-pulse table (up to 10 rows, same idea). A
few fields are shown but not editable — serial code, hardware model, the kiosk's own public key —
because the kiosk always overwrites them server-side regardless of what's sent.

*Divergence from local page:* on the kiosk's own screen, brightness applies live the instant it's
changed, separately from the "Save" button. Over Nostr every change (including brightness) is a
full signed/encrypted/published round trip — treating brightness as "live" here would mean firing
that whole round trip on every slider tick. Whether brightness stays inside the batched Save, or
gets its own explicit apply action, is a real design decision to make, not something to copy from
the local page.

### Kiosk detail — Volume
Get/set the volume percentage, plus a "test volume" action that plays the same sound a real coin
drop makes. Applies immediately (not batched with Configuration), same as the local page.

### Kiosk detail — Media
List of media files (name, size, duration, whether it's enabled to rotate on-screen, whether it was
the most recently played), enable/disable and delete actions.

*Divergence from local page:* adding new media is **not a file upload here**. The local page
accepts a direct `.mp4` upload; over Nostr, raw video can't fit in an event, so this is a "fetch
this URL" action instead — the operator supplies a URL and filename, and the kiosk downloads it
itself. This needs a genuinely different form/interaction, not a re-skinned upload widget.

### Kiosk detail — WiFi
Read-only: SSID, IP address, connection status.

*Divergence from local page:* the local page also has a "tap helper" toggle (a big on-screen tap
counter shown *on the kiosk itself* to help an operator reach Android's native WiFi settings). It's
purely local-screen UI state with no remote meaning — leave it out entirely, don't design a
placeholder for it.

### Kiosk detail — K1 Module (hardware diagnostics)
Live serial-hardware status (connected, last nonce/QR-scan/coin-pulse/bill-pulse and how long ago
each happened, whether coin/bill/QR acceptance and debug mode are currently on), four hardware
toggles (coin acceptor, bill acceptor, QR scanner, debug mode) for bench testing, a raw serial log
(last 100 lines) with a clear action.

### Kiosk detail — Liquidity
On-chain and Lightning balances, each with an address; manual rescan action; while an on-chain scan
is running, progress/retry-state fields are available to show it's in progress rather than stalled.

*Divergence from local page:* the local page renders a funding QR code server-side; that's not
provided over Nostr (only the raw address is). If a QR code is wanted here, it needs to be
generated client-side from the address text.

### Kiosk detail — Transactions
Filterable, paginated purchase ledger (filter by path — on-chain/Lightning —, status, date range;
paginated up to 200 rows per page). Each row: amounts, currency, commission rate, exchange rate,
sats amount, destination address/invoice, mining/routing fee, payment reference, status, error
message if failed, a cash-insertion breakdown, and running wallet balance after the transaction.
Also available: a 7-day daily volume chart (on-chain + Lightning, separately) and a 30-day
cumulative-fee chart — this is chart-shaped data already, ready to visualize.

*Divergence from local page:* there's no CSV-export endpoint over Nostr. If export is wanted, it
has to be built client-side (page through the full transaction list and generate the file in the
browser) rather than hitting a download endpoint.

### Kiosk detail — Software
Current version info, update-available flag, release notes, download status/progress. Two actions:
check for an update (no side effects, safe to do casually) and start a download (a real action with
consequences).

### Kiosk detail — Wallet reset (danger zone)
A request action (the operator states the exact balance they understand will be lost) and a status
poll (none/pending/done). This only *starts* the process — the actual wipe still requires the
operator to physically confirm on the kiosk's own screen. This page can request and watch, never
complete it.

### Add kiosk
Manual entry: kiosk pubkey (hex or npub) plus one or more relay URLs, with a live "check status"
action that confirms the kiosk actually responds before saving it to the fleet.

### Remote enrollment (`/enroll` link)
A separate entry point a kiosk operator can hand a *candidate* administrator (as a link generated
from the kiosk's own screen, containing the kiosk's pubkey and relay(s)). Landing here as that
candidate: set up an identity if you don't have one yet, see immediately if you're already
enrolled, otherwise send a request and wait.

This has a real, unforgiving timing constraint worth designing around honestly rather than hiding:
**the kiosk only listens for enrollment requests while its own Configuration screen is physically
open on-site.** If that screen gets closed before the operator approves, the request is gone —
no queue, no retry, no notification to either side. The waiting state needs to communicate "this
might just not work, and you won't get a clear error if it doesn't" without reading as broken —
this is a materially different kind of "waiting" than a normal loading spinner.

### Operator identity & onboarding
Three ways to get an identity: connect a browser extension (key never enters the page), create a
new key, or import an existing one — the latter two get encrypted at rest behind an
operator-chosen passphrase and need to be unlocked with it on return visits. Once set up: a
dedicated view showing the operator's own pubkey/npub as text and a QR code, as a general identity
reference (e.g. to cross-check against a kiosk's trusted-admin list). It is *not* part of any
pairing flow — becoming a trusted administrator only happens via the Remote enrollment link above;
there's nothing left for the operator to manually copy or hand over for that purpose.

## Situations the design needs to account for

These aren't visual decisions — they're states that exist in the underlying protocol and will occur
in normal use, not as edge cases. Whatever the design ends up looking like, it needs a coherent
answer for each of these.

**Command outcomes.** Sending any command (e.g. "Save Configuration") can resolve as: immediate
success, immediate failure (with a human-readable message from the kiosk — there's no structured
error-code system yet, just plain text), *queued* (accepted, but the kiosk wasn't showing its Home
Screen so it'll actually apply later — could be seconds or could be much longer), a queued command
that later succeeds, a queued command that later fails, or simply no response ever. All of these
are real, expected outcomes of ordinary use, not exceptional cases.

**Kiosk reachability is ambiguous by design.** If a kiosk doesn't respond, that could mean it's
offline, has Nostr disabled, isn't listening on the relay(s) you're using, or — deliberately,
because an untrusted request should reveal nothing — that you're not (or no longer) a trusted
administrator on it. The protocol makes these indistinguishable on purpose (an untrusted party
shouldn't be able to learn whether a kiosk exists or is online). Copy and visual treatment need to
reflect genuine uncertainty here, not assert a specific cause the app doesn't actually know.

**Capability gating.** Not every kiosk supports every feature — it depends on that specific
machine's installed software version. The design needs a clear way to represent "this feature isn't
available on this kiosk" as distinct from "available but currently disabled for some other reason."

**Waiting is normal, not a failure state.** Multi-relay delivery and kiosk-side processing mean
a request can reasonably take up to ~15 seconds before any answer, and queued commands can take
much longer. The design shouldn't treat "still waiting" past a couple seconds as alarming.

## Technical & product constraints affecting design

- No backend, no accounts, nothing synced across devices — a fleet operator's kiosk list and
  identity live only in the browser they set them up in. If a fleet-management experience implies
  "log in anywhere and see your fleet," that's not something this architecture can offer; the
  design needs to work within a single-browser reality instead of implying otherwise.
- The operator's private key never leaves the browser — nothing in the UI should imply it's backed
  up, synced, or recoverable via any account/cloud mechanism, because it isn't.
- Every kiosk is checked independently and may be running different software — assume the fleet is
  heterogeneous, not uniform.

## Current implementation snapshot

A functional (intentionally undesigned) app already exists, so this isn't a blank-page start.
Current routes, for reference:

- `/onboarding` — identity setup (connect extension / create local key / import nsec / unlock).
- `/` — today, a bare kiosk list; this is the seed of the Fleet overview page above.
- `/add-kiosk` — manual entry + live status check (built, matches the spec above).
- `/kiosk/:pubkey` — kiosk detail; today this is only a status summary plus a generic raw-JSON
  command runner standing in for *every* feature tab described above (Configuration, Media, WiFi,
  K1 Module, Liquidity, Transactions, Software, Wallet reset all still need real screens).
- `/settings` — operator's own identity/npub/QR display (built, matches the spec above).
- `/enroll?npub=...&relay=...` — the remote-enrollment flow (built, matches the spec above,
  including the timing-constraint messaging).

## Reference materials

- `docs/kiosk-protocol/nostr-configuration-contract.md` — the wire contract prose (methods, gating,
  capability discovery, silent-failure trust model).
- `docs/kiosk-protocol/nostr-configuration-contract.schema.json` — exact field-level data shapes
  for every DTO mentioned above.
