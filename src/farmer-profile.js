export const IRRIGATION_WATER_SOURCES = [
  ['borewell', 'Borewell'],
  ['canal', 'Canal'],
  ['river', 'River'],
  ['pond_lake', 'Pond or lake'],
  ['rainwater', 'Rainwater'],
  ['tank_reservoir', 'Tank or reservoir'],
  ['other', 'Other'],
  ['not_sure', 'Not sure'],
]

export const IRRIGATION_METHODS = [
  ['drip', 'Drip irrigation'],
  ['sprinkler', 'Sprinkler irrigation'],
  ['flood_surface', 'Flood/surface irrigation'],
  ['other', 'Other'],
  ['not_sure', 'Not sure'],
]

const sourceAliases = new Map([
  ['bore well', 'borewell'], ['well', 'borewell'], ['well / borewell', 'borewell'],
  ['canal', 'canal'], ['river', 'river'], ['pond or lake', 'pond_lake'], ['pond', 'pond_lake'], ['lake', 'pond_lake'],
  ['rainwater', 'rainwater'], ['rain water', 'rainwater'], ['tank or reservoir', 'tank_reservoir'], ['tank', 'tank_reservoir'], ['reservoir', 'tank_reservoir'],
  ['other', 'other'], ['not sure', 'not_sure'],
])

const methodAliases = new Map([
  ['drip', 'drip'], ['drip irrigation', 'drip'],
  ['sprinkler', 'sprinkler'], ['sprinkler irrigation', 'sprinkler'],
  ['flood/surface irrigation', 'flood_surface'], ['flood', 'flood_surface'], ['surface', 'flood_surface'],
  ['other', 'other'], ['not sure', 'not_sure'],
])

function canonical(value, aliases, options) {
  const key = String(value ?? '').trim().toLocaleLowerCase()
  if (!key) return ''
  const mapped = aliases.get(key) || (options.some(([id]) => id === key) ? key : '')
  return mapped
}

export function resolveFarmerWaterSource(farmer = {}) {
  const raw = String(farmer.waterSource ?? '').trim()
  const value = canonical(raw, sourceAliases, IRRIGATION_WATER_SOURCES)
  if (!raw) return { value: '', other: '' }
  if (value === 'other') return { value, other: farmer.waterSourceOther || (raw.toLocaleLowerCase() === 'other' ? '' : raw) }
  return value ? { value, other: '' } : { value: 'other', other: farmer.waterSourceOther || raw }
}

export function resolveFarmerIrrigationMethod(farmer = {}) {
  const raw = farmer.irrigationMethod || farmer.irrigation || ''
  return canonical(raw, methodAliases, IRRIGATION_METHODS)
}

export function labelFarmerWaterSource(farmer = {}) {
  const { value, other } = resolveFarmerWaterSource(farmer)
  return value === 'other'
    ? (other || 'other source')
    : IRRIGATION_WATER_SOURCES.find(([id]) => id === value)?.[1] || ''
}
