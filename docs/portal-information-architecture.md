# K1 Portal — Information Architecture Reference

**Purpose of this doc:** a catalog of every section and subsection currently in the K1 Portal,
each with a stable reference code, for planning *layout and flow* (what appears, grouped how, in
what order) — not visual design. Pair this with a walkthrough of the running app; this doc is the
map, not the territory.

## Purpose of the portal

K1 Portal is the remote-management web client for K1 Bitcoin vending machines. It talks to a kiosk
entirely over Nostr (a decentralized relay protocol) — there's no K1-operated backend in the
loop, no account system, and no server that can see or hold the operator's private key. An
operator's browser holds their identity locally, signs every command itself, and the kiosk decides
whether to trust that identity at all (trust is granted only in person, on the kiosk's own screen —
this portal can request it, never grant it).

## Audience

Kiosk **operators** — the people who own or manage one or more physical K1 machines day to day:
checking machine health, reviewing transaction history for reconciliation, adjusting device
configuration (pricing, languages, pulses), managing WiFi/software/media, and handling the rare
wallet-reset or admin-enrollment event. Not a general public audience — everyone who reaches past
the identity-setup screen is, by definition, someone a kiosk has chosen to trust.

---

## 1. Onboarding — `/onboarding`

Entry point when there's no unlocked identity in this browser.

| Code | Subsection | What it is |
|---|---|---|
| 1.1 | Welcome + create/connect/import | Four identity-method option cards: create a new key, connect a NIP-07 browser extension, import an existing nsec, restore from a backup file |
| 1.2 | Unlock (returning identity) | Shown instead of 1.1 when a key already exists locally but is locked — passphrase field only |

## 2. Enrollment — `/enroll`

Reached only via a kiosk-generated invite link; a candidate administrator's path to requesting
trust from a specific kiosk.

| Code | Subsection | What it is |
|---|---|---|
| 2.1 | Identity | No setup screen first. A visitor with no key gets one generated in memory straight away (no passphrase yet) and shown as the "Your identity" field; import a key, use a browser extension and restore a backup sit under Advanced. A returning visitor sees their stored npub, a read-only name, and a passphrase field that unlocks the key when they send the request |
| 2.2 | Invitation form | Kiosk label (kiosk photo circle, default "My first K1", then "My second K1", ...), Your name (focused, the only required field), Your identity (identity circle + npub with its last 2 characters highlighted). One Advanced link below holds the kiosk npub and relays, and the identity options |
| 2.3 | Outcome states | Sending → waiting-for-kiosk-approval (polling) → approved / already-enrolled / timed-out / error. A key that only existed in memory gets its passphrase prompt on the approved screen |

## 3. Fleet Dashboard — `/`

The operator's home screen once unlocked — every kiosk they administer.

| Code | Subsection | What it is |
|---|---|---|
| 3.1 | Kiosk grid | One card per kiosk: photo, label, live status, quick stats |
| 3.2 | Empty state | Shown instead of 3.1 when no kiosks are on file yet — prompts toward §4 or an invite link |

## 4. Add Kiosk — `/add-kiosk`

Manual path to registering a kiosk this identity is already trusted by (as opposed to the
invite-link path in §2).

| Code | Subsection | What it is |
|---|---|---|
| 4.1 | Add-kiosk form | Pubkey/npub input + relay list |
| 4.2 | Kiosk-responded confirmation | Shown once the kiosk answers, before returning to §3 |

## 5–14. Kiosk Detail — `/kiosk/:pubkey`

A shared shell (sidebar on desktop, tab strip on mobile; kiosk photo/label/live-status header) wraps
one tab at a time. §5–14 are that tab set, in their current left-to-right/top-to-bottom order.

### 5. Overview

| Code | Subsection | What it is |
|---|---|---|
| 5.1 | Photo | The kiosk's photo, large |
| 5.2 | Identity & status | npub, connection state, app version |
| 5.3 | Relays | Which relays this kiosk is configured to use |
| 5.4 | Trusted administrators | The kiosk's admin list, plus any pending admin request awaiting approval on the kiosk itself |

### 6. Configuration

| Code | Subsection | What it is |
|---|---|---|
| 6.1 | Device | Name, currency/symbol, maximum deposit amount, commission % |
| 6.2 | Display | Brightness, volume (volume applies instantly, independent of the Save button) |
| 6.3 | Customer languages | Which languages the kiosk's own customer-facing UI offers |
| 6.4 | Coin Pulses | Coin-acceptor pulse-count → fiat-value mapping (up to 6 rows) |
| 6.5 | Bill Pulses | Same mapping for the bill acceptor (up to 10 rows) |

### 7. Wallet Reset

