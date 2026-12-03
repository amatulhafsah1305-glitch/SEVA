import { finding, horizonSlice, dailySeries, countWhere } from './shared.js'

export function analyzeHousehold({ profile, forecast }) {
  const h=profile.household||{}, days=horizonSlice(dailySeries(forecast),profile.horizon), impacts=[],actions=[],limitations=[finding('limit_not_imd'),finding('limit_enso_not_local'),finding('limit_heuristics')]
  if(!days.length)return {profession:'household',headline:finding('household_no_local'),impacts:[finding('impact_insufficient_local')],actions:[],limitations:[finding('limit_no_local_forecast'),...limitations]}
  const heat=countWhere(days,x=>(x.apparentMax??x.tmax)!=null&&(x.apparentMax??x.tmax)>=35)
  if(heat){impacts.push(finding('household_heat',{n:heat}));if(h.heatExposure==='high'||h.heatExposure==='some')actions.push(finding('household_action_heat'))}
  if(h.storageDays!==''||h.waterSource){impacts.push(finding('household_water',{days:h.storageDays||'unspecified',source:h.waterSource||'unspecified'}));actions.push(finding('household_action_water'))}
  if(h.housingType){impacts.push(finding('household_housing_context',{housing:h.housingType}));actions.push(finding('household_action_housing'))}
  if(h.concerns?.includes('water')) actions.push(finding('household_action_water'))
  if(h.concerns?.includes('heat')) actions.push(finding('household_action_heat'))
  if(h.concerns?.includes('rain')||h.concerns?.includes('storms')) actions.push(finding('household_action_rain'))
  if(h.essentialNeeds?.length) impacts.push(finding('household_needs_context',{needs:h.essentialNeeds.join(', ')}))
  if(days.some(x=>x.precip!=null&&x.precip>0)){impacts.push(finding('household_rain'));actions.push(finding('household_action_rain'))}
  if(!impacts.length)impacts.push(finding('impact_insufficient_local'))
  if(profile.horizon==='weeks')limitations.push(finding('limit_weeks_uncertain'))
  return {profession:'household',headline:finding('household_headline',{n:days.length}),impacts,actions:[...new Map(actions.map(x=>[x.id,x])).values()],limitations,used:['daily apparent temperature','daily precipitation']}
}
