import { finding, horizonSlice, dailySeries, num } from './shared.js'

export function analyzeOutdoor({ profile, forecast }) {
  const d = profile.outdoor || {}
  const hours = forecast?.hourly || {}
  const rows = []
  if (Array.isArray(hours.time)) {
    const dates = new Set(horizonSlice(dailySeries(forecast), profile.horizon).map(x => x.date))
    for (let i=0;i<hours.time.length;i++) {
      const date = hours.time[i].slice(0,10)
      if (!dates.has(date)) continue
      const hh = Number(hours.time[i].slice(11,13)), start=Number((d.hoursStart||'08:00').slice(0,2)), end=Number((d.hoursEnd||'17:00').slice(0,2))
      if (start<=end ? hh>=start&&hh<=end : hh>=start||hh<=end) rows.push({ date, apparent:num(hours.apparent_temperature?.[i]), precip:num(hours.precipitation?.[i]) })
    }
  }
  const hotDays=new Set(rows.filter(x=>x.apparent!=null&&x.apparent>=35).map(x=>x.date)).size
  const rainDays=new Set(rows.filter(x=>x.precip!=null&&x.precip>0).map(x=>x.date)).size
  const impacts=[],actions=[], limitations=[finding('limit_not_imd'),finding('limit_enso_not_local'),finding('limit_heuristics')]
  if(!dailySeries(forecast).length) return {profession:'outdoor',headline:finding('outdoor_no_local'),impacts:[finding('impact_insufficient_local')],actions:[],limitations:[finding('limit_no_local_forecast'),...limitations]}
  if(!rows.length) impacts.push(finding('outdoor_data_missing'))
  else if(hotDays){impacts.push(finding('outdoor_heat',{n:hotDays}));if(d.shade!=='yes')actions.push(finding('outdoor_action_shade'));if(d.drinkingWater!=='yes')actions.push(finding('outdoor_action_water'))}
  if(rainDays){impacts.push(finding('outdoor_rain',{n:rainDays}));actions.push(finding('outdoor_action_rain'))}
  if(d.concerns?.includes('heat')&&d.shade!=='yes')actions.push(finding('outdoor_action_shade'))
  if(d.concerns?.includes('rain')||d.concerns?.includes('storms')||d.concerns?.includes('travel')) actions.push(finding('outdoor_action_rain'))
  if(!impacts.length) impacts.push(finding('impact_insufficient_local'))
  if(!actions.length&&d.heatExposure==='high')actions.push(finding('outdoor_action_water'))
  if(profile.horizon==='weeks')limitations.push(finding('limit_weeks_uncertain'))
  return {profession:'outdoor',headline:finding('outdoor_headline',{n:horizonSlice(dailySeries(forecast),profile.horizon).length}),impacts,actions:[...new Map(actions.map(x=>[x.id,x])).values()],limitations,used:['hourly apparent temperature','hourly precipitation']}
}
