// A real link keeps Apple's user gesture intact. Never delay or redirect a web game.
// The same script can enhance a shop's existing <a data-tennis-ball> in place.
;(async function () {
  const own = document.querySelector('a[data-tennis-ball]')
  if (!own || self !== top || navigator.standalone || navigator.onLine === false) return
  const phone = /iPhone OS (\d+)_/.exec(navigator.userAgent)
  if (!phone || +phone[1]<18 || !/Version\/.*Safari\//.test(navigator.userAgent)) return
  const store = navigator.language.split('-').pop().toLowerCase()
  if (store!=='au' && store!=='us') return
  const controller=new AbortController()
  const stop=setTimeout(()=>controller.abort(),3500)
  try {
    const result=await fetch('https://itunes.apple.com/lookup?id=6854519071&country='+store, {
      credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal
    })
    if (!result.ok) return
    const app=(await result.json()).results?.find(a=>a.trackId===6854519071 && a.bundleId==='com.shishi88.tennisclaude')
    if (!app || parseInt(app.minimumOsVersion,10)>+phone[1]) return
    if (document.activeElement===own || own.matches(':active')) return
    own.href='https://appclip.apple.com/id?p=com.shishi88.tennisclaude.Clip'
    own.dataset.available='yes'
    if (own.id!=='open-clip') own.setAttribute('aria-label','Play Tennis T-Shirts Open with App Clip')
  } catch { /* Offline, unavailable or still in review. Keep the original link. */ }
  finally { clearTimeout(stop) }
})()
