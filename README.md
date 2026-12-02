# Ritu Sakhi

**Climate awareness. Preparedness for everyday life.**

Ritu Sakhi is a climate-awareness prototype developed for the Seva Innovation Challenge. Climate information can be difficult to connect with everyday decisions. This prototype explores how short-range model forecasts and a person's location, occupation and resources can be brought together to make that information more understandable and useful.

> This is an educational prototype. Its model guidance is not an official forecast or warning, and it does not replace local advisories.

## Live Demo

[Open the Ritu Sakhi prototype](https://ritu-sakhi.vercel.app/)

The supplied live deployment currently displays **Ruthu Sakhi** branding and opens at a language-selection screen. The source in this repository is branded **Ritu Sakhi** and does not include the Vercel API function/configuration used to serve API routes. The live deployment may therefore be a different build; this checkout is not, by itself, a reproducible source for that deployment.

## What the prototype does

- Creates up to three local profiles for a farmer, an outdoor worker or a household.
- Connects a selected place to Open-Meteo forecast data, then relates available values to the profile and selected forecast horizon.
- Presents daily rainfall and temperature estimates, a seven-day detail strip, profile-based interpretation and practical checks to consider.
- Offers place search and browser-requested device location, including a readable place name where reverse geocoding succeeds.
- Includes a locally stored, searchable FAQ about El Niño and the dashboard.
- Provides expandable forecast-source and reliability details.

Guidance is generated from explicit prototype rules. It is not a crop-yield prediction, household supply estimate, site-level safety assessment or official warning.

## How it works

1. Choose a language and create a profile.
2. Enter a town, village or locality and select a matching place result, or request the device's location. Coordinates are needed for a local forecast.
3. Choose a profile type and fill in the relevant circumstances. The forecast horizon can be **Within a few days** or **Within a few weeks**.
4. The app requests model guidance for the saved coordinates and displays the forecast alongside profile-specific context and suggestions.

The three profile types ask about different circumstances:

- **Farmer:** crops, growth stage, cultivated area, irrigation water source and method, dependence on rainfall, and concerns.
- **Outdoor worker:** work type and hours, heat exposure, shade, drinking-water availability, and concerns.
- **Household:** household size, drinking-water source, storage duration, housing type, heat exposure, essential needs, and concerns.

Profile answers are saved in the browser on the device. They are not sent to an account or stored in a profile database.

## Forecasts, climate context and reliability

The local forecast comes from the **Open-Meteo Forecast API**. The app requests daily temperature, apparent temperature, precipitation, precipitation hours, reference evapotranspiration (ET₀), weather code and wind, plus hourly temperature, apparent temperature, precipitation and relative humidity. The dashboard uses a subset of these fields for its outlook and profession-specific analysis. Values are model estimates for a nearby grid, not measurements at a particular farm, worksite or home.

The **Within a few days** option requests seven forecast days. **Within a few weeks** requests up to 16 model days. The dashboard shows a daily strip for the first seven days; later dates are more uncertain and should not be treated as a seasonal outlook.

The code also contains a backend `/api/enso` route for NOAA Climate Prediction Center RONI, ONI and discussion data. **The current frontend does not call this route.** The dashboard's El Niño explanations and FAQ are static educational content; they are not live NOAA conditions and do not infer local weather from an ENSO index.

Forecast guidance is not an India Meteorological Department (IMD) forecast or warning. Prototype temperature markers are illustrative, not validated crop or safety thresholds. ET₀ is reference evapotranspiration, not crop-specific water demand. Missing values remain unknown; they are not treated as zero rainfall.

## Languages

The selector offers English, Telugu, Hindi, Urdu and Tamil. English is the complete interface language. Some welcome-screen text is available in Telugu and Hindi, but other screens and dynamic guidance are not fully translated. The remaining languages are saved as preferences but mostly display English. Language selection should not be presented as complete multilingual support.

## Local setup

### Requirements

- Node.js 20.19+ or 22.12+
- npm

### Install and run

```sh
git clone <repository-url>
cd <repository-directory>
npm install
npm run dev:all
```

Open the Vite URL printed in the terminal (normally `http://127.0.0.1:5173`). The combined development command starts the Vite frontend and the local Node.js API server on `http://127.0.0.1:3001`.

To run them separately in two terminals:

```sh
npm run dev:api
npm run dev
```

Here, `npm run dev` starts Vite; the Vite development proxy forwards `/api` requests to the local API server. Running only Vite does not start the API.

### Build

```sh
npm run build
npm run preview
```

`npm run preview` serves the built frontend only. Start the API separately if you want to use API-backed features while previewing the build.

## API routes in the local backend

The Node.js server in `server/index.mjs` implements:

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Basic API health response |
| `GET /api/geocode?name=...` | Place-name suggestions from Open-Meteo Geocoding |
| `GET /api/reverse-geocode?lat=...&lon=...` | User-requested place-name lookup through OpenStreetMap Nominatim |
| `GET /api/forecast?lat=...&lon=...&horizon=days\|weeks` | Open-Meteo model forecast for the supplied coordinates |
| `GET /api/enso` | NOAA CPC index and discussion data; not called by the current frontend |

The local backend keeps short-lived in-memory caches for upstream data. These caches are not durable storage. This repository snapshot has a Vite development proxy, but it does **not** include a Vercel serverless API adapter or `vercel.json`; deploying the frontend alone will not make these backend routes available on Vercel.

## Profiles and privacy

- Up to three profiles are stored in browser `localStorage` on the current device/browser.
- There is no login, account, cloud profile store or backup. Clearing browser data can remove saved profiles.
- Device location is requested only after the user selects **Use my location**. Coordinates are used for reverse lookup and forecast requests.
- Place suggestions are geocoding results, not verified IMD district mappings.

## Known limitations

- This is a prototype and is not connected to IMD forecasts or official warnings.
- Forecasts are model output. Rainfall timing and amounts can be uncertain, especially farther into the 16-day model period.
- Profile-based recommendations use illustrative rules and cannot assess field, worksite, home or water-supply conditions directly.
- The NOAA ENSO API route is present in the local backend, but the frontend does not currently request it.
- The FAQ is local educational content, not an AI assistant or a live forecast service.
- Personalised alerts, push notifications and continuous background monitoring are not implemented.
- Language preferences are available, but most of the interface and generated text remain English.
- `npm test` is configured to use Node's built-in test runner, but this repository snapshot contains no test files.
- The provided live deployment has different branding and may not match this repository snapshot. This folder also lacks the serverless API configuration needed to reproduce the deployed API routes.

## Data sources and acknowledgements

- Weather forecasts and place search: [Open-Meteo](https://open-meteo.com/). Forecast data attribution is provided in the app. Review Open-Meteo's current terms and attribution requirements before public or commercial use.
- Reverse geocoding: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/), with [OpenStreetMap attribution](https://www.openstreetmap.org/copyright). Nominatim's [usage policy](https://operations.osmfoundation.org/policies/nominatim/) applies; a public deployment should confirm that its use complies with that policy.
- ENSO index and discussion endpoints in the local backend: [NOAA Climate Prediction Center](https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/).

This README describes the code present in this repository snapshot. The live demo and this source checkout should be verified against one another before representing them as the same release.
