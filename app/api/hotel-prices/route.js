// app/api/hotel-prices/route.js

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function jsonError(message, status, extra = {}) {
  return NextResponse.json({ error: message, ...extra }, { status })
}

function normalizeSupabaseUrl(url) {
  return url ? url.replace(/\/rest\/v1\/?$/, '') : url
}

function parseJsonIfPossible(rawBody) {
  try {
    return JSON.parse(rawBody)
  } catch {
    return rawBody
  }
}

function getPreview(data) {
  return typeof data === 'string' ? data.slice(0, 300) : JSON.stringify(data).slice(0, 300)
}

function extractExpediaPrice(payload) {
  return (
    payload?.price?.displayMessages?.[0]?.lineItems?.[0]?.price?.formatted ||
    payload?.price?.options?.[0]?.displayPrice?.formatted ||
    payload?.price?.options?.[0]?.price?.formatted ||
    payload?.propertyInfo?.summary?.price?.priceSummary?.displayMessages?.[0]?.lineItems?.[0]?.price
      ?.formatted ||
    null
  )
}

function normalizeCityHotels(payload, { city, check_in, check_out }) {
  const rawHotels =
    Array.isArray(payload)
      ? payload.filter(
          (item) =>
            item &&
            typeof item === 'object' &&
            ('hotelId' in item || 'id' in item || 'name' in item || 'hotelName' in item),
        )
      : Array.isArray(payload?.hotels)
        ? payload.hotels
        : []

  return rawHotels.map((hotel) => ({
    city,
    check_in,
    check_out,
    hotel_id: String(hotel.hotelId || hotel.id || ''),
    hotel_name: hotel.hotelName || hotel.name || 'Unknown',
    price: parseFloat(
      String(hotel.price1 || hotel.price || hotel.minPrice || '0').replace(/[^0-9.]/g, ''),
    ),
    currency: 'USD',
    source: 'makcorps_city',
    fetched_at: new Date().toISOString(),
  }))
}

function normalizeExpediaHotel(payload, { city, check_in, check_out, hotelid, currency }) {
  const formattedPrice = extractExpediaPrice(payload)
  const hotelName =
    payload?.name ||
    payload?.propertyInfo?.summary?.name ||
    payload?.propertyInfo?.summary?.headline ||
    `Expedia Hotel ${hotelid}`

  const price = parseFloat(String(formattedPrice || '0').replace(/[^0-9.]/g, ''))

  if (!price) {
    return []
  }

  return [
    {
      city,
      check_in,
      check_out,
      hotel_id: String(hotelid),
      hotel_name: hotelName,
      price,
      currency,
      source: 'makcorps_expedia',
      fetched_at: new Date().toISOString(),
    },
  ]
}

