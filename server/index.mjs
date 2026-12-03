import http from 'node:http'
import { URL } from 'node:url'

const PORT = Number(process.env.PORT || 3001)
const NOAA_RONI = 'https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt'
const NOAA_ONI = 'https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt'
const NOAA_DISCUSSION_PRIMARY =
  'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml'
const NOAA_DISCUSSION_FALLBACK =
  'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.html'
const OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast'
const OPEN_METEO_GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search'
const OSM_REVERSE_GEOCODE = 'https://nominatim.openstreetmap.org/reverse'

const cache = new Map()
const pendingRequests = new Map()

function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  })
  res.end(payload)
}

function sendError(res, status, code, message) {
  sendJson(res, status, { error: true, code, message })
}

async function cached(key, ttlMs, loader) {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttlMs) {
    return { ...hit.value, cache: 'hit' }
  }
  if (pendingRequests.has(key)) return { ...(await pendingRequests.get(key)), cache: 'hit' }
  const pending = Promise.resolve().then(loader).then((value) => {
    cache.set(key, { at: Date.now(), value })
    return value
  })
  pendingRequests.set(key, pending)
  try {
    return { ...(await pending), cache: 'miss' }
  } finally {
    pendingRequests.delete(key)
  }
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'RituSakhiClimatePreparedness/0.1 (student prototype)' },
  })
  if (!response.ok) {
    const error = new Error(`Request failed (${response.status})`)
    error.status = response.status
    error.url = url
    throw error
  }
  return {
    text: await response.text(),
    lastModified: response.headers.get('last-modified'),
    url,
  }
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'RituSakhiClimatePreparedness/0.1 (student prototype)' },
  })
  if (!response.ok) {
    const error = new Error(`Request failed (${response.status})`)
    error.status = response.status
    error.url = url
    throw error
  }
  return {
    json: await response.json(),
    lastModified: response.headers.get('last-modified'),
    url,
  }
}

async function fetchReverseGeocode(lat, lon) {
  const params = new URLSearchParams({ format: 'jsonv2', lat: String(lat), lon: String(lon), zoom: '10', addressdetails: '1' })
  const url = `${OSM_REVERSE_GEOCODE}?${params}`
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'RituSakhiClimatePreparedness/0.2 (user-requested reverse geocoding)',
      'Accept-Language': 'en',
    },
  })
  if (!response.ok) {
    const error = new Error(`Place-name lookup failed (${response.status})`)
    error.status = response.status
    throw error
  }
  const json = await response.json()
  return {
    fetchedAt: new Date().toISOString(),
    displayName: json.display_name || null,
    address: json.address || null,
    sourceName: 'OpenStreetMap Nominatim reverse geocoding',
    sourceUrl: OSM_REVERSE_GEOCODE,
    attribution: '© OpenStreetMap contributors, ODbL',
  }
}

function parseIndexFile(text, kind) {
  const rows = []
  const lines = text.trim().split(/\r?\n/)
  for (const line of lines.slice(1)) {
    const parts = line.trim().split(/\s+/)
    if (kind === 'roni' && parts.length >= 3) {
      const anom = Number(parts[2])
      if (!Number.isFinite(anom)) continue
      rows.push({ season: parts[0], year: Number(parts[1]), anomaly: anom })
    }
    if (kind === 'oni' && parts.length >= 4) {
      const total = Number(parts[2])
      const anom = Number(parts[3])
      if (!Number.isFinite(anom)) continue
      rows.push({
        season: parts[0],
        year: Number(parts[1]),
        sst: Number.isFinite(total) ? total : null,
        anomaly: anom,
      })
    }
  }
  return rows
}

