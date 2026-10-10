const en = {
  queuedTitle: (label: string) => `${label} — queued`,
  queuedBody: "The kiosk accepted it and will apply it when it's back on its home screen. You can leave this page.",
  appliedTitle: (label: string) => `${label} — applied`,
  appliedBody: 'The kiosk applied the queued change.',
  failedTitle: (label: string) => `${label} — failed`,
}

const es: typeof en = {
  queuedTitle: (label: string) => `${label} — en cola`,
  queuedBody: 'El kiosco lo aceptó y lo aplicará cuando vuelva a su pantalla de inicio. Puedes salir de esta página.',
  appliedTitle: (label: string) => `${label} — aplicado`,
  appliedBody: 'El kiosco aplicó el cambio en cola.',
  failedTitle: (label: string) => `${label} — falló`,
}

const commandQueue = { en, es } as const
export default commandQueue
