import { useEffect, useRef, useState } from 'react'

// A small live corridor: cars flow along a main street and cross streets,
// signals cycle on their own, and clicking a signal flips it early.

const COLORS = { G: '#10b981', Y: '#f59e0b', R: '#f43f5e' }
const CAR_COLORS = ['#d97706', '#292524', '#059669', '#fb7185', '#0ea5e9', '#a16207']
const ROAD = 26
const GAP = 15

function buildWorld(w, h) {
  const cy = Math.round(h * 0.5)
  const count = Math.max(2, Math.min(5, Math.floor(w / 170)))
  const xs = Array.from({ length: count }, (_, i) => Math.round((w * (i + 0.5)) / count))

  const signals = xs.map((x, i) => ({
    x,
    y: cy,
    phase: i % 2 ? 'NS' : 'EW',
    sub: 'G',
    t: 2 + Math.random() * 3,
    ripple: 0,
  }))

  const lanes = []
  // Main street, both directions.
  lanes.push({ dir: 'EW', len: w + 20, pos: (s) => [s - 10, cy + 7], angle: 0, vmax: 75, rate: 1.1, stops: signals.map((sg, i) => ({ s: sg.x + 10, i })) })
  lanes.push({ dir: 'EW', len: w + 20, pos: (s) => [w + 10 - s, cy - 7], angle: Math.PI, vmax: 75, rate: 1.1, stops: signals.map((sg, i) => ({ s: w + 10 - sg.x, i })).reverse() })
  // Cross streets.
  signals.forEach((sg, i) => {
    lanes.push({ dir: 'NS', len: h + 20, pos: (s) => [sg.x - 7, s - 10], angle: Math.PI / 2, vmax: 55, rate: 0.3, stops: [{ s: cy + 10, i }] })
    lanes.push({ dir: 'NS', len: h + 20, pos: (s) => [sg.x + 7, h + 10 - s], angle: -Math.PI / 2, vmax: 55, rate: 0.3, stops: [{ s: h + 10 - cy, i }] })
  })
  lanes.forEach((l) => {
    l.cars = []
    l.spawn = Math.random() / l.rate
  })

  return { w, h, cy, signals, lanes }
}

function step(world, dt) {
  for (const sg of world.signals) {
    sg.t -= dt
    sg.ripple = Math.max(0, sg.ripple - dt)
    if (sg.t > 0) continue
    if (sg.sub === 'G') {
      sg.sub = 'Y'
      sg.t = 1.2
    } else if (sg.sub === 'Y') {
      sg.sub = 'R'
      sg.t = 0.6
    } else {
      sg.phase = sg.phase === 'EW' ? 'NS' : 'EW'
      sg.sub = 'G'
      sg.t = sg.phase === 'EW' ? 5 + Math.random() * 3 : 2.5 + Math.random() * 1.5
    }
  }

  for (const lane of world.lanes) {
    lane.spawn -= dt
    const last = lane.cars[lane.cars.length - 1]
    if (lane.spawn <= 0 && (!last || last.s > GAP + 6)) {
      lane.cars.push({ s: 0, v: lane.vmax * 0.6, color: CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0] })
      lane.spawn = (0.4 + Math.random()) / lane.rate
    }

    lane.cars.forEach((car, idx) => {
      let limit = Infinity
      if (idx > 0) limit = lane.cars[idx - 1].s - GAP
      for (const stop of lane.stops) {
        const line = stop.s - ROAD / 2 - 4
        if (car.s > line + 1) continue
        const sg = world.signals[stop.i]
        const go = sg.phase === lane.dir && (sg.sub === 'G' || (sg.sub === 'Y' && line - car.s < 12))
        if (!go) {
          limit = Math.min(limit, line)
          break
        }
      }
      const target = Math.max(0, Math.min(lane.vmax, (limit - car.s) * 2.4))
      car.v += (target - car.v) * Math.min(1, dt * 4)
      car.s += car.v * dt
    })
    lane.cars = lane.cars.filter((c) => c.s < lane.len)
  }
}

