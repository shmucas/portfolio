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
    <kbd className="inline-flex h-5 min-w-5 px-1 items-center justify-center rounded border border-white/30 bg-white/10 text-[10px] text-white">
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
  // "Skip the drive": every section on one plain scrolling page.
  const [reading, setReading] = useState(() => window.location.hash === '#read')
  const readingRef = useRef(false)
  readingRef.current = reading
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
        sceneRef.current.setVisible(!readingRef.current)
      })
      .catch(() => setFailed(true))

    const onKey = (down) => (e) => {
      if (readingRef.current) return
      if (openRef.current) {
        if (down && e.code === 'Escape') closePanel()
        return
      }
      const key = KEYS[e.code]
      if (!key || !sceneRef.current || e.target.closest?.('input, textarea')) return
      e.preventDefault()
      if (e.repeat) return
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
    setDirOpen(true)
    const hash = window.location.hash.slice(1)
    if (byId(hash)) setOpen(hash)
  }, [failed])

  useEffect(() => {
    if (open) panelRef.current?.focus()
  }, [open])

  // Pause the city while reading the plain page.
  useEffect(() => {
    sceneRef.current?.setVisible(!reading)
    history.replaceState(null, '', reading ? '#read' : window.location.pathname)
  }, [reading])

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
  else if (hud.queued) status = `Signaling ${hud.queued < 0 ? 'left' : 'right'}. Keep driving to turn.`

  const btn =
    'h-16 w-16 rounded-full border border-white/20 bg-stone-950/70 backdrop-blur text-amber-300 text-xl shadow-lg select-none active:bg-amber-400 active:text-stone-950 [touch-action:manipulation]'

  return (
    <div className="fixed inset-0 overflow-clip bg-[#2a2438] select-none">
      <div
        ref={wrapRef}
        role="application"
        aria-label="Drivable city. Drive north and turn onto a street to open that section of the site."
        className={`absolute inset-0 ${failed ? 'dot-grid' : ''}`}
      />

      {/* Name card */}
      <header className="absolute left-3 top-3 sm:left-5 sm:top-5 z-10 max-w-[calc(100vw-1.5rem)] sm:max-w-[360px] rounded-2xl bg-stone-950/70 backdrop-blur border border-white/10 shadow-lg p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <img src="/avatar.jpg" alt="Lucas Ferreira" width="320" height="320" className="h-11 w-11 rounded-full object-cover" />
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-white tracking-tight leading-tight">Lucas Ferreira, PE</h1>
            <p className="font-mono text-[11px] text-stone-400 leading-snug">Solutions Engineer · NoTraffic</p>
          </div>
        </div>
        <p className="hidden sm:block mt-3 text-sm text-stone-300 leading-snug">
          I help agencies across North America deploy <span className="text-amber-300">AI at the traffic signal.</span>{' '}
          This site is a city. Steer it.
        </p>
        <div className="hidden sm:flex flex-wrap gap-x-3 gap-y-1 mt-3">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target={l.href.startsWith('http') || l.href.endsWith('.pdf') ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-stone-400 hover:text-amber-300 transition-colors"
            >
              {l.label}
            </a>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setReading(true)}
          className="mt-3 w-full rounded-lg bg-amber-400 text-stone-950 px-3 py-2 font-mono text-[11px] tracking-widest uppercase hover:bg-amber-300 transition-colors"
        >
          Skip the drive →
        </button>
      </header>

      {/* Hidden menu: a tab on the right edge slides out the list of sections */}
      <nav
        aria-label="Sections"
        className={`absolute top-1/2 right-0 z-20 -translate-y-1/2 flex items-center transition-transform duration-300 ease-out ${
          dirOpen ? 'translate-x-0' : 'translate-x-[272px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setDirOpen((o) => !o)}
          aria-expanded={dirOpen}
          aria-controls="section-menu"
          className="flex flex-col items-center gap-2 rounded-l-xl bg-stone-950/80 backdrop-blur border border-r-0 border-white/10 px-2 py-4 text-amber-300 hover:bg-stone-900 transition-colors shadow-lg"
        >
          <span aria-hidden="true" className={`text-xs transition-transform ${dirOpen ? 'rotate-180' : ''}`}>
            ◀
          </span>
          <span className="font-mono text-[11px] tracking-[0.3em] uppercase [writing-mode:vertical-rl]">Menu</span>
        </button>
        <div
          id="section-menu"
          className="w-[272px] max-h-[80vh] overflow-y-auto rounded-bl-2xl bg-stone-950/85 backdrop-blur border border-r-0 border-white/10 shadow-2xl p-3"
        >
          <p className="px-3 pt-1 pb-2 font-mono text-[10px] tracking-widest uppercase text-stone-500">Drive to</p>
          <ul>
            {DESTINATIONS.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  tabIndex={dirOpen ? 0 : -1}
                  onClick={() => goto(d.id)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    hud.autopilot === d.id || open === d.id ? 'bg-white/10' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-white">{d.label}</span>
                    <span className="block font-mono text-[10px] text-stone-400 uppercase tracking-wider">{d.street}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 pt-3 mt-2 border-t border-white/10">
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                tabIndex={dirOpen ? 0 : -1}
                target={l.href.startsWith('http') || l.href.endsWith('.pdf') ? '_blank' : undefined}
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-stone-400 hover:text-amber-300 transition-colors"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      </nav>

      {/* Next intersection sign + status */}
      {!open && !failed && (
        <div className="absolute inset-x-0 bottom-24 sm:bottom-6 z-10 flex flex-col items-center gap-2 pointer-events-none px-3">
          {status && (
            <p className="rounded-full bg-stone-950/75 backdrop-blur border border-white/10 shadow px-4 py-1.5 font-mono text-[11px] text-stone-200 animate-[fadein_.2s_ease-out]">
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
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-stone-300 bg-stone-950/60 rounded-full px-3 py-1">
              <Kbd>←</Kbd> <Kbd>→</Kbd> to turn at the next light
            </p>
          )}
        </div>
      )}

      {/* Touch controls: steering only, the car drives itself */}
      {touch && !open && !failed && (
        <>
          <button type="button" aria-label="Turn left at the next light" className={`${btn} absolute left-4 bottom-5 z-10`} onClick={tap('left')}>
            &#9664;
          </button>
          <button type="button" aria-label="Turn right at the next light" className={`${btn} absolute right-4 bottom-5 z-10`} onClick={tap('right')}>
            &#9654;
          </button>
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

      {/* Plain page: every section in order, no driving */}
      {reading && (
        <div className="absolute inset-0 z-40 overflow-y-auto bg-paper select-text animate-[fadein_.25s_ease-out]">
          <div className="sticky top-0 z-10 bg-paper/90 backdrop-blur border-b border-stone-200">
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 px-6 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <img src="/avatar.jpg" alt="" width="320" height="320" className="h-8 w-8 rounded-full object-cover" />
                <span className="font-semibold text-stone-900 truncate">Lucas Ferreira, PE</span>
              </div>
              <button
                type="button"
                onClick={() => setReading(false)}
                className="flex-shrink-0 rounded-full bg-stone-900 text-amber-300 px-4 py-2 font-mono text-[11px] tracking-wider hover:bg-stone-800 transition-colors"
              >
                ← Back to the city
              </button>
            </div>
          </div>
          <main className="max-w-3xl mx-auto px-6 pb-16">
            <section className="pt-12 pb-4">
              <p className="font-mono text-[11px] text-stone-500 mb-3">Solutions Engineer · NoTraffic</p>
              <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight leading-tight max-w-2xl">
                I work at the seam where AI meets <span className="marker">physical infrastructure.</span>
              </h1>
            </section>
            {DESTINATIONS.map((d) => {
              const S = SECTIONS[d.id]
              return (
                <div key={d.id} className="read-section">
                  <S />
                </div>
              )
            })}
          </main>
        </div>
      )}
    </div>
  )
}
