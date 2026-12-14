import SectionHeading from './SectionHeading'
import { photos } from '../photos'

// A few favorites on the home page; the full set lives at /photos.
const featured = ['02.jpg', '20.jpg', '24.jpg', '18.jpg']

export default function Photography() {
  const picks = featured.map((f) => photos.find((p) => p.file === f)).filter(Boolean)

  return (
    <section id="photography" className="py-16 border-t border-stone-200 scroll-mt-6">
      <SectionHeading eyebrow="Photography" title="Through the X-T50." />

      <p className="text-stone-600 leading-relaxed max-w-2xl mb-6">
        I usually have my Fujifilm X-T50 on me anywhere worth the trip. These are some
        favorites from the mountains, the desert, and a few cities along the way.
      </p>

      <a
        href="/photos"
        target="_blank"
        rel="noopener noreferrer"
        className="group grid grid-cols-2 sm:grid-cols-4 gap-3"
        aria-label="Open the photography gallery in a new tab"
      >
        {picks.map((p) => (
          <img
            key={p.file}
            src={`/photos/thumb/${p.file}`}
            alt={p.place ? `${p.place}, ${p.year}` : `Photo from ${p.year}`}
            width="800"
            height="800"
            loading="lazy"
            className="w-full aspect-square object-cover rounded-xl border border-stone-200 transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ))}
      </a>

      <a
        href="/photos"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block mt-4 font-mono text-xs tracking-wider text-amber-700 hover:text-amber-800 transition-colors"
      >
        See all {photos.length} photos &#8599;
      </a>
    </section>
  )
}
