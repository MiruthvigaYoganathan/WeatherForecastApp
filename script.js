/**
 * Atmosphere — Creative Real-Time Weather Forecast App
 * Trainlyze Web Development • Task 2 • Project 01
 *
 * Features:
 * - Dynamic living weather themes (day/night + condition particles)
 * - OpenWeatherMap API support + automatic zero-key live Open-Meteo fallback
 * - Interactive SVG hourly temperature curve with hover tooltip
 * - Sunrise-to-Sunset daylight progress arc
 * - Rotating wind compass dial & smart contextual weather tips
 * - Geolocation lookup, Recent searches, °C/°F toggle, Hourly / 5-Day outlook
 */

const DEFAULT_OWM_API_KEY = ""; // Optional: paste your OpenWeatherMap API key here
const STORAGE = {
  apiKey: "atmosphere_owm_key",
  city: "atmosphere_last_city",
  unit: "atmosphere_unit",
  recents: "atmosphere_recent_cities",
};

const CONDITION_ICONS = {
  Clear: "assets/icons/clear.png",
  Clouds: "assets/icons/clouds.png",
  Drizzle: "assets/icons/drizzle.png",
  Rain: "assets/icons/rain.png",
  Mist: "assets/icons/mist.png",
  Snow: "assets/icons/snow.png",
};

const SUN_ARC_LENGTH = 314.16; // π * 100

const urlParams = new URLSearchParams(window.location.search);
const initialCityParam = urlParams.get("city")?.trim();

const state = {
  unit: localStorage.getItem(STORAGE.unit) || "metric",
  city: initialCityParam || localStorage.getItem(STORAGE.city) || "London",
  apiKey: localStorage.getItem(STORAGE.apiKey) || DEFAULT_OWM_API_KEY,
  recents: safeParse(localStorage.getItem(STORAGE.recents), []),
  forecastMode: "hourly",
  payload: null,
  curvePoints: [],
  lastTarget: null,
};

const el = {
  fxLayer: document.getElementById("fxLayer"),
  sourceLabel: document.getElementById("sourceLabel"),
  locateBtn: document.getElementById("locateBtn"),
  unitBtns: document.querySelectorAll(".unit-btn"),
  apiKeyBtn: document.getElementById("apiKeyBtn"),

  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  cityChips: document.querySelectorAll(".city-chip"),
  recentWrap: document.getElementById("recentWrap"),
  recentChips: document.getElementById("recentChips"),

  errorBanner: document.getElementById("errorBanner"),
  errorMessage: document.getElementById("errorMessage"),
  dismissErrorBtn: document.getElementById("dismissErrorBtn"),
  loadingState: document.getElementById("loadingState"),
  weatherContent: document.getElementById("weatherContent"),

  cityName: document.getElementById("cityName"),
  countryBadge: document.getElementById("countryBadge"),
  localTime: document.getElementById("localTime"),
  conditionPill: document.getElementById("conditionPill"),
  weatherIcon: document.getElementById("weatherIcon"),
  temperature: document.getElementById("temperature"),
  tempUnit: document.getElementById("tempUnit"),
  weatherDesc: document.getElementById("weatherDesc"),
  feelsLike: document.getElementById("feelsLike"),
  tempMax: document.getElementById("tempMax"),
  tempMin: document.getElementById("tempMin"),
  tipBadge: document.getElementById("tipBadge"),
  smartTipText: document.getElementById("smartTipText"),

  updatedAt: document.getElementById("updatedAt"),
  curveStage: document.getElementById("curveStage"),
  tempCurveSvg: document.getElementById("tempCurveSvg"),
  curveTooltip: document.getElementById("curveTooltip"),
  tipIcon: document.getElementById("tipIcon"),
  tipTemp: document.getElementById("tipTemp"),
  tipTime: document.getElementById("tipTime"),
  curvePeak: document.getElementById("curvePeak"),
  curveLow: document.getElementById("curveLow"),
  curveAvg: document.getElementById("curveAvg"),

  humidityStatus: document.getElementById("humidityStatus"),
  humidityValue: document.getElementById("humidityValue"),
  humidityBar: document.getElementById("humidityBar"),
  humidityHint: document.getElementById("humidityHint"),

  compassNeedle: document.getElementById("compassNeedle"),
  windValue: document.getElementById("windValue"),
  windDirection: document.getElementById("windDirection"),

  dayPhaseBadge: document.getElementById("dayPhaseBadge"),
  sunArcProgress: document.getElementById("sunArcProgress"),
  sunDot: document.getElementById("sunDot"),
  sunriseTime: document.getElementById("sunriseTime"),
  sunsetTime: document.getElementById("sunsetTime"),

  pressureValue: document.getElementById("pressureValue"),
  visibilityValue: document.getElementById("visibilityValue"),
  cloudsValue: document.getElementById("cloudsValue"),
  uvValue: document.getElementById("uvValue"),
  coordsLine: document.getElementById("coordsLine"),

  ftBtns: document.querySelectorAll(".ft-btn"),
  hourlyStrip: document.getElementById("hourlyStrip"),
  dailyList: document.getElementById("dailyList"),
  galleryItems: document.querySelectorAll(".gallery-item"),

  apiKeyModal: document.getElementById("apiKeyModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  apiKeyForm: document.getElementById("apiKeyForm"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  clearKeyBtn: document.getElementById("clearKeyBtn"),
};

// Utilities
function safeParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setLoading(flag) {
  el.loadingState.classList.toggle("hidden", !flag);
  el.weatherContent.classList.toggle("hidden", flag);
}

function showError(msg) {
  el.errorMessage.textContent = msg;
  el.errorBanner.classList.remove("hidden");
}

function hideError() {
  el.errorBanner.classList.add("hidden");
}

function normalizeCondition(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.includes("clear") || s.includes("sun")) return "Clear";
  if (s.includes("snow") || s.includes("sleet") || s.includes("ice")) return "Snow";
  if (s.includes("drizzle")) return "Drizzle";
  if (s.includes("rain") || s.includes("thunder") || s.includes("shower")) return "Rain";
  if (s.includes("mist") || s.includes("fog") || s.includes("haze") || s.includes("smoke") || s.includes("dust")) return "Mist";
  return "Clouds";
}

