const ordinalsEn = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const ordinalsEs = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo']

const en = {
  invitationTitle: 'Remote management invitation',
  invalidLinkErrorPre: 'This link is missing or has an invalid ',
  invalidLinkErrorPost:
    " parameter. Ask the kiosk operator for a fresh invite link from the kiosk's own configuration screen.",
  noRelayError:
    "This link doesn't specify any relay to send the request through, so it can't work — the kiosk's own configuration screen refuses to generate a link like this unless it has at least one relay enabled. Ask the operator to enable a relay on the kiosk and share a fresh link.",
  insecureRelayError:
    "This link lists a relay that isn't a secure wss:// address, so it can't be used. Ask the kiosk operator for a fresh invite link from the kiosk's own configuration screen.",
  formIntro: 'A kiosk operator wants to make you a remote administrator. Fill in your name and send the request.',
  formIntroLocked: 'A kiosk operator wants to make you a remote administrator. Unlock your key and send the request.',
  checkingText: 'Checking whether you already know this kiosk…',
  approvedPill: "You're approved",
  alreadyEnrolledPill: 'Already enrolled',
  approvedBody: 'The operator approved your request on the kiosk — you can manage it remotely now.',
  alreadyEnrolledBody: "You're already a trusted administrator of this kiosk.",
  goToKiosk: 'Go to kiosk',
  defaultKioskLabel: (hex8: string) => `Kiosk ${hex8}`,
  // The label pre-filled for a kiosk that isn't in the list yet: "My first K1", "My second K1", ...
  nextKioskLabel: (n: number) => (ordinalsEn[n - 1] ? `My ${ordinalsEn[n - 1]} K1` : `My K1 #${n}`),
  listeningOn: 'Listening on',
  timingMattersStrong: 'Timing matters.',
  timingMattersBody:
    'The kiosk only listens for this request while its configuration screen is open on-site. If that screen gets closed first, the request quietly goes nowhere — no error comes back to either side.',
  kioskLabelFieldLabel: 'Kiosk label',
  kioskLabelFieldNote: ' (for your own kiosk list)',
  kioskLabelPlaceholder: 'e.g. Hotel Krone — Lobby',
  yourNameFieldLabel: 'Your name',
  yourNameFieldNote: ' (shown to the operator)',
  yourNamePlaceholder: 'e.g. Maria (office)',
  yourIdentityLabel: 'Your identity',
  newKeyTag: 'New key',
  lockedTag: 'Locked',
  newKeyHint: "A new key was created in this browser. You'll protect it with a passphrase after the kiosk approves you.",
  importedKeyHint: "This key is only held in this page for now. You'll protect it with a passphrase after the kiosk approves you.",
  passphraseToUnlock: 'Passphrase to unlock',
  passphraseToUnlockPlaceholder: 'Your passphrase',
  advanced: 'Advanced',
  advKioskTitle: 'Kiosk',
  advKioskNpub: 'Kiosk npub',
  advIdentityTitle: 'Identity',
  importKeyTitle: 'Import a key',
  importKeyDesc: 'Use an nsec you already have.',
  importKeyLabel: 'Private key (nsec)',
  importKeyPlaceholder: 'nsec1…',
  importKeyNote: "It stays in this browser. You'll set a passphrase after approval.",
  useThisKey: 'Use this key',
  extensionTitle: 'Use a browser extension',
  extensionDescAvailable: 'Sign with a NIP-07 extension. Your key never enters this page.',
  extensionDescUnavailable: 'No NIP-07 extension detected in this browser.',
  restoreTitle: 'Restore a backup',
  restoreDesc: 'Load a K1 Portal identity backup file.',
  restoreFileLabel: 'Backup file',
  restorePassphraseLabel: 'Backup passphrase',
  restoreChooseFile: 'Choose a backup file first',
  restoreAction: 'Restore',
  sending: 'Sending…',
  sendAdminRequest: 'Send admin request',
  sharesKeyNote:
    'This shares your public key with the kiosk. Someone at the kiosk still has to approve you on its touch screen.',
  waitingTitle: "Request sent — waiting for approval on the kiosk's touch screen",
  waitingBody:
    'This can take a little while — this page checks automatically. If nothing happens, the configuration screen on the kiosk may have been closed before anyone approved — the request is gone in that case. Ask the person at the kiosk to reopen it, then send again.',
  waitingUnsavedKeyNote:
    'Keep this page open. Your new key is only held here until you protect it with a passphrase, so reloading or closing this tab now would lose it.',
  sendAgain: 'Send again',
  timedOutBody: (minutes: number) =>
    `No approval after ${minutes} minutes. The operator may have closed the configuration screen before approving — the request is gone in that case, with no error on either side. Ask for the screen to be reopened, then try again.`,
  tryAgain: 'Try again',
  back: 'Back',
  protectTitle: 'Protect your key',
  protectBody: 'Choose a passphrase. It encrypts your key in this browser, and you will need it every time you come back.',
  protectAction: 'Protect key',
}

