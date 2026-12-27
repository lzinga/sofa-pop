import type { FrameLocator, Page } from 'playwright'

/** The menus of a TV: waits for screens by what they say, and presses buttons by name. */
export function menuOf(tv:Page|FrameLocator) {
  const root=tv.locator('#menu')
  /** Only an open panel, or the page when there is none. */
  const buttons=tv.locator('#menu .layer, #menu .frame:not([inert])')
  return {
    root,
    button:(name:string)=>buttons.getByRole('button',{name,exact:true}),
    /** Waits for a page whose label contains this, and returns the label. */
    async screen(text:string) {
      const page=tv.locator('#menu[aria-label*="'+text+'"]')
      await page.waitFor().catch(async e=>{
        // Say where the TV actually was. A bare timeout hides a missed press.
        const at=await root.getAttribute('aria-label',{timeout:500}).catch(()=>'no menu')
        throw Error('Waited for "'+text+'" but the TV showed '+at,{cause:e})
      })
      return (await page.getAttribute('aria-label'))!
    },
    async press(name:string) { await buttons.getByRole('button',{name,exact:true}).click() }
  }
}
