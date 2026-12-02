import './style.css'
import { createBlankProfile, loadState, saveState, canAddProfile, addProfileToState, updateProfileInState, switchProfileInState, deleteProfileFromState, MAX_PROFILES } from './storage/profiles.js'
import { analyzeFarmer } from './analysis/farmer.js'
import { analyzeOutdoor } from './analysis/outdoor.js'
import { analyzeHousehold } from './analysis/household.js'
import { makeGuidance } from './analysis/presentation.js'
import { IRRIGATION_METHODS, IRRIGATION_WATER_SOURCES, labelFarmerWaterSource, resolveFarmerIrrigationMethod, resolveFarmerWaterSource } from './analysis/farmer-profile.js'
import { searchFaq } from './content/faq.js'
import { NOTIFICATIONS_EXPLANATION, NOTIFICATIONS_STATUS, NOTIFICATIONS_TITLE } from './content/notifications.js'

const LANGS = ['English', 'Telugu', 'Hindi', 'Urdu', 'Tamil']
const labels = { farmer: 'Farmer', outdoor: 'Outdoor worker', household: 'Household' }
function list(values) { const items=values.filter(Boolean);return items.length<2?(items[0]||''):items.length===2?`${items[0]} & ${items[1]}`:`${items.slice(0,-1).join(', ')} & ${items.at(-1)}` }
const state = loadState()
let language = (() => {
  try {
    const saved = localStorage.getItem('seva.language.v1')
    if (LANGS.includes(saved)) return saved
  } catch {}
  const active = state.profiles.find(item => item.id === state.activeId) || state.profiles[0]
  return LANGS.includes(active?.language) ? active.language : 'English'
})()
let editingId = null
let screen = 'language'
let formDraft = null
let formOrigin = 'welcome'
const app = document.querySelector('#app')
const brand = '<img src="/ritu-sakhi-mark.svg" alt="" width="42" height="42"><span>Ritu Sakhi</span>'
app.innerHTML = `<section id="language" class="language-screen"><div class="language-box"><div class="brand-lockup language-brand">${brand}</div><p class="tagline">Climate awareness. Preparedness for everyday life.</p><h1>Choose your language</h1><p>Select a language to continue. The complete prototype interface is currently available in English; translated welcome text is provided in Telugu and Hindi.</p><label for="languageChoice">Preferred language</label><select id="languageChoice"><option value="">Select a language</option><option>English</option><option>Telugu</option><option>Hindi</option><option>Urdu</option><option>Tamil</option></select><button id="continue">Continue</button></div></section>
<header class="navbar"><a id="welcomeNav" class="back-link" href="#welcome" aria-label="Back to welcome">← <span>Back</span></a><div class="header-brand"><a class="brand-lockup" href="#" aria-label="Ritu Sakhi home">${brand}</a><span class="tagline">Climate awareness. Preparedness for everyday life.</span></div><nav><a href="#faq">Learn about El Niño</a></nav></header><main id="view" class="hero"></main><footer>Ritu Sakhi is an educational prototype. Forecast guidance is not an official warning. Profiles are stored only in this browser and may be lost if browser data is cleared.</footer>`
document.querySelector('#languageChoice').value = language
document.querySelector('#continue').onclick = () => { const v = document.querySelector('#languageChoice').value; if (!LANGS.includes(v)) return alert('Please select a language.'); language = v; try { localStorage.setItem('seva.language.v1', language) } catch {} document.querySelector('#language').hidden=true; navigate(state.profiles.length?'dashboard':'welcome') }
function navigate(next) { if(screen!==next)history.pushState({screen:next},'',`#${next}`);screen=next;render() }
window.addEventListener('popstate',event=>{const next=event.state?.screen;screen=next==='dashboard'&&state.profiles.length?'dashboard':next==='settings'&&state.profiles.length?'settings':'welcome';render()})
document.querySelector('#welcomeNav').onclick=event=>{event.preventDefault();navigate('welcome')}
function renderDashboardAtTop() { screen='dashboard'; render(); window.scrollTo(0, 0) }

