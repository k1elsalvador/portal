// DTO shapes mirrored 1:1 from docs/kiosk-protocol/nostr-configuration-contract.schema.json.
// Keep field names/casing exactly as the schema defines them (DeviceConfigDto is PascalCase,
// everything else is camelCase) since these are serialized verbatim over the wire.

export interface PulseDto {
  Pulse: number
  Value: number
}

export type LanguageCode = 'en' | 'es' | 'de' | 'it' | 'jp'

export interface DeviceConfigDto {
  Pulses: PulseDto[]
  BillPulses: PulseDto[]
  Name: string
  /** Server-preserved: the kiosk always overwrites this regardless of what's sent. */
  Model: string
  /** Server-preserved. */
  PublicKey: string
  Brightness: number
  Languages: LanguageCode[]
  Commission: number
  MaximumAmount: number
  Currency: string
  CurrencySymbol: string
  BackgroundImage: string | null
  DebugMode: number
  /** Server-preserved. */
  Status: number
  /** Server-preserved. */
  Id: number
  /** Server-preserved, read-only. */
  SerialCode: string
}

export interface K1StatusDto {
  connected: boolean
  lastNonce: string | null
  timeSinceLastNonce: number | null
  lastQrValue: string | null
  timeSinceLastQrValue: number | null
  lastCoinPulse: number | null
  timeSinceLastCoinPulse: number | null
  lastBillPulse: number | null
  timeSinceLastBillPulse: number | null
  coinEnabled: boolean
  billEnabled: boolean
  qrEnabled: boolean
  debugModeEnabled: boolean
}

export interface LiquidityBalanceDto {
  balanceSats: number
  address: string | null
}

export interface LiquidityDto {
  /** False if no wallet seed has ever been created/restored on this kiosk -- every other field
   * is then a meaningless zero/null, not a genuinely empty wallet. Wallet setup is machine-
   * screen-only, with no Nostr equivalent. */
  walletInitialized: boolean
  lightning: LiquidityBalanceDto
  onchain: LiquidityBalanceDto
  onchainScanProgress: number | null
  onchainRetryAttempt: number | null
  onchainRetryRemainingMs: number | null
}

export interface WifiStatusDto {
  ssid: string | null
  ip: string | null
  connected: boolean
}

export interface SoftwareInfoDto {
  versionName: string
  versionCode: number
  updateAvailable: boolean
  releaseNotes: string
  updateStatus: string
  downloadProgress: number
  downloadSizeBytes: number
}

export interface SoftwareUpdateCheckResultDto {
  available: boolean
  releaseNotes: string
}

export interface NostrAdminDto {
  pubkeyHex: string
  label: string
  /** Epoch ms. Set for a trusted admin, null for a pending request. */
  addedAt: number | null
  /** Epoch ms. Set for a pending request, null for a trusted admin. */
  requestedAt: number | null
  /** Epoch ms of the last validly-signed, trusted event received from this pubkey. */
  lastSeenAt?: number | null
}

export interface RelayStatusDto {
  url: string
  enabled: boolean
  isDefault: boolean
  connected: boolean
}

export interface NostrStatusDto {
  publicKeyHex: string
  npub: string
  enabled: boolean
  relays: RelayStatusDto[]
  /** True if at least one enabled relay is currently connected. */
  connected: boolean
  /** This portal's configured base URL (home page, not /enroll). */
  portalUrl: string
  admins: NostrAdminDto[]
  pendingAdminRequest: NostrAdminDto | null
  appVersionName: string
  appVersionCode: number
  /** See "Capability discovery" in nostr-configuration-contract.md. */
  supportedMethods: string[]
}

export interface PriceStatusDto {
  /** The price API's base URL. */
  source: string
  /** 1 BTC = `rate` `currency` -- the same non-BTC entry the exchange-rate conversion itself
   * reads out of GET /ExchangeRates/{currency}. */
  rate: number | null
  currency: string | null
  /** Epoch ms of the last successful read. */
  lastReadAtMs: number | null
}

export interface FeeStatusDto {
  satPerVbyte: number | null
  /** The answering `ChainDataSource.label` -- see `PurchaseRecord.broadcastSource`. */
  source: string | null
  /** Epoch ms of this read -- always fresh, taken live at the moment `status.get` was called (no
   * cache, unlike `price`/`update`). */
  lastReadAtMs: number | null
}

export interface UpdateStatusDto {
  /** check_update.json's URL. */
  source: string
  /** Null until the first successful background check since app start. */
  latestVersionCode: number | null
  currentVersionCode: number
  lastCheckedAtMs: number | null
}

