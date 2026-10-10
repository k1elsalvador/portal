const en = {
  featureName: 'Data Sources',
  title: 'Data Sources',
  source: 'Source',
  lastRead: 'Last read',
  price: {
    heading: 'Price',
    rate: 'Rate',
    rateValue: (currency: string, rate: string) => `${currency} ${rate} / BTC`,
    neverRead: 'No price has been read successfully since the kiosk last started.',
  },
  fee: {
    heading: 'On-chain Fee',
    rate: 'Fee rate',
    satPerVbyte: (n: string) => `${n} sat/vB`,
    neverRead: 'No fee rate has been read successfully since the kiosk last started.',
  },
  update: {
    heading: 'App Update',
    installed: 'Installed version',
    latestFound: 'Latest found',
    notCheckedYet: 'Not checked yet',
    lastChecked: 'Last checked',
    updateAvailable: 'A newer version has been found.',
  },
  footerNote: 'A live snapshot of where the kiosk gets its price, on-chain fee rate, and update information from.',
}

const es: typeof en = {
  featureName: 'Fuentes de Datos',
  title: 'Fuentes de Datos',
  source: 'Fuente',
  lastRead: 'Última lectura',
  price: {
    heading: 'Precio',
    rate: 'Tasa',
    rateValue: (currency: string, rate: string) => `${currency} ${rate} / BTC`,
    neverRead: 'No se ha leído ningún precio con éxito desde que el kiosco inició por última vez.',
  },
  fee: {
    heading: 'Comisión en Cadena',
    rate: 'Tasa de comisión',
    satPerVbyte: (n: string) => `${n} sat/vB`,
    neverRead: 'No se ha leído ninguna tasa de comisión con éxito desde que el kiosco inició por última vez.',
  },
  update: {
    heading: 'Actualización de la App',
    installed: 'Versión instalada',
    latestFound: 'Última encontrada',
    notCheckedYet: 'Aún no verificada',
    lastChecked: 'Última verificación',
    updateAvailable: 'Se encontró una versión más reciente.',
  },
  footerNote: 'Una vista en vivo de dónde obtiene el kiosco su precio, tasa de comisión en cadena, e información de actualización.',
}

const kioskDataSources = { en, es } as const
export default kioskDataSources
