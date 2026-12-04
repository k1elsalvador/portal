# Nostr Remote Management — Wire Contract

**Audience:** whoever builds the web-based Nostr management client described in
[`Nostr-based Configuration.txt`](Nostr-based%20Configuration.txt). That client is a separate
project — the kiosk side is implemented in the K1 kiosk app, and this document is the contract
between the two. Everything in this document is what your client needs to interoperate with a
kiosk; nothing here requires reading the kiosk's source.

Exact request/response shapes for every method are in
[`nostr-configuration-contract.schema.json`](nostr-configuration-contract.schema.json). On the
kiosk, this transport and its local Configuration page dispatch through the same internal command
router, so each method behaves exactly like its local counterpart.

**Exact field-level types** for every DTO mentioned below, plus each method's precise `params`/
`result` shape, are in the companion
[`nostr-configuration-contract.schema.json`](nostr-configuration-contract.schema.json) — a JSON
Schema catalog (`$defs` per DTO, plus a `methods` map giving each method's `params`/`result` as a
`$ref` into `$defs`). Generated from the Kotlin source directly; regenerate it if the DTOs change,
since it isn't wired up to do that automatically today.

---

## Identity and trust model

- Every kiosk permanently stores its own secp256k1 keypair, generated on first use and
  independent of its Bitcoin wallet seed. Its public key (hex and `npub`) is shown in the local
  Configuration web UI's "Nostr" tab, alongside a QR code.
- The kiosk maintains a list of **trusted administrator public keys**. There is no session or
  login: an event is either signed by a trusted pubkey or it is silently ignored.