function field(label, name, type='text', value='', required=false, options=null) {
  const id = `f-${name}`
  if (options) return `<label for="${id}">${label}${required?' *':''}</label><select id="${id}" name="${name}" ${required?'required':''}><option value="">Choose…</option>${options.map(([v,t])=>`<option value="${v}" ${String(value)===v?'selected':''}>${t}</option>`).join('')}</select>`
  return `<label for="${id}">${label}${required?' *':''}</label><input id="${id}" name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''} ${type==='number'?'min="0" step="any"':''}>`
}
function checks(label, name, options, selected=[]) { return `<fieldset><legend>${label}</legend><div class="checks">${options.map(([v,t])=>`<label class="check"><input type="checkbox" name="${name}" value="${v}" ${selected.includes(v)?'checked':''}> ${t}</label>`).join('')}</div></fieldset>` }
function professionFields(p, d={}) {
 if(p==='farmer') { const source=resolveFarmerWaterSource(d); return `${checks('Crops','crops',[['rice','Rice'],['wheat','Wheat'],['cotton','Cotton'],['maize','Maize'],['millets','Millets'],['vegetables','Vegetables']],d.crops||[])}${field('Other crop','otherCrop','text',d.otherCrop)}${field('Growth stage','growthStage','select',d.growthStage,false,[['sowing','Sowing'],['vegetative','Vegetative'],['flowering','Flowering'],['harvesting','Harvesting'],['other','Other']])}${field('Cultivated area','area','number',d.area)}${field('Area unit','areaUnit','select',d.areaUnit||'acres',false,[['acres','Acres'],['hectares','Hectares']])}${field('Where do you get water for irrigation?','waterSource','select',source.value,false,IRRIGATION_WATER_SOURCES)}<div id="waterSourceOtherWrap" ${source.value==='other'?'':'hidden'}>${field('Other irrigation water source','waterSourceOther','text',source.other)}</div>${field('What irrigation method do you use?','irrigationMethod','select',resolveFarmerIrrigationMethod(d),false,IRRIGATION_METHODS)}${field('Dependence on rainfall','rainfallDependence','select',d.rainfallDependence,false,[['high','High'],['some','Some'],['low','Low / little']])}${checks('Main concerns','concerns',[['water','Water'],['heat','Heat'],['rain','Heavy rain'],['wind','Wind'],['other','Other']],d.concerns||[])}` }
 if(p==='outdoor') return `${field('Type of outdoor work','workType','text',d.workType,true)}${field('Typical start time','hoursStart','time',d.hoursStart||'08:00')}${field('Typical end time','hoursEnd','time',d.hoursEnd||'17:00')}${field('Heat exposure','heatExposure','select',d.heatExposure,false,[['high','High'],['some','Some'],['low','Low']])}${field('Shade available','shade','select',d.shade,false,[['yes','Usually'],['sometimes','Sometimes'],['no','No']])}${field('Drinking water available','drinkingWater','select',d.drinkingWater,false,[['yes','Yes'],['sometimes','Sometimes'],['no','No']])}${checks('Main concerns','concerns',[['heat','Heat'],['rain','Rain'],['storms','Storms'],['travel','Travel']],d.concerns||[])}`
 return `${field('Household size','size','number',d.size)}${field('Drinking-water source','waterSource','text',d.waterSource)}${field('Water storage capacity (days)','storageDays','number',d.storageDays)}${field('Housing type','housingType','select',d.housingType,false,[['pucca','Pucca'],['kutcha','Kutcha'],['mixed','Mixed / other']])}${field('Heat exposure at home','heatExposure','select',d.heatExposure,false,[['high','High'],['some','Some'],['low','Low']])}${checks('Essential household needs','essentialNeeds',[['medicines','Medicines'],['electricity','Electricity'],['water','Drinking water'],['cooling','Cooling']],d.essentialNeeds||[])}${checks('Main concerns','concerns',[['heat','Heat'],['water','Water'],['rain','Rain'],['storms','Storms'],['travel','Travel']],d.concerns||[])}`
}
function render() {
 document.documentElement.lang = ({ English:'en', Telugu:'te', Hindi:'hi' })[language] || 'en'
 const view=document.querySelector('#view')
 if(screen==='welcome'){
  const latest=loadState();state.profiles=latest.profiles;state.activeId=latest.activeId
  welcome(view)
  const content=view.querySelector('.hero-content'), create=view.querySelector('#newProfile'), actions=document.createElement('div')
  actions.className='welcome-actions'; create.classList.add('welcome-create'); content.insertBefore(actions,create); actions.append(create)
  const notice=document.createElement('p');notice.className='profile-limit-message';notice.setAttribute('role','status');notice.hidden=true
  if(state.profiles.length){const resume=document.createElement('button');resume.type='button';resume.className='secondary welcome-dashboard';resume.textContent=language==='Telugu'?'డ్యాష్‌బోర్డ్‌కు వెళ్లండి':language==='Hindi'?'डैशबोर्ड पर जाएँ':'Go to Dashboard';resume.onclick=()=>navigate('dashboard');actions.append(resume)}
  content.insertBefore(notice,actions.nextSibling)
  create.onclick=()=>{if(!canAddProfile(state.profiles)){notice.textContent="You've already created three profiles. To add another, please remove one from Settings on your dashboard.";notice.hidden=false;return}editingId=null;formOrigin='welcome';formDraft=formDraft||createBlankProfile();navigate('form')}
  return
 }
 if(screen==='form'){const profile=formDraft||(editingId?structuredClone(state.profiles.find(x=>x.id===editingId)):createBlankProfile());renderForm(view,profile);return}
 if(screen==='settings'){renderSettings(view);return}
 if(!state.profiles.length){screen='welcome';welcome(view);return}
 renderDashboard(view)
}
function renderForm(view,p) {
 view.innerHTML=`<section class="profile-form"><button type="button" class="secondary form-exit" id="exitForm">${formOrigin==='settings'?'Save draft and return to profile list':'Save draft and return to welcome'}</button><p class="eyebrow">CLIMATE PREPAREDNESS, MADE PERSONAL</p><h1>${editingId?'Edit profile':'Create a profile'}</h1><p class="description">Add the details that help Ritu Sakhi relate available weather information to everyday decisions.</p><form id="profileForm"><div class="form-grid">${field('Display name','name','text',p.name,true)}${field('Preferred language','language','select',p.language||language,true,LANGS.map(x=>[x,x]))}${field('Profession','profession','select',p.profession,true,[['farmer','Farmer'],['outdoor','Outdoor worker'],['household','Household']])}<div class="wide location-row">${field('Town, village or locality','place','text',p.location?.geocodeLabel||p.location?.locality||'',true)}<p class="small">If you request location access, coordinates are sent to a place-name service. Ritu Sakhi sends them to Open-Meteo when retrieving a forecast.</p><div class="row location-actions"><button type="button" class="secondary" id="findPlaces">Search places</button><button type="button" class="secondary" id="useLocation">Use my location</button></div><div id="places" role="status" aria-live="polite"></div></div><div id="details" class="wide"></div>${field('Time horizon','horizon','select',p.horizon,true,[['days','Within a few days'],['weeks','Within a few weeks']])}</div><p class="small">The full interface is currently in English. Your language preference is saved; profiles remain on this device/browser only.</p><p id="formError" class="error" role="alert"></p><div class="row"><button type="submit">${editingId?'Save profile':'Create profile'}</button></div></form></section>`
 const prof=view.querySelector('[name=profession]'), details=view.querySelector('#details')
 function updateDetails(){details.innerHTML=prof.value?`<h2>${labels[prof.value]} details</h2>${professionFields(prof.value,p[prof.value]||{})}`:''}
 prof.onchange=updateDetails; updateDetails()
 const placeInput=view.querySelector('[name=place]')
 placeInput.dataset.lat=p.location?.latitude??'';placeInput.dataset.lon=p.location?.longitude??'';placeInput.dataset.label=p.location?.geocodeLabel||p.location?.locality||''
 placeInput.addEventListener('input',()=>{if(placeInput.value!==placeInput.dataset.label){placeInput.dataset.lat='';placeInput.dataset.lon='';placeInput.dataset.label=''}})
 view.querySelector('#findPlaces').onclick=async()=>{const box=view.querySelector('#places'); if(placeInput.value.trim().length<2){box.textContent='Enter at least two characters.';return} box.textContent='Searching…'; try{const r=await fetch(`/api/geocode?name=${encodeURIComponent(placeInput.value.trim())}`);const j=await r.json();box.replaceChildren(); if(!r.ok)throw Error(j.message||'Place search unavailable'); if(!j.results?.length){box.textContent='No places found. You can still save this place without coordinates.';return} const sel=document.createElement('select');sel.setAttribute('aria-label','Select matching place');sel.innerHTML='<option value="">Select a matching place (optional)</option>';j.results.forEach((x,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=[x.name,x.admin1,x.country].filter(Boolean).join(', ');sel.append(o)});box.append(sel);const attribution=document.createElement('a');attribution.href='https://open-meteo.com/en/docs/geocoding-api';attribution.target='_blank';attribution.rel='noreferrer';attribution.textContent='Location suggestions by Open-Meteo';box.append(attribution);sel.onchange=()=>{const x=j.results[Number(sel.value)];if(x){placeInput.value=[x.name,x.admin1,x.country].filter(Boolean).join(', ');placeInput.dataset.lat=x.latitude;placeInput.dataset.lon=x.longitude;placeInput.dataset.label=placeInput.value}}}catch(e){box.textContent=`Place search failed: ${e.message}. You can enter the location manually.`}}
 view.querySelector('#useLocation').onclick=async()=>{const box=view.querySelector('#places');if(!navigator.geolocation){box.textContent='This browser does not support location access. You can search or type a place instead.';return}box.textContent='Asking your permission for coordinates…';navigator.geolocation.getCurrentPosition(async pos=>{const lat=pos.coords.latitude,lon=pos.coords.longitude;placeInput.dataset.lat=lat;placeInput.dataset.lon=lon;box.textContent='Looking up a nearby place name…';try{const r=await fetch(`/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);const data=await r.json();if(!r.ok||!data.displayName)throw Error(data.message||'No place name returned');const address=data.address||{},locality=address.village||address.town||address.city||address.municipality||address.county,label=[locality,address.state,address.country].filter(Boolean).join(', ')||data.displayName;placeInput.value=label;placeInput.dataset.label=label;box.textContent=`Coordinates and nearby place name added (${data.attribution}). You can edit the place label.`;const credit=document.createElement('a');credit.href='https://www.openstreetmap.org/copyright';credit.target='_blank';credit.rel='noreferrer';credit.textContent='OpenStreetMap attribution and licence';box.append(credit)}catch{const label=`Current location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;placeInput.value=label;placeInput.dataset.label=label;box.textContent='Coordinates were obtained. The place-name service did not respond, so a coordinate label is shown; you can edit it.'}},err=>{box.textContent=err.code===1?'Location permission was denied. Search or type a place instead.':'Could not get your location. Check location settings or enter a place manually.'},{timeout:12000,maximumAge:300000})}
 function captureDraft(){const fd=new FormData(view.querySelector('#profileForm')),next=structuredClone(p),profession=fd.get('profession');next.name=fd.get('name')||'';next.profession=profession||'';next.language=fd.get('language')||language;next.horizon=fd.get('horizon')||'';next.location={...next.location,locality:fd.get('place')||'',geocodeLabel:placeInput.dataset.label||fd.get('place')||'',latitude:placeInput.dataset.lat!==''?Number(placeInput.dataset.lat):null,longitude:placeInput.dataset.lon!==''?Number(placeInput.dataset.lon):null};const obj={};for(const [k,v]of fd.entries()){if(['crops','concerns','essentialNeeds'].includes(k))(obj[k]??=[]).push(v);else if(!['name','profession','language','horizon','place'].includes(k))obj[k]=v}if(profession)next[profession]={...next[profession],...obj};return next}
 view.querySelector('#exitForm').onclick=()=>{formDraft=captureDraft();screen=formOrigin;render()}
 view.querySelector('#profileForm').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.currentTarget), profession=fd.get('profession'); const old=editingId?state.profiles.find(x=>x.id===editingId):null;const next=captureDraft(),previousProfiles=state.profiles.map(x=>structuredClone(x)),previousActive=state.activeId;next.name=fd.get('name').trim();next.profession=profession;next.horizon=fd.get('horizon');next.language=fd.get('language');language=next.language;next.location.locality=fd.get('place').trim();next.location.geocodeLabel=placeInput.dataset.label||fd.get('place').trim();const updated=old?updateProfileInState(state,next):addProfileToState(state,next);if(!updated){view.querySelector('#formError').textContent=`You already have ${MAX_PROFILES} profiles. Remove one in Settings before adding another.`;return}state.profiles=updated.profiles;state.activeId=updated.activeId;try{saveState(state);try{localStorage.setItem('seva.language.v1',language)}catch{}editingId=null;formDraft=null;renderDashboardAtTop()}catch{state.profiles=previousProfiles;state.activeId=previousActive;view.querySelector('#formError').textContent='Could not save: browser storage may be unavailable or full.'}}
 const otherSource=view.querySelector('#waterSourceOtherWrap'), waterSourceSelect=view.querySelector('[name="waterSource"]')
 if(otherSource&&waterSourceSelect){const syncOther=()=>{otherSource.hidden=waterSourceSelect.value!=='other'};waterSourceSelect.addEventListener('change',syncOther);syncOther()}
}
function welcome(view){const copy={English:{eyebrow:'CLIMATE AWARENESS. EVERYDAY PREPAREDNESS.',title:'Understand what conditions may mean for your everyday life.',description:'Ritu Sakhi connects location, profession, resources and time horizon with available climate information. It explains uncertainty and offers practical steps.',button:'Create a profile',visual:'Preparedness begins with awareness.'},Telugu:{eyebrow:'వాతావరణ అవగాహన. రోజువారీ సన్నద్ధత.',title:'పరిస్థితులు మీ రోజువారీ జీవితానికి ఏమి సూచిస్తాయో అర్థం చేసుకోండి.',description:'మీ ప్రాంతం, వృత్తి, వనరులు మరియు సమయ పరిధిని అందుబాటులో ఉన్న వాతావరణ సమాచారంతో Ritu Sakhi అనుసంధానిస్తుంది.',button:'ప్రొఫైల్ సృష్టించండి',visual:'అవగాహనతోనే సన్నద్ధత ప్రారంభమవుతుంది.'},Hindi:{eyebrow:'जलवायु जागरूकता। रोज़मर्रा की तैयारी।',title:'समझें कि परिस्थितियाँ आपके रोज़मर्रा के जीवन के लिए क्या मायने रख सकती हैं।',description:'Ritu Sakhi आपके स्थान, काम, संसाधनों और समय-सीमा को उपलब्ध जलवायु जानकारी से जोड़ता है।',button:'प्रोफ़ाइल बनाएँ',visual:'जागरूकता से तैयारी शुरू होती है।'}};const t=copy[language]||copy.English;view.innerHTML=`<div class="hero-content"><p class="eyebrow"></p><h1></h1><p class="description"></p><button id="newProfile"></button><p class="small">Profiles are stored in this browser only. Up to three profiles.</p></div><div class="hero-visual"><div class="plant">🌾</div><p></p></div>`;view.querySelector('.eyebrow').textContent=t.eyebrow;view.querySelector('h1').textContent=t.title;view.querySelector('.description').textContent=t.description;view.querySelector('#newProfile').textContent=t.button;view.querySelector('.hero-visual p').textContent=t.visual;view.querySelector('#newProfile').onclick=()=>{editingId=null;formOrigin='welcome';formDraft=formDraft||createBlankProfile();navigate('form')}}
async function renderDashboard(view) {
  const profile = state.profiles.find(item => item.id === state.activeId) || state.profiles[0]
  state.activeId = profile.id
  const profession = labels[profile.profession] || 'Profile'
  const details = profileSummary(profile)
  view.innerHTML = `<section class="dashboard">
    <header class="profile-header">
      <div><p class="eyebrow">PERSONAL CLIMATE GUIDANCE</p><h1 id="hello"></h1>
      <p id="profileIdentity" class="profile-identity"></p><p id="profileSummary" class="profile-summary"></p></div>
      <button type="button" class="secondary dashboard-settings" id="openSettings" aria-label="Open Settings">Settings ⚙</button>
    </header>
    <section class="guidance-panel weather-outlook"><h2>What to expect in your area</h2><p class="outlook-note">Daily model outlook · forecast estimates, not observed conditions</p><p id="outlookDates" class="outlook-dates"></p><div id="expected" class="outlook-cards"></div><h3 id="timelineHeading" class="timeline-heading"></h3><p id="timelineRainSummary" class="timeline-summary"></p><div class="forecast-legend"><span><i class="rain-key" aria-hidden="true"></i>Rainfall estimate (mm)</span><span><i class="temperature-key" aria-hidden="true"></i>Daily temperature range (°C)</span><span>“Unavailable” means the model did not return that value.</span></div><p id="timelineScale" class="timeline-legend"></p><div id="timeline" class="forecast-strip" aria-label="Daily forecast timeline"></div></section>
    <section class="guidance-panel meaning-panel"><h2>What this could mean for you</h2><div id="meaning"></div></section>
    <section class="guidance-panel"><h2>Steps you could consider</h2><ul id="actions"></ul></section>
    <section class="reliability-panel"><h2>How reliable is this for you?</h2><p id="confidence">Model guidance, not an official IMD forecast or warning. Confidence decreases with time; beyond about a week is increasingly uncertain.</p>
      <details class="enso-explainer"><summary>About ENSO</summary><p>El Niño is a climate pattern involving unusually warm water in parts of the tropical Pacific Ocean. It can influence rainfall and temperature patterns in different parts of the world, including India. However, it does not tell us exactly what weather a particular location will experience. ENSO describes global climate conditions; the local forecast is a separate model estimate for your area.</p></details>
      <details><summary>About this forecast</summary><p id="forecastDetails"></p></details>
      <details><summary>Data sources and limitations</summary><div id="sourceDetails"></div></details>
    </section>
    <details class="learning-panel" id="ensoLearning"><summary>Learn about El Niño</summary>
      <p>El Niño happens when surface water in part of the tropical Pacific becomes warmer than usual. This warm water can change winds and rainfall patterns. It can influence weather in many parts of the world, including India, but it cannot tell us exactly what weather a particular place will get.</p>
      <p><a href="https://www.noaa.gov/education/resource-collections/weather-atmosphere/el-nino" target="_blank" rel="noopener noreferrer">Explore more: El Niño and La Niña – NOAA</a></p>
    </details>
    <section class="learning-panel faq-panel" id="faq"><h2>Questions about El Niño and this dashboard</h2>
      <p>This is an educational FAQ stored in the app, not a live AI or forecasting service. Select a question to read its answer.</p>
      <form id="faqForm" role="search"><label for="faqSearch">Search questions and answers</label><div class="row"><input id="faqSearch" type="search"><button type="submit">Search</button><button class="secondary" type="button" id="clearFaq">Clear</button></div></form><p id="faqStatus" aria-live="polite"></p><div id="faqItems"></div>
    </section>
  </section>`
  text('hello', `Hello, ${profile.name}!`)
  text('profileIdentity', `${profession} · ${profile.location?.geocodeLabel || profile.location?.locality || 'Location not set'}`)
  text('profileSummary', details || 'Profile details not recorded.')
  view.querySelector('#openSettings').onclick = () => navigate('settings')

  const faqItems = view.querySelector('#faqItems'), faqSearch = view.querySelector('#faqSearch'), faqStatus = view.querySelector('#faqStatus')
  function renderFaqResults() {
    const matches = searchFaq(faqSearch.value)
    faqItems.replaceChildren()
    for (const { question, answer } of matches) {
      const item = document.createElement('details'), title = document.createElement('summary'), body = document.createElement('p')
      title.textContent = question; body.textContent = answer; item.append(title, body); faqItems.append(item)
    }
    if (faqItems.firstElementChild) faqItems.firstElementChild.open = true
    faqStatus.textContent = matches.length ? `${matches.length} result${matches.length === 1 ? '' : 's'}.` : 'No matching questions. Try a different word or clear your search.'
  }
  view.querySelector('#faqForm').onsubmit = event => { event.preventDefault(); renderFaqResults() }
  view.querySelector('#clearFaq').onclick = () => { faqSearch.value = ''; renderFaqResults(); faqSearch.focus() }
  renderFaqResults()

  if (profile.location?.latitude == null || profile.location?.longitude == null) {
    text('expected', 'No local forecast is available because this profile has no saved coordinates. Edit the profile and select a place or request your location.')
    appendInsights(view.querySelector('#meaning'), ['Without a local forecast, Ritu Sakhi cannot reliably relate upcoming weather to your circumstances.'])
    text('actions', 'Update the location coordinates or check a trusted local forecast directly.')
    text('confidence', 'No local forecast is available, so Ritu Sakhi has not generated weather-based findings. Model guidance is not an official IMD forecast or warning.')
    text('forecastDetails', 'No Open-Meteo forecast request was made because this profile has no coordinates.')
    text('sourceDetails', 'No local forecast source is available yet. Official IMD integration is pending.')
    text('timelineHeading', '')
    text('outlookDates', 'No forecast dates are available until this profile has saved location coordinates.')
    text('timelineRainSummary', '')
    text('timelineScale', '')
    view.querySelector('#timeline').replaceChildren()
    return
  }
  try {
    const response = await fetch(`/api/forecast?lat=${profile.location.latitude}&lon=${profile.location.longitude}&horizon=${profile.horizon}`)
    const forecast = await response.json()
    if (!response.ok) throw new Error(forecast.message || 'Forecast request failed')
    const result = ({ farmer: analyzeFarmer, outdoor: analyzeOutdoor, household: analyzeHousehold })[profile.profession]({ profile, forecast })
    const guidance = makeGuidance({ profile, forecast })
    appendInsights(view.querySelector('#meaning'), guidance.meaning)
    view.querySelector('#actions').replaceChildren(...guidance.actions.map(action => { const li=document.createElement('li');li.textContent=action;return li }))
    text('confidence', guidance.confidence)
    const locale = { English: 'en-IN', Telugu: 'te-IN', Hindi: 'hi-IN', Urdu: 'ur-IN', Tamil: 'ta-IN' }[language] || 'en-IN'
    renderOutlook(view.querySelector('#expected'), view.querySelector('#timeline'), view.querySelector('#timelineHeading'), guidance.outlook, locale)
    const date = value => { if (!value) return 'unavailable'; const parsed=new Date(`${value}T12:00:00Z`); return new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(parsed) }
    const range=guidance.outlook.dateRange
    text('outlookDates',range?.start&&range?.end?`Model dates: ${date(range.start)} to ${date(range.end)} (${forecast.timezone || 'forecast local dates'}). ${range.dayCount} dates returned.`:'Forecast dates are unavailable.')
    const rain=guidance.outlook.rainfall
    const stripCount=guidance.outlook.timeline.length
    text('timelineRainSummary',rain?.firstSevenAvailableDays?`First ${stripCount} dates: ${rain.firstSevenTotal.toFixed(1)} mm across ${rain.firstSevenAvailableDays} dates with rainfall data; rain on ${rain.firstSevenRainDays} dates (any estimate above 0 mm).`:`No rainfall estimates were returned for the ${stripCount} dates shown; missing data is not zero.`)
    text('timelineScale', guidance.outlook.rainfall?.firstSevenAvailableDays ? guidance.outlook.maxRain>0?`Rain bar scale for the dates shown: 0 to ${guidance.outlook.maxRain.toFixed(1)} mm per day.`:'All returned rainfall estimates for these dates are 0 mm; there is no positive bar range.' : 'Rainfall scale unavailable because no shown date has a rainfall estimate.')
    const retrieved = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:forecast.timezone||'UTC'}).format(new Date(forecast.fetchedAt))
    text('forecastDetails', `Forecast for ${profile.location.geocodeLabel || profile.location.locality}, from ${date(forecast.daily?.time?.[0])} to ${date(forecast.daily?.time?.at(-1))} (${forecast.timezone || 'UTC'} forecast dates). Retrieved ${retrieved} (${forecast.timezone || 'UTC'}). Forecast grid near ${Number(forecast.latitude).toFixed(2)}, ${Number(forecast.longitude).toFixed(2)}. This is model guidance, not an observation.`)
    const sourceDetails=view.querySelector('#sourceDetails')
    sourceDetails.replaceChildren()
    const sourceP=document.createElement('p');sourceP.textContent=(forecast.limitations||[]).join(' ');sourceDetails.append(sourceP)
    const sourceLink=document.createElement('a');sourceLink.href='https://open-meteo.com/';sourceLink.target='_blank';sourceLink.rel='noreferrer';sourceLink.textContent='Weather data by Open-Meteo.com (CC BY 4.0)';sourceDetails.append(sourceLink)
    if (result.limitations?.length) { const caveat=document.createElement('p');caveat.textContent=result.limitations.map(item=>translate(item.id,item.params)).join(' ');sourceDetails.append(caveat) }
  } catch (error) {
    text('expected', `The local forecast could not be retrieved: ${error.message}.`)
    appendInsights(view.querySelector('#meaning'), ['No local impact analysis is available without forecast data.'])
    text('actions', 'Try again later or check a trusted local forecast directly.')
    text('confidence', 'No local forecast is available, so Ritu Sakhi has not generated weather-based findings. Model guidance is not an official IMD forecast or warning.')
    text('timelineHeading', '')
    text('outlookDates', 'Forecast dates are unavailable because the local forecast could not be retrieved.')
    text('timelineRainSummary', '')
    text('timelineScale', '')
    view.querySelector('#timeline').replaceChildren()
  }
}

