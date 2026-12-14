import { useEffect } from 'react'
import Rail from './components/Rail'
import Statement from './components/Statement'
import About from './components/About'
import Experience from './components/Experience'
import Projects from './components/Projects'
import Skills from './components/Skills'
import Volunteer from './components/Volunteer'
import Now from './components/Now'
import Photography from './components/Photography'
import Footer from './components/Footer'
import { Analytics } from '@vercel/analytics/react'

// Fades each section up the first time it scrolls into view.
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll('main > section:not(:first-child), #contact')
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -8% 0px' }
    )
    els.forEach((el) => {
      el.classList.add('reveal')
      io.observe(el)
    })
    return () => io.disconnect()
  }, [])
}

export default function App() {
  useReveal()

  return (
    <div className="min-h-screen md:grid md:grid-cols-[200px_minmax(0,1fr)] md:items-start">
      <Analytics />
      <Rail />

      <div className="min-w-0 px-6 py-12 md:px-12 md:py-16 max-w-4xl">
        <main>
          <Statement />
          <About />
          <Experience />
          <Projects />
          <Skills />
          <Volunteer />
          <Photography />
          <Now />
        </main>
        <Footer />
      </div>
    </div>
  )
}