function classifyAnomaly(value) {
  if (value >= 0.5) return 'el_nino_like'
  if (value <= -0.5) return 'la_nina_like'
  return 'neutral_like'
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseDiscussion(html, url) {
  const text = stripTags(html)
  const statusMatch = text.match(/ENSO Alert System Status:\s*([^.]{3,120})/i)
  const synopsisMatch = text.match(/Synopsis:\s*([\s\S]{40,800}?)(?:\s+El Niñ|\s+La Niñ|\s+ENSO|\s+The CPC|$)/i)
  let synopsis = synopsisMatch ? synopsisMatch[1].trim() : null
  if (synopsis && synopsis.length > 700) synopsis = `${synopsis.slice(0, 700)}…`
  const issuedMatch = text.match(/issued by[\s\S]{0,80}?(\d{1,2}\s+\w+\s+\d{4})/i)
  return {
    url,
    parseStatus: statusMatch || synopsis ? 'parsed' : 'unparsed',
    alertSystemStatus: statusMatch ? statusMatch[1].trim() : null,
    synopsis,
    issuedDate: issuedMatch ? issuedMatch[1] : null,
  }
}

async function loadEnso() {
  return cached('enso', 6 * 60 * 60 * 1000, async () => {
    const fetchedAt = new Date().toISOString()
    const roniRes = await fetchText(NOAA_RONI)
    const oniRes = await fetchText(NOAA_ONI)
    const roniRows = parseIndexFile(roniRes.text, 'roni')
    const oniRows = parseIndexFile(oniRes.text, 'oni')
    const latestRoni = roniRows.at(-1) || null
    const latestOni = oniRows.at(-1) || null

    let discussion = {
      url: NOAA_DISCUSSION_PRIMARY,
      parseStatus: 'unparsed',
      alertSystemStatus: null,
      synopsis: null,
      issuedDate: null,
    }
    try {
      let page
      try {
        page = await fetchText(NOAA_DISCUSSION_PRIMARY)
      } catch {
        page = await fetchText(NOAA_DISCUSSION_FALLBACK)
      }
      discussion = parseDiscussion(page.text, page.url)
    } catch {
      discussion.parseStatus = 'unparsed'
    }

    return {
      fetchedAt,
      primaryIndex: 'RONI',
      roni: latestRoni
        ? {
            ...latestRoni,
            classification: classifyAnomaly(latestRoni.anomaly),
            sourceUrl: NOAA_RONI,
            lastModified: roniRes.lastModified,
          }
        : null,
      oni: latestOni
        ? {
            ...latestOni,
            classification: classifyAnomaly(latestOni.anomaly),
            sourceUrl: NOAA_ONI,
            lastModified: oniRes.lastModified,
          }
        : null,
      recentRoniObservations: roniRows.slice(-5).map((row) => ({
        season: row.season,
        year: row.year,
        anomaly: row.anomaly,
      })),
      discussion,
      geographicCoverage: 'Global tropical Pacific (Niño 3.4 region). Not a local weather forecast.',
      methodology:
        'RONI is CPC’s relative Niño 3.4 index, reported as a three-month running anomaly. The latest value describes one overlapping season only. No ENSO event classification is made by this prototype.',
      limitations: [
        'ENSO is a large-scale climate pattern, not a village or district forecast.',
        'A single seasonal index value is not proof that El Niño or La Niña caused local weather.',
        'Local rainfall and heat come from weather models or official national forecasts, not from this index alone.',
      ],
      sources: [
        { name: 'NOAA Climate Prediction Center RONI', url: NOAA_RONI },
        { name: 'NOAA Climate Prediction Center ONI (legacy comparison)', url: NOAA_ONI },
        { name: 'NOAA CPC ENSO Diagnostic Discussion', url: discussion.url },
      ],
    }
  })
}

function horizonDays(horizon) {
  if (horizon === 'weeks') return 16
  return 7
}

async function loadForecast(lat, lon, horizon) {
  const days = horizonDays(horizon)
  const key = `forecast:${lat.toFixed(3)}:${lon.toFixed(3)}:${days}`
  return cached(key, 60 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      timezone: 'auto',
      forecast_days: String(days),
      daily: [
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_sum',
        'precipitation_hours',
        'apparent_temperature_max',
        'apparent_temperature_min',
        'et0_fao_evapotranspiration',
        'weather_code',
        'wind_speed_10m_max',
      ].join(','),
      hourly: [
        'temperature_2m',
        'apparent_temperature',
        'precipitation',
        'relative_humidity_2m',
      ].join(','),
    })
    const { json, url } = await fetchJson(`${OPEN_METEO_FORECAST}?${params}`)
    const dailyCount = json.daily?.time?.length || 0
    return {
      fetchedAt: new Date().toISOString(),
      requestedHorizon: horizon,
      requestedDays: days,
      availableDays: dailyCount,
      latitude: json.latitude ?? lat,
      longitude: json.longitude ?? lon,
      timezone: json.timezone || null,
      utcOffsetSeconds: json.utc_offset_seconds ?? null,
      elevation: json.elevation ?? null,
      daily: json.daily || null,
      daily_units: json.daily_units || null,
      hourly: json.hourly || null,
      hourly_units: json.hourly_units || null,
      model: json.model || json.current_units?.interval || null,
      sourceName: 'Open-Meteo Forecast API (weather model guidance)',
      sourceUrl: url,
      attribution: 'Weather data by Open-Meteo.com, CC BY 4.0. Not an IMD forecast or warning.',
      limitations: [
        'This is numerical weather model output, not an official India Meteorological Department forecast.',
        'Grid values are not the same as a verified observation at a farm, worksite or home.',
        dailyCount < days
          ? `Fewer than ${days} forecast days were returned.`
          : `Coverage is ${dailyCount} model days. Later days are more uncertain.`,
        horizon === 'weeks'
          ? 'A 16-day model run is not a reliable two-week local forecast. Treat days beyond about a week as low confidence.'
          : 'Short-range model values still have error, especially for rainfall location and timing.',
      ],
    }
  })
}