| Code | Subsection | What it is |
|---|---|---|
| 7.1 | Status banners | Pending-confirmation / reset-completed states, when applicable |
| 7.2 | Danger zone | Current balance, typed confirmation, and the reset *request* itself (irreversible completion always happens on the kiosk's own screen, never from here) |

### 8. Liquidity

| Code | Subsection | What it is |
|---|---|---|
| 8.1 | Lightning balance | Balance + funding address/QR |
| 8.2 | On-chain balance | Balance + funding address/QR + manual rescan |

### 9. Diagnostics

| Code | Subsection | What it is |
|---|---|---|
| 9.1 | App log | Tail of the kiosk app's own logcat buffer |
| 9.2 | Crashes | Up to 5 most recent crash records, persistent across restarts |

### 10. Transactions

| Code | Subsection | What it is |
|---|---|---|
| 10.1 | Filters | Path, date range, status |
| 10.2 | Row list | Table (desktop) / card list (mobile) — one row per purchase |
| 10.3 | Transaction detail | Expands from a row: Cash Inserted → Bitcoin Payout → QR Code Presented → Transaction Reference (see below) |
| 10.4 | Charts | 7-day volume bar chart, 30-day cumulative fees line chart |
| 10.5 | Pagination | |
| 10.6 | CSV export | Built client-side by paging the full filtered result set |

10.3 itself has its own four-part internal structure worth its own codes if this section becomes
the focus of the layout discussion:

| Code | Part | Fields |
|---|---|---|
| 10.3.1 | Cash Inserted | Bills, Coins, Total Cash, Machine Fee, Purchase Amount (fiat) |
| 10.3.2 | Bitcoin Payout | Purchase Amount (sats), Mining/Routing Fee, User Receives, Actually Sent, BTC Price, Remaining Balance, Time to Fulfillment |
| 10.3.3 | QR Code Presented | The address/invoice scanned |
| 10.3.4 | Transaction Reference | On-chain txid (linked to mempool.space) or Lightning payment ID |

### 11. Media

| Code | Subsection | What it is |
|---|---|---|
| 11.1 | Add a video | Upload an `.mp4` (≤100MB) |
| 11.2 | Library | Existing videos — enable/disable, delete |

### 12. K1 Module

| Code | Subsection | What it is |
|---|---|---|
| 12.1 | Serial status | Last nonce/QR/coin/bill pulse, connection state |
| 12.2 | Hardware controls | Coin/Bill/QR acceptor + Debug Mode toggles, for bench testing |
| 12.3 | Serial log | Live raw serial output, shown when Debug Mode is on |

### 13. Software

| Code | Subsection | What it is |
|---|---|---|
| 13.1 | Current version | Installed version + release info |
| 13.2 | Updates | Check for update, start/track a download |

### 14. WiFi

| Code | Subsection | What it is |
|---|---|---|
| 14.1 | Current connection | SSID/IP/connection status (read-only — network changes happen on the kiosk itself) |

## 15. Operator Identity — `/settings`

The operator's own identity, as a reference/export surface (not an editor — the label is
permanent once set).

| Code | Subsection | What it is |
|---|---|---|
| 15.1 | Identity summary | npub + QR, name, signing method (local key vs. browser extension) |
| 15.2 | Backup | Export the identity — plus known kiosks and relays — as a passphrase-encrypted file |

## 16. Nostr Relays — `/settings/relays`

Portal-wide relay registry (distinct from any one kiosk's own relay list in §5.3).

| Code | Subsection | What it is |
|---|---|---|
| 16.1 | Known relays | Every relay the portal has seen, live connection status, per-relay enable/disable, kiosk-count in use |
| 16.2 | Add a relay | Register + test a new relay URL |

## 17. About — `/settings/about`

Static trust-model explainer.

| Code | Subsection | What it is |
|---|---|---|
| 17.1 | Version/build badge | Below the title |
| 17.2 | Explainer sections | Control Begins With the Machine → The Portal Is a Client, Not a Management Server → Communication Through Nostr → Where Your Data Lives → Why We Designed It This Way |

## 18–19. Global / persistent chrome

Not a page — present across every screen in §1–17.

| Code | Subsection | What it is |
|---|---|---|
| 18.1 | Brand + language switch | Logo/title, EN/ES toggle — visible even on the locked/onboarding screen |
| 18.2 | Queued-commands indicator | Count of commands still awaiting kiosk confirmation |
| 18.3 | Identity menu | Link to §15/§16/§17, lock-identity action |
| 19 | Toast stack | Bottom-corner notifications for queued/applied/failed commands, from anywhere in the app |

---

## Quick index

1 Onboarding · 2 Enrollment · 3 Fleet Dashboard · 4 Add Kiosk · 5 Overview · 6 Configuration ·
7 Wallet Reset · 8 Liquidity · 9 Diagnostics · 10 Transactions · 11 Media · 12 K1 Module ·
13 Software · 14 WiFi · 15 Operator Identity · 16 Nostr Relays · 17 About · 18 Top Bar · 19 Toasts
