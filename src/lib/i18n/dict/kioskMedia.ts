const en = {
  title: 'Media',
  featureName: 'Media',
  noAnswer: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why.",
  rejected: (message: string) => `The kiosk rejected it: ${message}`,
  addVideo: {
    trackLabel: 'Add video',
    heading: 'Add a video',
    subtext:
      "Videos can't be sent over relays, so instead of uploading a file you give the kiosk a link — it downloads the video itself over its own connection.",
    videoUrlLabel: 'Video URL',
    urlPlaceholder: 'https://…/promo.mp4',
    saveAsLabel: 'Save as',
    filenamePlaceholder: 'promo-summer.mp4',
    sending: 'Sending…',
    askToDownload: 'Ask kiosk to download',
    queuedText: "Queued — the kiosk accepted the request and will start the download when it's back on its home screen.",
    downloading: 'The kiosk is downloading the video over its own connection.',
    noAnswerNothingQueued: "No answer — the kiosk may be unreachable right now. It deliberately doesn't say why. Nothing was queued.",
  },
  library: {
    heading: 'Library',
    subtext: 'One enabled video plays after each transaction, advancing alphabetically.',
    empty: 'No videos on this kiosk yet.',
    lastPlayed: 'last played',
    enabled: 'Enabled',
    disabled: 'Disabled',
    enable: 'Enable',
    disable: 'Disable',
    delete: 'Delete',
    disableVideo: 'Disable video',
    enableVideo: 'Enable video',
    deleteVideo: 'Delete video',
    confirmDelete: (name: string) => `Delete ${name} from the kiosk? This can't be undone.`,
    queuedApplies: 'Queued — applies when the kiosk is back on its home screen.',
  },
}

const es: typeof en = {
  title: 'Medios',
  featureName: 'Medios',
  noAnswer: 'Sin respuesta — es posible que el kiosco no esté disponible ahora mismo. Deliberadamente no dice por qué.',
  rejected: (message: string) => `El kiosco lo rechazó: ${message}`,
  addVideo: {
    trackLabel: 'Agregar video',
    heading: 'Agregar un video',
    subtext:
      'Los videos no se pueden enviar por los relés, así que en vez de subir un archivo le das al kiosco un enlace — él mismo descarga el video usando su propia conexión.',
    videoUrlLabel: 'URL del video',
    urlPlaceholder: 'https://…/promo.mp4',
    saveAsLabel: 'Guardar como',
    filenamePlaceholder: 'promo-verano.mp4',
    sending: 'Enviando…',
    askToDownload: 'Pedir al kiosco que lo descargue',
    queuedText: 'En cola — el kiosco aceptó la solicitud y comenzará la descarga cuando vuelva a su pantalla de inicio.',
    downloading: 'El kiosco está descargando el video usando su propia conexión.',
    noAnswerNothingQueued:
      'Sin respuesta — es posible que el kiosco no esté disponible ahora mismo. Deliberadamente no dice por qué. No se puso nada en cola.',
  },
  library: {
    heading: 'Biblioteca',
    subtext: 'Un video habilitado se reproduce después de cada transacción, avanzando alfabéticamente.',
    empty: 'Este kiosco todavía no tiene videos.',
    lastPlayed: 'reproducido por última vez',
    enabled: 'Habilitado',
    disabled: 'Deshabilitado',
    enable: 'Habilitar',
    disable: 'Deshabilitar',
    delete: 'Eliminar',
    disableVideo: 'Deshabilitar video',
    enableVideo: 'Habilitar video',
    deleteVideo: 'Eliminar video',
    confirmDelete: (name: string) => `¿Eliminar ${name} del kiosco? Esta acción no se puede deshacer.`,
    queuedApplies: 'En cola — se aplicará cuando el kiosco vuelva a su pantalla de inicio.',
  },
}

const kioskMedia = { en, es } as const
export default kioskMedia
