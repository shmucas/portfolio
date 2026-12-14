import { Analytics } from '@vercel/analytics/react'
import { DESTINATIONS } from './city/destinations'
import About from './components/About'
import Experience from './components/Experience'
import Projects from './components/Projects'
import Skills from './components/Skills'
import Volunteer from './components/Volunteer'
import Photography from './components/Photography'
import Now from './components/Now'
import Footer from './components/Footer'

const SECTIONS = { about: About, experience: Experience, projects: Projects, skills: Skills, volunteer: Volunteer, photography: Photography, now: Now, contact: Footer }

// The whole site as one plain page: for people who'd rather skip the drive, and
// for search engines. Pre-rendered to static HTML at build (scripts/prerender.mjs).
export default function ReadPage() {
  return (
    <div className="min-h-screen bg-paper">
      <Analytics />
      <header className="sticky top-0 z-10 bg-paper/90 backdrop-blur border-b border-stone-200">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/avatar.jpg" alt="Lucas Ferreira" width="320" height="320" className="h-8 w-8 rounded-full object-cover" />
            <span className="font-semibold text-stone-900 truncate">Lucas Ferreira, PE</span>
          </div>
          <a
            href="/"
            className="flex-shrink-0 rounded-full bg-stone-900 text-amber-300 px-4 py-2 font-mono text-[11px] tracking-wider hover:bg-stone-800 transition-colors"
          >
            Drive the city →
          </a>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-6 pb-16">
        <section className="pt-12 pb-4">
          <p className="font-mono text-[11px] text-stone-500 mb-3">Solutions Engineer · NoTraffic · Atlanta, GA</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight leading-tight max-w-2xl">
            I work at the seam where AI meets <span className="marker">physical infrastructure.</span>
          </h1>
          <nav aria-label="Sections" className="flex flex-wrap gap-x-4 gap-y-1 mt-6">
            {DESTINATIONS.map((d) => (
              <a key={d.id} href={`#${d.id}`} className="font-mono text-xs text-stone-500 hover:text-amber-700 transition-colors">
                {d.label}
              </a>
            ))}
          </nav>
        </section>
        {DESTINATIONS.map((d) => {
          const S = SECTIONS[d.id]
          return <S key={d.id} />
        })}
      </main>
    </div>
  )
}