function buildDemoHotels({ provider, city, cityid, hotelid, check_in, check_out, currency }) {
  const seed = `${provider}:${cityid || hotelid || city}:${check_in}:${check_out}`
  const seedOffset = Array.from(seed).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 37
  const hotelNames = [
    'Hudson Meridian Hotel',
    'Parkline Suites',
    'Riverside Grand',
    'Midtown Atlas',
    'Harbor Club Residence',
  ]

  if (provider === 'expedia') {
    return [
      {
        city,
        check_in,
        check_out,
        hotel_id: String(hotelid),
        hotel_name: `${city || 'Demo'} Expedia Select`,
        price: 189 + seedOffset,
        currency,
        source: 'demo_expedia',
        fetched_at: new Date().toISOString(),
      },
    ]
  }

  return hotelNames.map((hotelName, index) => ({
    city,
    check_in,
    check_out,
    hotel_id: `${cityid || 'demo-city'}-${index + 1}`,
    hotel_name: `${hotelName}${city ? ` ${city}` : ''}`,
    price: 142 + seedOffset + index * 27,
    currency,
    source: 'demo_city',
    fetched_at: new Date().toISOString(),
  }))
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const provider = searchParams.get('provider') || 'city'
  const demoMode = ['1', 'true', 'yes'].includes((searchParams.get('demo') || '').toLowerCase())
  const cityid = searchParams.get('cityid')
  const hotelid = searchParams.get('hotelid')
  const city = searchParams.get('city') || cityid || hotelid
  const check_in = searchParams.get('check_in')
  const check_out = searchParams.get('check_out')
  const currency = searchParams.get('currency') || 'USD'
  const adults = searchParams.get('adults') || '2'
  const rooms = searchParams.get('rooms') || '1'
  const kids = searchParams.get('kids') || '0'
  const country = searchParams.get('country') || 'us'
  const supabaseUrl = normalizeSupabaseUrl(process.env.SUPABASE_URL)
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const makcorpsApiKey = process.env.MAKCORPS_API_KEY

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/

  if (!check_in || !check_out) {
    return jsonError('Missing required params: check_in, check_out', 400)
  }

  if (!dateRegex.test(check_in) || !dateRegex.test(check_out)) {
    return jsonError('Dates must be in YYYY-MM-DD format', 400)
  }

  if (provider === 'expedia' && !hotelid) {
    return jsonError(
      'Expedia mode requires hotelid. Example: /api/hotel-prices?provider=expedia&hotelid=1450057&check_in=2026-06-01&check_out=2026-06-02',
      400,
    )
  }

  if (provider === 'city' && !cityid) {
    return jsonError('City mode requires cityid', 400)
  }

  if (!demoMode && !makcorpsApiKey) {
    return jsonError('Missing MAKCORPS_API_KEY env var', 500)
  }

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return jsonError('Missing Supabase env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY', 500)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

  try {
    console.log(demoMode ? 'Generating demo hotel prices' : 'Fetching Makcorps hotel prices', {
      demoMode,
      provider,
      cityid,
      hotelid,
      city,
      country,
      check_in,
      check_out,
      currency,
      adults,
      rooms,
      kids,
    })

    let hotels = []
    let makcorpsData = null

    if (demoMode) {
      hotels = buildDemoHotels({
        provider,
        city,
        cityid,
        hotelid,
        check_in,
        check_out,
        currency,
      })
    } else {
      let upstreamUrl

      if (provider === 'expedia') {
        upstreamUrl = `https://api.makcorps.com/expedia?${new URLSearchParams({
          hotelid,
          currency,
          adults,
          rooms,
          kids,
          checkin: check_in,
          checkout: check_out,
          api_key: makcorpsApiKey,
        }).toString()}`
      } else {
        upstreamUrl = `https://api.makcorps.com/city?${new URLSearchParams({
          cityid,
          pagination: '0',
          cur: currency,
          adults,
          rooms,
          checkin: check_in,
          checkout: check_out,
          api_key: makcorpsApiKey,
        }).toString()}`
      }

      const makcorpsRes = await fetch(upstreamUrl, { cache: 'no-store' })
      const rawBody = await makcorpsRes.text()
      makcorpsData = parseJsonIfPossible(rawBody)

      console.log('Makcorps response preview:', getPreview(makcorpsData))

      if (
        !makcorpsRes.ok ||
        (typeof makcorpsData === 'object' && makcorpsData?.success === false)
      ) {
        return jsonError('Makcorps error', 502, {
          provider,
          upstream_status: makcorpsRes.status,
          detail:
            typeof makcorpsData === 'object' && makcorpsData !== null
              ? makcorpsData.message || makcorpsData
              : makcorpsData,
        })
      }

      hotels =
        provider === 'expedia'
          ? normalizeExpediaHotel(makcorpsData, {
              city,
              check_in,
              check_out,
              hotelid,
              currency,
            })
          : normalizeCityHotels(makcorpsData, { city, check_in, check_out })
    }

    if (!hotels.length) {
      return NextResponse.json({
        success: true,
        provider,
        demo_mode: demoMode,
        message: 'No hotels found or upstream payload could not be normalized',
        raw: makcorpsData,
        saved: 0,
        results: [],
      })
    }

    const { data: saved, error: dbError } = await supabase.from('hotel_prices').insert(hotels).select()

    if (dbError) {
      console.error('Supabase insert error:', dbError)
      if (demoMode) {
        return NextResponse.json({
          success: true,
          provider,
          demo_mode: true,
          persisted: false,
          persistence_warning: dbError.message,
          city,
          cityid,
          hotelid,
          check_in,
          check_out,
          saved: 0,
          results: hotels,
        })
      }
      return jsonError('Failed to save to database', 500, { detail: dbError.message, provider })
    }

    return NextResponse.json({
      success: true,
      provider,
      demo_mode: demoMode,
      city,
      cityid,
      hotelid,
      check_in,
      check_out,
      saved: saved.length,
      results: saved,
    })
  } catch (err) {
    console.error('Unexpected error:', err)
    return jsonError('Internal server error', 500, { detail: err.message, provider })
  }
}