function profileSummary(profile) {
  const d=profile[profile.profession]||{}, chunks=[]
  if(profile.profession==='farmer'){
    const crops=[...(Array.isArray(d.crops)?d.crops:[]),d.otherCrop].filter(Boolean)
    if(crops.length)chunks.push(list(crops))
    if(d.growthStage)chunks.push(`${d.growthStage} stage`)
    if(d.area!==''&&d.area!=null)chunks.push(`${d.area} ${d.areaUnit||'acres'}`)
    const method=resolveFarmerIrrigationMethod(d)
    if(method)chunks.push(IRRIGATION_METHODS.find(([id])=>id===method)?.[1]||method)
    else if(d.irrigation)chunks.push(`${d.irrigation} irrigation`)
    const source=labelFarmerWaterSource(d)
    if(source)chunks.push(`${source} water`)
    if(d.rainfallDependence)chunks.push(`${d.rainfallDependence} rainfall dependence`)
  }else if(profile.profession==='outdoor'){
    if(d.workType)chunks.push(d.workType)
    if(d.hoursStart&&d.hoursEnd)chunks.push(`${d.hoursStart}–${d.hoursEnd}`)
    if(d.shade)chunks.push(d.shade==='yes'?'shade available':'limited shade')
    if(d.drinkingWater)chunks.push(d.drinkingWater==='yes'?'drinking water available':'limited drinking water')
  }else{
    if(d.size)chunks.push(`${d.size} people`)
    if(d.storageDays!==''&&d.storageDays!=null)chunks.push(`${d.storageDays} days water storage`)
    if(d.waterSource)chunks.push(`${d.waterSource} water`)
    if(d.housingType)chunks.push(`${d.housingType} housing`)
  }
  const concerns=(d.concerns||[]).map(value=>({heat:'heat',water:'water',rain:'rain',storms:'storms',travel:'travel',wind:'wind',other:'other concerns'}[value]||value))
  if(concerns.length)chunks.push(`${list(concerns)} concerns`)
  return chunks.join(' · ')
}

