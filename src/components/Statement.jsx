import SignalCanvas from './SignalCanvas'

export default function Statement() {
  return (
    <section className="pb-16">
      <p className="inline-flex items-center gap-2 mb-6 px-3 py-1 rounded-full border border-amber-300 bg-amber-50 font-mono text-[11px] tracking-wide text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Solutions Engineer · NoTraffic
      </p>

      <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight leading-[1.08] mb-5 max-w-3xl">
        I work at the seam where AI meets{' '}
        <span className="marker">physical infrastructure.</span>
      </h1>

      <p className="text-lg text-stone-700 leading-relaxed max-w-2xl">
        I'm a Solutions Engineer at NoTraffic. I help agencies throughout North America
        deploy AI at the traffic signal.
      </p>

      <SignalCanvas />
    </section>
  )
}