- **Requesting** to become a trusted administrator can happen two ways: locally, from the kiosk's
  own paired Configuration session (`POST /api/nostr/admins/request`); or remotely, over Nostr, by
  publishing a `3912` Pairing Request (see "Event kinds" below) — the kiosk's local web UI
  generates a shareable invite link for exactly this:

  ```
  <portalUrl>/enroll?npub=<kiosk-npub>&relay=<url>[&relay=<url>...]
  ```

  `/enroll` is a **documented portal route, deliberately distinct from the portal's own home
  page** — your portal needs to actually serve something at that path (read the query params, sign
  in/create the operator's own Nostr identity as needed, then publish the `3912`) rather than
  assume the configured `portalUrl` alone is enough. **`relay` is repeated once per relay** — every
  currently *enabled* relay the kiosk is connected to, URL-encoded (so a value looks like
  `wss%3A%2F%2Frelay.k1.sv`, standard `URLSearchParams` encoding). There's always at least one if
  the link is usable at all — the kiosk's own web UI warns the operator and won't generate a
  working link if zero relays are enabled. **Publish the `3912` to (at least one of) these relays,
  not just whatever relay(s) your portal already happens to be connected to** — the kiosk isn't
  necessarily listening on your portal's default relay set, and a request published somewhere the
  kiosk never sees is silently lost, same as one sent outside the listening window below. Both the
  local and remote paths land in the same single-slot pending-request state.
  **The kiosk only listens for `3912` events while its own Configuration screen is physically open**
  (`NostrTransportService.startPairingRequestListening()`/`stopPairingRequestListening()`, called
  from the same `ConfigurationViewModel.startServer()`/`stopServer()` that starts/stops the local
  HTTP server) — not as a standing subscription like Command. It's also bounded to `since(now)` at
  the moment that window opens, same reasoning as Command's own bound (see "Event kinds" below):
  a request published before the window opened, or after it closed, is never picked up, backlog or
  otherwise. In practice this means the invite link is only useful in the window between an
  operator opening it and generating the link, and closing the Configuration screen — a candidate
  who opens a stale link while nobody's on the kiosk's screen gets no response at all, same as an
  untrusted Command sender does.
- **Actually trusting a candidate cannot happen remotely, by design, regardless of how they were
  requested.** The candidate is only trusted once the *operator* taps **Approve** on the kiosk's
  own screen — a physical-presence requirement with no Nostr or remote-HTTP equivalent at all
  (`NostrAdminRepository.approvePending()`/`rejectPending()` are Compose-only, never wired to
  either transport). A `3912` request only ever *stages* a candidate for that screen to show; it
  can't skip or shortcut the tap.
- Revoking an already-trusted administrator is also local-only (from the kiosk's Configuration
  web UI), not exposed over Nostr.

## Transport

- **Encryption:** [NIP-44](https://github.com/nostr-protocol/nips/blob/master/44.md), computed
  from a standard ECDH conversation key between the administrator's and the kiosk's real keys —
  for Command/Response (`3910`/`3911`) only. A Pairing Request (`3912`) is **plaintext** — see
  "Pairing Request payload" below for why.
- **Signing:** every event is signed normally by the sender's real key — there is **no NIP-17/
  NIP-59 gift-wrap**. The kiosk verifies the event signature directly against `event.pubkey`, then
  (for Command only — see below) checks that pubkey against its trusted-admin list. (Gift-wrap was
  deliberately not used: it signs the outer event with a throwaway key, which would make "verify
  the administrator's signature" — a hard requirement — impossible without first unwrapping.) This
  means the sender's identity is visible to the relay operator; only the command/response payload
  is encrypted.
- **Event kinds** (regular — not ephemeral, not replaceable, so relays retain them briefly, see
  below):

  | Kind | Direction | Purpose |
  |---|---|---|
  | `3910` | admin → kiosk | Command |
  | `3911` | kiosk → admin | Response |
  | `3912` | candidate admin → kiosk | Pairing Request |

  Deliberately **not** in NIP-01's ephemeral range (`20000`–`29999`), so a relay retains a Command
  briefly instead of dropping it if nobody's listening the instant it's published. This only helps
  a *brief* relay-level drop (WiFi hiccup) the SDK reconnects from on its own — it re-sends the
  same subscription `Filter` it originally opened (fixed `since`), so a relay answers with
  whatever was stored in that gap before streaming live events again. A **kiosk app
  restart is different**: `NostrTransportService.connectIfEnabled()` issues a fresh subscribe with
  `since(now)` every time, deliberately *not* replaying the relay's backlog — see the comment
  there. Without that bound, every restart would re-fetch and silently re-run every unexpired
  Command the kiosk has ever received, mutating ones included (`config.save`, `media.delete`,
  `wallet.reset.request`, etc.), which is worse than the alternative: a command sent while the
  kiosk was fully offline is missed, same as it would be with an ephemeral kind, and the sender
  needs to notice a timeout and retry.

- **Expiration:** to avoid that turning into "relays store every admin command forever," both
  Command and Response events should carry a [NIP-40](https://github.com/nostr-protocol/nips/blob/master/40.md)
  `["expiration", "<unix timestamp, ~15 minutes out>"]` tag. This keeps the reconnect-resilience
  above for realistic gaps (a reboot, a brief outage) while guaranteeing a kiosk that's been
  offline far longer never wakes up and silently applies a stale command. A relay that doesn't
  support NIP-40 (not in its `supported_nips`) just ignores the tag and stores the event
  indefinitely — harmless, not a hard dependency.

- **Tags:** every Command and Response event has a `["p", <recipient-pubkey-hex>]` tag addressing
  it to the intended recipient, plus the `expiration` tag above. A Response additionally has an
  `["e", <request-event-id>]` tag referencing the Command it answers — except for the *second*
  response to a deferred command (see below), which has no original event to reference; use the
  envelope's `id` field to correlate in that case.

## Message envelopes

The NIP-44-decrypted `content` of a Command event is JSON:

```json
{
  "v": 1,
  "id": "<client-generated opaque string, unique per request>",
  "method": "config.get",
  "params": { },
  "ts": 1234567890
}
```

`v` is the **envelope-shape version** — not tied to individual methods or DTOs, only bumped if
the envelope itself (the meaning of `id`/`method`/`params`/`ok`/`result`/`error`/`deferred`)
ever changes in a breaking way. It's `1` today and, realistically, should stay `1` for a long
time — new methods and new DTO fields don't need a bump; see "Capability discovery" below for how
those are actually handled. Omit `v` and the kiosk assumes `1`. If your `v` doesn't match what the
kiosk supports, you get back `{v, id, ok: false, error: "Unsupported protocol version: ..."}`
instead of anything being processed.

`params` is omitted or `{}` for methods that take no input. `ts` is informational (epoch
seconds) — the kiosk does not enforce a freshness window on it today.

The NIP-44-decrypted `content` of a Response event is JSON:

```json
{
  "v": 1,
  "id": "<the same id from the Command>",
  "ok": true,
  "result": { },
  "error": "human-readable message, present only when ok is false",
  "deferred": true
}
```

`result` is present when `ok` is `true` and the method returns data. `deferred: true` means the
command was accepted but not yet applied (see "Home Screen gating" below) — a **second** Response
with the same `id` and no `deferred` field (or `deferred` omitted) follows once it actually runs,
which could be `ok: true` or, if applying it fails, `ok: false`.

**If the kiosk doesn't recognize your pubkey as a trusted administrator, it sends nothing at
all** — not an error, not any response. This is deliberate: it keeps an untrusted party from even
learning whether a given kiosk exists or is currently online, which a 401-style rejection (as the
local HTTP API uses) would leak. **This does not apply to a Pairing Request** (below) — that kind
is the one exception, since by definition its sender isn't trusted yet.

## Pairing Request payload

A `3912` Pairing Request is how a candidate administrator asks a kiosk to stage them for approval,
without needing physical access to it first. **The kiosk only accepts one while an operator has
its own Configuration screen physically open** — see "Identity and trust model" above for the
exact window and why. Sending one while nobody's there gets no response, ever; there's no queue or
backlog to catch it later. Its `content` is **plaintext JSON** (not NIP-44 — there's no established
trust relationship yet for a conversation key to mean anything, and nothing in the payload is
sensitive):

```json
{ "label": "Jane's phone" }
```

`label` is optional free text shown to the operator on the kiosk's own approval screen; the kiosk
falls back to a generic label if it's missing or blank. Required tag: `["p", <kiosk-pubkey-hex>]`
addressing it to the target kiosk — same as Command/Response, and the same pubkey your portal
reads off the `npub` query parameter on `/enroll` (decode bech32 → hex, or pass hex straight
through `PublicKey.parse`-equivalent tooling on your end — the kiosk's own `npub` and hex forms
both encode the same pubkey). No `expiration` tag is required by the kiosk (it doesn't check for
one on anything it receives), but sending one is still good relay-storage hygiene, same reasoning
as Command/Response above.

The kiosk **never publishes a Response to a Pairing Request** — there's no kind-`3911` reply to
wait for. Your client is responsible for its own "request sent, waiting for approval" UI; if you
need to know once the operator has approved, poll `nostr.status` (below) — once approved, the
requester's pubkey appears in its `admins` array.

A malformed request (missing/unparseable `content`, unverifiable signature) is silently dropped,
same spirit as an untrusted Command — no error event is ever published back.

## Capability discovery (handling version skew)

Kiosks upgrade slowly and unevenly in the field (physical devices, not always online); this web
client upgrades centrally and can move faster. Rather than a version-number compatibility table
you'd have to keep in sync with kiosk releases by hand, call `nostr.status` (see the method
table below) and read:

- `appVersionName` / `appVersionCode` — the kiosk's actual installed app version (same values
  `software.get` reports).
- `supportedMethods` — the exact list of method names this kiosk's current software understands
  *right now*. Anything not in this list will fail with `{ok: false, error: "Unknown method"}`
  if you call it anyway.

Recommended usage: call `nostr.status` once when you add a kiosk to your dashboard (and again
periodically, or right after you learn its software updated), cache the result, and use
`supportedMethods` to decide what UI to show for that specific kiosk — e.g. hide the "upload
media" action for a kiosk whose list doesn't yet include `media.addFromUrl` — rather than
discovering it doesn't exist by sending the command and getting an error back.

## Home Screen gating

Per `Nostr-based Configuration.txt`, configuration changes must only be *applied* while the
kiosk is showing its Home Screen, so a remote change can never land in the middle of a customer's
transaction. This affects only the **mutating** methods marked "gated" below:

- If the kiosk is on the Home Screen when your Command arrives, it's applied immediately and you
  get one Response.
- If not, the kiosk immediately sends back `{ok: true, deferred: true}` (your Command was
  received and queued — not an error), then applies it and sends a second, final Response the
  next time the kiosk returns to the Home Screen. Only the **latest** queued command per method
  is kept — if you send two `config.save` commands before the kiosk ever reaches the Home Screen,
  only the second is applied, and only the second gets a final response; the first's `deferred`
  ack was already sent as an acknowledgment, not a promise it, specifically, will be applied.
- Non-gated (read-only/status) methods always run immediately regardless of screen.

## Method reference

Every method below is a direct counterpart of an operation on the kiosk's local Configuration
page — same request/response shape (as a JSON value instead of an HTTP body),
same underlying behavior. "Gated" means Home Screen gating (above) applies.

| Method | Gated | Notes |
|---|---|---|
| `config.get` | | |
| `config.save` | ✓ | `params` is the full config object, same shape as `GET config.get`'s `result` — not a partial patch. |
| `volume.get` | | |
| `volume.set` | | `{percent}` |
| `volume.test` | | |
| `media.list` | | |
| `media.setEnabled` | ✓ | `{name, enabled}` |
| `media.delete` | ✓ | `{name}` |
| `media.addFromUrl` | ✓ | `{url, filename}` — **replaces** the local UI's multipart upload, since raw video bytes don't fit in a Nostr event. The kiosk fetches `url` itself over plain HTTPS and applies the same validation (≤100MB, `.mp4` only) as a local upload. |
| `wifi.get` | | Returns `{ssid, ip, connected}` only — no `tapHelperEnabled`, which is kiosk-local UI state with no remote meaning. |
| `k1.status` | | |
| `k1.command` | ✓ | `{command}` — one of `CoinOn/CoinOff/BillOn/BillOff/QrOn/QrOff/DebugOn/DebugOff`. |
| `k1.log` | | |
| `k1.log.clear` | | |
| `liquidity.get` | | Returns `{walletInitialized, lightning: {balanceSats, address}, onchain: {balanceSats, address}, onchainScanProgress, onchainRetryAttempt, onchainRetryRemainingMs, onchainScanError, onchainScanErrorAtMs, lightningState, lightningError}` — **no `fundingQr`**; render your own QR client-side from `address` if you want one, or just show the address as text. `walletInitialized: false` means no wallet seed has ever been created/restored on this kiosk — every other field is then a meaningless zero/null. Wallet setup is a machine-screen-only flow with no Nostr equivalent (see "What intentionally has no Nostr equivalent" below); show the operator a message pointing them at the kiosk's own screen rather than balances/addresses. `onchainScanError` (null when the last attempt succeeded) and `onchainScanErrorAtMs` (epoch ms) surface the most recent failed on-chain scan — a periodic re-check failing leaves `onchain.balanceSats` at its last-known-good value rather than resetting it, so without these fields a stale balance and a confirmed-current one look identical. Cleared the moment any scan succeeds again. `lightningState` (`"not_connected"` \| `"connecting"` \| `"ready"` \| `"error"`) and `lightningError` (the failure message while `"error"`, else null) report the Lightning SDK's connection: `lightning.balanceSats` is only meaningful when `"ready"` — otherwise it's a placeholder 0, so show the state/error instead of "0 sats". While in `"error"` the kiosk retries on its own (backoff up to every 10 min, and immediately on any network change). |
| `liquidity.rescan` | | |
| `liquidity.lightning.resync` | | Forces a real network resync of the Lightning balance (`GetInfoRequest(ensureSynced=true)`) rather than the cheap local-only read every other refresh uses, then returns the same shape as `liquidity.get`. A single fast SDK call, not a slow scan — no progress fields, the result is simply current. Use when the Lightning balance looks wrong and hasn't self-corrected via the normal event-driven refreshes. When Lightning isn't connected (`lightningState` ≠ `"ready"`), reconnects instead; a failed reconnect comes back as `lightningState: "error"` + `lightningError`, not as an error response. A failed resync of a connected SDK returns error 502. |
| `liquidity.lightning.resetCache` | ✓ | Deletes the Lightning SDK's local storage (its cached view of the wallet; **never** the seed, so funds and the Lightning address are unaffected) and reconnects, forcing a full re-sync from the network. Returns the same shape as `liquidity.get`; a failed reconnect is reported via `lightningState`/`lightningError` like `liquidity.lightning.resync`. Use when the balance stays wrong even after a resync. Gated because Lightning is offline while it re-syncs. Error 409 if no wallet exists or a Lightning payout is mid-send. |
| `wallet.reset.request` | ✓ | `{claimedLossSats}` — only *requests* a reset. The actual wipe still requires the operator to confirm on the kiosk's own screen; this method just starts that on-device prompt. |
| `wallet.reset.status` | | Poll this to see whether the operator has acted on a pending request. |
| `transactions.list` | | `params`: `{path?, status?, from?, to?, page?, pageSize?}` — same filters as the REST endpoint's query params, just as JSON fields instead. |
| `transactions.dashboard` | | |
| `incoming.list` | | **New — added after app version 9.2.06**; check `supportedMethods` before showing it. Payments received *into* the kiosk's wallets (operator liquidity top-ups), the counterpart of `transactions.list` (which lists customer payouts *out*). See "Incoming payments" below for the full field reference and portal guidance. `params`: `{path?, status?, from?, to?, page?, pageSize?}` — `path` `ON_CHAIN`/`LIGHTNING`; `status` `PENDING`/`COMPLETED`/`FAILED`; `from` inclusive / `to` exclusive epoch ms; `pageSize` default 15, **capped at 25** (not 200) so a page always fits the NIP-44 size limit. Result: `{items: [IncomingPayment…], totalCount, completedSats, page, pageSize}`, newest first. Not gated. |
| `software.get` | | |
| `software.check` | | Side-effect-free — does not start a download. |
| `software.download.start` | ✓ | |
| `diagnostics.logcat` | | `params`: `{lines?}` (default 200, max 500). Result: `{lines: [...], truncated}` — the tail of the kiosk app's **own** logcat buffer (`logcat -v time`, this process only), oldest line first. The result is byte-capped so the whole Response fits NIP-44's 65,535-byte plaintext ceiling; when the cap bites, the **oldest** lines are dropped and `truncated` is `true`. Volatile: does not survive a reboot or the log buffer wrapping — for anything that already crashed, use `diagnostics.crashes`. Not gated, deliberately: pulling logs while the kiosk is mid-transaction or wedged is the whole point. |
| `diagnostics.crashes` | | Result: `{crashes: [...]}`, newest first, at most 5. Each entry: `{timestampMs, timestamp, appVersionName, thread, exception, message, stackTrace}` — `timestamp` is the crash date/time as ISO-8601 **in the kiosk's local timezone** (e.g. `2026-08-06T14:03:22.117-06:00`), `timestampMs` the same instant as epoch ms for sorting. `stackTrace` is summarized (first ~25 frames per cause, ~6KB max), not the full trace. Persistent across restarts/reboots (captured to a file by an uncaught-exception handler the moment the app dies), so a one-off field crash is still readable days later. Not gated. |
| `nostr.status` | | Read-only: this kiosk's own pubkey/npub, whether Remote Management is enabled, its relay list (now `{url, enabled, isDefault, connected}` per relay — `connected` is live, as of the last ~10s refresh; `isDefault` marks the app-provided `wss://relay.k1.sv`, which can be disabled but never removed), a top-level `connected` (true if at least one enabled relay is currently connected), `portalUrl` (the configured remote-management portal, `https://portal.k1.sv` by default), its trusted-admin list (each now also carrying `lastSeenAt` — epoch ms of the last validly-signed, trusted event received from that pubkey, or absent if never seen), `appVersionName`/`appVersionCode`, and `supportedMethods` (see "Capability discovery" above). Relay list, portal-URL, and *actually* trusting/revoking an administrator are **not** exposed over Nostr at all — only readable here (see "Identity and trust model" above). *Requesting* to become an administrator is the one exception: see the `3912` Pairing Request. |
| `status.get` | | Read-only snapshot, identical to the local Configuration UI's Data Sources tab: `price` (`{source, rate, currency, lastReadAtMs}` — `rate` is "1 BTC = `rate` `currency`", or `null` if no price has ever been read since app start), `onchainFee` (`{satPerVbyte, source, lastReadAtMs}` — a fresh live read every call, not cached; `source` is the answering `ChainDataSource.label`, same value that appears in `PurchaseRecord.broadcastSource`; `null` if every chain data source failed), and `update` (`{source, latestVersionCode, currentVersionCode, lastCheckedAtMs}`, always present — `latestVersionCode`/`lastCheckedAtMs` are `null` until the first background update check since app start). |

### Incoming payments (`incoming.list`)

Lets the portal show the same "Incoming Payments" view the kiosk's local admin page has: a
filterable, paginated list of payments the kiosk *received*, with a detail view and export.

**Item fields** (`IncomingPayment` in the schema):

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Opaque, stable key (`onchain:<txid>:<vout>` or `ln:<paymentId>`). Use it to de-duplicate across pages; don't parse it. |
| `path` | `ON_CHAIN` / `LIGHTNING` | Which wallet received it. |
| `amountSats` | integer | Amount received. |
| `feeSats` | integer \| null | Lightning only: fee the wallet paid to receive. |
| `timestamp` | integer (epoch ms) | Lightning: when it was received. **On-chain: when a kiosk wallet scan first detected it**, normally within minutes of the deposit. Sort key (newest first). |
| `status` | `PENDING` / `COMPLETED` / `FAILED` | Show `COMPLETED` as "Received". On-chain `PENDING` means unconfirmed when last checked. |
| `reference` | string | On-chain txid, or Lightning payment id. For on-chain, link to a block explorer (`https://mempool.space/tx/<reference>`). |
| `vout` | integer \| null | On-chain output index. |
| `address` | string \| null | On-chain receive address it landed on. |
| `method` | string \| null | Lightning only: how it arrived — `LIGHTNING` (invoice), `SPARK` (Spark transfer), `DEPOSIT` (on-chain deposit into the Lightning wallet), `TOKEN`, `WITHDRAW`, `UNKNOWN`. |
| `note` | string \| null | Lightning only: invoice description and/or `Comment: <LNURL sender comment>`. **Truncated to 200 characters** (ending in `…`). **Set by the payer — untrusted; always HTML-escape it.** |
| `confirmedAtMs` | integer \| null | On-chain only: when the output was first seen confirmed. |
| `isBackfill` | boolean | On-chain only: the output was already in the wallet when the kiosk started tracking incoming payments (first scan after the update that added this method, or after a wallet restore), so `timestamp` is **not** the deposit date. Show a marker, e.g. "* date is when first detected". |

`completedSats` is the sum of `COMPLETED` items matching the filter across **all** pages, for a
"N payments · X sats received" summary line.

**Portal guidance:**

- Mirror the `transactions.list` UI: filters for path / date range / status, page through with
  `page`, open a detail drawer per item.
- **Export:** there is no CSV method over Nostr. Page through with `pageSize: 25` until you have
  `totalCount` items and build the CSV in the portal. Neutralize spreadsheet formula injection
  in `note` (prefix cells starting with `=`, `+`, `-`, `@` with `'`).
- A call may first refresh the kiosk's Lightning rows from its wallet (at most every 15 s) and
  re-check up to 5 pending on-chain deposits against the chain source (at most every 30 s), so
  it can take a few seconds longer than `transactions.list`. A Lightning payment can therefore
  appear up to ~15 s late. Don't poll it in a tight loop.
- **Untrusted content:** anyone can pay the kiosk's public Lightning address, so `note` and the
  number of Lightning rows are stranger-controlled. Escape `note` everywhere you render it, and
  expect dust-payment spam to show up as many tiny `COMPLETED` rows.
- **Privacy:** results include on-chain receive addresses and txids, which link the kiosk's
  wallet history. Every trusted admin can read them; show them only to people who should see
  the kiosk's finances.
- **Oversized responses** (any method): if a result would exceed the NIP-44 size limit, the
  kiosk now replies `{ok: false, error: "Response too large to send over Nostr; request a
  smaller page"}` instead of staying silent. Treat it as a cue to lower `pageSize`.
- Data limitations to surface in the UI, not work around: on-chain dates are detection times; a
  deposit spent before any kiosk scan saw it won't appear. Lightning history is complete.

### What intentionally has no Nostr equivalent

- **Session/pairing** (`session.register`/`status`/`heartbeat`/`end`) — Nostr trust is a
  long-lived list, not a per-session pairing ceremony.
- **CSV export** — an HTTP-file-download concept. Use `transactions.list` (or `incoming.list`) and format the results
  yourself if you need an export — note `pageSize` is capped server-side regardless of
  what you request (200 for `transactions.list`, 25 for `incoming.list`), so a full export means
  paging through `page` 1, 2, 3… rather than one call with a large `pageSize`.
- **WiFi tap-helper toggle** — purely local kiosk-screen UI state to help an operator reach
  Fully Kiosk's native WiFi settings; meaningless remotely.
- **Relay/portal configuration, and approving/revoking an administrator** — deliberately
  local-only, no Nostr equivalent. *Requesting* to become an administrator is the one exception —
  see the `3912` Pairing Request above and "Identity and trust model."
- **Chain-data bridge list configuration** — same reasoning as relays: repointing which Nostr
  identity the kiosk trusts for on-chain data is fund-safety-relevant, so it's local-only (see
  `docs/BRIDGE-CONTRACT built.md`). `status.get`'s `onchainFee.source` tells you which configured
  bridge (or mempool.space) actually answered the live fee-rate read.
- **Wallet setup** (create new / restore from seed words) — machine-screen-only, same reasoning
  as approving an administrator: a physical-presence requirement with no remote equivalent.
  `liquidity.get`'s `walletInitialized` flag tells you whether this still needs to happen.

## Resilience

- The kiosk works normally with Nostr disabled or with every configured relay unreachable — it
  simply doesn't receive remote commands until connectivity/config is restored. Nothing about
  local operation (customer transactions, the local WiFi Configuration UI) depends on Nostr.
- Operators may configure multiple relays simultaneously (any mix of K1-operated, privately
  operated, and public relays) from the kiosk's local Configuration UI. Your client should
  likewise publish to — and read from — every relay the administrator has reason to expect the
  kiosk is listening on, since which relay a given kiosk actually uses is exactly what
  `nostr.status` (once trusted) or the operator (before that) tells you.
