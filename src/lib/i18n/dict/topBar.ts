const en = {
  queuedCount: (n: number) => `${n} queued`,
  yourOperatorIdentity: 'Your operator identity',
  operatorIdentity: 'Operator identity',
  nostrRelays: 'Nostr relays',
  aboutPortal: 'About K1 Portal',
  lockIdentity: 'Lock identity',
  languageLabel: 'Language',
}

const es: typeof en = {
  queuedCount: (n: number) => `${n} en cola`,
  yourOperatorIdentity: 'Tu identidad de operador',
  operatorIdentity: 'Identidad de operador',
  nostrRelays: 'Relés de Nostr',
  aboutPortal: 'Acerca de K1 Portal',
  lockIdentity: 'Bloquear identidad',
  languageLabel: 'Idioma',
}

const topBar = { en, es } as const
export default topBar
