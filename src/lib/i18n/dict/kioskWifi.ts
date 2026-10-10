const en = {
  title: 'WiFi',
  featureName: 'WiFi status',
  heading: 'Current connection',
  ssid: 'SSID',
  ipAddress: 'IP address',
  status: 'Status',
  connected: 'Connected',
  notConnected: 'Not connected',
  footerNote: 'Joining a different network can only be done at the kiosk itself.',
}

const es: typeof en = {
  title: 'Wi-Fi',
  featureName: 'Estado de Wi-Fi',
  heading: 'Conexión actual',
  ssid: 'SSID',
  ipAddress: 'Dirección IP',
  status: 'Estado',
  connected: 'Conectado',
  notConnected: 'No conectado',
  footerNote: 'Unirse a una red diferente solo se puede hacer directamente en el kiosco.',
}

const kioskWifi = { en, es } as const
export default kioskWifi
