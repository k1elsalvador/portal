const en = {
  locked: {
    welcomeBack: 'Welcome back',
    unlockToContinue: 'Unlock your identity to continue.',
    passphrasePlaceholder: 'Passphrase',
    unlocking: 'Unlocking…',
    unlock: 'Unlock',
    keyEncryptedNote: "Your key is encrypted in this browser. There's no reset — the passphrase is the only way in.",
    forgetStoredIdentity: 'Forget this stored identity',
    confirmForget: 'Permanently delete the locally stored key? This cannot be undone.',
  },
  modes: {
    createTitle: 'Create a new key',
    createRecommended: 'recommended',
    createDesc: 'Generated here, encrypted with a passphrase you choose, stored only in this browser.',
    nip07Title: 'Connect a browser extension',
    nip07DescAvailable: 'Use a Nostr signer extension — your key never enters this page at all.',
    nip07DescUnavailable: 'No NIP-07 signer extension detected in this browser.',
    importTitle: 'Import an existing key',
    importDesc: 'Paste an nsec you already use. It gets the same passphrase encryption.',
    restoreTitle: 'Restore from a backup file',
    restoreDesc:
      "Use a backup exported from K1 Portal's identity page, with the passphrase it was exported under. Restores your key, plus any known kiosks and relays that were in the backup.",
  },
  createImportForm: {
    nsecLabel: 'Existing key (nsec)',
    nsecPlaceholder: 'nsec1…',
    labelLabel: 'Label',
    labelNote:
      " (shown to kiosk operators, e.g. your name — can't be changed later, since kiosks that trust this key cache it against yours)",
    labelPlaceholder: 'e.g. Maria (office)',
    passphraseLabel: 'Passphrase',
    passphrasePlaceholder: 'At least 8 characters',
    repeatPassphraseLabel: 'Repeat passphrase',
    defaultLabel: 'Operator key',
    noRecoveryNote:
      "There is no account and no recovery. If you forget this passphrase or clear this browser's data, this identity is gone — kiosks would need to trust a new key from scratch.",
    working: 'Working…',
    createIdentity: 'Create identity',
    importIdentity: 'Import identity',
    passphraseMismatch: 'Passphrases do not match',
  },
  restoreForm: {
    backupFileLabel: 'Backup file',
    passphraseLabel: 'Passphrase',
    passphraseNote: ' (the one the backup was exported with)',
    chooseFileFirst: 'Choose a backup file first',
    restoring: 'Restoring…',
    restoreIdentity: 'Restore identity',
  },
}

const es: typeof en = {
  locked: {
    welcomeBack: 'Bienvenido de nuevo',
    unlockToContinue: 'Desbloquea tu identidad para continuar.',
    passphrasePlaceholder: 'Frase de contraseña',
    unlocking: 'Desbloqueando…',
    unlock: 'Desbloquear',
    keyEncryptedNote:
      'Tu llave está cifrada en este navegador. No hay forma de restablecerla — la frase de contraseña es la única manera de entrar.',
    forgetStoredIdentity: 'Olvidar esta identidad guardada',
    confirmForget: '¿Eliminar permanentemente la llave guardada localmente? Esta acción no se puede deshacer.',
  },
  modes: {
    createTitle: 'Crear una nueva llave',
    createRecommended: 'recomendado',
    createDesc: 'Generada aquí, cifrada con una frase de contraseña que tú eliges, guardada solo en este navegador.',
    nip07Title: 'Conectar una extensión del navegador',
    nip07DescAvailable: 'Usa una extensión firmante de Nostr — tu llave nunca llega a esta página.',
    nip07DescUnavailable: 'No se detectó ninguna extensión firmante NIP-07 en este navegador.',
    importTitle: 'Importar una llave existente',
    importDesc: 'Pega un nsec que ya uses. Recibirá el mismo cifrado por frase de contraseña.',
    restoreTitle: 'Restaurar desde un archivo de respaldo',
    restoreDesc:
      'Usa un respaldo exportado desde la página de identidad de K1 Portal, con la frase de contraseña con la que se exportó. Restaura tu llave, además de los kioscos y relés conocidos que estaban en el respaldo.',
  },
  createImportForm: {
    nsecLabel: 'Llave existente (nsec)',
    nsecPlaceholder: 'nsec1…',
    labelLabel: 'Etiqueta',
    labelNote:
      ' (se muestra a los operadores de kioscos, por ejemplo tu nombre — no se puede cambiar después, ya que los kioscos que confían en esta llave la guardan en caché junto a la tuya)',
    labelPlaceholder: 'ej. María (oficina)',
    passphraseLabel: 'Frase de contraseña',
    passphrasePlaceholder: 'Al menos 8 caracteres',
    repeatPassphraseLabel: 'Repite la frase de contraseña',
    defaultLabel: 'Llave del operador',
    noRecoveryNote:
      'No hay cuenta ni forma de recuperación. Si olvidas esta frase de contraseña o borras los datos de este navegador, esta identidad se pierde — los kioscos tendrían que confiar en una nueva llave desde cero.',
    working: 'Procesando…',
    createIdentity: 'Crear identidad',
    importIdentity: 'Importar identidad',
    passphraseMismatch: 'Las frases de contraseña no coinciden',
  },
  restoreForm: {
    backupFileLabel: 'Archivo de respaldo',
    passphraseLabel: 'Frase de contraseña',
    passphraseNote: ' (con la que se exportó el respaldo)',
    chooseFileFirst: 'Primero elige un archivo de respaldo',
    restoring: 'Restaurando…',
    restoreIdentity: 'Restaurar identidad',
  },
}

const identitySetup = { en, es } as const
export default identitySetup
