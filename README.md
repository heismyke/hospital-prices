# Hospital Prices

Prototype for a hotel price tracking and deal detection system built with Next.js, Supabase, Makcorps, and Vercel cron.

The current repo includes:
- a demo landing page for the Upwork proof-of-work
- an ingestion API route for Makcorps hotel price data
- a scheduled cron route for daily city scans
- Supabase persistence for normalized hotel price rows

## Stack

- Next.js 16
- React 19
- Supabase
- Makcorps Hotel APIs
- Vercel cron

## Environment Variables

Create `.env.local` with:

```bash
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
MAKCORPS_API_KEY=your_makcorps_api_key
CRON_SECRET=optional_secret_for_cron_route
TRACKED_CITIES_JSON=[{"cityid":"60763","city":"New York"},{"cityid":"34438","city":"Miami"}]
```

Notes:
- `CRON_SECRET` is optional but recommended in deployed environments.
- `TRACKED_CITIES_JSON` is optional. If omitted, the cron route uses built-in defaults.

## Supabase Setup

Before testing inserts, create the `hotel_prices` table in Supabase:

1. Open the Supabase SQL Editor
2. Run the SQL from [supabase-schema.sql](/Users/myke/hotel-price-tracker/supabase-schema.sql:1)

This creates:
- `public.hotel_prices`
- lookup index `hotel_prices_lookup_idx`

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
```

Build was verified successfully in this repo.

## Main Local Routes

### `GET /api/hotel-prices`

Fetches hotel pricing from Makcorps, normalizes the payload, writes rows to Supabase, and returns JSON.

Supported modes:
- `provider=city` (default): city-wide scan using Makcorps `/city`
- `provider=expedia`: single-hotel lookup using Makcorps `/expedia`

City mode params:
- `cityid` required
- `city` optional label
- `check_in` required, `YYYY-MM-DD`
- `check_out` required, `YYYY-MM-DD`
- `currency` optional, default `USD`
- `adults` optional, default `2`
- `rooms` optional, default `1`

Expedia mode params:
- `provider=expedia`
- `hotelid` required
- `check_in` required, `YYYY-MM-DD`
- `check_out` required, `YYYY-MM-DD`
- `currency` optional, default `USD`
- `adults` optional, default `2`
- `rooms` optional, default `1`
- `kids` optional, default `0`

Examples:

```bash
curl "http://localhost:3000/api/hotel-prices?cityid=60763&city=New%20York&check_in=2026-06-01&check_out=2026-06-02"
```

```bash
curl "http://localhost:3000/api/hotel-prices?cityid=60763&city=New%20York&check_in=2026-06-01&check_out=2026-06-02&demo=1"
```

```bash
curl "http://localhost:3000/api/hotel-prices?provider=expedia&hotelid=1450057&city=New%20York&check_in=2026-06-01&check_out=2026-06-02&currency=USD&adults=2&rooms=1&kids=0"
```

### `GET /api/cron/fetch-hotel-prices`

Scheduled ingestion route intended for Vercel cron. It:
- loads tracked cities from `TRACKED_CITIES_JSON` or defaults
- computes a default next-day stay window
- calls `/api/hotel-prices` for each tracked city
- returns a JSON summary with success/failure counts

Optional query params:
- `check_in`
- `check_out`
- `secret` if using `CRON_SECRET`

Authorization:
- `Authorization: Bearer <CRON_SECRET>` header, or
- `?secret=<CRON_SECRET>`

Example:

```bash
curl "http://localhost:3000/api/cron/fetch-hotel-prices?check_in=2026-06-01&check_out=2026-06-02&secret=your_secret"
```

## Vercel Cron

The project includes:

```json
{
  "crons": [
    {
      "path": "/api/cron/fetch-hotel-prices",
      "schedule": "0 2 * * *"
    }
  ]
}
```

This triggers the cron route daily at `02:00` UTC.

## Upstream Makcorps Endpoints Used

These are the Makcorps upstream endpoints this project calls:

### City scan

```text
https://api.makcorps.com/city
```

Parameters sent:
- `cityid`
- `pagination=0`
- `cur`
- `adults`
- `rooms`
- `checkin`
- `checkout`
- `api_key`

### Expedia hotel lookup

```text
https://api.makcorps.com/expedia
```

Parameters sent:
- `hotelid`
- `currency`
- `adults`
- `rooms`
- `kids`
- `checkin`
- `checkout`
- `api_key`

## Requests We Tested

These are the concrete requests exercised during development:

Local app routes:

```text
http://localhost:3000/api/hotel-prices?cityid=60763&city=New+York&check_in=2026-06-01&check_out=2026-06-02
```

```text
http://localhost:3000/api/hotel-prices?cityid=60763&city=New+York&check_in=2026-06-01&check_out=2026-06-02&demo=1
```

```text
http://localhost:3000/api/hotel-prices?cityid=60763&city=New+York&check_in=2026-05-01&check_out=2026-05-02
```

```text
http://localhost:3000/api/hotel-prices?cityid=34438&city=Miami&check_in=2026-06-01&check_out=2026-06-02
```

```text
http://localhost:3000/api/hotel-prices?provider=expedia&hotelid=1450057&city=New+York&check_in=2026-06-01&check_out=2026-06-02&currency=USD&adults=2&rooms=1&kids=0
```

Direct Makcorps calls used for debugging:

```text
https://api.makcorps.com/mapping?api_key=YOUR_KEY&name=new%20york
```

```text
https://api.makcorps.com/city?cityid=60763&pagination=0&cur=USD&adults=2&rooms=1&checkin=2026-06-01&checkout=2026-06-02&api_key=YOUR_KEY
```

```text
https://api.makcorps.com/expedia?hotelid=1450057&currency=USD&rooms=1&adults=2&kids=0&checkin=2026-06-01&checkout=2026-06-02&api_key=YOUR_KEY
```

## Current Status

Implemented:
- demo UI
- Makcorps ingestion route
- Supabase insert flow
- scheduled cron route
- Vercel cron configuration
- demo mode for presentation-safe success responses

Not implemented yet:
- 30-day rolling average aggregation
- deal classification engine
- budget combination optimizer
- booking-link rendering

## Known Issue

The code path is implemented, but Makcorps may still reject live requests depending on account access, endpoint availability, or upstream data conditions.

Observed during development:
- city mode returned upstream `400` with a generic Makcorps error message
- expedia mode returned upstream `403` for the tested hotel lookup

That means the local integration and persistence flow are in place, but live success depends on the Makcorps account and endpoint permissions being valid.

For presentations or client demos, `demo=1` can be used to return realistic sample hotel rows even when Makcorps rejects the live request.
