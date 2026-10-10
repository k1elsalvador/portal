const en = {
  title: 'Diagnostics',
  featureName: 'Diagnostics',
  refresh: 'Refresh',
  askAgain: 'Ask again',
  logIsEmpty: '(log is empty)',
  errorAnswered: (message: string) => `The kiosk answered with an error: ${message}`,
  logcat: {
    heading: 'App log',
    linesToFetch: 'Lines to fetch',
    lineCount: (n: number) => `${n} lines`,
    subtext:
      "Tail of the kiosk app's own log, oldest first. Volatile — doesn't survive a reboot; a crash that already happened is in Crashes below instead.",
    fetching: 'Fetching log…',
    noAnswer: "Couldn't fetch the log (no answer).",
    truncated: 'Oldest lines were dropped to fit the response size limit.',
  },
  crashes: {
    heading: 'Crashes',
    subtext: 'Newest first, up to the last 5 — persists across restarts and reboots.',
    fetching: 'Fetching crashes…',
    noAnswer: "Couldn't fetch crashes (no answer).",
    none: 'No crashes recorded.',
    meta: (timestamp: string, version: string, thread: string) => `${timestamp} · v${version} · thread ${thread}`,
  },
}

const es: typeof en = {
  title: 'Diagnóstico',
  featureName: 'Diagnóstico',
  refresh: 'Actualizar',
  askAgain: 'Volver a preguntar',
  logIsEmpty: '(el registro está vacío)',
  errorAnswered: (message: string) => `El kiosco respondió con un error: ${message}`,
  logcat: {
    heading: 'Registro de la app',
    linesToFetch: 'Líneas a obtener',
    lineCount: (n: number) => `${n} líneas`,
    subtext:
      'Últimas líneas del registro propio de la app del kiosco, de más antiguas a más recientes. Volátil — no sobrevive un reinicio; un fallo que ya ocurrió está en Fallos, más abajo.',
    fetching: 'Obteniendo registro…',
    noAnswer: 'No se pudo obtener el registro (sin respuesta).',
    truncated: 'Se descartaron las líneas más antiguas para ajustarse al límite de tamaño de la respuesta.',
  },
  crashes: {
    heading: 'Fallos',
    subtext: 'De más recientes a más antiguos, hasta los últimos 5 — persiste entre reinicios.',
    fetching: 'Obteniendo fallos…',
    noAnswer: 'No se pudieron obtener los fallos (sin respuesta).',
    none: 'No hay fallos registrados.',
    meta: (timestamp: string, version: string, thread: string) => `${timestamp} · v${version} · hilo ${thread}`,
  },
}

const kioskDiagnostics = { en, es } as const
export default kioskDiagnostics
