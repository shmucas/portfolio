import SectionHeading from './SectionHeading'
import { photos } from '../photos'

// A few favorites scattered like prints on a table; the full set lives at /photos.
const featured = [
  { file: '02.jpg', tilt: -6 },
  { file: '20.jpg', tilt: 4 },
  { file: '24.jpg', tilt: -2 },
  { file: '13.jpg', tilt: 5 },
  { file: '18.jpg', tilt: -4 },
]

export default function Photography() {
  const picks = featured
    .map((f) => ({ ...f, photo: photos.find((p) => p.file === f.file) }))
    .filter((f) => f.photo)

  return (
    <section id="photography" className="py-16 border-t border-stone-200 scroll-mt-6">
      <SectionHeading eyebrow="Photography" title="Through the X-T50." />

      <p className="text-stone-600 leading-relaxed max-w-2xl mb-10">
        I usually have my Fujifilm X-T50 on me anywhere worth the trip. These are some
        favorites from the mountains, the desert, and a few cities along the way.
      </p>

      <div className="flex flex-wrap justify-center sm:justify-start gap-4 sm:gap-0 sm:pl-4">
        {picks.map(({ file, tilt, photo }) => (
          <a
            key={file}
            href="/photos"
            target="_blank"
            rel="noopener noreferrer"
            style={{ '--tilt': `${tilt}deg` }}
            className="polaroid block w-36 sm:w-40 sm:-ml-4 flex-shrink-0 bg-white p-2 pb-1 rounded-sm border border-stone-200 shadow-md shadow-stone-900/10"
            aria-label={`${photo.place || 'Photo'}, ${photo.year}. Open the gallery in a new tab`}
          >
            <img
              src={`/photos/thumb/${file}`}
              alt=""
              width="800"
              height="800"
              loading="lazy"
              className="w-full aspect-square object-cover"
            />
            <span className="block text-center font-hand text-lg text-stone-600 leading-tight py-1">
              {photo.place || photo.year}
            </span>
          </a>
        ))}
      </div>

      <a
        href="/photos"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block mt-8 font-mono text-xs tracking-wider text-amber-700 hover:text-amber-800 transition-colors"
      >
        See all {photos.length} photos &#8599;
      </a>
    </section>
  )
}
