import { useEffect, useRef, useState } from 'react'
import { DESTINATIONS } from '../city/destinations'
import About from './About'
import Experience from './Experience'
import Projects from './Projects'
import Skills from './Skills'
import Volunteer from './Volunteer'
import Photography from './Photography'
import Now from './Now'
import Footer from './Footer'

const SECTIONS = {
  about: About,
  experience: Experience,
  projects: Projects,
  skills: Skills,
  volunteer: Volunteer,
  photography: Photography,
  now: Now,
  contact: Footer,
}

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

const links = [
  { label: 'GitHub', href: 'https://github.com/shmucas' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/lucas-ferreira-pe-b6631a142/' },
  { label: 'Resume', href: '/Lucas-Ferreira-Resume.pdf' },
  { label: 'Email', href: 'mailto:lvcaspf@gmail.com' },
]

const byId = (id) => DESTINATIONS.find((d) => d.id === id)

function Kbd({ children }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 px-1 items-center justify-center rounded border border-stone-300 bg-white text-[10px] text-stone-700 shadow-sm">
      {children}
    </kbd>
  )
}

// One half of the street sign for the next intersection.
function TurnSign({ dest, side, queued, onClick }) {
  const on = queued === side
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-md px-3 py-2 font-mono text-[11px] sm:text-xs tracking-wider uppercase transition-all ${
        side < 0 ? 'flex-row' : 'flex-row-reverse'
      } ${on ? 'bg-white text-stone-900 scale-105 shadow-md' : 'bg-white/10 text-white hover:bg-white/20'}`}
    >
      <span className={on ? 'animate-pulse text-amber-500' : ''}>{side < 0 ? '◀' : '▶'}</span>
      <span className="whitespace-nowrap">{dest.street}</span>
      <span className="h-2 w-2 rounded-full" style={{ background: dest.color }} />
    </button>
  )
}

// The whole home page: a full-screen city you drive. Each side street leads to a
// lot, and parking in a lot opens that section in a panel.
export default function CityApp() {
  const wrapRef = useRef(null)
  const sceneRef = useRef(null)
  const panelRef = useRef(null)
  const [hud, setHud] = useState({ mode: 'avenue', next: 0, queued: 0, waiting: false })
  const [open, setOpen] = useState(null)
  const [failed, setFailed] = useState(false)
  const [dirOpen, setDirOpen] = useState(false)
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const openRef = useRef(null)
  openRef.current = open

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden'
    let cancelled = false
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const onEnter = (dest) => {
      setOpen(dest.id)
      history.replaceState(null, '', `#${dest.id}`)
    }

    Promise.all([import('../city/cityScene.js'), document.fonts?.ready])
      .then(([{ createCity }]) => {
        if (cancelled || !wrapRef.current) return
        sceneRef.current = createCity(wrapRef.current, { onEnter, onHud: setHud, reduceMotion })
        const hash = window.location.hash.slice(1)
        if (byId(hash)) sceneRef.current.goto(hash)
      })
      .catch(() => setFailed(true))

    const onKey = (down) => (e) => {
      if (openRef.current) {
        if (down && e.code === 'Escape') closePanel()
        return
      }
      const key = KEYS[e.code]
      if (!key || !sceneRef.current || e.target.closest?.('input, textarea')) return
      e.preventDefault()
      if (down && e.repeat && (key === 'left' || key === 'right')) return
      sceneRef.current.setInput(key, down)
    }
    const keydown = onKey(true)
    const keyup = onKey(false)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)

    return () => {
      cancelled = true
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  // Without a city (no WebGL), a deep link still opens its section.
  useEffect(() => {
    if (!failed) return
    const hash = window.location.hash.slice(1)
    if (byId(hash)) setOpen(hash)
  }, [failed])

  useEffect(() => {
    if (open) panelRef.current?.focus()
  }, [open])

  function closePanel() {
    setOpen(null)
    history.replaceState(null, '', window.location.pathname)
    sceneRef.current?.leave()
  }

  const goto = (id) => {
    setDirOpen(false)
    if (failed || !sceneRef.current) setOpen(id)
    else sceneRef.current.goto(id)
  }

  const input = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault()
      sceneRef.current?.setInput(key, true)
    },
    onPointerUp: () => sceneRef.current?.setInput(key, false),
    onPointerLeave: () => sceneRef.current?.setInput(key, false),
    onPointerCancel: () => sceneRef.current?.setInput(key, false),
  })
  const tap = (key) => () => {
    sceneRef.current?.setInput(key, true)
    sceneRef.current?.setInput(key, false)
  }

  const left = hud.next !== null ? DESTINATIONS.find((d) => d.k === hud.next && d.side < 0) : null
  const right = hud.next !== null ? DESTINATIONS.find((d) => d.k === hud.next && d.side > 0) : null
  const autopilot = hud.autopilot && byId(hud.autopilot)
  const Section = open && SECTIONS[open]
  const openDest = open && byId(open)

  let status
  if (autopilot) status = `Autopilot → ${autopilot.street}`
  else if (hud.waiting) status = 'Red light. Your car was detected, green is coming.'
  else if (hud.mode === 'entering') status = `Turning onto ${byId(hud.lot)?.street}`
  else if (hud.mode === 'leaving') status = 'Back to the avenue'
  else if (hud.mode === 'parked' && !open) status = 'Parked. Hold ↑ to pull out.'
  else if (hud.queued) status = `Signaling ${hud.queued < 0 ? 'left' : 'right'}. Keep driving to turn.`

  const btnBase = 'h-14 w-14 rounded-full border shadow-lg text-lg select-none [touch-action:none]'
  const btn = `${btnBase} bg-white/90 border-stone-300 text-stone-700 active:bg-amber-100`

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#ebe5d8] select-none">
      <div
        ref={wrapRef}
        role="application"
        aria-label="Drivable city. Drive north and turn onto a street to open that section of the site."
        className={`absolute inset-0 ${failed ? 'dot-grid' : ''}`}
      />

      {/* Name card */}
      <header className="absolute left-3 top-3 sm:left-5 sm:top-5 z-10 max-w-[calc(100vw-9.5rem)] sm:max-w-[360px] rounded-2xl bg-white/85 backdrop-blur border border-stone-200 shadow-lg shadow-stone-900/5 p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <img src="/avatar.jpg" alt="Lucas Ferreira" width="320" height="320" className="h-11 w-11 rounded-full object-cover" />
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-stone-900 tracking-tight leading-tight">Lucas Ferreira, PE</h1>
            <p className="font-mono text-[11px] text-stone-600 leading-snug">Solutions Engineer · NoTraffic</p>
          </div>
        </div>
        <p className="hidden sm:block mt-3 text-sm text-stone-700 leading-snug">
          I help agencies across North America deploy <span className="marker">AI at the traffic signal.</span> This
          site is a city. Drive it.
        </p>
        <div className="hidden sm:flex flex-wrap gap-x-3 gap-y-1 mt-3">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target={l.href.startsWith('http') || l.href.endsWith('.pdf') ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-stone-500 hover:text-amber-700 transition-colors"
            >
              {l.label}
            </a>
          ))}
        </div>
      </header>

      {/* Street directory: autopilot to any section */}
      <nav aria-label="Sections" className="absolute right-3 top-3 sm:right-5 sm:top-5 z-10 flex flex-col items-end">
        <button
          type="button"
          onClick={() => setDirOpen((o) => !o)}
          aria-expanded={dirOpen || undefined}
          className="rounded-full bg-stone-900 text-amber-300 px-4 py-2 font-mono text-[11px] tracking-widest uppercase shadow-lg hover:bg-stone-800 transition-colors"
        >
          {dirOpen ? 'Close' : 'Map'}
        </button>
        <ul
          className={`${dirOpen || failed ? 'block' : 'hidden'} mt-2 w-60 rounded-2xl bg-white/90 backdrop-blur border border-stone-200 shadow-lg p-2`}
        >
          {DESTINATIONS.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => goto(d.id)}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-stone-100 transition-colors"
              >
                <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                <span className="flex-1">
                  <span className="block text-sm font-medium text-stone-900">{d.label}</span>
                  <span className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider">
                    {d.street} · {d.side < 0 ? 'left' : 'right'} at block {d.k + 1}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Next intersection sign + status */}
      {!open && !failed && (
        <div className="absolute inset-x-0 bottom-24 sm:bottom-6 z-10 flex flex-col items-center gap-2 pointer-events-none px-3">
          {status && (
            <p className="rounded-full bg-white/90 border border-stone-200 shadow px-4 py-1.5 font-mono text-[11px] text-stone-700 animate-[fadein_.2s_ease-out]">
              {status}
            </p>
          )}
          {hud.mode === 'avenue' && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-emerald-800 border-2 border-white/80 shadow-xl px-2 py-2">
              {left && right ? (
                <>
                  <TurnSign dest={left} side={-1} queued={hud.queued} onClick={tap('left')} />
                  <span className="font-mono text-white/70 text-xs px-1" aria-hidden="true">▲</span>
                  <TurnSign dest={right} side={1} queued={hud.queued} onClick={tap('right')} />
                </>
              ) : (
                <span className="px-3 py-1.5 font-mono text-xs tracking-wider uppercase text-white">
                  ▲ Avenue loops back to the start
                </span>
              )}
            </div>
          )}
          {!touch && hud.mode === 'avenue' && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-stone-600 bg-white/70 rounded-full px-3 py-1">
              Hold <Kbd>↑</Kbd> to drive · <Kbd>←</Kbd> <Kbd>→</Kbd> to turn at the next light · <Kbd>↓</Kbd> brake
            </p>
          )}
        </div>
      )}

      {/* Touch controls */}
      {touch && !open && !failed && (
        <>
          <div className="absolute left-4 bottom-5 z-10 flex gap-3">
            <button type="button" aria-label="Turn left at the next light" className={btn} onClick={tap('left')}>
              &#9664;
            </button>
            <button type="button" aria-label="Turn right at the next light" className={btn} onClick={tap('right')}>
              &#9654;
            </button>
          </div>
          <div className="absolute right-4 bottom-5 z-10 flex gap-3">
            <button type="button" aria-label="Brake" className={btn} {...input('down')}>
              &#9632;
            </button>
            <button type="button" aria-label="Gas" className={`${btnBase} bg-amber-400 border-amber-500 text-stone-900 active:bg-amber-300`} {...input('up')}>
              &#9650;
            </button>
          </div>
        </>
      )}

      {/* Section panel, opened by parking in a lot */}
      {Section && (
        <>
          <div className="absolute inset-0 z-20 bg-stone-900/20 animate-[fadein_.25s_ease-out]" onClick={closePanel} />
          <aside
            ref={panelRef}
            tabIndex={-1}
            aria-label={openDest.label}
            className="drawer absolute right-0 top-0 bottom-0 z-30 w-full md:w-[min(780px,64vw)] bg-paper shadow-2xl overflow-y-auto outline-none animate-[slidein_.35s_cubic-bezier(.2,.8,.2,1)] select-text"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-6 md:px-10 py-3 bg-paper/90 backdrop-blur border-b border-stone-200">
              <span
                className="rounded-full px-3 py-1 font-mono text-[11px] tracking-widest uppercase text-white"
                style={{ background: openDest.color }}
              >
                {openDest.street}
              </span>
              <button
                type="button"
                onClick={closePanel}
                className="flex items-center gap-2 rounded-full bg-stone-900 text-amber-300 px-4 py-2 font-mono text-[11px] tracking-wider hover:bg-stone-800 transition-colors"
              >
                ← Back on the road <span className="hidden sm:inline text-stone-400">esc</span>
              </button>
            </div>
            <div className="px-6 md:px-10 pt-8 pb-16">
              <Section />
            </div>
          </aside>
        </>
      )}
    </div>
  )
}
