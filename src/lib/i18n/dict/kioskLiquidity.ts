const en = {
  notSupportedFeature: 'Liquidity',
  sectionTitle: 'Liquidity',
  lightningTitle: 'Lightning',
  onchainTitle: 'On-chain',
  lightningAddressNote: 'QR is generated in your browser from the address — the kiosk only sends the text.',
  onchainAddressNote: 'Send only bitcoin to this address. Top-ups appear after the kiosk next checks its wallet.',
  noAddress: (title: string) => `No ${title.toLowerCase()} address available right now.`,
  rescan: {
    inProgress: (checked: string) => `Rescan in progress — ${checked} addresses checked`,
    retry: (n: number) => ` · retry ${n}`,
    nextAttempt: (seconds: number) => ` · next attempt in ${seconds}s`,
    starting: 'Starting…',
    fullRescan: 'Full rescan',
    note: 'Re-checks the whole address history — only if something looks wrong. Progress is shown while it runs.',
    startedMessage: 'Rescan started on the kiosk.',
    noAnswerMessage: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why.",
    rejectedMessage: (error: string) => `The kiosk rejected it: ${error}`,
  },
  resync: {
    starting: 'Resyncing…',
    resyncBalance: 'Resync Balance',
    note: "Forces a real check instead of the cached reading — use if the balance looks wrong and hasn't corrected itself.",
    doneMessage: 'Balance resynced.',
    noAnswerMessage: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why.",
    rejectedMessage: (error: string) => `The kiosk rejected it: ${error}`,
  },
}

const es: typeof en = {
  notSupportedFeature: 'Liquidez',
  sectionTitle: 'Liquidez',
  lightningTitle: 'Lightning',
  onchainTitle: 'En cadena',
  lightningAddressNote: 'El QR se genera en tu navegador a partir de la dirección — el kiosco solo envía el texto.',
  onchainAddressNote: 'Envía solo bitcoin a esta dirección. Los depósitos aparecen después de que el kiosco revise su billetera la próxima vez.',
  noAddress: (title: string) => `No hay dirección ${title.toLowerCase()} disponible en este momento.`,
  rescan: {
    inProgress: (checked: string) => `Reescaneo en progreso — ${checked} direcciones verificadas`,
    retry: (n: number) => ` · reintento ${n}`,
    nextAttempt: (seconds: number) => ` · próximo intento en ${seconds}s`,
    starting: 'Iniciando…',
    fullRescan: 'Reescaneo completo',
    note: 'Vuelve a verificar todo el historial de direcciones — solo si algo parece incorrecto. El progreso se muestra mientras se ejecuta.',
    startedMessage: 'Reescaneo iniciado en el kiosco.',
    noAnswerMessage: 'Sin respuesta — el kiosco puede estar inalcanzable en este momento. Deliberadamente no dice por qué.',
    rejectedMessage: (error: string) => `El kiosco lo rechazó: ${error}`,
  },
  resync: {
    starting: 'Resincronizando…',
    resyncBalance: 'Resincronizar Saldo',
    note: 'Fuerza una verificación real en lugar de la lectura en caché — úsalo si el saldo se ve incorrecto y no se ha corregido solo.',
    doneMessage: 'Saldo resincronizado.',
    noAnswerMessage: 'Sin respuesta — el kiosco puede estar inalcanzable en este momento. Deliberadamente no dice por qué.',
    rejectedMessage: (error: string) => `El kiosco lo rechazó: ${error}`,
  },
}

const kioskLiquidity = { en, es } as const
export default kioskLiquidity