function renderSettings(view) {
  view.innerHTML=`<section class="settings-screen"><button type="button" class="secondary" id="closeSettings">Dashboard</button><p class="eyebrow">PREFERENCES AND PROFILES</p><h1>Settings</h1>
    <section class="settings-card"><h2>Manage profiles</h2><p>Profiles are stored on this device/browser only. Up to three profiles.</p><div id="profileList"></div><p id="profileLimit" class="small"></p><button id="addProfile" type="button">Add profile</button><p id="settingsError" class="error" role="alert"></p></section>
    <section class="settings-card"><h2>Language</h2><label for="settingsLanguage">App language</label><select id="settingsLanguage">${LANGS.map(value=>`<option ${value===language?'selected':''}>${value}</option>`).join('')}</select><p class="small">English is used throughout the current interface. Telugu and Hindi welcome text is available; other screens are not fully translated.</p></section>
    <details class="settings-card notification-info"><summary>${NOTIFICATIONS_TITLE}</summary><p>${NOTIFICATIONS_EXPLANATION}</p><p class="small">${NOTIFICATIONS_STATUS}</p></details>
    <section class="settings-card"><h2>About Ritu Sakhi</h2><p>Ritu Sakhi is a personalised climate-awareness and preparedness platform designed to help people understand how changing climate and weather patterns may relate to their everyday lives. By bringing together climate context, weather information and personal circumstances, it aims to make useful information easier to understand and act upon.</p><p>Profile information is stored in your browser. Weather guidance uses available weather information and the profile you select. Connected environmental data may be explored as a future enhancement.</p><p>Ritu Sakhi complements information from official weather services. For urgent weather decisions, always refer to official local advisories.</p></section>
  </section>`
  const listBox=view.querySelector('#profileList')
  if(formDraft){const resume=document.createElement('button');resume.type='button';resume.className='secondary';resume.textContent='Continue saved draft';resume.onclick=()=>{formOrigin='settings';navigate('form')};listBox.before(resume)}
  if(!state.profiles.length){const p=document.createElement('p');p.textContent='No saved profiles yet.';listBox.append(p)}
  for(const profile of state.profiles){
    const row=document.createElement('article');row.className='profile-row';const label=document.createElement('div');const title=document.createElement('strong');title.textContent=profile.name;const sub=document.createElement('p');sub.textContent=`${labels[profile.profession]} · ${profile.location?.geocodeLabel||profile.location?.locality||'Location not set'}${profile.id===state.activeId?' · Active':''}`;label.append(title,sub)
    const buttons=document.createElement('div');buttons.className='row'
    const use=document.createElement('button');use.type='button';use.className='secondary';use.textContent=profile.id===state.activeId?'Active profile':'Switch to profile';use.disabled=profile.id===state.activeId;use.onclick=()=>{const next=switchProfileInState(state,profile.id),previous=state.activeId;state.activeId=next.activeId;try{saveState(state);screen='dashboard';render()}catch{state.activeId=previous;view.querySelector('#settingsError').textContent='Could not save the active profile in browser storage.'}}
    const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Edit';edit.onclick=()=>{if(formDraft&&!confirm('Replace the saved draft with this profile’s details?'))return;editingId=profile.id;formOrigin='settings';formDraft=structuredClone(profile);navigate('form')}
    const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Delete';remove.onclick=()=>{if(!confirm(`Delete profile “${profile.name}”?`))return;const previousProfiles=state.profiles.map(item=>structuredClone(item)),previousActive=state.activeId,next=deleteProfileFromState(state,profile.id);state.profiles=next.profiles;state.activeId=next.activeId;try{saveState(state);renderSettings(view)}catch{state.profiles=previousProfiles;state.activeId=previousActive;view.querySelector('#settingsError').textContent='Could not save this change. Browser storage may be unavailable.'}}
    buttons.append(use,edit,remove);row.append(label,buttons);listBox.append(row)
  }
  const add=view.querySelector('#addProfile'),limit=view.querySelector('#profileLimit')
  add.disabled=!canAddProfile(state.profiles)
  limit.textContent=add.disabled?`You already have ${MAX_PROFILES} profiles. Delete one before adding another.`:`${state.profiles.length} of ${MAX_PROFILES} profiles used.`
  add.onclick=()=>{if(!canAddProfile(state.profiles)){limit.textContent=`You can save up to ${MAX_PROFILES} profiles. Delete one before adding another.`;return}if(formDraft&&!confirm('Replace the saved draft with a new profile?'))return;editingId=null;formOrigin='settings';formDraft=createBlankProfile();navigate('form')}
  view.querySelector('#closeSettings').onclick=()=>navigate('dashboard')
  view.querySelector('#settingsLanguage').onchange=event=>{language=event.target.value;document.documentElement.lang=({English:'en',Telugu:'te',Hindi:'hi'})[language]||'en';try{localStorage.setItem('seva.language.v1',language);const active=state.profiles.find(item=>item.id===state.activeId);if(active){active.language=language;saveState(state)} }catch{view.querySelector('#settingsError').textContent='The language is selected for this session but could not be saved.'}renderSettings(view)}
}