const es: typeof en = {
  invitationTitle: 'Invitación de administración remota',
  invalidLinkErrorPre: 'A este enlace le falta un parámetro ',
  invalidLinkErrorPost:
    ' válido, o lo tiene incorrecto. Pide al operador del kiosco un enlace de invitación nuevo desde la pantalla de configuración del kiosco.',
  noRelayError:
    'Este enlace no especifica ningún relé para enviar la solicitud, así que no puede funcionar — la propia pantalla de configuración del kiosco no genera un enlace así a menos que tenga al menos un relé habilitado. Pide al operador que habilite un relé en el kiosco y comparta un enlace nuevo.',
  insecureRelayError:
    'Este enlace incluye un relé que no es una dirección segura wss://, así que no se puede usar. Pide al operador del kiosco un enlace de invitación nuevo desde la pantalla de configuración del kiosco.',
  formIntro: 'Un operador de kiosco quiere convertirte en administrador remoto. Escribe tu nombre y envía la solicitud.',
  formIntroLocked:
    'Un operador de kiosco quiere convertirte en administrador remoto. Desbloquea tu llave y envía la solicitud.',
  checkingText: 'Verificando si ya conoces este kiosco…',
  approvedPill: 'Fuiste aprobado',
  alreadyEnrolledPill: 'Ya inscrito',
  approvedBody: 'El operador aprobó tu solicitud en el kiosco — ya puedes administrarlo de forma remota.',
  alreadyEnrolledBody: 'Ya eres un administrador de confianza de este kiosco.',
  goToKiosk: 'Ir al kiosco',
  defaultKioskLabel: (hex8: string) => `Kiosco ${hex8}`,
  nextKioskLabel: (n: number) => (ordinalsEs[n - 1] ? `Mi ${ordinalsEs[n - 1]} K1` : `K1 n.º ${n}`),
  listeningOn: 'Escuchando en',
  timingMattersStrong: 'El tiempo importa.',
  timingMattersBody:
    'El kiosco solo escucha esta solicitud mientras su pantalla de configuración esté abierta en el sitio. Si esa pantalla se cierra antes, la solicitud simplemente no llega a ningún lado — no se devuelve ningún error a ninguno de los dos lados.',
  kioskLabelFieldLabel: 'Etiqueta del kiosco',
  kioskLabelFieldNote: ' (para tu propia lista de kioscos)',
  kioskLabelPlaceholder: 'ej. Hotel Krone — Lobby',
  yourNameFieldLabel: 'Tu nombre',
  yourNameFieldNote: ' (se muestra al operador)',
  yourNamePlaceholder: 'ej. María (oficina)',
  yourIdentityLabel: 'Tu identidad',
  newKeyTag: 'Llave nueva',
  lockedTag: 'Bloqueada',
  newKeyHint:
    'Se creó una llave nueva en este navegador. La protegerás con una frase de contraseña cuando el kiosco te apruebe.',
  importedKeyHint:
    'Por ahora esta llave solo está en esta página. La protegerás con una frase de contraseña cuando el kiosco te apruebe.',
  passphraseToUnlock: 'Frase de contraseña para desbloquear',
  passphraseToUnlockPlaceholder: 'Tu frase de contraseña',
  advanced: 'Avanzado',
  advKioskTitle: 'Kiosco',
  advKioskNpub: 'npub del kiosco',
  advIdentityTitle: 'Identidad',
  importKeyTitle: 'Importar una llave',
  importKeyDesc: 'Usa un nsec que ya tengas.',
  importKeyLabel: 'Llave privada (nsec)',
  importKeyPlaceholder: 'nsec1…',
  importKeyNote: 'Se queda en este navegador. Elegirás una frase de contraseña después de la aprobación.',
  useThisKey: 'Usar esta llave',
  extensionTitle: 'Usar una extensión del navegador',
  extensionDescAvailable: 'Firma con una extensión NIP-07. Tu llave nunca llega a esta página.',
  extensionDescUnavailable: 'No se detectó ninguna extensión NIP-07 en este navegador.',
  restoreTitle: 'Restaurar una copia de seguridad',
  restoreDesc: 'Carga un archivo de copia de seguridad de identidad de K1 Portal.',
  restoreFileLabel: 'Archivo de copia de seguridad',
  restorePassphraseLabel: 'Frase de contraseña de la copia',
  restoreChooseFile: 'Primero elige un archivo de copia de seguridad',
  restoreAction: 'Restaurar',
  sending: 'Enviando…',
  sendAdminRequest: 'Enviar solicitud de administrador',
  sharesKeyNote:
    'Esto comparte tu llave pública con el kiosco. Alguien en el kiosco todavía tiene que aprobarte en su pantalla táctil.',
  waitingTitle: 'Solicitud enviada — esperando aprobación en la pantalla táctil del kiosco',
  waitingBody:
    'Esto puede tardar un poco — esta página verifica automáticamente. Si no pasa nada, es posible que la pantalla de configuración del kiosco se haya cerrado antes de que alguien aprobara — en ese caso, la solicitud se pierde. Pide a la persona en el kiosco que la vuelva a abrir y envía de nuevo.',
  waitingUnsavedKeyNote:
    'Mantén esta página abierta. Tu llave nueva solo existe aquí hasta que la protejas con una frase de contraseña, así que recargar o cerrar esta pestaña ahora la perdería.',
  sendAgain: 'Enviar de nuevo',
  timedOutBody: (minutes: number) =>
    `Sin aprobación después de ${minutes} minutos. Es posible que el operador haya cerrado la pantalla de configuración antes de aprobar — en ese caso, la solicitud se pierde, sin ningún error en ninguno de los dos lados. Pide que se vuelva a abrir la pantalla e inténtalo de nuevo.`,
  tryAgain: 'Intentar de nuevo',
  back: 'Atrás',
  protectTitle: 'Protege tu llave',
  protectBody: 'Elige una frase de contraseña. Cifra tu llave en este navegador y la necesitarás cada vez que vuelvas.',
  protectAction: 'Proteger llave',
}

const enroll = { en, es } as const
export default enroll
