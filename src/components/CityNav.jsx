import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// The section menu drawn as a little street map. Each tab is a side street off a
// main road. When a section becomes active, the car drives down the road, waits
// for that street's signal to go green, then turns in and parks.

const ROAD_X = 8 // center of the main road
const STUB_X = 22 // where the car parks inside a side street

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function readCar(el) {
  const m = new DOMMatrix(getComputedStyle(el).transform)
  return { x: m.m41 + 5, y: m.m42 + 8, rot: (Math.atan2(m.m12, m.m11) * 180) / Math.PI }
}

const toTransform = ({ x, y, rot }) => `translate(${x - 5}px, ${y - 8}px) rotate(${rot}deg)`

// Pick the target angle closest to the current one so the car never spins the long way.
function turnTo(from, to) {
  const delta = ((((to - from) % 360) + 540) % 360) - 180
  return from + delta
}

function Car({ carRef }) {
  return (
    <div
      ref={carRef}
      aria-hidden="true"
      className="absolute left-0 top-0 z-10 pointer-events-none"
      style={{ transformOrigin: '5px 8px', filter: 'drop-shadow(0 2px 1.5px rgb(28 25 23 / 0.35))' }}
    >
      <svg width="10" height="16" viewBox="0 0 10 16">
        <rect x="0.5" y="0.5" width="9" height="15" rx="3" fill="#d97706" />
        <rect x="1.5" y="6.8" width="7" height="3.6" rx="0.8" fill="#f59e0b" />
        <rect x="1.7" y="3.4" width="6.6" height="3" rx="1" fill="#1c1917" opacity="0.85" />
        <rect x="2" y="10.8" width="6" height="2.3" rx="0.8" fill="#1c1917" opacity="0.7" />
        <circle cx="2.4" cy="1.5" r="0.8" fill="#fef3c7" />
        <circle cx="7.6" cy="1.5" r="0.8" fill="#fef3c7" />
        <rect x="1.6" y="14.6" width="1.6" height="0.8" rx="0.3" fill="#be123c" />
        <rect x="6.8" y="14.6" width="1.6" height="0.8" rx="0.3" fill="#be123c" />
      </svg>
    </div>
  )
}

export default function CityNav({ sections, active, visible, onNavigate }) {
  const navRef = useRef(null)
  const carRef = useRef(null)
  const linkRefs = useRef({})
  const runRef = useRef(0)
  const placedRef = useRef(false)
  const [lights, setLights] = useState({ green: active, amber: null })

  const rowY = (id) => {
    const el = linkRefs.current[id]
    return el ? el.offsetTop + el.offsetHeight / 2 : 0
  }

  // First paint (and whenever the menu becomes visible): park the car without driving.
  useLayoutEffect(() => {
    if (!visible || !carRef.current || placedRef.current) return
    carRef.current.style.transform = toTransform({ x: STUB_X, y: rowY(active), rot: 90 })
    placedRef.current = true
    setLights({ green: active, amber: null })
  }, [visible, active])

  useEffect(() => {
    const car = carRef.current
    if (!visible || !car || !placedRef.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const targetY = rowY(active)
    const run = ++runRef.current
    const live = () => run === runRef.current

    const move = async (to, duration, easing = 'ease-in-out') => {
      const from = readCar(car)
      const end = { ...to, rot: turnTo(from.rot, to.rot) }
      const anim = car.animate([{ transform: toTransform(from) }, { transform: toTransform(end) }], {
        duration,
        easing,
        fill: 'forwards',
      })
      try {
        await anim.finished
      } catch {
        return
      }
      if (!live()) return
      anim.commitStyles()
      anim.cancel()
    }

    const drive = async () => {
      const cur = readCar(car)
      if (Math.abs(cur.y - targetY) < 2 && cur.x > ROAD_X + 4) {
        setLights({ green: active, amber: null })
        return
      }
      if (reduce) {
        car.style.transform = toTransform({ x: STUB_X, y: targetY, rot: 90 })
        setLights({ green: active, amber: null })
        return
      }

      setLights({ green: null, amber: active })
      const heading = targetY > cur.y ? 180 : 0

      // Pull out of the side street onto the main road.
      if (cur.x > ROAD_X + 2) await move({ x: ROAD_X, y: cur.y, rot: heading }, 320, 'ease-out')
      if (!live()) return

      // Drive along the main road to the junction.
      await move({ x: ROAD_X, y: targetY, rot: heading }, 220 + Math.abs(targetY - cur.y) * 3.2)
      if (!live()) return

      // Wait for the green, then turn in.
      await wait(220)
      if (!live()) return
      setLights({ green: active, amber: null })
      await wait(160)
      if (!live()) return
      await move({ x: STUB_X, y: targetY, rot: 90 }, 360, 'ease-out')
    }

    car.getAnimations().forEach((a) => {
      a.commitStyles()
      a.cancel()
    })
    drive()
  }, [active, visible])

  return (
    <nav ref={navRef} className="relative" aria-label="Sections">
      {/* Main road with a dashed center line and a few cars flowing past each street. */}
      <div aria-hidden="true" className="absolute left-[2px] top-0 bottom-0 w-3 rounded-full bg-stone-200 overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 border-l border-dashed border-amber-300" />
        <span className="road-car bg-stone-500" style={{ animationDelay: '0s' }} />
        <span className="road-car bg-emerald-500" style={{ animationDelay: '-2.6s' }} />
        <span className="road-car bg-sky-500" style={{ animationDelay: '-4.9s' }} />
      </div>

      <Car carRef={carRef} />

      {sections.map((s) => {
        const isActive = active === s.id
        const light = lights.green === s.id ? 'green' : lights.amber === s.id ? 'amber' : 'red'
        return (
          <a
            key={s.id}
            ref={(el) => (linkRefs.current[s.id] = el)}
            href={s.href}
            onClick={(e) => onNavigate(e, s.id)}
            aria-current={isActive ? 'true' : undefined}
            className={`group relative block font-mono text-[10px] tracking-widest uppercase py-1.5 pl-10 transition-colors duration-150 ${
              isActive ? 'text-amber-700' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            {/* Side street */}
            <span aria-hidden="true" className="absolute left-[14px] top-1/2 -translate-y-1/2 w-4 h-2.5 bg-stone-200" />
            {/* Signal head at the end of the street */}
            <span
              aria-hidden="true"
              className={`absolute left-[31px] top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                light === 'green'
                  ? 'bg-emerald-500 shadow-[0_0_6px_1px] shadow-emerald-400'
                  : light === 'amber'
                    ? 'bg-amber-400 shadow-[0_0_6px_1px] shadow-amber-300'
                    : 'bg-rose-300 group-hover:bg-amber-400'
              }`}
            />
            <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">
              {s.label}
            </span>
          </a>
        )
      })}
    </nav>
  )
}