function appendInsights(container, lines) {
  container.replaceChildren()
  const list=document.createElement('ul');list.className='insight-list'
  const leadPatterns=[
    /^(The model estimates apparent or daytime temperatures)/,
    /^(Some forecast daytime or apparent temperatures)/,
    /^(Your profile records about \d+ days of stored water)/,
    /^(During your .{1,40}? hours)/,
    /^(Rain is forecast during your .{1,40}? hours)/,
    /^(Because you recorded high dependence on rain for .{1,45})/,
    /^(The model estimates \d+(?:\.\d+)? mm of rain)/,
    /^(You recorded kutcha housing)/,
    /^(Storms are a concern)/,
    /^(Temperature estimates are unavailable)/,
    /^(Rainfall estimates are unavailable)/,
    /^(Water availability is a concern)/,
    /^(The forecast represents a grid near your location)/,
  ]
  for(const value of lines){
    const item=document.createElement('li'), paragraph=document.createElement('p')
    const matched=leadPatterns.map(pattern=>value.match(pattern)).find(Boolean)
    let lead=matched?.[0]||''
    if(!lead){const comma=value.indexOf(',');if(comma>12&&comma<=72)lead=value.slice(0,comma)}
    if(lead){const strong=document.createElement('strong');strong.className='insight-lead';strong.textContent=lead;paragraph.append(strong,document.createTextNode(value.slice(lead.length)))}
    else paragraph.textContent=value
    item.append(paragraph);list.append(item)
  }
  container.append(list)
}

