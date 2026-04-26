'use client'

import { useState } from 'react'

const defaultQuery = {
  cityid: '60763',
  city: 'New York',
  check_in: '2026-06-01',
  check_out: '2026-06-02',
}

const architectureSteps = [
  'Nightly cron triggers a Makcorps city scan for tracked destinations.',
  'Each scan normalizes hotel rows and appends a 30-day rolling price history in Supabase.',
  'Deal detection compares the latest price against the rolling average and flags outliers.',
  'A budget optimizer ranks deal candidates and allocates nights by strongest savings first.',
]

const dealRules = [
  { label: 'DEAL', value: '20% below rolling average' },
  { label: 'GREAT DEAL', value: '35% below rolling average' },
]

export default function Home() {
  const [query, setQuery] = useState(defaultQuery)
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState(null)
  const [error, setError] = useState('')

  const endpoint = `/api/hotel-prices?cityid=${encodeURIComponent(query.cityid)}&city=${encodeURIComponent(
    query.city,
  )}&check_in=${encodeURIComponent(query.check_in)}&check_out=${encodeURIComponent(query.check_out)}`

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch(endpoint)
      const data = await res.json()

      setResponse({
        ok: res.ok,
        status: res.status,
        data,
      })

      if (!res.ok) {
        setError(data.detail || data.error || 'Request failed')
      }
    } catch (fetchError) {
      setResponse(null)
      setError(fetchError.message || 'Unable to call the API route')
    } finally {
      setLoading(false)
    }
  }

  function handleChange(event) {
    const { name, value } = event.target
    setQuery((current) => ({ ...current, [name]: value }))
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 lg:px-10 lg:py-14">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="overflow-hidden rounded-[32px] border border-black/10 bg-[var(--panel)] p-8 shadow-[0_30px_80px_rgba(12,23,44,0.12)]">
            <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-full border border-black/10 px-3 py-1 text-black/65">
                Next.js + Supabase + Makcorps
              </span>
            </div>

            <div className="max-w-3xl space-y-5">
              <p className="text-sm font-medium uppercase tracking-[0.24em] text-[var(--accent)]">
                Hotel Price Tracking Engine
              </p>
              <h1 className="max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
                Daily hotel scans, rolling price history, and deal detection from first-party data.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-black/70">
                This prototype covers the paid test surface area: fetch hotel prices for a city and
                date range, normalize the payload, save rows to Supabase, and return JSON that is
                ready for downstream deal scoring.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {architectureSteps.map((step) => (
                <article
                  key={step}
                  className="rounded-[24px] border border-black/10 bg-white/80 p-5 backdrop-blur"
                >
                  <p className="text-sm leading-7 text-black/75">{step}</p>
                </article>
              ))}
            </div>
          </div>

          <aside className="grid gap-6">
            <div className="rounded-[28px] border border-black/10 bg-[var(--ink)] p-7 text-white shadow-[0_24px_60px_rgba(13,28,55,0.18)]">
              <p className="text-sm uppercase tracking-[0.22em] text-white/55">Deal Rules</p>
              <div className="mt-5 space-y-4">
                {dealRules.map((rule) => (
                  <div key={rule.label} className="rounded-[22px] bg-white/8 p-4">
                    <div className="text-xs uppercase tracking-[0.24em] text-white/50">
                      {rule.label}
                    </div>
                    <div className="mt-2 text-lg font-medium">{rule.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[28px] border border-black/10 bg-[var(--panel-strong)] p-7">
              <p className="text-sm uppercase tracking-[0.22em] text-[var(--accent)]">
                Optimizer Approach
              </p>
              <p className="mt-4 text-base leading-7 text-black/72">
                I would model each hotel-night as a candidate segment with a score based on percent
                savings, absolute savings, and review-quality constraints. Then I would solve the
                stay plan with dynamic programming: maximize total score while respecting budget,
                trip length, and continuity rules.
              </p>
            </div>
          </aside>
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
          <section className="rounded-[32px] border border-black/10 bg-[var(--panel)] p-8 shadow-[0_24px_60px_rgba(12,23,44,0.08)]">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.22em] text-[var(--accent)]">
                  API Route Test
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
                  Run the paid test endpoint
                </h2>
              </div>
              <span className="rounded-full border border-black/10 px-3 py-1 text-sm text-black/60">
                `GET /api/hotel-prices`
              </span>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-black/65">City ID</span>
                <input
                  className="demo-input"
                  name="cityid"
                  value={query.cityid}
                  onChange={handleChange}
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-black/65">City Label</span>
                <input
                  className="demo-input"
                  name="city"
                  value={query.city}
                  onChange={handleChange}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-black/65">Check-in</span>
                  <input
                    className="demo-input"
                    type="date"
                    name="check_in"
                    value={query.check_in}
                    onChange={handleChange}
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-black/65">Check-out</span>
                  <input
                    className="demo-input"
                    type="date"
                    name="check_out"
                    value={query.check_out}
                    onChange={handleChange}
                  />
                </label>
              </div>

              <button className="demo-button" disabled={loading} type="submit">
                {loading ? 'Calling route...' : 'Fetch, store, and inspect JSON'}
              </button>
            </form>

            <div className="mt-6 rounded-[24px] bg-[var(--ink)] p-5 text-sm text-white">
              <div className="mb-2 text-xs uppercase tracking-[0.22em] text-white/45">
                Request URL
              </div>
              <code className="break-all leading-7 text-white/88">{endpoint}</code>
            </div>
          </section>

          <section className="rounded-[32px] border border-black/10 bg-[var(--panel)] p-8 shadow-[0_24px_60px_rgba(12,23,44,0.08)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.22em] text-[var(--accent)]">
                  Response Preview
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
                  Inspect success or upstream failure quickly
                </h2>
              </div>

              {response ? (
                <span
                  className={`rounded-full px-3 py-1 text-sm font-medium ${
                    response.ok
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  HTTP {response.status}
                </span>
              ) : null}
            </div>

            {error ? (
              <div className="mt-6 rounded-[24px] border border-amber-200 bg-amber-50 p-4 text-amber-950">
                {error}
              </div>
            ) : null}

            <div className="mt-6 rounded-[28px] bg-[var(--panel-strong)] p-5">
              <pre className="max-h-[28rem] overflow-auto text-sm leading-7 text-black/78 whitespace-pre-wrap">
                {response
                  ? JSON.stringify(response.data, null, 2)
                  : `{
  "status": "ready",
  "hint": "Run the form to execute the route and inspect the payload here."
}`}
              </pre>
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}
