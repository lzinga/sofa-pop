import { validCode } from './room'
import QR from 'qrcode-generator'
export type Config = { mode: 'local' | 'pages'; origin?: string; namespace?: string; controllerId?: string; connectLocal?: (code:string,port:MessagePort)=>void; onRoom?: (code:string)=>void }
export function joinLink(href: string, config: Config, code: string) {
  if (!validCode(code,config.mode==='pages'?16:6)) throw Error('Invalid code')
  const base = new URL(config.mode === 'local' ? config.origin || 'invalid' : href)
  const host = base.hostname
  if (
    !/^[a-z\d-]+(\.[a-z\d-]+)*\.[a-z][a-z\d-]*$/i.test(host) ||
    base.username ||
    base.password ||
    (config.mode === 'local'
      ? base.protocol !== 'http:' || !host.endsWith('.local')
      : base.protocol !== 'https:')
  )
    throw Error('Use a friendly host name.')
  const url = new URL('phone.html', base)
  url.hash = code
  return url.href
}
export function paintCode(canvas: HTMLCanvasElement, url: string) {
  const qr = QR(0, 'M')
  qr.addData(url)
  qr.make()
  const n = qr.getModuleCount() + 8
  canvas.width = canvas.height = n * 8
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, n * 8, n * 8)
  ctx.fillStyle = '#24122e'
  for (let y = 0; y < n - 8; y++)
    for (let x = 0; x < n - 8; x++) {
      if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8)
    }
}
