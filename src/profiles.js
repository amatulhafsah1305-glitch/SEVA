const STORAGE_KEY = 'seva.profiles.v1'
const MAX_PROFILES = 3

function randomId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function emptyProfessionFields(profession) {
  if (profession === 'farmer') {
    return {
      crops: [],
      otherCrop: '',
      growthStage: '',
      area: '',
      areaUnit: 'acres',
      irrigation: '',
      waterSource: '',
      rainfallDependence: '',
      concerns: [],
    }
  }
  if (profession === 'outdoor') {
    return {
      workType: '',
      hoursStart: '08:00',
      hoursEnd: '17:00',
      heatExposure: '',
      shade: '',
      drinkingWater: '',
      concerns: [],
    }
  }
  return {
    size: '',
    waterSource: '',
    storageDays: '',
    housingType: '',
    heatExposure: '',
    essentialNeeds: [],
    concerns: [],
  }
}

export function createBlankProfile() {
  return {
    id: randomId(),
    name: '',
    profession: '',
    location: {
      country: 'India',
      state: '',
      district: '',
      locality: '',
      latitude: null,
      longitude: null,
      geocodeLabel: '',
    },
    horizon: '',
    farmer: emptyProfessionFields('farmer'),
    outdoor: emptyProfessionFields('outdoor'),
    household: emptyProfessionFields('household'),
    updatedAt: new Date().toISOString(),
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { profiles: [], activeId: null }
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.profiles)) return { profiles: [], activeId: null }
    const profiles = parsed.profiles.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string' && ['farmer', 'outdoor', 'household'].includes(p.profession) && ['days', 'weeks'].includes(p.horizon))
      .slice(0, MAX_PROFILES).map((p) => {
        const blank = createBlankProfile()
        return {
          ...blank, ...p,
          name: typeof p.name === 'string' ? p.name : '',
          profession: ['farmer', 'outdoor', 'household'].includes(p.profession) ? p.profession : '',
          language: typeof p.language === 'string' ? p.language : '',
          horizon: ['days', 'weeks'].includes(p.horizon) ? p.horizon : '',
          location: (() => {
            const location = { ...blank.location, ...(p.location && typeof p.location === 'object' ? p.location : {}) }
            for (const key of ['country', 'state', 'district', 'locality', 'geocodeLabel']) if (typeof location[key] !== 'string') location[key] = ''
            for (const key of ['latitude', 'longitude']) location[key] = location[key] === null || location[key] === '' || !Number.isFinite(Number(location[key])) ? null : Number(location[key])
            return location
          })(),
          farmer: { ...blank.farmer, ...(p.farmer && typeof p.farmer === 'object' ? p.farmer : {}), crops: Array.isArray(p.farmer?.crops) ? p.farmer.crops.filter((x) => typeof x === 'string') : [], concerns: Array.isArray(p.farmer?.concerns) ? p.farmer.concerns.filter((x) => typeof x === 'string') : [] },
          outdoor: { ...blank.outdoor, ...(p.outdoor && typeof p.outdoor === 'object' ? p.outdoor : {}), concerns: Array.isArray(p.outdoor?.concerns) ? p.outdoor.concerns.filter((x) => typeof x === 'string') : [] },
          household: { ...blank.household, ...(p.household && typeof p.household === 'object' ? p.household : {}), essentialNeeds: Array.isArray(p.household?.essentialNeeds) ? p.household.essentialNeeds.filter((x) => typeof x === 'string') : [], concerns: Array.isArray(p.household?.concerns) ? p.household.concerns.filter((x) => typeof x === 'string') : [] },
        }
      })
    return {
      profiles,
      activeId: profiles.some((p) => p.id === parsed.activeId) ? parsed.activeId : profiles[0]?.id || null,
    }
  } catch {
    return { profiles: [], activeId: null }
  }
}

export function saveState(state) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      profiles: state.profiles.slice(0, MAX_PROFILES),
      activeId: state.activeId,
    }),
  )
}

export function canAddProfile(profiles) {
  return profiles.length < MAX_PROFILES
}

export function addProfileToState(state, profile) {
  if (!canAddProfile(state.profiles) || state.profiles.some((item) => item.id === profile.id)) return null
  return { profiles: [...state.profiles, profile], activeId: profile.id }
}

export function updateProfileInState(state, profile) {
  if (!state.profiles.some((item) => item.id === profile.id)) return null
  return { profiles: state.profiles.map((item) => item.id === profile.id ? profile : item), activeId: profile.id }
}

export function switchProfileInState(state, id) {
  return state.profiles.some((item) => item.id === id) ? { ...state, activeId: id } : null
}

export function deleteProfileFromState(state, id) {
  if (!state.profiles.some((item) => item.id === id)) return null
  const profiles = state.profiles.filter((item) => item.id !== id)
  return { profiles, activeId: state.activeId === id ? profiles[0]?.id || null : state.activeId }
}

export { MAX_PROFILES }
