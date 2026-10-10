import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function QrCode({ value, size = 220 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>()

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(value, { width: size, margin: 1 })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setDataUrl(undefined)
      })
    return () => {
      cancelled = true
    }
  }, [value, size])

  if (!dataUrl) return null
  return <img src={dataUrl} width={size} height={size} alt="QR code" />
}