async function loadGeocode(name) {
  const key = `geocode:${name.toLowerCase()}`
  return cached(key, 24 * 60 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      name,
      count: '6',
      language: 'en',
    })
    const { json, url } = await fetchJson(`${OPEN_METEO_GEOCODE}?${params}`)
    const results = (json.results || []).map((item) => ({
      name: item.name,
      latitude: item.latitude,
      longitude: item.longitude,
      country: item.country || '',
      countryCode: item.country_code || '',
      admin1: item.admin1 || '',
      admin2: item.admin2 || '',
      timezone: item.timezone || '',
    }))
    return {
      fetchedAt: new Date().toISOString(),
      query: name,
      results,
      sourceName: 'Open-Meteo Geocoding API',
      sourceUrl: url,
      attribution:
        'Place names are geocoding suggestions (not verified IMD districts). Open-Meteo geocoding data is CC BY-NC 4.0.',
    }
  })
}

function readQuery(req) {
  return new URL(req.url, `http://${req.headers.host}`)
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    res.end()
    return
  }

  if (req.method !== 'GET') {
    sendError(res, 405, 'method_not_allowed', 'Only GET is supported.')
    return
  }

  const url = readQuery(req)

  try {
    if (url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true })
      return
    }

    if (url.pathname === '/api/enso') {
      sendJson(res, 200, await loadEnso())
      return
    }

    if (url.pathname === '/api/forecast') {
      const latRaw = url.searchParams.get('lat')
      const lonRaw = url.searchParams.get('lon')
      const lat = latRaw === null || latRaw.trim() === '' ? NaN : Number(latRaw)
      const lon = lonRaw === null || lonRaw.trim() === '' ? NaN : Number(lonRaw)
      const horizon = url.searchParams.get('horizon') === 'weeks' ? 'weeks' : 'days'
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        sendError(res, 400, 'invalid_coordinates', 'lat and lon query parameters are required.')
        return
      }
      if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        sendError(res, 400, 'invalid_coordinates', 'Coordinates are out of range.')
        return
      }
      sendJson(res, 200, await loadForecast(lat, lon, horizon))
      return
    }

    if (url.pathname === '/api/geocode') {
      const name = (url.searchParams.get('name') || '').trim()
      if (name.length < 2) {
        sendError(res, 400, 'invalid_query', 'name must be at least 2 characters.')
        return
      }
      sendJson(res, 200, await loadGeocode(name))
      return
    }

    if (url.pathname === '/api/reverse-geocode') {
      const latRaw = url.searchParams.get('lat')
      const lonRaw = url.searchParams.get('lon')
      const lat = latRaw === null || latRaw.trim() === '' ? NaN : Number(latRaw)
      const lon = lonRaw === null || lonRaw.trim() === '' ? NaN : Number(lonRaw)
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        sendError(res, 400, 'invalid_coordinates', 'Valid lat and lon coordinates are required.')
        return
      }
      const key = `reverse:${lat.toFixed(4)}:${lon.toFixed(4)}`
      sendJson(res, 200, await cached(key, 30 * 24 * 60 * 60 * 1000, () => fetchReverseGeocode(lat, lon)))
      return
    }

    sendError(res, 404, 'not_found', 'Unknown API route.')
  } catch (error) {
    sendError(res, error.status || 502, 'upstream_error', error.message || 'Upstream request failed.')
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Ritu Sakhi API listening on http://127.0.0.1:${PORT}`)
})
