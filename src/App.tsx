import { useEffect, useMemo, useState } from 'react'

type Row = {
  year: number
  round: number
  name: string
  surname: string
  team: string
  grid: number
  positionOrder: number
  podium: number
  p_podium: number
}

type Metrics = {
  auc: Record<string, number>
  winner_picked: string
  importance: Record<string, number>
}

const TEAM_COLORS: [string, string][] = [
  ['red bull', '#3671C6'],
  ['mercedes', '#27F4D2'],
  ['ferrari', '#E8002D'],
  ['mclaren', '#FF8000'],
  ['alpine', '#0093CC'],
  ['aston', '#229971'],
  ['williams', '#64C4FF'],
  ['alphatauri', '#6692FF'],
  ['rb f1', '#6692FF'],
  ['alfa', '#C92D4B'],
  ['sauber', '#52E252'],
  ['haas', '#B6BABD'],
]

function teamColor(team: string) {
  const t = team.toLowerCase()
  return TEAM_COLORS.find(([k]) => t.includes(k))?.[1] ?? '#888888'
}

const MEDALS = ['#F5C542', '#C0C7D1', '#CD7F32']

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
      <div className="text-xs uppercase tracking-widest text-white/50">{label}</div>
      <div className="mt-2 text-3xl font-bold">{value}</div>
      {hint && <div className="mt-1 text-xs text-white/40">{hint}</div>}
    </div>
  )
}

