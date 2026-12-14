import { useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { photos } from './photos'

const caption = (p) => (p.place ? `${p.place} · ${p.year}` : p.year)

export default function Photos() {
  const [open, setOpen] = useState(null)

  useEffect(() => {
    document.title = 'Photography · Lucas Ferreira'
  }, [])

  useEffect(() => {
    if (open === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % photos.length)
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + photos.length) % photos.length)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const current = open === null ? null : photos[open]

  return (
    <div className="min-h-screen px-4 sm:px-8 py-10 max-w-6xl mx-auto">
      <Analytics />

      <header className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <p className="mono-label mb-2">Photography</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
            Through the X-T50.
          </h1>
          <p className="text-stone-600 mt-3 max-w-xl leading-relaxed">
            Shot on a Fujifilm X-T50. Mountains, desert, the coast, and a few cities
            along the way. Tap any photo to see it bigger.
          </p>
        </div>
        <a
          href="/"
          className="font-mono text-xs tracking-wider text-stone-600 hover:text-amber-700 transition-colors"
        >
          &#8592; Lucas Ferreira, PE
        </a>
      </header>

      <div className="columns-2 md:columns-3 gap-3 sm:gap-4">
        {photos.map((p, i) => (
          <button
            key={p.file}
            onClick={() => setOpen(i)}
            className="group relative block w-full mb-3 sm:mb-4 break-inside-avoid overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
            aria-label={`Open photo: ${caption(p)}`}
          >
            <img
              src={`/photos/thumb/${p.file}`}
              alt={caption(p)}
              width={p.w}
              height={p.h}
              loading="lazy"
              className="w-full h-auto transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="absolute left-2 bottom-2 px-2 py-0.5 rounded-full bg-black/50 font-mono text-[10px] tracking-wider text-white opacity-0 group-hover:opacity-100 transition-opacity">
              {caption(p)}
            </span>
          </button>
        ))}
      </div>

      <footer className="mt-12 pt-6 border-t border-stone-200 font-mono text-xs text-stone-500">
        © {new Date().getFullYear()} Lucas Ferreira · All photos mine
      </footer>

      {current && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-black/90"
          role="dialog"
          aria-modal="true"
          aria-label={caption(current)}
          onClick={() => setOpen(null)}
        >
          <button
            onClick={(e) => {
              e.stopPropagation()
              setOpen((i) => (i - 1 + photos.length) % photos.length)
            }}
            aria-label="Previous photo"
            className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 p-3 text-3xl text-stone-300 hover:text-white"
          >
            &#8249;
          </button>

          <figure className="max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <img
              src={`/photos/${current.file}`}
              alt={caption(current)}
              width={current.w}
              height={current.h}
              className="mx-auto max-h-[82vh] w-auto h-auto rounded-lg"
            />
            <figcaption className="mt-3 flex justify-between font-mono text-[11px] tracking-wider text-stone-400">
              <span>{caption(current)}</span>
              <span>
                {open + 1} / {photos.length}
              </span>
            </figcaption>
          </figure>

          <button
            onClick={(e) => {
              e.stopPropagation()
              setOpen((i) => (i + 1) % photos.length)
            }}
            aria-label="Next photo"
            className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 p-3 text-3xl text-stone-300 hover:text-white"
          >
            &#8250;
          </button>

          <button
            onClick={() => setOpen(null)}
            aria-label="Close photo"
            className="absolute top-3 right-4 p-2 text-2xl leading-none text-stone-300 hover:text-white"
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
