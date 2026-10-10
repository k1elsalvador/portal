const en = {
  title: 'Your operator identity',
  intro:
    "This key signs every command you send to a kiosk. It's shown here as a reference — for example to cross-check against a kiosk's trusted-administrator list. Becoming an administrator of a new kiosk happens only via an invite link created on that kiosk's own configuration screen.",
  nameLabel: 'Name',
  signingViaLabel: 'Signing via',
  signingViaExtension: 'Browser extension (NIP-07)',
  signingViaLocal: 'Locally stored, passphrase-encrypted key',
  keyLocalOnlyNote: "Your key lives only in this browser — it isn't backed up, synced, or recoverable through any account.",
  labelNotEditableNote:
    " The name isn't editable once set — kiosks that trust you cache it against your key in their own admin list, and letting it drift here would leave that cached copy stale.",
  backup: {
    heading: 'Backup',
    desc: 'Export this identity — along with your known kiosks and relays — as a file you can restore in another browser. The key inside stays encrypted with your passphrase — the file is useless without it.',
    exportButton: 'Export backup file…',
    passphrasePlaceholder: 'Passphrase',
    checking: 'Checking…',
    download: 'Download',
    cancel: 'Cancel',
    wrongPassphrase: 'Wrong passphrase.',
    downloaded: 'Backup downloaded.',
  },
}

const es: typeof en = {
  title: 'Tu identidad de operador',
  intro:
    'Esta llave firma cada comando que envías a un kiosco. Se muestra aquí como referencia — por ejemplo, para verificarla contra la lista de administradores de confianza de un kiosco. Convertirte en administrador de un nuevo kiosco solo ocurre mediante un enlace de invitación creado desde la propia pantalla de configuración de ese kiosco.',
  nameLabel: 'Nombre',
  signingViaLabel: 'Firma mediante',
  signingViaExtension: 'Extensión del navegador (NIP-07)',
  signingViaLocal: 'Llave guardada localmente, cifrada con frase de contraseña',
  keyLocalOnlyNote: 'Tu llave vive solo en este navegador — no se respalda, sincroniza ni se puede recuperar a través de ninguna cuenta.',
  labelNotEditableNote:
    ' El nombre no se puede editar una vez definido — los kioscos que confían en ti lo guardan en caché junto a tu llave en su propia lista de administradores, y dejar que cambie aquí dejaría esa copia en caché desactualizada.',
  backup: {
    heading: 'Respaldo',
    desc: 'Exporta esta identidad — junto con tus kioscos y relés conocidos — como un archivo que puedes restaurar en otro navegador. La llave dentro permanece cifrada con tu frase de contraseña — el archivo es inútil sin ella.',
    exportButton: 'Exportar archivo de respaldo…',
    passphrasePlaceholder: 'Frase de contraseña',
    checking: 'Verificando…',
    download: 'Descargar',
    cancel: 'Cancelar',
    wrongPassphrase: 'Frase de contraseña incorrecta.',
    downloaded: 'Respaldo descargado.',
  },
}

export default { en, es } as const
