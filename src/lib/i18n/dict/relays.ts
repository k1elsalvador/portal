const en = {
  title: 'Nostr relays',
  intro:
    "Every relay the portal knows about, this browser's live connection to each, and how many kiosks are on record using it. Each kiosk is reached only over its own relays. Turning one off here stops the portal from using it for every kiosk that lists it.",
  defaultBadge: 'Default',
  statusConnected: 'Connected',
  statusUnreachable: 'Unreachable',
  statusChecking: 'Checking…',
  kiosksOnRecord: (n: number) => `${n} kiosk${n === 1 ? '' : 's'} on record`,
  inUse: 'In use',
  off: 'Off',
  turnOff: 'Turn off',
  turnOn: 'Turn on',
  wouldStrand: (names: string, plural: boolean) =>
    `Only relay on record for ${names} — turning this off means the portal can no longer reach ${plural ? 'them' : 'it'}.`,
}

const es: typeof en = {
  title: 'Relés de Nostr',
  intro:
    'Todos los relés que el portal conoce, la conexión en vivo de este navegador con cada uno, y cuántos kioscos tienen registrado su uso. Cada kiosco se contacta solo por sus propios relés. Desactivar uno aquí hace que el portal deje de usarlo para todos los kioscos que lo incluyen.',
  defaultBadge: 'Predeterminado',
  statusConnected: 'Conectado',
  statusUnreachable: 'Inalcanzable',
  statusChecking: 'Verificando…',
  kiosksOnRecord: (n: number) => `${n} kiosco${n === 1 ? '' : 's'} registrado${n === 1 ? '' : 's'}`,
  inUse: 'En uso',
  off: 'Desactivado',
  turnOff: 'Desactivar',
  turnOn: 'Activar',
  wouldStrand: (names: string, plural: boolean) =>
    `Único relé registrado para ${names} — desactivarlo significa que el portal ya no puede contactar a ${plural ? 'ellos' : 'él'}.`,
}

export default { en, es } as const
