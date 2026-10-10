const en = {
  notSupportedFeature: 'Wallet reset',
  sectionTitle: 'Wallet reset',
  pending: {
    strong: 'A reset request is pending.',
    rest: "Someone still has to confirm it on the kiosk's own screen before anything happens.",
    checkAgain: 'Check again',
  },
  done: {
    pill: 'Reset completed',
    desc: 'The kiosk reports its wallet reset as done. A new wallet can now be set up on the machine.',
  },
  dangerZone: {
    heading: 'Danger zone',
    para1Prefix: 'Resets the kiosk to a pre-wallet state so a different wallet can be set up on the machine. Any remaining balance is',
    para1Strong: 'permanently lost',
    para2Prefix: 'This page can only',
    para2Strong: 'request',
    para2Suffix: "the reset — someone still has to confirm it on the kiosk's own screen before anything happens.",
    notAvailable: "Requesting a reset isn't available on this kiosk's installed software version — only the status can be read from here.",
    readingBalance: 'Reading the current balance…',
    currentBalance: (sats: string) => `Current total balance: ${sats} sats. Type the exact amount to confirm you understand it will be lost.`,
    emptyWallet: 'Both wallets are empty — no balance will be lost. You can request the reset directly.',
    couldNotRead:
      "Couldn't read the current balance from the kiosk. If you continue, type the exact total balance in sats — the kiosk itself rejects the request if the amount doesn't match.",
    balancePlaceholder: 'Balance in sats',
    balanceAriaLabel: 'Exact balance in sats',
    requesting: 'Requesting…',
    requestButton: 'Request wallet reset',
    queuedMessage: "Queued — the kiosk will register the request when it's back on its home screen.",
    noAnswerMessage: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why. Nothing was requested.",
    rejectedMessage: (error: string) => `The kiosk rejected the request: ${error}`,
  },
}

const es: typeof en = {
  notSupportedFeature: 'Restablecer billetera',
  sectionTitle: 'Restablecer billetera',
  pending: {
    strong: 'Hay una solicitud de restablecimiento pendiente.',
    rest: 'Alguien todavía tiene que confirmarla en la propia pantalla del kiosco antes de que ocurra algo.',
    checkAgain: 'Verificar de nuevo',
  },
  done: {
    pill: 'Restablecimiento completado',
    desc: 'El kiosco informa que su restablecimiento de billetera está hecho. Ahora se puede configurar una nueva billetera en la máquina.',
  },
  dangerZone: {
    heading: 'Zona de peligro',
    para1Prefix: 'Restablece el kiosco a un estado previo a la billetera para que se pueda configurar una billetera diferente en la máquina. Cualquier saldo restante se',
    para1Strong: 'pierde permanentemente',
    para2Prefix: 'Esta página solo puede',
    para2Strong: 'solicitar',
    para2Suffix: 'el restablecimiento — alguien todavía tiene que confirmarlo en la propia pantalla del kiosco antes de que ocurra algo.',
    notAvailable: 'Solicitar un restablecimiento no está disponible en la versión de software instalada en este kiosco — desde aquí solo se puede leer el estado.',
    readingBalance: 'Leyendo el saldo actual…',
    currentBalance: (sats: string) => `Saldo total actual: ${sats} sats. Escribe el monto exacto para confirmar que entiendes que se perderá.`,
    emptyWallet: 'Ambas billeteras están vacías — no se perderá ningún saldo. Puedes solicitar el restablecimiento directamente.',
    couldNotRead:
      'No se pudo leer el saldo actual del kiosco. Si continúas, escribe el saldo total exacto en sats — el propio kiosco rechaza la solicitud si el monto no coincide.',
    balancePlaceholder: 'Saldo en sats',
    balanceAriaLabel: 'Saldo exacto en sats',
    requesting: 'Solicitando…',
    requestButton: 'Solicitar restablecimiento de billetera',
    queuedMessage: 'En cola — el kiosco registrará la solicitud cuando vuelva a su pantalla de inicio.',
    noAnswerMessage: 'Sin respuesta — el kiosco puede estar inalcanzable en este momento. Deliberadamente no dice por qué. No se solicitó nada.',
    rejectedMessage: (error: string) => `El kiosco rechazó la solicitud: ${error}`,
  },
}

const kioskWalletReset = { en, es } as const
export default kioskWalletReset
