export let playtest = new URLSearchParams(location.search).has('playtest')

export function enablePlaytest(){
  const url=new URL(location.href)
  url.searchParams.set('playtest','')
  history.replaceState(null,'',url)
  playtest=true
}