/** Result of `status.get` -- see docs/kiosk-protocol/nostr-configuration-contract.md. `price`/
 * `onchainFee` are null only when that source has never successfully answered since the kiosk
 * last started (fresh install, never-yet-run poll) -- not on a merely-stale-but-once-successful
 * reading. `update` is always present; its own fields carry the same null-until-first-check
 * meaning. */
export interface SystemStatusDto {
  price: PriceStatusDto | null
  onchainFee: FeeStatusDto | null
  update: UpdateStatusDto
}

export interface CashInsertionEvent {
  isCoin: boolean
  amount: number
}

export type TransactionPath = 'ON_CHAIN' | 'LIGHTNING'
export type TransactionStatus = 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'PENDING' | 'ABANDONED'

export interface PurchaseRecord {
  id: number
  /** Epoch ms. */
  timestamp: number
  fiatAmount: number
  currency: string
  commissionRate: number
  /** Fiat per sat -- raw stored rate, near-zero and unit-ambiguous on its own. Null for a pre-scan
   * abandonment. */
  exchangeRate: number | null
  /** `exchangeRate` expressed as the price of 1 BTC in `currency` (`exchangeRate * 1e8`) -- quoted
   * the way every exchange quotes it, unlike the raw fiat-per-sat `exchangeRate`. Null under the
   * same condition as `exchangeRate`. */
  btcPriceFiat: number | null
  /** The machine's commission as a cash amount: `fiatAmount * commissionRate / 100`. */
  machineFeeFiat: number
  /** Cash amount actually converted to sats, after the machine fee: `fiatAmount - machineFeeFiat`. */
  amountToSendFiat: number
  satsAmount: number | null
  /** What the payment rail actually confirmed was paid -- can differ from `satsAmount` since an
   * LNURL/lightning-address invoice is only checked against the deposit within a tolerance band.
   * Null for on-chain rows and for rows where the payment never resolved an amount. */
  actualSatsAmount: number | null
  /** `satsAmount - feeSats`, floored at 0 -- the deterministic quote, distinct from
   * `actualSatsAmount` above. Null iff `satsAmount` is null. */
  userReceivesSats: number | null
  path: TransactionPath | null
  /** Address or invoice scanned. */
  destination: string | null
  /** Mining/routing fee -- not the machine's commission. */
  feeSats: number | null
  /** txid (on-chain) or Breez Payment.id (Lightning). */
  paymentReference: string | null
  status: TransactionStatus
  errorMessage: string | null
  cashInsertion: CashInsertionEvent[]
  balanceAfterSats: number | null
  /** Epoch ms when this row reached a terminal state (SUCCESS/FAILED). Null if not yet resolved. */
  fulfilledAtMs: number | null
  /** Which chain-data source actually broadcast this on-chain payout (its label -- e.g.
   * "bitcoin-nostr-bridge", "mempool.space", or an admin-configured bridge's own label). Null for
   * Lightning rows, any row that never broadcast, and any on-chain row recorded before this field
   * existed -- see the kiosk app's own "BRIDGE-CONTRACT built.md" (not mirrored in this repo). */
  broadcastSource: string | null
}

export interface TransactionHistoryPage {
  items: PurchaseRecord[]
  totalCount: number
  page: number
  pageSize: number
}

/** Incoming-payment status. Show COMPLETED as "Received"; on-chain PENDING means unconfirmed
 * when the kiosk last checked. Deliberately a different set from TransactionStatus. */
export type IncomingPaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED'

/** A payment received *into* one of the kiosk's wallets (e.g. an operator liquidity top-up) --
 * the counterpart of PurchaseRecord, which records customer payouts *out*. */
export interface IncomingPayment {
  /** Opaque, stable key ("onchain:<txid>:<vout>" / "ln:<paymentId>"). De-dupe on it; don't parse it. */
  id: string
  path: TransactionPath
  amountSats: number
  /** Lightning only: fee the wallet paid to receive. */
  feeSats: number | null
  /** Epoch ms. Lightning: when received. On-chain: when a kiosk wallet scan first *detected* the
   * output (normally minutes after the deposit) -- not the deposit time itself. */
  timestamp: number
  status: IncomingPaymentStatus
  /** On-chain txid, or Lightning payment id. */
  reference: string
  /** On-chain output index. */
  vout: number | null
  /** On-chain receive address it landed on. */
  address: string | null
  /** Lightning only: LIGHTNING / SPARK / DEPOSIT / TOKEN / WITHDRAW / UNKNOWN. */
  method: string | null
  /** Lightning only: invoice description and/or "Comment: <LNURL comment>", truncated to 200 chars.
   * **Payer-controlled and untrusted** -- render as text only (React escapes it), and neutralize
   * spreadsheet formulas before it goes into a CSV. */
  note: string | null
  /** On-chain only: when the output was first seen confirmed. */
  confirmedAtMs: number | null
  /** On-chain only: already in the wallet when the kiosk started tracking incoming payments, so
   * `timestamp` is when it was first detected, not the deposit date. */
  isBackfill: boolean
}

