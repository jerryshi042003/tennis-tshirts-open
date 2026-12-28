// Keep the storefront scrollable. The game is fetched only when the section
// approaches the viewport, or on request if the visitor saves data.
(() => {
  const here = document.currentScript?.src || ''
  const bundle = new Map()
  function fetchGame(src) {
    if (bundle.has(src)) return bundle.get(src)
    const pending = new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement('script'), { src, async:true })
      const finish = (html) => {
        clearTimeout(timer)
        script.onload = script.onerror = null
        script.remove()
        if (typeof html === 'string' && html.includes('id="game"')) resolve(html)
        else { bundle.delete(src); reject(Error('Game unavailable')) }
      }
      const timer = setTimeout(finish, 14000)
      script.onload = () => finish(script.tennisOpenGame)
      script.onerror = () => finish()
      document.head.append(script)
    })
    bundle.set(src,pending)
    return pending
  }
  const css = `[data-tennis-open]{position:relative;display:block;box-sizing:border-box;width:100%;height:min(82svh,760px);background:#0b1238;overflow:hidden;isolation:isolate;padding:0;border:0}
[data-tennis-open] iframe{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-height:0!important;border:0!important;display:block;margin:0;padding:0;z-index:0}
[data-tennis-open] button{position:absolute;appearance:none;border:0;padding:0;margin:0;background:none;cursor:pointer;min-width:0;min-height:0;box-shadow:none;border-radius:0;color:#fff;text-transform:none;z-index:1}
[data-tennis-open] button::before,[data-tennis-open] button::after{display:none}
[data-tennis-open] .tto-play{inset:0;width:100%;height:100%;font:bold 20px monospace;letter-spacing:0;line-height:1.4;color:#e6f94a}
[data-tennis-open] .tto-play:not(:empty){background:#0b1238}
[data-tennis-open] button:focus-visible{outline:3px solid #e6f94a;outline-offset:-4px}
[data-tennis-open] .tto-close{display:none;top:env(safe-area-inset-top);left:env(safe-area-inset-left);width:44px;height:44px;color:#fff;background:#0b1238}
[data-tennis-open] .tto-close svg{display:block;margin:auto}
[data-tennis-open].tto-full{position:fixed;inset:0;margin:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;z-index:2147483000}
[data-tennis-open].tto-full .tto-close{display:block}
[data-tennis-open][data-launch]:not(.tto-full){height:44px;width:216px;max-width:100%;margin:10px auto 0;background:transparent}
[data-tennis-open][data-launch]:not(.tto-full) iframe{visibility:hidden;pointer-events:none}
[data-tennis-open][data-launch]:not(.tto-full) .tto-play{font:900 14px/1 Arial,sans-serif;color:#171717;background:#deef39;outline-offset:2px}
[data-tennis-open][data-launch]:not(.tto-full) .tto-play:hover{background:#ccdf26}`
  const button = (className,label) => {
    const b=Object.assign(document.createElement('button'),{type:'button',className})
    b.setAttribute('aria-label',label)
    return b
  }
  function boot(root) {
    if(root.tennisOpen) return
    root.tennisOpen=true
    if(!document.getElementById('tto-css')) document.head.append(Object.assign(document.createElement('style'),{id:'tto-css',textContent:css}))
    const play=button('tto-play','Play Tennis T-Shirts Open'), close=button('tto-close','Close the game')
    close.innerHTML='<svg width="20" height="20" viewBox="0 0 10 10" shape-rendering="crispEdges" fill="#fff" aria-hidden="true"><path d="M1 1h2v1h1v1h2V2h1V1h2v2H8v1H7v2h1v1h1v2H7V8H6V7H4v1H3v1H1V7h1V6h1V4H2V3H1z"/></svg>'
    const compact=root.hasAttribute('data-launch')
    const src=root.dataset.game||here.replace('tennis-open.js','tennis-open-game.js')
    const frame=Object.assign(document.createElement('iframe'),{title:'Tennis T-Shirts Open',allow:'autoplay',tabIndex:-1})
    let full=false, active=false, pending=null, holder, overflow, added, observer
    const visible=()=>frame.contentDocument?.documentElement?.dataset.ready && frame.contentWindow?.tennisOpen
    const message=t=>{play.textContent=t;play.setAttribute('aria-label',t||'Play Tennis T-Shirts Open')}
    function preview(){
      const action=visible()?.action || 'PLAY'
      message(compact ? (action==='PLAY'?'PLAY TENNIS':action) : '')
      play.setAttribute('aria-label',action+' · Tennis T-Shirts Open')
    }
    function load(){
      if(pending)return pending
      message('LOADING…')
      pending=fetchGame(src).then(html=>new Promise((ok,no)=>{
        if(!root.isConnected)return no()
        const wait=setTimeout(no,14000)
        frame.onload=()=>{
          const doc=frame.contentDocument
          const check=()=>{
            if(visible()){clearTimeout(wait);observer?.disconnect();preview();ok()}
            else if(doc?.getElementById('fail')?.hidden===false){clearTimeout(wait);no()}
          }
          observer=new MutationObserver(check)
          observer.observe(doc.documentElement,{subtree:true,attributes:true,attributeFilter:['data-ready','hidden']})
          check()
        }
        frame.inert=true
        frame.srcdoc=html
        root.prepend(frame)
      })).catch(()=>{
        observer?.disconnect(); frame.remove();pending=null
        play.disabled=false
        message('TAP TO RETRY')
      })
      return pending
    }
    function leave(back){
      if(!active)return
      active=false
      frame.contentWindow?.tennisOpen?.stop()
      frame.inert=true
      frame.tabIndex=-1
      if(full){
        if(root.hasAttribute('popover')){root.hidePopover();root.removeAttribute('popover')}
        root.classList.remove('tto-full')
        holder.remove()
        document.documentElement.style.overflow=overflow
        if(!back && added && history.state?.tennisOpen)history.back()
      }
      full=false
      root.append(play)
      preview()
      play.focus({preventScroll:true})
    }
    function start(){
      const game=visible()
      play.disabled=false
      if(!game||active||!root.isConnected)return
      full=compact || matchMedia('(pointer: coarse), (max-width: 749px)').matches
      if(full){
        overflow=document.documentElement.style.overflow
        holder=document.createElement('div')
        holder.style.height=root.offsetHeight+'px'
        if(compact){holder.style.margin='10px auto 0';holder.style.width='216px'}
        root.before(holder)
        document.documentElement.style.overflow='hidden'
        root.classList.add('tto-full')
        if(root.showPopover){
          root.setAttribute('popover','manual')
          try{root.showPopover()}catch{root.removeAttribute('popover')}
        }
        added=false
        try{history.pushState({...history.state,tennisOpen:true},'');added=true}catch{}
      }
      play.remove();active=true
      frame.inert=false
      frame.tabIndex=0
      frame.focus({preventScroll:true})
      game.start(full)
    }
    play.onclick=()=>{
      if(visible())return start()
      play.disabled=true
      load().then(start)
    }
    close.onclick=()=>leave(false)
    const back=()=>{if(full)leave(true)}
    const esc=e=>{if(e.key==='Escape') leave(false)}
    addEventListener('popstate',back)
    addEventListener('keydown',esc)
    root.addEventListener('tennis-close',()=>leave(false))
    root.append(close,play)
    message('PLAY TENNIS')
    let lazy
    if(!compact && !navigator.connection?.saveData && globalThis.IntersectionObserver){
      lazy=new IntersectionObserver(([e])=>{
        if(e.isIntersecting){lazy.disconnect();load()}
      },{rootMargin:'400px'})
      lazy.observe(root)
    }
    function unload(e){
      if(!e.target.contains(root))return
      leave(false);lazy?.disconnect();observer?.disconnect()
      removeEventListener('popstate',back)
      removeEventListener('keydown',esc)
      document.removeEventListener('shopify:section:unload',unload)
    }
    document.addEventListener('shopify:section:unload',unload)
  }
  const all=()=>document.querySelectorAll('[data-tennis-open]').forEach(boot)
  document.readyState==='loading'?addEventListener('DOMContentLoaded',all):all()
  document.addEventListener('shopify:section:load',all)
})()
