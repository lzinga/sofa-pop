let on = false, asking = false, lock:WakeLockSentinel|undefined

/** A browser gives the lock back whenever its tab is hidden, so ask again each time it returns. */
async function ask() {
  if (!on || asking || lock || document.hidden || !navigator.wakeLock) return
  asking = true
  try {
    const got = lock = await navigator.wakeLock.request('screen')
    got.addEventListener('release',() => { if (lock === got) lock = undefined })
    if (!on) void got.release()
  } catch { /* A low battery may refuse. The game goes on. */ }
  asking = false
}

/** Requested by the TV for a room and by each seated controller during play. */
export function stayAwake(wanted:boolean) {
  if (on === wanted) return
  on = wanted
  if (on) {
    document.addEventListener('visibilitychange',ask)
    void ask()
  } else {
    document.removeEventListener('visibilitychange',ask)
    void lock?.release()
  }
}
