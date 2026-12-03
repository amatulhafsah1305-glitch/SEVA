import { dailySeries, horizonSlice, num } from './shared.js'
import { labelFarmerWaterSource, resolveFarmerIrrigationMethod, resolveFarmerWaterSource } from './farmer-profile.js'

function list(values) {
  const items = values.filter(Boolean)
  if (items.length < 2) return items[0] || ''
  if (items.length === 2) return `${items[0]} & ${items[1]}`
  return `${items.slice(0, -1).join(', ')} & ${items.at(-1)}`
}

function makeOutlook(days, profile, forecast) {
  const knownRain = days.filter(day => day.precip != null)
  const rainy = knownRain.filter(day => day.precip > 0)
  const totalRain = knownRain.reduce((sum, day) => sum + day.precip, 0)
  const firstSeven = days.slice(0, 7)
  const firstSevenRain = firstSeven.filter(day => day.precip != null)
  const firstSevenTotal = firstSevenRain.reduce((sum, day) => sum + day.precip, 0)
  const blocks = []

  if (knownRain.length) {
    const coverage = knownRain.length === days.length
      ? `Rainfall estimates are available for all ${days.length} forecast days.`
      : `Rainfall estimates are available for ${knownRain.length} of ${days.length} forecast days; the remaining days are unknown.`
    blocks.push({ kind: 'rain', label: 'Rainfall across this period', text: `${coverage} The model estimates ${totalRain.toFixed(1)} mm in total, with rain on ${rainy.length} of ${knownRain.length} dates with data. A rain day means any estimate above 0 mm.` })
  } else {
    blocks.push({ kind: 'rain', label: 'Rainfall', text: 'Rainfall estimates are unavailable for this period. Missing values do not mean dry weather.' })
  }

  const dayHighs = days.map(day => day.tmax).filter(value => value != null)
  const nightLows = days.map(day => day.tmin).filter(value => value != null)
  if (dayHighs.length || nightLows.length) {
    const highText = dayHighs.length ? `daytime highs ${Math.min(...dayHighs).toFixed(0)}–${Math.max(...dayHighs).toFixed(0)}°C` : 'daytime highs unavailable'
    const lowText = nightLows.length ? `overnight lows ${Math.min(...nightLows).toFixed(0)}–${Math.max(...nightLows).toFixed(0)}°C` : 'overnight lows unavailable'
    blocks.push({ kind: 'temperature', label: 'Temperature range', text: `The model estimates ${highText} and ${lowText}.` })
  }
  const windRelevant = profile.profession === 'outdoor' || profile.outdoor?.concerns?.some(value => ['storms', 'travel'].includes(value)) || profile.farmer?.concerns?.includes('wind') || profile.household?.concerns?.includes('storms')
  if (windRelevant) {
    const winds = days.map(day => day.wind).filter(value => value != null)
    if (winds.length) blocks.push({ kind: 'wind', label: 'Wind', text: `The model’s strongest daily wind estimate is ${Math.max(...winds).toFixed(0)} ${forecast?.daily_units?.wind_speed_10m_max || 'km/h'}. This is not a storm warning.` })
  }

  return {
    blocks,
    dateRange: { start: days[0]?.date || null, end: days.at(-1)?.date || null, dayCount: days.length },
    rainfall: {
      total: knownRain.length ? totalRain : null,
      availableDays: knownRain.length,
      rainDays: rainy.length,
      firstSevenTotal: firstSevenRain.length ? firstSevenTotal : null,
      firstSevenAvailableDays: firstSevenRain.length,
      firstSevenRainDays: firstSevenRain.filter(day => day.precip > 0).length,
    },
    timeline: firstSeven.map(day => ({ date: day.date, rain: day.precip, high: day.tmax, low: day.tmin })),
    timelineLabel: days.length > 7 ? 'First seven days · generally more useful for near-term planning' : 'Daily model outlook',
    maxRain: Math.max(0, ...firstSevenRain.map(day => day.precip)),
  }
}

