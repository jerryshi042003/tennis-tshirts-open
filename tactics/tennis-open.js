// Tennis T-Shirts Open on any page:
//   <div data-tennis-open style="height:min(82svh,760px)"></div>
//   <script src="https://your-host/tennis-open.js" defer></script>
// The height is the page's own, so nothing moves when this arrives. The game itself is fetched
// only when the visitor is about to reach it, and runs in its own frame: no style or script of
// the page and the game can touch. On a phone or tablet one tap opens it full screen, so a swipe
// on the page still scrolls the page.
// Optional on the div:
//   data-shop    where the game's shop button goes
//   data-base    folder that holds tennis-open-game.js and voice/, when it is not this script's own
//   data-game    exact address of tennis-open-game.js
//   data-voice   exact address of booth.m4a (booth.json sits beside it)
//   data-poster  picture shown until the game is there
(() => {
  const here = document.currentScript?.src || ''
  const games = {}
  const fetchGame = (src) => (games[src] ||= new Promise((ok, no) => {
    const s = Object.assign(document.createElement('script'), { src, async: true })
    s.onload = () => { if (!globalThis.tennisOpenGame) return s.onerror(); s.remove(); ok(globalThis.tennisOpenGame) }
    s.onerror = () => { delete games[src]; s.remove(); no() }
    document.head.append(s)
  }))
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const css = `:where([data-tennis-open]){height:min(82svh,760px)}
[data-tennis-open][data-tennis-open]{position:relative;display:block;width:100%;background:#0b1238 center/cover no-repeat;overflow:hidden;contain:layout paint}
[data-tennis-open]>iframe.tto-frame{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;display:block;opacity:0;visibility:visible;transition:opacity .18s ease}
[data-tennis-open]>iframe.tto-ready{opacity:1}
@media(prefers-reduced-motion:reduce){[data-tennis-open]>iframe.tto-frame{transition:none}}
[data-tennis-open]>button.tto-play,[data-tennis-open]>button.tto-close{all:unset;box-sizing:border-box;position:absolute;cursor:pointer;-webkit-tap-highlight-color:transparent}
[data-tennis-open]>button.tto-play{inset:0;display:grid;place-items:center;touch-action:manipulation}
[data-tennis-open]>iframe.tto-ready~button.tto-play svg{display:none}
[data-tennis-open]>button.tto-play:focus-visible{outline:3px solid #e6f94a;outline-offset:-3px}
[data-tennis-open]>button.tto-close{display:none;bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);width:48px;height:48px;color:#fff}
[data-tennis-open]>button.tto-close:focus-visible{outline:3px solid #e6f94a;outline-offset:-6px}
[data-tennis-open] svg{display:block;margin:auto}
[data-tennis-open][data-tennis-open].tto-full{position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;z-index:2147483000!important;overscroll-behavior:contain}
[data-tennis-open].tto-full>button.tto-close{display:grid}
[data-tennis-open]>span.tto-status{all:unset;position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;color:#e6f94a;font:bold 20px monospace;text-shadow:1px 2px #0a0d1f}`
  const boot = (root) => {
    if (root.tennisOpen) return
    root.tennisOpen = true
    if (!document.getElementById('tto-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'tto-css', textContent: css }))
    const { base, game, voice, poster } = root.dataset
    const at = (file) => (base ? new URL(file, new URL(base.replace(/\/*$/, '/'), location.href)) : new URL(file, here || location.href)).href
    const from = game || at('tennis-open-game.js') + (base || !here ? '' : new URL(here).search)
    if (poster) root.style.backgroundImage = `url(${JSON.stringify(poster)})`
    const button = (name, label, svg) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: name, innerHTML: svg })
      b.setAttribute('aria-label', label)
      return b
    }
    const play = button('tto-play', 'Play Tennis T-Shirts Open', '<svg width="72" height="72" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="#e6f94a" aria-hidden="true"><path d="M3 1h2v1h2v1h2v1h1v1h1v2h-1v1H9v1H7v1H5v1H3z"/></svg>')
    const close = button('tto-close', 'Close the game', '<svg width="20" height="20" viewBox="0 0 10 10" shape-rendering="crispEdges" fill="#fff" stroke="#0a0d1f" stroke-width=".6" aria-hidden="true"><path d="M1 1h2v1h1v1h2V2h1V1h2v2H8v1H7v2h1v1h1v2H7V8H6V7H4v1H3v1H1V7h1V6h1V4H2V3H1z"/></svg>')
    const frame = Object.assign(document.createElement('iframe'), { title: 'Tennis T-Shirts Open', className: 'tto-frame', allow: 'web-share; clipboard-write; autoplay; screen-wake-lock; accelerometer; gyroscope', tabIndex: -1 })
    const status = Object.assign(document.createElement('span'), { className: 'tto-status' })
    status.setAttribute('role', 'status')
    let full = false, playing = false, was = '', holder = null
    let loading = false, retry, prompt
    const clearWait = () => { clearTimeout(retry); clearTimeout(prompt); status.remove() }
    const ready = () => frame.contentDocument?.documentElement?.dataset.ready && frame.contentWindow.tennisOpen
    const begin = () => {
      clearWait()
      frame.contentWindow.tennisOpen.start()
      frame.focus({ preventScroll: true })
    }
    // Preload and Play can overlap. Only one callback should schedule the next attempt.
    const load = () => {
      if (loading || frame.isConnected || !root.isConnected) return
      loading = true
      fetchGame(from).then((html) => {
        loading = false
        if (frame.isConnected || !root.isConnected) return
        // The game reads this one name: where its commentary lives.
        const tell = `<script>TENNIS_CLIPS=${JSON.stringify(at('clips/')).replace(/</g, '\\u003c')};TENNIS_VOICE=${JSON.stringify(voice || at('voice/booth.m4a')).replace(/</g, '\\u003c')}</script>`
        frame.srcdoc = html.replace('<head>', () => '<head>' + tell)
        root.prepend(frame)
        const seen = () => {
          if (!frame.isConnected) return
          if (!ready()) return setTimeout(seen, 60)
          frame.classList.add('tto-ready')
          if (playing) begin()
        }
        seen()
      }, () => {
        loading = false
        if (!playing) return
        status.textContent = 'RECONNECTING...'
        retry = setTimeout(load, 2000)
      })
    }
    const leave = (back) => {
      if (!full) return
      full = playing = false
      clearWait()
      if (ready()) frame.contentWindow.tennisOpen.stop()
      frame.tabIndex = -1
      if (root.popover) { root.hidePopover(); root.removeAttribute('popover') }
      root.classList.remove('tto-full')
      holder.remove()
      document.documentElement.style.overflow = was
      root.append(play)
      play.focus({ preventScroll: true })
      if (!back && history.state?.tennisOpen) history.back()
    }
    play.onclick = () => {
      if (matchMedia('(pointer: coarse), (max-width: 749px)').matches) {
        full = true
        was = document.documentElement.style.overflow
        // Keep the page the same height while the game is lifted out of it.
        holder = document.createElement('div')
        holder.style.height = root.offsetHeight + 'px'
        root.before(holder)
        document.documentElement.style.overflow = 'hidden'
        root.classList.add('tto-full')
        // Above everything, even inside a section the theme moves or clips. The frame stays put, so it does not reload.
        if (root.showPopover) { root.popover = 'manual'; root.showPopover() }
        history.pushState({ ...history.state, tennisOpen: true }, '')
      }
      play.remove()
      playing = true
      frame.tabIndex = 0
      if (frame.classList.contains('tto-ready')) return begin()
      status.textContent = 'LOADING...'
      prompt = setTimeout(() => root.append(status), 180)
      load()
    }
    close.onclick = () => leave(false)
    addEventListener('popstate', () => leave(true))
    root.append(close, play)
    // Visitors who asked for less movement or less data get a still picture until they press play.
    if (calm.matches || navigator.connection?.saveData) return
    new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); load() } }, { rootMargin: '400px' }).observe(root)
  }
  const all = () => document.querySelectorAll('[data-tennis-open]').forEach(boot)
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', all) : all()
  document.addEventListener('shopify:section:load', all) // the theme editor
})()