function renderOutlook(container, timeline, heading, outlook, locale) {
  const symbols = { rain: '☂', temperature: '◷', wind: '↝', unknown: '—' }
  container.replaceChildren()
  for (const block of outlook.blocks) {
    const card=document.createElement('article');card.className=`outlook-card outlook-${block.kind}`
    const icon=document.createElement('span');icon.className='outlook-icon';icon.setAttribute('aria-hidden','true');icon.textContent=symbols[block.kind]||'•'
    const title=document.createElement('h3');title.textContent=block.label
    const body=document.createElement('p');body.textContent=block.text
    card.append(icon,title,body);container.append(card)
  }
  timeline.replaceChildren()
  heading.textContent=outlook.timelineLabel
  const maxRain=outlook.maxRain||0
  for (const day of outlook.timeline) {
    const card=document.createElement('article');card.className='forecast-day'
    const date=new Date(`${day.date}T12:00:00Z`)
    const time=document.createElement('time');time.dateTime=day.date;time.textContent=new Intl.DateTimeFormat(locale,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(date)
    const rain=document.createElement('span');rain.className='day-rain';rain.textContent=day.rain==null?'Rainfall unavailable':`Rain: ${day.rain>0&&day.rain<0.05?'<0.1':day.rain.toFixed(1)} mm`
    if(day.rain!=null){const track=document.createElement('div');track.className='rain-track';track.setAttribute('aria-hidden','true');const bar=document.createElement('span');bar.className='rain-column';bar.style.width=`${maxRain>0?Math.max(0,Math.min(100,day.rain/maxRain*100)):0}%`;track.append(bar);card.append(time,rain,track)}else card.append(time,rain)
    const temp=document.createElement('span');temp.className='day-temperature';temp.textContent=day.low!=null&&day.high!=null?`Low ${day.low.toFixed(0)}° · High ${day.high.toFixed(0)}°`:day.low!=null?`Low ${day.low.toFixed(0)}° · High unavailable`:day.high!=null?`Low unavailable · High ${day.high.toFixed(0)}°`:'Temperature unavailable'
    card.setAttribute('aria-label',`${time.textContent}. ${rain.textContent}. ${temp.textContent}.`)
    card.append(temp);timeline.append(card)
  }
}

function translate(id,p={}) {const m={impact_insufficient_local:'Insufficient local forecast information is available for a personalized finding.',limit_no_local_forecast:'No local forecast was available; no local impact is inferred.',limit_not_imd:'Model guidance is not an IMD official forecast or warning.',limit_enso_not_local:'ENSO is background climate context, not a local weather forecast.',limit_no_yield:'No crop yield or crop failure prediction is made; ET₀ is not crop water demand.',limit_weeks_uncertain:'Conditions farther out are uncertain; days beyond about one week should not be treated as reliable local forecasts.',farmer_headline:'Available model information for {cropText} over {n} days.',farmer_headline_no_local:'No local forecast is available for {cropText}.',farmer_precip_summary:'Forecast precipitation averages {meanPrecip} mm/day over the selected period. This is model output, not a field measurement.',farmer_et0_summary:'Reference ET₀ averages {meanEt0} mm/day. It is not crop-specific water demand.',farmer_water_gap:'Illustrative comparison: average daily precipitation {meanPrecip} mm and reference ET₀ {meanEt0} mm. This is not a crop water balance.',farmer_irrigated_et0:'Reference ET₀ averages {meanEt0} mm/day. It is atmospheric reference demand, not the water requirement of {cropText}.',farmer_action_water_plan:'Check field soil moisture and local water availability before deciding irrigation.',farmer_action_irrigation_timing:'Use local field conditions and crop guidance to plan irrigation; ET₀ alone is not a schedule.',farmer_sowing_wet:'Rain is shown on multiple forecast days during the sowing period; timing and field conditions may differ.',farmer_action_sowing_window:'Check field conditions and local agricultural advice before sowing.',farmer_sowing_dry:'Several forecast days have precipitation below 1 mm; missing values are excluded. This is not proof of drought.',farmer_action_soil_moisture:'Check soil moisture and water access before sowing.',farmer_flowering_heat:'Apparent or maximum temperature reaches the illustrative 32°C marker on {hotDays} days during flowering. This marker is not a crop stress threshold.',farmer_action_heat_sensitive:'Follow local agricultural advice for heat-sensitive crop stages and avoid relying on this illustrative marker alone.',farmer_harvest_rain:'Rain appears on multiple forecast days during harvesting; this is not a harvest-loss prediction.',farmer_action_harvest_protect:'Check near-term forecast updates and plan suitable harvested-crop protection.',farmer_moderate:'Available values do not meet the prototype’s illustrative rules for a specific finding.',farmer_weeks_enso:'ENSO index context ({enso}) is global background only; it does not establish local conditions.',farmer_area_context:'Profile context: {area} {unit} recorded for {cropText}.',farmer_action_storage:'Review water storage and access for the field.',farmer_action_labour_heat:'Plan shade, drinking water and breaks for outdoor work.',outdoor_headline:'Outdoor work conditions from available model data over {n} days.',outdoor_no_local:'No local forecast is available; work-specific weather analysis cannot be generated.',outdoor_heat:'Apparent temperature reaches the prototype’s illustrative 35°C marker during some working hours on {n} days; this is not a health threshold or official warning.',outdoor_action_water:'Keep drinking water accessible and take breaks in shade where possible.',outdoor_action_shade:'Plan shaded rest opportunities and check updated local conditions.',outdoor_rain:'Forecast precipitation overlaps some working hours on {n} days.',outdoor_action_rain:'Check forecast updates before travel or outdoor tasks and plan suitable rain protection.',outdoor_data_missing:'Hourly data for the selected working period is unavailable; no work-hour heat estimate is made.',household_headline:'Household-relevant information from available model data over {n} days.',household_no_local:'No local forecast is available; no household impact is inferred.',household_heat:'Apparent or maximum temperature reaches the prototype’s illustrative 35°C marker on {n} days; it is not a health warning.',household_water:'Profile notes water storage for {days} days and source “{source}”. This is personal context, not a supply forecast.',household_rain:'Precipitation appears in the local model data. It is not a house-level flood prediction.',household_action_water:'Review drinking-water availability and household storage needs.',household_action_heat:'Use available shade or ventilation and check on household members during hot periods.',household_action_rain:'Keep essential items protected from rain where practical; no flooding is inferred.'};m.limit_heuristics='Prototype thresholds are illustrative, not validated crop, heat, or safety thresholds.';m.household_housing_context='Housing type recorded as {housing}; no house-specific damage or flood prediction is made.';m.household_needs_context='Profile notes these essential needs: {needs}. This is personal context, not a forecast.';m.household_action_housing='Use practical protections suited to your home and local advice; this app does not predict home damage.';return (m[id]||id).replace(/\{(\w+)\}/g,(_,k)=>p[k]??'') }
function text(id,value){const e=document.getElementById(id);if(e)e.textContent=value}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// A returning user resumes the saved profile on this device.
if (state.profiles.length) {
  document.querySelector('#language').hidden = true
  screen = 'dashboard'
  render()
}
history.replaceState({ screen }, '', `${location.pathname}${location.search}#${screen}`)

