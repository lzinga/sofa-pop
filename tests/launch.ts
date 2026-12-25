import { chromium, type Browser } from 'playwright'

/**
 * Software rendering by default so the suites run anywhere. SOFA_GPU=1 uses the machine's
 * graphics chip through full headless Chromium, which is far lighter on a laptop.
 */
export function launch(...args:string[]):Promise<Browser> {
  const gpu = !!process.env.SOFA_GPU
  return chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM || undefined,
    channel: gpu && !process.env.SOFA_CHROMIUM ? 'chromium' : undefined,
    args: [...args,...gpu ? ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] : process.env.SOFA_CANVAS?['--disable-webgl']:['--enable-unsafe-swiftshader']]
  })
}