export interface IncomingPaymentPage {
  /** Newest first. */
  items: IncomingPayment[]
  totalCount: number
  /** Sum of COMPLETED items matching the filter across *all* pages. */
  completedSats: number
  page: number
  pageSize: number
}

export interface DashboardDayVolume {
  dateEpochDay: number
  onchainFiat: number
  lightningFiat: number
}

export interface DashboardFeeDay {
  dateEpochDay: number
  cumulativeFeeFiat: number
}

export interface DashboardTransactionMetrics {
  /** 7 entries. */
  volumeByDay: DashboardDayVolume[]
  /** 30 entries. */
  feeSeries: DashboardFeeDay[]
}

export interface MediaFileInfo {
  name: string
  sizeBytes: number
  durationMs: number | null
  enabled: boolean
  lastPlayed: boolean
}

export interface OkAck {
  ok: true
}

export interface VolumeSetParams {
  percent: number
}

export interface VolumeGetResult {
  percent: number
}

export interface MediaListResult {
  files: MediaFileInfo[]
}

export interface MediaSetEnabledParams {
  name: string
  enabled: boolean
}

export interface MediaDeleteParams {
  name: string
}

export interface MediaAddFromUrlParams {
  url: string
  filename: string
}

export type K1Command = 'CoinOn' | 'CoinOff' | 'BillOn' | 'BillOff' | 'QrOn' | 'QrOff' | 'DebugOn' | 'DebugOff'

export interface K1CommandParams {
  command: K1Command
}

export interface K1CommandResult {
  status: 'SUCCESS' | 'NOT_INITIALIZED' | 'IO_ERROR'
}

export interface K1LogResult {
  /** Last 100 raw serial lines, JSON or plain-text debug output. */
  lines: string[]
}

export interface WalletResetRequestParams {
  /** Required (and checked server-side) unless both wallets are already empty. */
  claimedLossSats?: number | null
}

export interface WalletResetStatusResult {
  state: 'NONE' | 'PENDING' | 'DONE'
}

export interface TransactionsListParams {
  path?: TransactionPath
  status?: TransactionStatus
  /** Epoch ms, inclusive. */
  from?: number
  /** Epoch ms, inclusive. */
  to?: number
  /** 1-based; the kiosk clamps anything lower to 1. */
  page?: number
  pageSize?: number
}

export interface IncomingListParams {
  path?: TransactionPath
  status?: IncomingPaymentStatus
  /** Epoch ms, inclusive. */
  from?: number
  /** Epoch ms, **exclusive** (unlike TransactionsListParams.to). */
  to?: number
  /** 1-based; the kiosk clamps anything lower to 1. */
  page?: number
  /** Default 15, capped kiosk-side at 25 so a page always fits the NIP-44 size limit. */
  pageSize?: number
}

export interface SoftwareDownloadStartResult {
  message: string
}

export interface DiagnosticsLogcatParams {
  /** Default 200, max 500 (kiosk-side). */
  lines?: number
}

export interface LogcatTailDto {
  /** Tail of the kiosk app's own logcat buffer, oldest first. Volatile -- doesn't survive a
   * reboot; use `diagnostics.crashes` for anything that already crashed. */
  lines: string[]
  /** True when the oldest lines were dropped to keep the Response under NIP-44's plaintext ceiling. */
  truncated: boolean
}

export interface CrashEntryDto {
  /** Epoch ms, for sorting/machine use. */
  timestampMs: number
  /** Same instant, ISO-8601 with the kiosk's local UTC offset -- display as-is. */
  timestamp: string
  appVersionName: string
  /** Name of the thread the exception escaped from. */
  thread: string
  /** Fully-qualified exception class name. */
  exception: string
  message: string | null
  /** Summarized: first ~25 frames per cause in the chain, ~6KB max -- not the full trace. */
  stackTrace: string
}

export interface DiagnosticsCrashesResult {
  /** Newest first, at most 5. Persistent across app restarts and reboots. */
  crashes: CrashEntryDto[]
}