function mapWmoCode(code) {
  if (code === 0) return { group: "Clear", desc: "Clear sky" };
  if (code === 1) return { group: "Clear", desc: "Mainly clear" };
  if (code === 2) return { group: "Clouds", desc: "Partly cloudy" };
  if (code === 3) return { group: "Clouds", desc: "Overcast clouds" };
  if (code === 45 || code === 48) return { group: "Mist", desc: "Mist & fog" };
  if ([51, 53, 55, 56, 57].includes(code)) return { group: "Drizzle", desc: "Light drizzle" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { group: "Rain", desc: "Rain showers" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { group: "Snow", desc: "Snowfall" };
  if ([95, 96, 99].includes(code)) return { group: "Rain", desc: "Thunderstorm" };
  return { group: "Clouds", desc: "Cloudy" };
}

function convertTemp(tempC) {
  if (typeof tempC !== "number" || Number.isNaN(tempC)) return null;
  return state.unit === "imperial" ? tempC * 1.8 + 32 : tempC;
}

function fmtTemp(tempC) {
  const v = convertTemp(tempC);
  return v == null ? "--" : `${Math.round(v)}`;
}

function fmtWind(speedKmh) {
  if (typeof speedKmh !== "number" || Number.isNaN(speedKmh)) return "--";
  return state.unit === "imperial"
    ? `${(speedKmh * 0.621371).toFixed(1)} mph`
    : `${speedKmh.toFixed(1)} km/h`;
}

function degToCompass(deg) {
  if (typeof deg !== "number" || Number.isNaN(deg)) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

function humidityMeta(h) {
  if (h < 30) return { label: "Dry", hint: "Consider hydrating and lip balm" };
  if (h <= 60) return { label: "Comfortable", hint: "Ideal indoor & outdoor air balance" };
  if (h <= 75) return { label: "Humid", hint: "Slightly muggy in direct sunlight" };
  return { label: "Very Humid", hint: "High moisture — feels warmer outside" };
}

function smartWeatherTip(p) {
  const t = p.tempC ?? 20;
  const cond = p.condition;
  const wind = p.windKmh ?? 0;
  const uv = p.uvMax ?? 0;

  if (cond === "Rain" || cond === "Drizzle") {
    return { badge: "RAIN", text: "Carry a compact umbrella or waterproof jacket—wet roads expected." };
  }
  if (cond === "Snow") {
    return { badge: "SNOW", text: "Bundle up in warm layers and watch for slippery walkways." };
  }
  if (cond === "Mist") {
    return { badge: "FOG", text: "Reduced visibility outdoors—take extra care if driving or cycling." };
  }
  if (t >= 32) {
    return { badge: "HEAT", text: "High heat outside—stay hydrated and avoid peak afternoon sun." };
  }
  if (t <= 4) {
    return { badge: "COLD", text: "Chilly air today—wear a heavy coat, gloves, and warm layers." };
  }
  if (wind >= 32) {
    return { badge: "WIND", text: "Gusty conditions expected—secure loose outdoor items." };
  }
  if (uv >= 7) {
    return { badge: "UV", text: "Strong UV exposure—sunglasses and SPF sunscreen recommended." };
  }
  if (cond === "Clear" && p.isDay) {
    return { badge: "NICE", text: "Bright, clear skies—great weather for a walk or outdoor break." };
  }
  return { badge: "TIP", text: "Pleasant, balanced conditions—light comfortable clothing works well." };
}

function saveRecentCity(name) {
  const clean = String(name || "").trim();
  if (!clean) return;
  state.recents = [clean, ...state.recents.filter((c) => c.toLowerCase() !== clean.toLowerCase())].slice(0, 4);
  localStorage.setItem(STORAGE.recents, JSON.stringify(state.recents));
  renderRecents();
}

function renderRecents() {
  if (!state.recents.length) {
    el.recentWrap.classList.add("hidden");
    return;
  }
  el.recentWrap.classList.remove("hidden");
  el.recentChips.innerHTML = state.recents
    .map((c) => `<button type="button" class="city-chip" data-city="${c.replaceAll('"', "&quot;")}">${c}</button>`)
    .join("");
  el.recentChips.querySelectorAll(".city-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      el.cityInput.value = btn.dataset.city;
      loadByCity(btn.dataset.city);
    });
  });
}

