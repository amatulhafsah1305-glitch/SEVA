import {
  average,
  countWhere,
  dailySeries,
  ensoLabel,
  finding,
  formatList,
  horizonSlice,
} from './shared.js'

export function analyzeFarmer({ profile, forecast, enso }) {
  const farmer = profile.farmer || {}
  const crops = [
    ...(farmer.crops || []),
    farmer.otherCrop ? farmer.otherCrop : '',
  ].filter(Boolean)
  const cropText = formatList(crops) || 'crops'
  const days = horizonSlice(dailySeries(forecast), profile.horizon)
  const impacts = []
  const actions = []
  const limitations = [
    finding('limit_not_imd'),
    finding('limit_enso_not_local'),
    finding('limit_no_yield'),
    finding('limit_heuristics'),
  ]

  if (!days.length) {
    limitations.unshift(finding('limit_no_local_forecast'))
    return {
      profession: 'farmer',
      headline: finding('farmer_headline_no_local', { cropText }),
      impacts: [finding('impact_insufficient_local')],
      actions: [],
      limitations,
      used: ['enso'],
    }
  }

  const meanPrecip = average(days.map((row) => row.precip))
  const meanEt0 = average(days.map((row) => row.et0))
  const hotDays = countWhere(days, (row) => (row.apparentMax ?? row.tmax) >= 32)
  const wetDays = countWhere(days, (row) => row.precip != null && row.precip >= 10)
  const dryDays = countWhere(days, (row) => row.precip != null && row.precip < 1)
  const rainfed = farmer.rainfallDependence === 'high' || farmer.irrigation === 'rainfed'
  if (meanPrecip != null) impacts.push(finding('farmer_precip_summary', { meanPrecip: meanPrecip.toFixed(1), rainfed }))
  if (meanEt0 != null) impacts.push(finding('farmer_et0_summary', { meanEt0: meanEt0.toFixed(1) }))

  if (farmer.growthStage === 'sowing' && wetDays >= 2) {
    impacts.push(finding('farmer_sowing_wet', { cropText }))
    actions.push(finding('farmer_action_sowing_window'))
  } else if (farmer.growthStage === 'sowing' && dryDays >= 4) {
    impacts.push(finding('farmer_sowing_dry', { cropText }))
    actions.push(finding('farmer_action_soil_moisture'))
  }

  if (farmer.growthStage === 'flowering' && hotDays >= 2) {
    impacts.push(finding('farmer_flowering_heat', { cropText, hotDays }))
    actions.push(finding('farmer_action_heat_sensitive'))
  }

  if (farmer.growthStage === 'harvest' && wetDays >= 2) {
    impacts.push(finding('farmer_harvest_rain', { cropText }))
    actions.push(finding('farmer_action_harvest_protect'))
  }

  if (farmer.concerns?.includes('water') && dryDays >= 3) {
    actions.push(finding('farmer_action_storage'))
  }
  if (farmer.concerns?.includes('heat') && hotDays >= 2) {
    actions.push(finding('farmer_action_labour_heat'))
  }

  if (profile.horizon === 'weeks') {
    impacts.push(finding('farmer_weeks_enso', { enso: ensoLabel(enso), cropText }))
    limitations.push(finding('limit_weeks_uncertain'))
  }

  if (!impacts.length) impacts.push(finding('impact_insufficient_local'))

  const uniqueActions = dedupe(actions)
  if (farmer.area) {
    uniqueActions.unshift(
      finding('farmer_area_context', {
        area: farmer.area,
        unit: farmer.areaUnit || 'acres',
        cropText,
      }),
    )
  }

  return {
    profession: 'farmer',
    headline: finding('farmer_headline', { cropText, n: days.length }),
    impacts,
    actions: uniqueActions,
    limitations,
    used: ['precip', 'et0', 'temperature', 'enso'],
  }
}

function dedupe(items) {
  const seen = new Set()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}
