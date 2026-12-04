const en = {
  tabs: {
    overview: 'Overview',
    config: 'Configuration',
    media: 'Media',
    wifi: 'WiFi',
    k1Module: 'K1 Module',
    liquidity: 'Liquidity',
    dataSources: 'Data Sources',
    transactions: 'Transactions',
    incoming: 'Incoming payments',
    software: 'Software',
    diagnostics: 'Diagnostics',
    walletReset: 'Wallet reset',
  },
  allKiosks: '← All kiosks',
  notSupportedTitle: "Not supported by this kiosk's installed software",
  sectionsAriaLabel: 'Sections',
  checking: 'Checking…',
  responding: 'Responding',
  lastKnown: 'Last known',
  noResponseYet: 'No response yet',
  noRelaysEnabledTitle: 'No relays enabled.',
  noRelaysEnabledBodyPrefix: ' Every relay is turned off in ',
  noRelaysEnabledLink: 'Nostr relays',
  noRelaysEnabledBodySuffix: '. Nothing will reach any kiosk, this one included, until at least one is re-enabled.',
  waitingFor: (what: string) =>
    `Waiting for ${what}. Kiosks can take up to 15 seconds to reply — longer if they're busy with a customer.`,
  defaultWaitingWhat: 'an answer',
  noResponseBody:
    "The kiosk didn't answer. It might be offline, have remote management turned off, be listening on different relays — or this key may not be trusted on it. The kiosk deliberately doesn't say which.",
  askAgain: 'Ask again',
  errorPrefix: (message: string) => `The kiosk answered with an error: ${message}`,
  tryAgain: 'Try again',
  notSupportedBody: (feature: string) =>
    `${feature} isn't available on this kiosk's installed software version. It becomes available after the kiosk is updated — this is different from a feature that's merely disabled.`,
  walletNotInitialized:
    "This machine's wallet hasn't been created yet. Setting one up — creating a new wallet or restoring from seed words — can only be done from the kiosk's own screen; there's no remote equivalent. Balances and reset controls will appear here once a wallet exists.",
}

const es: typeof en = {
  tabs: {
    overview: 'Resumen',
    config: 'Configuración',
    media: 'Medios',
    wifi: 'Wi-Fi',
    k1Module: 'Módulo K1',
    liquidity: 'Liquidez',
    dataSources: 'Fuentes de Datos',
    transactions: 'Transacciones',
    incoming: 'Pagos recibidos',
    software: 'Software',
    diagnostics: 'Diagnóstico',
    walletReset: 'Restablecer billetera',
  },
  allKiosks: '← Todos los kioscos',
  notSupportedTitle: 'No compatible con el software instalado en este kiosco',
  sectionsAriaLabel: 'Secciones',
  checking: 'Verificando…',
  responding: 'Respondiendo',
  lastKnown: 'Último dato conocido',
  noResponseYet: 'Sin respuesta todavía',
  noRelaysEnabledTitle: 'No hay relés habilitados.',
  noRelaysEnabledBodyPrefix: ' Todos los relés están desactivados en ',
  noRelaysEnabledLink: 'Relés de Nostr',
  noRelaysEnabledBodySuffix: '. No se podrá contactar a ningún kiosco, incluido este, hasta que se reactive al menos uno.',
  waitingFor: (what: string) =>
    `Esperando ${what}. Los kioscos pueden tardar hasta 15 segundos en responder — más si están ocupados con un cliente.`,
  defaultWaitingWhat: 'una respuesta',
  noResponseBody:
    'El kiosco no respondió. Puede estar sin conexión, tener la gestión remota desactivada, estar escuchando en otros relés — o esta llave podría no ser de confianza en él. El kiosco deliberadamente no indica cuál es el caso.',
  askAgain: 'Preguntar de nuevo',
  errorPrefix: (message: string) => `El kiosco respondió con un error: ${message}`,
  tryAgain: 'Intentar de nuevo',
  notSupportedBody: (feature: string) =>
    `${feature} no está disponible en la versión de software instalada en este kiosco. Estará disponible después de actualizar el kiosco — esto es distinto de una función simplemente desactivada.`,
  walletNotInitialized:
    'La billetera de esta máquina todavía no se ha creado. Configurarla — crear una nueva billetera o restaurarla desde las palabras semilla — solo puede hacerse desde la pantalla del kiosco; no hay un equivalente remoto. Los saldos y los controles de restablecimiento aparecerán aquí una vez que exista una billetera.',
}

const kioskDetail = { en, es } as const
export default kioskDetail
