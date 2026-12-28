import { execFileSync } from 'node:child_process'
import path from 'node:path'

/** Turns PNG files into WebP, which is a fraction of the size. Pictures that did not change come from a cache. */
export function toWebp(files:{from:string; to:string}[]) {
  execFileSync(process.execPath,[path.join(__dirname,'webp.mjs')],{input:JSON.stringify(files),stdio:['pipe','inherit','inherit']})
}