export function makeGuidance({ profile, forecast }) {
  const days = horizonSlice(dailySeries(forecast), profile.horizon)
  if (!days.length) return {
    outlook: { blocks: [{ kind: 'unknown', label: 'Forecast unavailable', text: 'There is not enough local forecast information to describe likely conditions.' }], dateRange: { start: null, end: null, dayCount: 0 }, rainfall: null, timeline: [], timelineLabel: '', maxRain: 0 },
    meaning: [],
    actions: ['Check a trusted local forecast source directly and try Ritu Sakhi again later.'],
    confidence: 'No local forecast was available, so Ritu Sakhi has not generated local impact findings.',
  }
  const outlook = makeOutlook(days, profile, forecast)
  const meaning = []
  const actions = []
  const tempDays = days.filter(day => (day.apparentMax ?? day.tmax) != null && (day.apparentMax ?? day.tmax) >= (profile.profession === 'farmer' ? 32 : 35)).length
  const temperatureAvailable = days.some(day => day.tmax != null || day.tmin != null || day.apparentMax != null)
  const rainKnown = days.filter(day => day.precip != null)

  if (profile.profession === 'farmer') {
    const d = profile.farmer || {}
    const crops = list([...(Array.isArray(d.crops) ? d.crops : []), d.otherCrop])
    const irrigationMethod = resolveFarmerIrrigationMethod(d)
    const waterSource = resolveFarmerWaterSource(d).value
    const waterSourceLabel = labelFarmerWaterSource(d)
    const canalAccess = waterSource === 'canal' || (!d.waterSource && d.irrigation === 'canal')
    const methodLabel = { drip: 'drip irrigation', sprinkler: 'sprinkler irrigation', flood_surface: 'flood/surface irrigation', other: 'your selected irrigation method' }[irrigationMethod] || ''
    const rainyForecastDays = rainKnown.filter(day => day.precip > 0).length
    if (rainKnown.length) {
      const waterContext = d.rainfallDependence === 'high' || d.irrigation === 'rainfed'
        ? `Because you recorded high dependence on rain for ${crops || 'your crops'}, this estimated amount may matter for planning, but it cannot show field soil moisture or water supply.`
        : `This is a nearby grid estimate for your ${crops || 'farm'}, not a measurement in your field.`
      meaning.push(`The model estimates ${rainKnown.reduce((sum, day) => sum + day.precip, 0).toFixed(1)} mm of rain across ${rainKnown.length} dates with data, with rain on ${rainyForecastDays} date${rainyForecastDays === 1 ? '' : 's'}. ${waterContext}`)
      if (canalAccess) {
        actions.push(`Before changing irrigation for your ${d.area ? `${d.area} ${d.areaUnit || 'acres'} ` : ''}farm, compare the forecast with the canal schedule and current water${waterSourceLabel && waterSource !== 'not_sure' ? ` from your ${waterSourceLabel.toLocaleLowerCase()}` : ''}.`)
      } else if (methodLabel || (waterSourceLabel && waterSource !== 'not_sure')) {
        actions.push(`Before changing ${methodLabel || 'water use'}, check field soil moisture and current water${waterSourceLabel && waterSource !== 'not_sure' ? ` from your ${waterSourceLabel.toLocaleLowerCase()}` : ' available to you'}; the forecast cannot show either.`)
      } else if (d.irrigation === 'rainfed' || d.rainfallDependence === 'high' || !d.irrigation || !d.rainfallDependence) {
        actions.push(`Before changing water use for ${crops || 'your crops'}, check field soil moisture and water currently available to you.`)
      }
      if (['sowing', 'harvesting', 'harvest'].includes(d.growthStage) && rainyForecastDays) {
        const stage = d.growthStage === 'sowing' ? 'sowing' : 'harvesting'
        meaning.push(`Because your ${crops || 'crop'} is at ${stage}, forecast rain timing may matter for field activities; the model cannot describe your field conditions.`)
        actions.push(`Check near-term updates and local crop advice before timing ${stage} activities.`)
      }
    } else {
      meaning.push(`Rainfall estimates are unavailable for your ${crops || 'farm'} during this period, so Ritu Sakhi cannot relate rain to your recorded ${d.growthStage || 'crop'} stage.`)
      if (d.irrigation || d.rainfallDependence) actions.push(`Check field soil moisture and available ${d.waterSource || 'irrigation water'} before changing water use; rainfall data is missing.`)
    }
    if (rainKnown.length && (!d.irrigation || !d.rainfallDependence)) {
      meaning.push('Your irrigation method or rainfall dependence is not fully recorded, so the forecast cannot assess your farm’s water access.')
      if (!actions.length) actions.push('If water planning matters, check field soil moisture and the water currently available to your farm.')
    }
    if (tempDays && d.growthStage) meaning.push(`Some forecast daytime or apparent temperatures reach Ritu Sakhi’s illustrative 32°C marker during your ${d.growthStage} stage. This marker does not predict a crop response.`)
    else if (!temperatureAvailable && d.growthStage) meaning.push(`Temperature estimates are unavailable for your ${d.growthStage} stage, so Ritu Sakhi cannot describe possible temperature implications for ${crops || 'your crop'}.`)
    if (d.concerns?.includes('heat') && tempDays) actions.push(`Since heat is a concern during your ${d.growthStage || 'current'} stage, check local agricultural guidance before timing heat-sensitive work.`)
    if (d.concerns?.includes('rain') && rainKnown.some(day => day.precip > 0)) actions.push('Check the next daily forecast before planning weather-sensitive field work.')
    if (d.area && (rainKnown.length || tempDays)) meaning.push(`The forecast represents a grid near your location, not conditions across every part of your ${d.area} ${d.areaUnit || 'acre'} farm.`)
  } else if (profile.profession === 'outdoor') {
    const d = profile.outdoor || {}
    const hours = forecast?.hourly || {}
    const start = Number((d.hoursStart || '08:00').slice(0, 2)), end = Number((d.hoursEnd || '17:00').slice(0, 2))
    const inShift = []
    if (Array.isArray(hours.time)) {
      const dates = new Set(days.map(day => day.date))
      for (let i = 0; i < hours.time.length; i++) {
        const stamp = hours.time[i], hour = Number(stamp.slice(11, 13))
        const during = start <= end ? hour >= start && hour <= end : hour >= start || hour <= end
        if (dates.has(stamp.slice(0, 10)) && during) inShift.push({ date: stamp.slice(0, 10), apparent: num(hours.apparent_temperature?.[i]), rain: num(hours.precipitation?.[i]) })
      }
    }
    const hotDays = new Set(inShift.filter(row => row.apparent != null && row.apparent >= 35).map(row => row.date))
    const wetDays = new Set(inShift.filter(row => row.rain != null && row.rain > 0).map(row => row.date))
    if (!inShift.length) meaning.push(`Hourly weather for your ${d.workType || 'outdoor work'} hours (${d.hoursStart || '08:00'}–${d.hoursEnd || '17:00'}) is unavailable, so Ritu Sakhi cannot describe your shift conditions.`)
    else if (!inShift.some(row => row.apparent != null)) meaning.push('Apparent-temperature values during your working hours are missing, so Ritu Sakhi cannot estimate heat conditions for your shift.')
    if (hotDays.size) {
      meaning.push(`During your ${d.workType || 'outdoor work'} hours, apparent temperature reaches Ritu Sakhi’s illustrative 35°C marker on ${hotDays.size} day${hotDays.size === 1 ? '' : 's'}. This is not a safety threshold or official warning.`)
    } else if (d.heatExposure === 'high' && inShift.some(row => row.apparent != null)) meaning.push('Your profile notes high heat exposure. The available forecast values are not a safety assessment; use trusted local heat guidance for your work.')
    if (hotDays.size || d.concerns?.includes('heat') || d.heatExposure === 'high') {
      if (d.drinkingWater !== 'yes') actions.push('Your profile says drinking water may be limited. If possible, arrange safe drinking water that is accessible throughout your workday.')
      if (d.shade !== 'yes') actions.push('Your profile says shade is limited. Consider identifying shaded places and discussing suitable chances to rest away from direct sun.')
    }
    if (wetDays.size) {
      meaning.push(`Rain is forecast during your ${d.workType || 'outdoor work'} hours on ${wetDays.size} day${wetDays.size === 1 ? '' : 's'} (${d.hoursStart || '08:00'}–${d.hoursEnd || '17:00'}). It may affect outdoor tasks${d.concerns?.includes('travel') ? ' or travel plans' : ''}.`)
      actions.push('Check updated local conditions before weather-sensitive outdoor tasks and consider suitable rain protection.')
      if (d.concerns?.includes('travel')) actions.push('Since travel is a concern for you, check route conditions before leaving.')
    } else if (!inShift.some(row => row.rain != null)) meaning.push('Rainfall values during your working hours are unavailable.')
    if (d.concerns?.includes('storms')) actions.push('Since storms are a concern for you, check official local warnings; Ritu Sakhi does not issue storm warnings.')
    if (!actions.length && d.concerns?.includes('travel')) actions.push('Check a trusted local forecast and official warnings before beginning travel.')
  } else {
    const d = profile.household || {}
    const rainDays = rainKnown.filter(day => day.precip > 0).length
    const rainTotal = rainKnown.reduce((sum, day) => sum + day.precip, 0)
    if (rainKnown.length) {
      meaning.push(`For your area, the model estimates ${rainTotal.toFixed(1)} mm of rain across ${rainKnown.length} dates, with rain on ${rainDays} dates. This is a nearby grid estimate; it cannot tell whether rain reaches your home or replenishes your ${d.waterSource || 'water source'}.`)
    } else if (d.concerns?.includes('water') || d.concerns?.includes('storms') || d.housingType === 'kutcha') {
      meaning.push('Rainfall estimates are unavailable for this period, so Ritu Sakhi cannot assess rain-related implications for your home or water planning.')
    }
    if (d.storageDays !== '' && d.storageDays != null && d.waterSource) {
      const householdSize = d.size ? `your household of ${d.size}` : 'your household'
      const horizonContext = Number(d.storageDays) > days.length ? ` That recorded duration is longer than this ${days.length}-date forecast window, if the estimate is still current.` : ''
      meaning.push(`Your profile records about ${d.storageDays} days of stored water from ${d.waterSource} for ${householdSize}.${horizonContext} Forecast rain does not confirm that this source will be replenished or that stored water is safe to use.`)
      actions.push(`Review whether the ${d.storageDays}-day estimate still matches your household’s usable water stock and daily needs; check your usual source for replenishment information.`)
    } else if (d.concerns?.includes('water')) {
      meaning.push(`Water availability is a concern in your profile, but Ritu Sakhi has no data on supply at your ${d.waterSource || 'home'} or how long your stored water may last.`)
      actions.push('Check your current usable water stock and the latest information from your usual water source; rainfall estimates do not predict household supply.')
    } else if (!d.waterSource || d.storageDays === '') {
      meaning.push('Your water source or storage duration is not fully recorded, so Ritu Sakhi cannot relate this outlook to your household water arrangements.')
      actions.push('If water planning matters, check your current usable stored water and how your usual source provides updates.')
    }
    if ((d.heatExposure === 'high' || d.heatExposure === 'some' || d.concerns?.includes('heat')) && tempDays) {
      meaning.push(`The model estimates apparent or daytime temperatures around Ritu Sakhi’s illustrative 35°C marker on ${tempDays} date${tempDays === 1 ? '' : 's'}. This is not a health threshold and does not describe indoor temperatures.`)
      actions.push('During warmer forecast periods, consider which room stays cooler and how drinking water will be accessible to household members.')
      if (d.essentialNeeds?.length) actions.push(`Keep your listed household needs in mind during warmer periods: ${list(d.essentialNeeds)}.`)
    } else if ((d.heatExposure === 'high' || d.heatExposure === 'some' || d.concerns?.includes('heat')) && temperatureAvailable) {
      meaning.push('Your profile notes heat exposure or concern. The available forecast does not reach Ritu Sakhi’s illustrative marker, but that marker is not a safety line and the model has no indoor temperature data.')
      actions.push('Use trusted local heat guidance and consider which room stays cooler and how household members can access drinking water.')
    } else if ((d.heatExposure === 'high' || d.concerns?.includes('heat')) && !temperatureAvailable) {
      meaning.push('Temperature estimates are unavailable, so Ritu Sakhi cannot relate heat conditions to your household profile.')
      actions.push('Check a trusted local forecast or heat advisory before making plans for hot conditions.')
    }
    if (d.housingType === 'kutcha' && rainDays > 0) {
      meaning.push(`You recorded kutcha housing and the model shows rain on ${rainDays} forecast date${rainDays === 1 ? '' : 's'}. This does not predict flooding or damage to your home.`)
      actions.push('Before forecast rain, consider checking existing roof and wall protection and follow local guidance; this model cannot assess your home’s condition.')
    }
    if (d.concerns?.includes('storms')) {
      const windDays = days.filter(day => day.wind != null)
      if (windDays.length) meaning.push(`Wind estimates are available for ${windDays.length} forecast dates, but Ritu Sakhi does not classify storms from these values or issue warnings.`)
      else meaning.push('Storms are a concern in your profile, but this forecast does not provide a storm warning or enough information to assess local storm conditions.')
      actions.push('For storm concerns, follow official local warnings and guidance; Ritu Sakhi’s rain and wind estimates are not warnings.')
    }
    if (d.housingType && d.housingType !== 'kutcha' && d.concerns?.includes('rain') && rainDays > 0) {
      actions.push('Check local advice before forecast rain and keep weather-sensitive household items protected where practical; no home-level flooding is inferred.')
    }
  }
  if (!meaning.length) meaning.push('Available forecast values do not point to a specific impact for the circumstances you recorded.')
  const confidence = `Open-Meteo model guidance, not an official IMD forecast or warning. This covers ${days.length} returned dates; confidence decreases with time, and dates beyond about a week are increasingly uncertain.`
  return { outlook, meaning, actions: [...new Set(actions)], confidence }
}