// Living Atmospheric Particles
function updateAtmosphere(condition, isDay) {
  document.body.className = `weather-${condition.toLowerCase()} ${isDay ? "is-day" : "is-night"}`;
  el.fxLayer.innerHTML = "";

  if (condition === "Rain" || condition === "Drizzle") {
    const count = condition === "Rain" ? 42 : 20;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const drop = document.createElement("span");
      drop.className = "fx-raindrop";
      drop.style.left = `${Math.random() * 110}%`;
      drop.style.animationDuration = `${(condition === "Rain" ? 0.65 : 1.1) + Math.random() * 0.45}s`;
      drop.style.animationDelay = `${Math.random() * 2}s`;
      drop.style.opacity = `${0.25 + Math.random() * 0.45}`;
      frag.appendChild(drop);
    }
    el.fxLayer.appendChild(frag);
  } else if (condition === "Snow") {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 34; i++) {
      const flake = document.createElement("span");
      flake.className = "fx-snowflake";
      const size = 3 + Math.random() * 5;
      flake.style.width = `${size}px`;
      flake.style.height = `${size}px`;
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.animationDuration = `${6 + Math.random() * 7}s`;
      flake.style.animationDelay = `${Math.random() * 5}s`;
      flake.style.opacity = `${0.35 + Math.random() * 0.55}`;
      frag.appendChild(flake);
    }
    el.fxLayer.appendChild(frag);
  } else if (condition === "Clouds" || condition === "Mist") {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 5; i++) {
      const puff = document.createElement("span");
      puff.className = "fx-cloud-puff";
      const w = 220 + Math.random() * 240;
      puff.style.width = `${w}px`;
      puff.style.height = `${70 + Math.random() * 60}px`;
      puff.style.top = `${8 + i * 16}%`;
      puff.style.animationDuration = `${38 + Math.random() * 26}s`;
      puff.style.animationDelay = `${-Math.random() * 30}s`;
      frag.appendChild(puff);
    }
    el.fxLayer.appendChild(frag);
  } else if (condition === "Clear" && !isDay) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 38; i++) {
      const star = document.createElement("span");
      star.className = "fx-star";
      const s = 1.5 + Math.random() * 2.2;
      star.style.width = `${s}px`;
      star.style.height = `${s}px`;
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 65}%`;
      star.style.animationDuration = `${2.2 + Math.random() * 3.5}s`;
      star.style.animationDelay = `${Math.random() * 3}s`;
      frag.appendChild(star);
    }
    el.fxLayer.appendChild(frag);
  }
}

async function fetchTimeout(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const sep = url.includes("?") ? "&" : "?";
  const freshUrl = `${url}${sep}_ts=${Date.now()}`;
  try {
    return await fetch(freshUrl, { signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

function pickBestGeoResult(results, query) {
  if (!Array.isArray(results) || !results.length) return null;
  const q = String(query || "").trim().toLowerCase();
  const exact = results.filter((r) => String(r.name || "").trim().toLowerCase() === q);
  const pool = exact.length ? exact : results;
  return [...pool].sort((a, b) => (b.population || 0) - (a.population || 0))[0];
}

async function reverseGeocode(lat, lon) {
  try {
    const res = await fetchTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
      6000
    );
    if (!res.ok) return null;
    const data = await res.json();
    const name = data.city || data.locality || data.principalSubdivision;
    if (!name) return null;
    return { name, country: data.countryCode || "—" };
  } catch {
    return null;
  }
}

// Primary Provider: OpenWeatherMap
async function fetchOWM({ city, lat, lon }, apiKey) {
  const query = city
    ? `q=${encodeURIComponent(city)}`
    : `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;

  const curRes = await fetchTimeout(
    `https://api.openweathermap.org/data/2.5/weather?${query}&units=metric&appid=${encodeURIComponent(apiKey)}`
  );
  if (curRes.status === 401) throw new Error("Invalid OpenWeatherMap API key. Please check it or use the free live fallback.");
  if (curRes.status === 404) throw new Error(`City "${city}" not found. Please check the spelling.`);
  if (!curRes.ok) throw new Error(`Weather API error (HTTP ${curRes.status}).`);

  const cur = await curRes.json();

  let hourly = [];
  let daily = [];
  try {
    const fcRes = await fetchTimeout(
      `https://api.openweathermap.org/data/2.5/forecast?${query}&units=metric&appid=${encodeURIComponent(apiKey)}`
    );
    if (fcRes.ok) {
      const fc = await fcRes.json();
      const list = fc.list || [];
      hourly = list.slice(0, 8).map((item) => {
        const dt = new Date((item.dt + (cur.timezone || 0)) * 1000);
        const label = `${String(dt.getUTCHours()).padStart(2, "0")}:00`;
        const cond = normalizeCondition(item.weather?.[0]?.main);
        return { time: label, tempC: item.main?.temp, condition: cond, desc: item.weather?.[0]?.description || cond };
      });

      const byDay = new Map();
      list.forEach((item) => {
        const dt = new Date((item.dt + (cur.timezone || 0)) * 1000);
        const dayKey = dt.toISOString().slice(0, 10);
        const existing = byDay.get(dayKey) || {
          dt,
          min: Infinity,
          max: -Infinity,
          condition: normalizeCondition(item.weather?.[0]?.main),
          desc: item.weather?.[0]?.description || "",
        };
        existing.min = Math.min(existing.min, item.main?.temp_min ?? item.main?.temp);
        existing.max = Math.max(existing.max, item.main?.temp_max ?? item.main?.temp);
        byDay.set(dayKey, existing);
      });
      daily = [...byDay.values()].slice(0, 5).map((d, idx) => ({
        day: idx === 0 ? "Today" : d.dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
        minC: d.min,
        maxC: d.max,
        condition: d.condition,
        desc: d.desc,
      }));
    }
  } catch {
    // Graceful partial data
  }

  const sunriseMs = (cur.sys?.sunrise || 0) * 1000;
  const sunsetMs = (cur.sys?.sunset || 0) * 1000;
  const nowMs = Date.now();
  const isDay = sunriseMs && sunsetMs ? nowMs >= sunriseMs && nowMs <= sunsetMs : true;

  const formatOffsetTime = (ms) => {
    const dt = new Date(ms + (cur.timezone || 0) * 1000);
    return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  };

  return {
    source: "OpenWeatherMap Live",
    city: cur.name,
    country: cur.sys?.country || "—",
    lat: cur.coord?.lat,
    lon: cur.coord?.lon,
    tempC: cur.main?.temp,
    feelsLikeC: cur.main?.feels_like,
    tempMinC: cur.main?.temp_min,
    tempMaxC: cur.main?.temp_max,
    humidity: cur.main?.humidity,
    pressure: cur.main?.pressure,
    visibilityKm: typeof cur.visibility === "number" ? cur.visibility / 1000 : null,
    clouds: cur.clouds?.all ?? null,
    uvMax: null,
    windKmh: typeof cur.wind?.speed === "number" ? cur.wind.speed * 3.6 : null,
    windDeg: cur.wind?.deg ?? 0,
    condition: normalizeCondition(cur.weather?.[0]?.main),
    description: cur.weather?.[0]?.description || "",
    isDay,
    sunriseLabel: sunriseMs ? formatOffsetTime(sunriseMs) : "—",
    sunsetLabel: sunsetMs ? formatOffsetTime(sunsetMs) : "—",
    sunProgress: sunriseMs && sunsetMs ? Math.max(0, Math.min(1, (nowMs - sunriseMs) / (sunsetMs - sunriseMs))) : 0.5,
    timezoneOffsetSec: cur.timezone || 0,
    hourly,
    daily,
    fetchedAt: new Date(),
  };
}