function draw(ctx, world, hover) {
  const { w, h, cy, signals, lanes } = world
  ctx.clearRect(0, 0, w, h)

  ctx.lineCap = 'butt'
  ctx.strokeStyle = '#e7e5e4'
  ctx.lineWidth = ROAD
  ctx.beginPath()
  ctx.moveTo(0, cy)
  ctx.lineTo(w, cy)
  signals.forEach((sg) => {
    ctx.moveTo(sg.x, 0)
    ctx.lineTo(sg.x, h)
  })
  ctx.stroke()

  ctx.setLineDash([6, 8])
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#fcd34d'
  ctx.beginPath()
  ctx.moveTo(0, cy)
  ctx.lineTo(w, cy)
  ctx.stroke()
  ctx.setLineDash([])

  for (const lane of lanes) {
    for (const car of lane.cars) {
      const [x, y] = lane.pos(car.s)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(lane.angle)
      // Short motion trail, longer when moving fast.
      ctx.globalAlpha = 0.18
      ctx.fillStyle = car.color
      ctx.fillRect(-4 - car.v * 0.18, -2.5, car.v * 0.18, 5)
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.roundRect(-5, -3, 10, 6, 2.5)
      ctx.fill()
      ctx.restore()
    }
  }

  signals.forEach((sg, i) => {
    const ew = sg.phase === 'EW' ? sg.sub : 'R'
    const ns = sg.phase === 'NS' ? sg.sub : 'R'
    const heads = [
      [sg.x + ROAD / 2 + 7, sg.y - ROAD / 2 - 7, ew],
      [sg.x - ROAD / 2 - 7, sg.y + ROAD / 2 + 7, ns],
    ]
    for (const [x, y, c] of heads) {
      ctx.shadowColor = COLORS[c]
      ctx.shadowBlur = 10
      ctx.fillStyle = COLORS[c]
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowBlur = 0

    if (sg.ripple > 0) {
      const k = 1 - sg.ripple / 0.8
      ctx.strokeStyle = `rgba(217, 119, 6, ${1 - k})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(sg.x, sg.y, 18 + k * 30, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (hover === i) {
      ctx.setLineDash([3, 4])
      ctx.strokeStyle = '#d97706'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(sg.x, sg.y, 24, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }
  })
}

export default function SignalCanvas() {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const worldRef = useRef(null)
  const hoverRef = useRef(-1)
  const [flips, setFlips] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = 0
    let visible = true

    const resize = () => {
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = window.devicePixelRatio || 1
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      worldRef.current = buildWorld(w, h)
      // Warm up so the street is already busy on first paint.
      for (let i = 0; i < 300; i++) step(worldRef.current, 1 / 30)
      draw(ctx, worldRef.current, hoverRef.current)
    }

    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0)
      last = t
      if (visible) {
        step(worldRef.current, dt)
        draw(ctx, worldRef.current, hoverRef.current)
      }
      raf = requestAnimationFrame(loop)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(wrap)
    if (!reduce) raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  const nearest = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const sigs = worldRef.current?.signals || []
    return sigs.findIndex((sg) => Math.hypot(sg.x - x, sg.y - y) < 34)
  }

  const onMove = (e) => {
    const i = nearest(e)
    hoverRef.current = i
    canvasRef.current.style.cursor = i >= 0 ? 'pointer' : 'default'
  }

  const onClick = (e) => {
    const i = nearest(e)
    if (i < 0) return
    const sg = worldRef.current.signals[i]
    if (sg.sub === 'G') sg.t = 0
    sg.ripple = 0.8
    setFlips((n) => n + 1)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      step(worldRef.current, 2)
      draw(canvasRef.current.getContext('2d'), worldRef.current, i)
    }
  }

  return (
    <div className="mt-10 max-w-3xl">
      <div
        ref={wrapRef}
        className="relative h-56 sm:h-64 rounded-2xl border border-stone-200 bg-white/70 overflow-hidden shadow-sm shadow-stone-900/5 dot-grid"
      >
        <canvas
          ref={canvasRef}
          onMouseMove={onMove}
          onMouseLeave={() => (hoverRef.current = -1)}
          onClick={onClick}
          aria-label="Animated corridor of traffic signals. Click a signal to switch it."
          role="img"
          className="block"
        />
      </div>
      <div className="flex items-center justify-between mt-2 px-1">
        <p className="font-hand text-xl text-stone-500 -rotate-1">
          go ahead, tap a signal and flip it
        </p>
        <p className="font-mono text-[11px] tracking-wider text-stone-400">
          signals flipped: <span className="text-amber-700">{flips}</span>
        </p>
      </div>
    </div>
  )
}
