import { useEffect, useRef, useState } from 'react'

// Loads the three.js city only after the page is up, so the hero text paints first.
export default function City3D() {
  const ref = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let dispose = null
    let cancelled = false
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    import('../city/cityScene.js')
      .then(({ createCity }) => {
        if (cancelled || !ref.current) return
        dispose = createCity(ref.current, { reduceMotion })
      })
      .catch(() => setFailed(true))

    return () => {
      cancelled = true
      if (dispose) dispose()
    }
  }, [])

  return (
    <div className="mt-10 max-w-4xl">
      <div
        ref={ref}
        role="img"
        aria-label="A small 3D city where an amber car drives through signalized intersections"
        className={`relative h-72 sm:h-96 rounded-2xl border border-stone-200 overflow-hidden shadow-sm shadow-stone-900/5 bg-[#f3efe7] ${
          failed ? 'dot-grid' : ''
        }`}
      />
    </div>
  )
}