// Live Zero-Key Fallback: Open-Meteo API
async function fetchOpenMeteo({ city, lat, lon }) {
  let placeName = city || "Your Location";
  let countryCode = "—";
  let latitude = typeof lat === "number" ? Number(lat.toFixed(2)) : lat;
  let longitude = typeof lon === "number" ? Number(lon.toFixed(2)) : lon;

  if (city) {
    const geoRes = await fetchTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=en&format=json`
    );
    if (!geoRes.ok) throw new Error("Geocoding service unreachable. Check your internet connection.");
    const geo = await geoRes.json();
    const best = pickBestGeoResult(geo.results, city);
    if (!best) throw new Error(`City "${city}" was not found. Please check the spelling.`);
    placeName = best.name;
    countryCode = best.country_code || best.country || "—";
    latitude = Number(best.latitude.toFixed(2));
    longitude = Number(best.longitude.toFixed(2));
  } else if (typeof latitude === "number" && typeof longitude === "number") {
    const rev = await reverseGeocode(latitude, longitude);
    if (rev) {
      placeName = rev.name;
      countryCode = rev.country;
    }
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,weather_code,visibility` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max` +
    `&wind_speed_unit=kmh&timezone=auto&forecast_days=5`;

  const res = await fetchTimeout(url);
  if (!res.ok) throw new Error("Live forecast service is temporarily unavailable.");
  const data = await res.json();
  const cur = data.current || {};
  const mapped = mapWmoCode(cur.weather_code);

  // Hourly next 8 slots (every 3 hours = 24h curve)
  const hTimes = data.hourly?.time || [];
  const hTemps = data.hourly?.temperature_2m || [];
  const hCodes = data.hourly?.weather_code || [];
  const hVis = data.hourly?.visibility || [];

  const curHourKey = (cur.time || "").slice(0, 13);
  let idx = hTimes.findIndex((t) => t.startsWith(curHourKey));
  if (idx < 0) idx = 0;

  const hourly = [];
  for (let i = 0; i < 8; i++) {
    const pos = idx + i * 3;
    if (pos >= hTimes.length) break;
    const raw = hTimes[pos];
    const timeLabel = raw.split("T")[1]?.slice(0, 5) || raw;
    const fm = mapWmoCode(hCodes[pos]);
    hourly.push({
      time: i === 0 ? "Now" : timeLabel,
      tempC: hTemps[pos],
      condition: fm.group,
      desc: fm.desc,
    });
  }

  // 5-Day outlook
  const dTimes = data.daily?.time || [];
  const dCodes = data.daily?.weather_code || [];
  const dMax = data.daily?.temperature_2m_max || [];
  const dMin = data.daily?.temperature_2m_min || [];

  const daily = dTimes.slice(0, 5).map((dateStr, i) => {
    const dt = new Date(`${dateStr}T12:00:00`);
    const dm = mapWmoCode(dCodes[i]);
    return {
      day: i === 0 ? "Today" : dt.toLocaleDateString("en-US", { weekday: "short" }),
      minC: dMin[i],
      maxC: dMax[i],
      condition: dm.group,
      desc: dm.desc,
    };
  });

  // Sunrise & sunset progress using city's local ISO timestamps
  const sunriseRaw = data.daily?.sunrise?.[0] || "";
  const sunsetRaw = data.daily?.sunset?.[0] || "";
  const sunriseLabel = sunriseRaw.split("T")[1]?.slice(0, 5) || "—";
  const sunsetLabel = sunsetRaw.split("T")[1]?.slice(0, 5) || "—";

  let sunProgress = 0.5;
  if (sunriseRaw && sunsetRaw && cur.time) {
    const toMin = (iso) => {
      const hm = (iso.split("T")[1] || "00:00").split(":");
      return Number(hm[0]) * 60 + Number(hm[1]);
    };
    const nowM = toMin(cur.time);
    const riseM = toMin(sunriseRaw);
    const setM = toMin(sunsetRaw);
    if (setM > riseM) {
      sunProgress = Math.max(0, Math.min(1, (nowM - riseM) / (setM - riseM)));
    }
  }

  return {
    source: "Open-Meteo Live",
    city: placeName,
    country: countryCode,
    lat: latitude,
    lon: longitude,
    tempC: cur.temperature_2m,
    feelsLikeC: cur.apparent_temperature,
    tempMinC: dMin[0],
    tempMaxC: dMax[0],
    humidity: cur.relative_humidity_2m,
    pressure: typeof cur.pressure_msl === "number" ? Math.round(cur.pressure_msl) : null,
    visibilityKm: typeof hVis[idx] === "number" ? hVis[idx] / 1000 : null,
    clouds: cur.cloud_cover ?? null,
    uvMax: typeof data.daily?.uv_index_max?.[0] === "number" ? data.daily.uv_index_max[0] : null,
    windKmh: cur.wind_speed_10m,
    windDeg: cur.wind_direction_10m ?? 0,
    condition: mapped.group,
    description: mapped.desc,
    isDay: cur.is_day !== 0,
    sunriseLabel,
    sunsetLabel,
    sunProgress,
    timezoneName: data.timezone || "UTC",
    hourly,
    daily,
    fetchedAt: new Date(),
  };
}

// Render interactive smooth SVG Temperature Curve
function renderTempCurve(hourly) {
  if (!Array.isArray(hourly) || hourly.length < 2) {
    state.curvePoints = [];
    el.tempCurveSvg.innerHTML = `<text x="320" y="96" text-anchor="middle" fill="#64748b" font-size="13">Hourly trend unavailable</text>`;
    el.curvePeak.textContent = "--";
    el.curveLow.textContent = "--";
    el.curveAvg.textContent = "--";
    return;
  }

  const tempsC = hourly.map((h) => h.tempC);
  const peakC = Math.max(...tempsC);
  const lowC = Math.min(...tempsC);
  const avgC = tempsC.reduce((a, b) => a + b, 0) / tempsC.length;

  el.curvePeak.textContent = `${fmtTemp(peakC)}°`;
  el.curveLow.textContent = `${fmtTemp(lowC)}°`;
  el.curveAvg.textContent = `${fmtTemp(avgC)}°`;

  const W = 640;
  const H = 190;
  const padL = 28;
  const padR = 28;
  const padT = 34;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const span = peakC - lowC || 2;

  const pts = hourly.map((h, i) => {
    const x = padL + (i / (hourly.length - 1)) * plotW;
    const y = padT + (1 - (h.tempC - lowC) / span) * plotH;
    return { x, y, ...h };
  });
  state.curvePoints = pts;

  // Smooth cubic bezier curve path
  let lineD = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    lineD += ` C${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }

  const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${H - padB + 8} L${pts[0].x.toFixed(1)},${H - padB + 8} Z`;

  const dotsAndLabels = pts
    .map(
      (p) => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#ffffff" stroke="#0284c7" stroke-width="2.5" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 12).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="700" font-family="Inter, sans-serif">${fmtTemp(p.tempC)}°</text>
        <text x="${p.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#64748b" font-size="10.5" font-weight="500" font-family="Inter, sans-serif">${p.time}</text>
      `
    )
    .join("");

  el.tempCurveSvg.innerHTML = `
    <defs>
      <linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    <path d="${areaD}" fill="url(#tempArea)" />
    <path d="${lineD}" fill="none" stroke="#0284c7" stroke-width="3" stroke-linecap="round" />
    ${dotsAndLabels}
    <line id="curveCross" x1="0" y1="${padT - 8}" x2="0" y2="${H - padB + 6}" stroke="rgba(2,132,199,0.45)" stroke-dasharray="4 4" visibility="hidden" />
  `;
}

