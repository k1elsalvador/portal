const en = {
  title: 'Software',
  featureName: 'Software updates',
  noAnswer: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why.",
  errorAnswered: (message: string) => `The kiosk answered with an error: ${message}`,
  rejected: (message: string) => `The kiosk rejected it: ${message}`,
  current: {
    heading: 'Current version',
    version: 'Version',
    build: 'Build',
    updateStatus: 'Update status',
  },
  updates: {
    heading: 'Updates',
    upToDate: 'The kiosk is up to date.',
    trackLabel: 'Software download',
    queuedText: "Queued — the kiosk will start the download when it's back on its home screen.",
    startedFallback: 'The kiosk started downloading the update.',
    noAnswerNothingStarted:
      "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why. Nothing was started.",
    available: 'Update available',
    noUpdateKnown: 'No update known',
    asking: 'Asking…',
    downloadOnKiosk: 'Download on kiosk',
    checking: 'Checking…',
    checkAgain: 'Check again',
    checkForUpdates: 'Check for updates',
    downloading: 'Downloading update…',
    readyToInstall: "Download complete — the operator still needs to approve the install on the kiosk's screen.",
    footerNote:
      "Checking is always safe. Downloading uses the kiosk's own connection, and installing still has to be confirmed on the kiosk's screen.",
  },
}

const es: typeof en = {
  title: 'Software',
  featureName: 'Actualizaciones de software',
  noAnswer: 'Sin respuesta — es posible que el kiosco no esté disponible ahora mismo. Deliberadamente no dice por qué.',
  errorAnswered: (message: string) => `El kiosco respondió con un error: ${message}`,
  rejected: (message: string) => `El kiosco lo rechazó: ${message}`,
  current: {
    heading: 'Versión actual',
    version: 'Versión',
    build: 'Compilación',
    updateStatus: 'Estado de la actualización',
  },
  updates: {
    heading: 'Actualizaciones',
    upToDate: 'El kiosco está actualizado.',
    trackLabel: 'Descarga de software',
    queuedText: 'En cola — el kiosco comenzará la descarga cuando vuelva a su pantalla de inicio.',
    startedFallback: 'El kiosco comenzó a descargar la actualización.',
    noAnswerNothingStarted:
      'Sin respuesta — es posible que el kiosco no esté disponible ahora mismo. Deliberadamente no dice por qué. No se inició nada.',
    available: 'Actualización disponible',
    noUpdateKnown: 'No se conoce ninguna actualización',
    asking: 'Consultando…',
    downloadOnKiosk: 'Descargar en el kiosco',
    checking: 'Comprobando…',
    checkAgain: 'Comprobar de nuevo',
    checkForUpdates: 'Buscar actualizaciones',
    downloading: 'Descargando actualización…',
    readyToInstall: 'Descarga completa — todavía hace falta aprobar la instalación en la pantalla del kiosco.',
    footerNote:
      'Comprobar siempre es seguro. Descargar usa la propia conexión del kiosco, y la instalación todavía debe confirmarse en la pantalla del kiosco.',
  },
}

const kioskSoftware = { en, es } as const
export default kioskSoftware
