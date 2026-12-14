import SectionHeading from './SectionHeading'

export default function About() {
  return (
    <section id="about" className="py-16 border-t border-stone-200 scroll-mt-6">
      <SectionHeading eyebrow="About" />

      <div className="space-y-4 max-w-2xl">
        <p className="text-stone-700 text-base leading-relaxed">
          I'm a Solutions Engineer at{' '}
          <span className="text-stone-900 font-medium">NoTraffic</span>, a Series C AI
          mobility startup. I sit between local city agencies, state departments of
          transportation, and our product. I run the technical side of demos, review
          specs, and show agencies what AI traffic signal control can actually do
          before they commit to it.
        </p>
        <p className="text-stone-600 leading-relaxed">
          Before this I was on the deployment side as a Signal Optimization Engineer,
          taking a control algorithm that works in a model and making it survive contact
          with real hardware and real agencies. That meant running
          stakeholder workshops, building SUMO microsimulation models, tuning the
          optimization algorithm, and delivering the before and
          after numbers that prove it worked. So when an agency asks a hard question on
          a call, I've usually seen the answer in the field.
        </p>
      </div>

      <div className="mt-8 max-w-2xl">
        <p className="mono-label mb-2">Off the clock</p>
        <p className="text-stone-600 leading-relaxed">
          Brazilian by birth: born in Curitiba, grew up in Rio de Janeiro, moved to
          America at seven and was raised in Maine, without a word of English at first.
          Atlanta has been home since 2012. I'm a maker at heart: I like hardware
          projects and there's usually a microcontroller and a soldering iron on my desk.
          Outside of that I run, play soccer and chess, sketch, and usually have a film
          camera and my Fujifilm X-T50 on me anywhere worth the trip. The overlap between
          creative and analytical thinking is what pulled me into engineering, and it
          still keeps me sharp. Vai Corinthians.
        </p>
      </div>

      <div className="mt-8">
        <p className="mono-label mb-2">Education</p>
        <p className="text-stone-900 text-sm font-medium">Georgia Institute of Technology</p>
        <p className="text-stone-600 text-sm">B.S. Civil Engineering</p>
        <p className="text-stone-500 text-xs font-mono mt-1">2018 – 2021</p>
      </div>
    </section>
  )
}