// Curve Hover Tooltip
el.curveStage.addEventListener("pointermove", (e) => {
  if (!state.curvePoints.length) return;
  const rect = el.curveStage.getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * 640;

  let best = state.curvePoints[0];
  let bestD = Math.abs(best.x - relX);
  for (let i = 1; i < state.curvePoints.length; i++) {
    const d = Math.abs(state.curvePoints[i].x - relX);
    if (d < bestD) {
      bestD = d;
      best = state.curvePoints[i];
    }
  }

  const cross = document.getElementById("curveCross");
  if (cross) {
    cross.setAttribute("x1", best.x.toFixed(1));
    cross.setAttribute("x2", best.x.toFixed(1));
    cross.setAttribute("visibility", "visible");
  }

  el.tipIcon.src = CONDITION_ICONS[best.condition] || CONDITION_ICONS.Clouds;
  el.tipTemp.textContent = `${fmtTemp(best.tempC)}°${state.unit === "imperial" ? "F" : "C"}`;
  el.tipTime.textContent = `${best.time} · ${best.condition}`;

  const leftPx = Math.min(rect.width - 145, Math.max(8, (best.x / 640) * rect.width + 10));
  el.curveTooltip.style.left = `${leftPx}px`;
  el.curveTooltip.classList.remove("hidden");
});

