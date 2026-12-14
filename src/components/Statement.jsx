const stats = [
  { value: '72+', label: 'Intersections managed' },
  { value: '6', label: 'Cities deployed' },
  { value: '25%', label: 'Corridor delay cut' },
  { value: '12h→1h', label: 'ESG reporting cycle' },
]

export default function Statement() {
  return (
    <section className="pb-16">
      <p className="inline-flex items-center gap-2 mb-6 px-3 py-1 rounded-full border border-amber-300 bg-amber-50 font-mono text-[11px] tracking-wide text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Solutions Engineer · NoTraffic
      </p>

      <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight leading-[1.08] mb-5 max-w-3xl">
        I work at the seam where AI meets physical infrastructure.
      </h1>

      <p className="text-lg text-stone-700 leading-relaxed max-w-2xl">
        I'm a Solutions Engineer at NoTraffic. I help agencies figure out what AI
        signal control can do for their streets, and I back it up with what I learned
        putting it in the field: 72+ signalized intersections across six cities in the
        US and Canada, from simulation to go-live to measured results.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-10 max-w-3xl">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm shadow-stone-900/5">
            <div className="font-mono text-xl font-bold text-amber-700">{s.value}</div>
            <div className="text-[11px] text-stone-500 leading-tight mt-1">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
