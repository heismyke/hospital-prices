import { NextResponse } from 'next/server'

const defaultTrackedCities = [
  { cityid: '60763', city: 'New York' },
  { cityid: '34438', city: 'Miami' },
  { cityid: '45963', city: 'Las Vegas' },
]

function getTrackedCities() {
  const raw = process.env.TRACKED_CITIES_JSON

  if (!raw) {
    return defaultTrackedCities
  }

  try {
    const parsed = JSON.parse(raw)

    if (
      Array.isArray(parsed) &&
      parsed.every((item) => item && typeof item.cityid === 'string' && typeof item.city === 'string')
    ) {
      return parsed
    }
  } catch {}

  return defaultTrackedCities
}

function getDateRange() {
  const start = new Date()
  start.setUTCDate(start.getUTCDate() + 1)

  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)

  const toIsoDate = (value) => value.toISOString().slice(0, 10)

  return {
    check_in: toIsoDate(start),
    check_out: toIsoDate(end),
  }
}

function isAuthorized(request) {
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret) {
    return true
  }

  const authHeader = request.headers.get('authorization')
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
  const querySecret = new URL(request.url).searchParams.get('secret')

  return bearer === cronSecret || querySecret === cronSecret
}

export async function GET(request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized cron request' }, { status: 401 })
  }

  const { searchParams, origin } = new URL(request.url)
  const trackedCities = getTrackedCities()
  const forcedCheckIn = searchParams.get('check_in')
  const forcedCheckOut = searchParams.get('check_out')
  const range =
    forcedCheckIn && forcedCheckOut
      ? { check_in: forcedCheckIn, check_out: forcedCheckOut }
      : getDateRange()

  const results = await Promise.all(
    trackedCities.map(async ({ cityid, city }) => {
      const routeUrl = new URL('/api/hotel-prices', origin)
      routeUrl.searchParams.set('cityid', cityid)
      routeUrl.searchParams.set('city', city)
      routeUrl.searchParams.set('check_in', range.check_in)
      routeUrl.searchParams.set('check_out', range.check_out)

      try {
        const response = await fetch(routeUrl, { cache: 'no-store' })
        const payload = await response.json()

        return {
          cityid,
          city,
          ok: response.ok,
          status: response.status,
          saved: payload.saved || 0,
          detail: payload.detail || payload.message || null,
        }
      } catch (error) {
        return {
          cityid,
          city,
          ok: false,
          status: 500,
          saved: 0,
          detail: error.message,
        }
      }
    }),
  )

  const okCount = results.filter((result) => result.ok).length
  const failedCount = results.length - okCount

  return NextResponse.json({
    success: failedCount === 0,
    triggered_at: new Date().toISOString(),
    check_in: range.check_in,
    check_out: range.check_out,
    scanned_cities: trackedCities.length,
    ok_count: okCount,
    failed_count: failedCount,
    results,
  })
}
