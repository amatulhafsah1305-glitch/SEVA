export function finding(id, params = {}) {
  return { id, params }
}

export function dailySeries(forecast) {
  const daily = forecast?.daily
  if (!daily?.time?.length) return []
  return daily.time.map((date, index) => ({
    date,
    tmax: num(daily.temperature_2m_max?.[index]),
    tmin: num(daily.temperature_2m_min?.[index]),
    apparentMax: num(daily.apparent_temperature_max?.[index]),
    precip: num(daily.precipitation_sum?.[index]),
    precipHours: num(daily.precipitation_hours?.[index]),
    et0: num(daily.et0_fao_evapotranspiration?.[index]),
    wind: num(daily.wind_speed_10m_max?.[index]),
  }))
}

export function num(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function average(values) {
  const list = values.filter((value) => value != null)
  if (!list.length) return null
  return list.reduce((sum, value) => sum + value, 0) / list.length
}

export function countWhere(rows, test) {
  return rows.filter(test).length
}

export function formatList(items) {
  return items.filter(Boolean).join(', ')
}

export function horizonSlice(rows, horizon) {
  if (horizon === 'weeks') return rows
  return rows.slice(0, 7)
}

export function ensoLabel(enso) {
  return enso?.roni?.classification || 'unknown'
}
