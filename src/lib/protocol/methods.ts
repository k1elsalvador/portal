import type {
  DeviceConfigDto,
  DiagnosticsCrashesResult,
  DiagnosticsLogcatParams,
  IncomingListParams,
  IncomingPaymentPage,
  K1CommandParams,
  K1CommandResult,
  K1LogResult,
  K1StatusDto,
  LiquidityDto,
  LogcatTailDto,
  MediaAddFromUrlParams,
  MediaDeleteParams,
  MediaListResult,
  MediaSetEnabledParams,
  NostrStatusDto,
  OkAck,
  SoftwareDownloadStartResult,
  SoftwareInfoDto,
  SoftwareUpdateCheckResultDto,
  SystemStatusDto,
  TransactionHistoryPage,
  TransactionsListParams,
  DashboardTransactionMetrics,
  VolumeGetResult,
  VolumeSetParams,
  WalletResetRequestParams,
  WalletResetStatusResult,
  WifiStatusDto,
} from './dtos'

/**
 * One entry per method in the wire contract's `methods` map. `params`/`result` of `undefined`
 * means the method takes/returns nothing (schema's `params: null`). `gated` mirrors the contract's
 * Home Screen gating column -- see docs/kiosk-protocol/nostr-configuration-contract.md.
 */
export interface MethodSpec {
  params: unknown
  result: unknown
  gated: boolean
}

export interface MethodMap {
  'config.get': { params: undefined; result: DeviceConfigDto; gated: false }
  'config.save': { params: DeviceConfigDto; result: DeviceConfigDto; gated: true }

  'volume.get': { params: undefined; result: VolumeGetResult; gated: false }
  'volume.set': { params: VolumeSetParams; result: OkAck; gated: false }
  'volume.test': { params: undefined; result: OkAck; gated: false }

  'media.list': { params: undefined; result: MediaListResult; gated: false }
  'media.setEnabled': { params: MediaSetEnabledParams; result: OkAck; gated: true }
  'media.delete': { params: MediaDeleteParams; result: OkAck; gated: true }
  'media.addFromUrl': { params: MediaAddFromUrlParams; result: OkAck; gated: true }

  'wifi.get': { params: undefined; result: WifiStatusDto; gated: false }

  'k1.status': { params: undefined; result: K1StatusDto; gated: false }
  'k1.command': { params: K1CommandParams; result: K1CommandResult; gated: true }
  'k1.log': { params: undefined; result: K1LogResult; gated: false }
  'k1.log.clear': { params: undefined; result: OkAck; gated: false }

  'liquidity.get': { params: undefined; result: LiquidityDto; gated: false }
  'liquidity.rescan': { params: undefined; result: OkAck; gated: false }
  'liquidity.lightning.resync': { params: undefined; result: LiquidityDto; gated: false }
  'liquidity.lightning.resetCache': { params: undefined; result: LiquidityDto; gated: true }

  'wallet.reset.request': { params: WalletResetRequestParams; result: OkAck; gated: true }
  'wallet.reset.status': { params: undefined; result: WalletResetStatusResult; gated: false }

  'transactions.list': { params: TransactionsListParams | undefined; result: TransactionHistoryPage; gated: false }
  'transactions.dashboard': { params: undefined; result: DashboardTransactionMetrics; gated: false }

  'incoming.list': { params: IncomingListParams | undefined; result: IncomingPaymentPage; gated: false }

  'software.get': { params: undefined; result: SoftwareInfoDto; gated: false }
  'software.check': { params: undefined; result: SoftwareUpdateCheckResultDto; gated: false }
  'software.download.start': { params: undefined; result: SoftwareDownloadStartResult; gated: true }

  'diagnostics.logcat': { params: DiagnosticsLogcatParams | undefined; result: LogcatTailDto; gated: false }
  'diagnostics.crashes': { params: undefined; result: DiagnosticsCrashesResult; gated: false }

  'nostr.status': { params: undefined; result: NostrStatusDto; gated: false }

  'status.get': { params: undefined; result: SystemStatusDto; gated: false }
}

export type MethodName = keyof MethodMap
export type MethodParams<M extends MethodName> = MethodMap[M]['params']
export type MethodResult<M extends MethodName> = MethodMap[M]['result']

export const GATED_METHODS: ReadonlySet<MethodName> = new Set<MethodName>([
  'config.save',
  'media.setEnabled',
  'media.delete',
  'media.addFromUrl',
  'k1.command',
  'liquidity.lightning.resetCache',
  'wallet.reset.request',
  'software.download.start',
])

export const METHOD_NAMES: readonly MethodName[] = [
  'config.get',
  'config.save',
  'volume.get',
  'volume.set',
  'volume.test',
  'media.list',
  'media.setEnabled',
  'media.delete',
  'media.addFromUrl',
  'wifi.get',
  'k1.status',
  'k1.command',
  'k1.log',
  'k1.log.clear',
  'liquidity.get',
  'liquidity.rescan',
  'liquidity.lightning.resync',
  'liquidity.lightning.resetCache',
  'wallet.reset.request',
  'wallet.reset.status',
  'transactions.list',
  'transactions.dashboard',
  'incoming.list',
  'software.get',
  'software.check',
  'software.download.start',
  'diagnostics.logcat',
  'diagnostics.crashes',
  'nostr.status',
  'status.get',
]

export function isGated(method: MethodName): boolean {
  return GATED_METHODS.has(method)
}