el.curveStage.addEventListener("pointerleave", () => {
  document.getElementById("curveCross")?.setAttribute("visibility", "hidden");
  el.curveTooltip.classList.add("hidden");
});

// Main Render
function render(p) {
  state.payload = p;
  updateAtmosphere(p.condition, p.isDay);

  el.sourceLabel.textContent = p.source;
  el.cityName.textContent = p.city;
  el.countryBadge.textContent = p.country;

  try {
    const opts = { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };
    if (p.timezoneName) {
      opts.timeZone = p.timezoneName;
      el.localTime.textContent = new Intl.DateTimeFormat("en-US", opts).format(p.fetchedAt);
    } else if (typeof p.timezoneOffsetSec === "number") {
      opts.timeZone = "UTC";
      const shifted = new Date(p.fetchedAt.getTime() + p.timezoneOffsetSec * 1000);
      el.localTime.textContent = new Intl.DateTimeFormat("en-US", opts).format(shifted);
    } else {
      el.localTime.textContent = new Intl.DateTimeFormat("en-US", opts).format(p.fetchedAt);
    }
  } catch {
    el.localTime.textContent = p.fetchedAt.toLocaleString();
  }

  el.conditionPill.textContent = p.isDay ? `${p.condition} · Day` : `${p.condition} · Night`;
  el.weatherIcon.src = CONDITION_ICONS[p.condition] || CONDITION_ICONS.Clouds;
  el.weatherIcon.alt = `${p.description} weather icon`;

  el.temperature.textContent = fmtTemp(p.tempC);
  el.tempUnit.textContent = state.unit === "imperial" ? "°F" : "°C";
  el.weatherDesc.textContent = p.description;
  el.feelsLike.textContent = `${fmtTemp(p.feelsLikeC)}°`;
  el.tempMax.textContent = `${fmtTemp(p.tempMaxC)}°`;
  el.tempMin.textContent = `${fmtTemp(p.tempMinC)}°`;

  const tip = smartWeatherTip(p);
  el.tipBadge.textContent = tip.badge;
  el.smartTipText.textContent = tip.text;

  // Curve
  renderTempCurve(p.hourly);
  el.updatedAt.textContent = `Synced ${p.fetchedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

  // Humidity
  const hum = typeof p.humidity === "number" ? Math.round(p.humidity) : 0;
  const hMeta = humidityMeta(hum);
  el.humidityValue.textContent = `${hum}%`;
  el.humidityBar.style.width = `${Math.min(100, Math.max(0, hum))}%`;
  el.humidityStatus.textContent = hMeta.label;
  el.humidityHint.textContent = hMeta.hint;

  // Wind & Compass
  el.windValue.textContent = fmtWind(p.windKmh);
  el.windDirection.textContent = `Direction: ${degToCompass(p.windDeg)} (${Math.round(p.windDeg || 0)}°)`;
  el.compassNeedle.style.transform = `rotate(${Math.round(p.windDeg || 0)}deg)`;

  // Daylight Arc
  const prog = Math.max(0, Math.min(1, p.sunProgress ?? 0.5));
  el.sunArcProgress.style.strokeDashoffset = String(SUN_ARC_LENGTH * (1 - prog));
  const angle = Math.PI * (1 - prog);
  el.sunDot.setAttribute("cx", (120 + 100 * Math.cos(angle)).toFixed(1));
  el.sunDot.setAttribute("cy", (104 - 100 * Math.sin(angle)).toFixed(1));
  el.sunriseTime.textContent = p.sunriseLabel;
  el.sunsetTime.textContent = p.sunsetLabel;
  el.dayPhaseBadge.textContent = p.isDay ? "Daylight" : "Nighttime";

  // Atmospheric mini tiles
  el.pressureValue.textContent = p.pressure != null ? `${p.pressure} hPa` : "—";
  el.visibilityValue.textContent = p.visibilityKm != null ? `${p.visibilityKm.toFixed(1)} km` : "—";
  el.cloudsValue.textContent = p.clouds != null ? `${Math.round(p.clouds)}%` : "—";
  el.uvValue.textContent = p.uvMax != null ? `${p.uvMax.toFixed(1)}` : "N/A";
  el.coordsLine.textContent =
    typeof p.lat === "number" && typeof p.lon === "number"
      ? `Lat ${p.lat.toFixed(2)} · Lon ${p.lon.toFixed(2)}`
      : "Coordinates: —";

  // Forecast strips
  el.hourlyStrip.innerHTML = (p.hourly || [])
    .slice(0, 6)
    .map(
      (h) => `
        <div class="hour-tile">
          <span class="hour-time">${h.time}</span>
          <img src="${CONDITION_ICONS[h.condition] || CONDITION_ICONS.Clouds}" alt="${h.desc}" class="hour-icon" />
          <span class="hour-temp">${fmtTemp(h.tempC)}°</span>
          <span class="hour-cond">${h.condition}</span>
        </div>
      `
    )
    .join("");

  const daily = p.daily || [];
  if (daily.length) {
    const gMin = Math.min(...daily.map((d) => d.minC));
    const gMax = Math.max(...daily.map((d) => d.maxC));
    const gSpan = gMax - gMin || 1;
    el.dailyList.innerHTML = daily
      .map((d) => {
        const left = ((d.minC - gMin) / gSpan) * 100;
        const width = Math.max(8, ((d.maxC - d.minC) / gSpan) * 100);
        return `
          <div class="day-row">
            <span class="day-name">${d.day}</span>
            <img src="${CONDITION_ICONS[d.condition] || CONDITION_ICONS.Clouds}" alt="${d.desc}" class="day-icon" />
            <span class="day-cond">${d.desc || d.condition}</span>
            <span class="day-low mono">${fmtTemp(d.minC)}°</span>
            <div class="temp-bar-track">
              <div class="temp-bar-range" style="left:${left.toFixed(1)}%; width:${width.toFixed(1)}%"></div>
            </div>
            <span class="day-high mono">${fmtTemp(d.maxC)}°</span>
          </div>
        `;
      })
      .join("");
  } else {
    el.dailyList.innerHTML = `<p class="card-sub">Daily outlook unavailable for this location.</p>`;
  }

  // Highlight active icon in gallery & quick chips
  el.galleryItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.cond === p.condition);
  });
  document.querySelectorAll(".city-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.city.toLowerCase() === p.city.toLowerCase());
  });
}

// Fetchers
async function loadWeather(target) {
  hideError();
  setLoading(true);
  state.lastTarget = target;

  try {
    const data = state.apiKey
      ? await fetchOWM(target, state.apiKey)
      : await fetchOpenMeteo(target);

    state.city = data.city;
    localStorage.setItem(STORAGE.city, data.city);
    saveRecentCity(data.city);

    // Keep URL shareable so opening the same link on mobile & laptop shows the same city
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("city", data.city);
      window.history.replaceState({}, "", nextUrl.toString());
    } catch {
      // Ignore if running from file://
    }

    render(data);
    setLoading(false);
  } catch (err) {
    setLoading(false);
    const msg =
      err.name === "AbortError"
        ? "Request timed out. Please check your connection and try again."
        : err.message || "Unable to fetch weather data.";
    showError(msg);
    if (state.payload) el.weatherContent.classList.remove("hidden");
  }
}

function loadByCity(rawCity) {
  const clean = String(rawCity || "").trim();
  if (!clean) {
    showError("Please type a city name before searching.");
    el.cityInput.focus();
    return;
  }
  loadWeather({ city: clean });
}

// Event Listeners
el.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  loadByCity(el.cityInput.value);
});

el.cityChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    el.cityInput.value = chip.dataset.city;
    loadByCity(chip.dataset.city);
  });
});

el.unitBtns.forEach((btn) => {
  const isAct = btn.dataset.unit === state.unit;
  btn.classList.toggle("active", isAct);
  btn.setAttribute("aria-pressed", String(isAct));

  btn.addEventListener("click", () => {
    if (btn.dataset.unit === state.unit) return;
    state.unit = btn.dataset.unit;
    localStorage.setItem(STORAGE.unit, state.unit);
    el.unitBtns.forEach((b) => {
      const active = b.dataset.unit === state.unit;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (state.payload) render(state.payload);
  });
});

el.ftBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.forecastMode = btn.dataset.mode;
    el.ftBtns.forEach((b) => b.classList.toggle("active", b === btn));
    el.hourlyStrip.classList.toggle("hidden", state.forecastMode !== "hourly");
    el.dailyList.classList.toggle("hidden", state.forecastMode !== "daily");
  });
});

el.locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.");
    return;
  }
  hideError();
  setLoading(true);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      loadWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude });
    },
    () => {
      setLoading(false);
      if (state.payload) el.weatherContent.classList.remove("hidden");
      showError("Location permission denied. Please search for your city instead.");
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
  );
});

el.dismissErrorBtn.addEventListener("click", hideError);

// Modal
function openModal() {
  el.apiKeyInput.value = state.apiKey;
  el.apiKeyModal.classList.remove("hidden");
  el.apiKeyInput.focus();
}

function closeModal() {
  el.apiKeyModal.classList.add("hidden");
}

el.apiKeyBtn.addEventListener("click", openModal);
el.closeModalBtn.addEventListener("click", closeModal);
el.apiKeyModal.addEventListener("click", (e) => {
  if (e.target === el.apiKeyModal) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

el.apiKeyForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const key = el.apiKeyInput.value.trim();
  state.apiKey = key;
  if (key) localStorage.setItem(STORAGE.apiKey, key);
  else localStorage.removeItem(STORAGE.apiKey);
  closeModal();
  loadByCity(state.city);
});

el.clearKeyBtn.addEventListener("click", () => {
  state.apiKey = "";
  localStorage.removeItem(STORAGE.apiKey);
  el.apiKeyInput.value = "";
  closeModal();
  loadByCity(state.city);
});

// Boot
renderRecents();
loadByCity(state.city);

// Auto-refresh every 5 minutes and when returning to a stale tab (> 2 minutes)
setInterval(() => {
  if (!document.hidden && state.lastTarget) {
    loadWeather(state.lastTarget);
  }
}, 5 * 60 * 1000);

document.addEventListener("visibilitychange", () => {
  if (
    !document.hidden &&
    state.lastTarget &&
    state.payload?.fetchedAt &&
    Date.now() - state.payload.fetchedAt.getTime() > 2 * 60 * 1000
  ) {
    loadWeather(state.lastTarget);
  }
});
