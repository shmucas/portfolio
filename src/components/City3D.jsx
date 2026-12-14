import { useEffect, useRef, useState } from 'react'
import { cityState } from '../city/cityBus'

const KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
}

// The drivable city at the top of the home page. Pulling into a lot scrolls to
// that section; the rail menu can also send the car to a lot.
export default function City3D() {
  const wrapRef = useRef(null)
  const sceneRef = useRef(null)
  const [banner, setBanner] = useState(null)
  const [failed, setFailed] = useState(false)
  const [awayFromCar, setAwayFromCar] = useState(false)
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  useEffect(() => {
    let cancelled = false
    let scrollTimer = 0
    let bannerTimer = 0
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const onEnter = (dest) => {
      setBanner(dest)
      clearTimeout(bannerTimer)
      bannerTimer = setTimeout(() => setBanner(null), 1600)
      clearTimeout(scrollTimer)
      scrollTimer = setTimeout(() => {
        document.getElementById(dest.id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
      }, 900)
    }

    Promise.all([import('../city/cityScene.js'), document.fonts?.ready])
      .then(([{ createCity }]) => {
        if (cancelled || !wrapRef.current) return
        sceneRef.current = createCity(wrapRef.current, { onEnter, reduceMotion })
        cityState.ready = true
      })
      .catch(() => setFailed(true))

    const io = new IntersectionObserver(
      ([e]) => {
        cityState.visible = e.intersectionRatio >= 0.4
        sceneRef.current?.setVisible(e.isIntersecting)
        setAwayFromCar(!e.isIntersecting)
      },
      { threshold: [0, 0.4, 1] }
    )
    io.observe(wrapRef.current)

    const onKey = (down) => (e) => {
      const key = KEYS[e.code]
      if (!key || !cityState.visible || !sceneRef.current) return
      if (e.target.closest?.('input, textarea')) return
      e.preventDefault()
      sceneRef.current.setInput(key, down)
    }
    const keydown = onKey(true)
    const keyup = onKey(false)
    const onGoto = (e) => sceneRef.current?.goto(e.detail)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('city:goto', onGoto)

    return () => {
      cancelled = true
      clearTimeout(scrollTimer)
      clearTimeout(bannerTimer)
      io.disconnect()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('city:goto', onGoto)
      cityState.ready = false
      cityState.visible = false
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  const pad = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault()
      sceneRef.current?.setInput(key, true)
    },
    onPointerUp: () => sceneRef.current?.setInput(key, false),
    onPointerLeave: () => sceneRef.current?.setInput(key, false),
    onPointerCancel: () => sceneRef.current?.setInput(key, false),
  })

  const padBtn =
    'h-12 w-12 rounded-full bg-white/85 border border-stone-300 shadow-md text-stone-700 text-lg select-none active:bg-amber-100 [touch-action:none]'

  return (
    <div className="mt-10">
      <div
        ref={wrapRef}
        role="application"
        aria-label="Drivable city. Each street leads to a section of the site."
        className={`relative h-[62vh] min-h-[420px] max-h-[680px] rounded-2xl border border-stone-200 overflow-hidden shadow-sm shadow-stone-900/5 bg-[#ebe5d8] ${
          failed ? 'dot-grid' : ''
        }`}
      >
        {!touch && (
          <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-white/80 backdrop-blur px-3 py-1.5 border border-stone-200 font-mono text-[11px] text-stone-600 pointer-events-none">
            <span className="flex gap-1">
              {['↑', '←', '↓', '→'].map((k) => (
                <kbd key={k} className="inline-flex h-5 w-5 items-center justify-center rounded border border-stone-300 bg-white text-[10px] shadow-sm">
                  {k}
                </kbd>
              ))}
            </span>
            drive · pull into a lot to open it
          </div>
        )}

        {banner && (
          <div className="absolute left-1/2 top-6 z-10 -translate-x-1/2 animate-[fadein_.25s_ease-out]">
            <div
              className="rounded-full px-5 py-2 font-mono text-xs tracking-widest uppercase text-white shadow-lg"
              style={{ background: banner.color }}
            >
              Entering {banner.label}
            </div>
          </div>
        )}

        {touch && (
          <>
            <div className="absolute left-4 bottom-4 z-10 flex gap-3">
              <button type="button" aria-label="Steer left" className={padBtn} {...pad('left')}>
                &#9664;
              </button>
              <button type="button" aria-label="Steer right" className={padBtn} {...pad('right')}>
                &#9654;
              </button>
            </div>
            <div className="absolute right-4 bottom-4 z-10 flex flex-col gap-3">
              <button type="button" aria-label="Gas" className={padBtn} {...pad('up')}>
                &#9650;
              </button>
              <button type="button" aria-label="Brake and reverse" className={padBtn} {...pad('down')}>
                &#9660;
              </button>
            </div>
          </>
        )}
      </div>

      {awayFromCar && (
        <button
          type="button"
          onClick={() => wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full bg-stone-900 text-amber-300 px-4 py-2.5 font-mono text-xs tracking-wider shadow-lg hover:bg-stone-800 transition-colors"
        >
          <svg width="12" height="18" viewBox="0 0 10 16" aria-hidden="true">
            <rect x="0.5" y="0.5" width="9" height="15" rx="3" fill="#f59e0b" />
            <rect x="1.7" y="3.4" width="6.6" height="3" rx="1" fill="#1c1917" />
          </svg>
          Back to the car
        </button>
      )}
    </div>
  )
}