function PodiumCard({ title, drivers, hits }: { title: string; drivers: Row[]; hits?: Set<string> }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="text-xs uppercase tracking-widest text-white/50">{title}</div>
      <div className="mt-3 space-y-3">
        {drivers.map((d, i) => (
          <div key={d.surname + d.team} className="flex items-center gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-black"
              style={{ background: MEDALS[i] }}
            >
              {i + 1}
            </div>
            <div className="h-8 w-1 rounded" style={{ background: teamColor(d.team) }} />
            <div className="flex-1">
              <div className="font-semibold">{d.surname}</div>
              <div className="text-xs text-white/50">{d.team}</div>
            </div>
            {hits?.has(d.surname + d.team) && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
                correct
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function DriverRow({ d, rank, top }: { d: Row; rank: number; top: boolean }) {
  const pct = Math.round(d.p_podium * 100)
  const color = teamColor(d.team)
  return (
    <div
      className={
        'rise flex items-center gap-3 rounded-xl border p-3 transition hover:bg-white/10 ' +
        (d.podium === 1 ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-white/10 bg-white/[0.03]')
      }
      style={{ animationDelay: rank * 30 + 'ms' }}
    >
      <div className="w-6 text-center text-sm text-white/40">{rank + 1}</div>
      <div className="h-10 w-1 rounded" style={{ background: color }} />
      <div className="w-32 sm:w-44">
        <div className="font-semibold">{d.surname}</div>
        <div className="truncate text-xs text-white/50">{d.team}</div>
      </div>
      <div className="flex-1">
        <div className="h-2.5 rounded-full bg-white/10">
          <div
            className="h-2.5 rounded-full transition-all duration-700"
            style={{ width: pct + '%', background: color }}
          />
        </div>
      </div>
      <div className="w-12 text-right text-sm font-semibold">{pct}%</div>
      <div className="hidden w-28 text-right text-xs text-white/50 sm:block">
        Grid {d.grid} → P{d.positionOrder}
      </div>
      {top && (
        <span className="hidden rounded-full bg-blue-500/20 px-2 py-0.5 text-xs text-blue-300 sm:inline">
          top pick
        </span>
      )}
    </div>
  )
}

export default function App() {
  const [rows, setRows] = useState<Row[]>([])
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [error, setError] = useState('')
  const [year, setYear] = useState<number | null>(null)
  const [round, setRound] = useState<number | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/predictions.json').then((r) => r.json()),
      fetch('/metrics.json').then((r) => r.json()),
    ])
      .then(([p, m]: [Row[], Metrics]) => {
        setRows(p)
        setMetrics(m)
        const last = p.reduce((a, b) =>
          b.year * 100 + b.round > a.year * 100 + a.round ? b : a,
        )
        setYear(last.year)
        setRound(last.round)
      })
      .catch(() => setError('Could not load the data files.'))
  }, [])

  const years = useMemo(() => [...new Set(rows.map((r) => r.year))].sort(), [rows])

  const races = useMemo(() => {
    const m = new Map<number, string>()
    rows.filter((r) => r.year === year).forEach((r) => m.set(r.round, r.name))
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [rows, year])

  const drivers = useMemo(
    () =>
      rows
        .filter((r) => r.year === year && r.round === round)
        .sort((a, b) => b.p_podium - a.p_podium),
    [rows, year, round],
  )

  const predictedTop3 = drivers.slice(0, 3)
  const actualTop3 = useMemo(
    () =>
      drivers
        .filter((d) => d.positionOrder <= 3)
        .sort((a, b) => a.positionOrder - b.positionOrder),
    [drivers],
  )
  const hits = new Set(
    predictedTop3.filter((d) => d.podium === 1).map((d) => d.surname + d.team),
  )

  function pickYear(y: number) {
    setYear(y)
    const first = rows
      .filter((r) => r.year === y)
      .reduce((a, b) => (b.round < a.round ? b : a))
    setRound(first.round)
  }

  if (error) return <p className="p-6 text-red-400">{error}</p>
  if (!metrics || year === null) return <p className="p-6 text-white">Loading…</p>

  const importance = Object.entries(metrics.importance).sort((a, b) => b[1] - a[1])
  const maxImp = importance[0][1]
  const raceName = races.find(([r]) => r === round)?.[1] ?? ''

  return (
    <div className="min-h-screen bg-[#0b0b10] text-white">
      <header className="border-b border-white/10 bg-gradient-to-br from-red-600/30 via-transparent to-transparent">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
          <div className="text-xs uppercase tracking-[0.3em] text-red-400">Machine learning demo</div>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">F1 Podium Predictor</h1>
          <p className="mt-3 max-w-2xl text-white/60">
            An XGBoost model estimates each driver&apos;s podium chance using only what is
            known before the race: grid position and rolling form. Pick a race to
            compare the prediction with reality.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="XGBoost AUC"
            value={metrics.auc['XGBoost'].toFixed(3)}
            hint="Held-out 2022-2024 races"
          />
          <StatCard
            label="Grid-only AUC"
            value={metrics.auc['Grid only'].toFixed(3)}
            hint="Baseline: starting position alone"
          />
          <StatCard
            label="Winners picked"
            value={metrics.winner_picked}
            hint="Same as the pole-sitter baseline"
          />
        </section>

        <section className="mt-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-white/50">Selected race</div>
            <h2 className="text-2xl font-bold">
              {year} {raceName}
            </h2>
          </div>
          <div className="flex gap-3">
            <select
              className="rounded-lg border border-white/20 bg-[#15151d] px-3 py-2"
              value={year}
              onChange={(e) => pickYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              className="rounded-lg border border-white/20 bg-[#15151d] px-3 py-2"
              value={round ?? ''}
              onChange={(e) => setRound(Number(e.target.value))}
            >
              {races.map(([r, name]) => (
                <option key={r} value={r}>{r}. {name}</option>
              ))}
            </select>
          </div>
        </section>

        <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PodiumCard title="Model's predicted podium" drivers={predictedTop3} hits={hits} />
          <PodiumCard title="Actual podium" drivers={actualTop3} />
        </section>
        <p className="mt-3 text-sm text-white/60">
          The model got <span className="font-semibold text-white">{hits.size} of 3</span>{' '}
          podium places right in this race.
        </p>

        <section className="mt-8">
          <h3 className="mb-3 text-sm uppercase tracking-widest text-white/50">
            Full grid, ranked by predicted podium chance
          </h3>
          <div className="space-y-2">
            {drivers.map((d, i) => (
              <DriverRow key={d.surname + d.team} d={d} rank={i} top={i === 0} />
            ))}
          </div>
          <p className="mt-3 text-xs text-white/40">
            Green rows finished on the podium. Left stripe shows the team colour.
          </p>
        </section>

        <section className="mt-12 rounded-2xl border border-white/10 bg-white/5 p-6">
          <h3 className="text-xl font-semibold">How the model works</h3>
          <div className="mt-4 space-y-3">
            {importance.map(([name, value]) => (
              <div key={name} className="flex items-center gap-3 text-sm">
                <div className="w-40 text-white/60">{name.replace(/_/g, ' ')}</div>
                <div className="h-2 flex-1 rounded-full bg-white/10">
                  <div
                    className="h-2 rounded-full bg-red-500"
                    style={{ width: (value / maxImp) * 100 + '%' }}
                  />
                </div>
                <div className="w-10 text-right">{value.toFixed(2)}</div>
              </div>
            ))}
          </div>
          <ul className="mt-5 list-disc space-y-1 pl-5 text-white/70">
            <li>Qualifying position explains most of the result.</li>
            <li>Leak-free driver and team form add a small, steady gain.</li>
            <li>Picking race winners is no better than &quot;pole sitter wins&quot;.</li>
          </ul>
        </section>

        <footer className="mt-10 text-center text-xs text-white/30">
          Built with React, TypeScript and Tailwind. Model: XGBoost, trained on 2003-2021.
        </footer>
      </main>
    </div>
  )
}