/**
 * WeatherPulse — Real-Time Weather Forecast App
 * Trainlyze Web Development • Task 2 • Project 01
 *
 * Primary API: OpenWeatherMap REST API (set key via UI "API Key" button or DEFAULT_OWM_API_KEY below)
 * Zero-Key Live Fallback: Open-Meteo Geocoding + Forecast API so the app works immediately out of the box.
 */

const DEFAULT_OWM_API_KEY = ""; // Optional: paste your OpenWeatherMap API key here
const STORAGE_KEY_API = "weatherpulse_owm_key";
const STORAGE_KEY_CITY = "weatherpulse_last_city";
const STORAGE_KEY_UNIT = "weatherpulse_unit";

// Uploaded custom condition icons
const CONDITION_ICONS = {
  Clear: "assets/icons/clear.png",
  Clouds: "assets/icons/clouds.png",
  Drizzle: "assets/icons/drizzle.png",
  Rain: "assets/icons/rain.png",
  Mist: "assets/icons/mist.png",
  Snow: "assets/icons/snow.png",
};

const state = {
  unit: localStorage.getItem(STORAGE_KEY_UNIT) || "metric",
  city: localStorage.getItem(STORAGE_KEY_CITY) || "London",
  apiKey: localStorage.getItem(STORAGE_KEY_API) || DEFAULT_OWM_API_KEY,
  lastPayload: null,
};

// DOM References
const el = {
  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  cityChips: document.querySelectorAll(".city-chip"),
  unitBtns: document.querySelectorAll(".unit-btn"),
  sourceLabel: document.getElementById("sourceLabel"),
  errorBanner: document.getElementById("errorBanner"),
  errorMessage: document.getElementById("errorMessage"),
  dismissErrorBtn: document.getElementById("dismissErrorBtn"),
  loadingState: document.getElementById("loadingState"),
  weatherContent: document.getElementById("weatherContent"),
  heroCard: document.getElementById("heroCard"),
  cityName: document.getElementById("cityName"),
  countryBadge: document.getElementById("countryBadge"),
  dateTime: document.getElementById("dateTime"),
  conditionPill: document.getElementById("conditionPill"),
  weatherIcon: document.getElementById("weatherIcon"),
  temperature: document.getElementById("temperature"),
  tempUnit: document.getElementById("tempUnit"),
  weatherDesc: document.getElementById("weatherDesc"),
  feelsLike: document.getElementById("feelsLike"),
  tempMax: document.getElementById("tempMax"),
  tempMin: document.getElementById("tempMin"),
  humidityValue: document.getElementById("humidityValue"),
  humidityBar: document.getElementById("humidityBar"),
  windValue: document.getElementById("windValue"),
  windDirection: document.getElementById("windDirection"),
  pressureValue: document.getElementById("pressureValue"),
  visibilityValue: document.getElementById("visibilityValue"),
  cloudsValue: document.getElementById("cloudsValue"),
  coordsValue: document.getElementById("coordsValue"),
  forecastStrip: document.getElementById("forecastStrip"),
  updatedAt: document.getElementById("updatedAt"),
  legendItems: document.querySelectorAll(".legend-item"),
  apiKeyBtn: document.getElementById("apiKeyBtn"),
  apiKeyModal: document.getElementById("apiKeyModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  apiKeyForm: document.getElementById("apiKeyForm"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  clearKeyBtn: document.getElementById("clearKeyBtn"),
};

// Helpers
function setLoading(isLoading) {
  el.loadingState.classList.toggle("hidden", !isLoading);
  el.weatherContent.classList.toggle("hidden", isLoading);
}

function showError(message) {
  el.errorMessage.textContent = message;
  el.errorBanner.classList.remove("hidden");
}

function hideError() {
  el.errorBanner.classList.add("hidden");
}

function normalizeCondition(raw) {
  const value = String(raw || "").toLowerCase();
  if (value.includes("clear") || value.includes("sun")) return "Clear";
  if (value.includes("snow") || value.includes("sleet") || value.includes("ice")) return "Snow";
  if (value.includes("drizzle")) return "Drizzle";
  if (value.includes("rain") || value.includes("thunder") || value.includes("shower")) return "Rain";
  if (
    value.includes("mist") ||
    value.includes("fog") ||
    value.includes("haze") ||
    value.includes("smoke") ||
    value.includes("dust")
  ) {
    return "Mist";
  }
  return "Clouds";
}

function degToCompass(deg) {
  if (typeof deg !== "number" || Number.isNaN(deg)) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

function formatTemp(valueC, unit) {
  if (typeof valueC !== "number" || Number.isNaN(valueC)) return "--";
  const val = unit === "imperial" ? valueC * 1.8 + 32 : valueC;
  return Math.round(val);
}

function formatWind(speedKmh, unit) {
  if (typeof speedKmh !== "number" || Number.isNaN(speedKmh)) return "--";
  if (unit === "imperial") {
    return `${(speedKmh * 0.621371).toFixed(1)} mph`;
  }
  return `${speedKmh.toFixed(1)} km/h`;
}

function mapWmoCode(code) {
  // WMO weather interpretation codes from Open-Meteo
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

async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// Primary Provider: OpenWeatherMap API
async function fetchFromOpenWeatherMap(city, apiKey) {
  const encoded = encodeURIComponent(city);
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encoded}&units=metric&appid=${encodeURIComponent(apiKey)}`;
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encoded}&units=metric&cnt=6&appid=${encodeURIComponent(apiKey)}`;

  const currentRes = await fetchWithTimeout(currentUrl);
  if (currentRes.status === 401) {
    throw new Error("Invalid OpenWeatherMap API key. Please check your key or switch to the free fallback.");
  }
  if (currentRes.status === 404) {
    throw new Error(`City "${city}" was not found. Please check the spelling and try again.`);
  }
  if (!currentRes.ok) {
    throw new Error(`Weather service returned status ${currentRes.status}. Please try again shortly.`);
  }

  const current = await currentRes.json();

  let forecast = [];
  try {
    const forecastRes = await fetchWithTimeout(forecastUrl);
    if (forecastRes.ok) {
      const forecastData = await forecastRes.json();
      forecast = (forecastData.list || []).slice(0, 6).map((item) => {
        const dt = new Date(item.dt * 1000);
        const label = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const cond = normalizeCondition(item.weather?.[0]?.main);
        return {
          time: label,
          tempC: item.main?.temp,
          condition: cond,
          description: item.weather?.[0]?.description || cond,
        };
      });
    }
  } catch {
    forecast = [];
  }

  const mainCond = normalizeCondition(current.weather?.[0]?.main);
  return {
    source: "OpenWeatherMap Live",
    city: current.name,
    country: current.sys?.country || "—",
    lat: current.coord?.lat,
    lon: current.coord?.lon,
    tempC: current.main?.temp,
    feelsLikeC: current.main?.feels_like,
    tempMinC: current.main?.temp_min,
    tempMaxC: current.main?.temp_max,
    humidity: current.main?.humidity,
    pressure: current.main?.pressure,
    visibilityKm: typeof current.visibility === "number" ? current.visibility / 1000 : null,
    clouds: current.clouds?.all ?? null,
    windKmh: typeof current.wind?.speed === "number" ? current.wind.speed * 3.6 : null,
    windDeg: current.wind?.deg,
    condition: mainCond,
    description: current.weather?.[0]?.description || mainCond,
    timezoneOffsetSec: current.timezone || 0,
    forecast,
    fetchedAt: new Date(),
  };
}

// Fallback Live Provider: Open-Meteo (zero API key required)
async function fetchFromOpenMeteo(city) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const geoRes = await fetchWithTimeout(geoUrl);
  if (!geoRes.ok) {
    throw new Error("Could not reach the geocoding service. Please check your internet connection.");
  }

  const geoData = await geoRes.json();
  if (!geoData.results || geoData.results.length === 0) {
    throw new Error(`City "${city}" was not found. Please check the spelling and try again.`);
  }

  const place = geoData.results[0];
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,weather_code,visibility` +
    `&daily=temperature_2m_max,temperature_2m_min` +
    `&timezone=auto&forecast_days=2`;

  const weatherRes = await fetchWithTimeout(weatherUrl);
  if (!weatherRes.ok) {
    throw new Error("Live forecast service is temporarily unavailable. Please try again.");
  }

  const data = await weatherRes.json();
  const current = data.current || {};
  const mapped = mapWmoCode(current.weather_code);

  // Pick next 6 upcoming hours starting from current hour
  const hourlyTimes = data.hourly?.time || [];
  const hourlyTemps = data.hourly?.temperature_2m || [];
  const hourlyCodes = data.hourly?.weather_code || [];
  const hourlyVis = data.hourly?.visibility || [];

  const currentIsoHour = (current.time || "").slice(0, 13);
  let startIdx = hourlyTimes.findIndex((t) => t.startsWith(currentIsoHour));
  if (startIdx < 0) startIdx = 0;

  const forecast = [];
  for (let i = 1; i <= 6; i++) {
    const idx = startIdx + i * 2;
    if (idx >= hourlyTimes.length) break;
    const rawTime = hourlyTimes[idx];
    const hourPart = rawTime.split("T")[1] || rawTime;
    const fMapped = mapWmoCode(hourlyCodes[idx]);
    forecast.push({
      time: hourPart,
      tempC: hourlyTemps[idx],
      condition: fMapped.group,
      description: fMapped.desc,
    });
  }

  const visMeters = hourlyVis[startIdx];
  return {
    source: "Open-Meteo Live",
    city: place.name,
    country: place.country_code || place.country || "—",
    lat: place.latitude,
    lon: place.longitude,
    tempC: current.temperature_2m,
    feelsLikeC: current.apparent_temperature,
    tempMinC: data.daily?.temperature_2m_min?.[0],
    tempMaxC: data.daily?.temperature_2m_max?.[0],
    humidity: current.relative_humidity_2m,
    pressure: typeof current.surface_pressure === "number" ? Math.round(current.surface_pressure) : null,
    visibilityKm: typeof visMeters === "number" ? visMeters / 1000 : null,
    clouds: current.cloud_cover ?? null,
    windKmh: current.wind_speed_10m,
    windDeg: current.wind_direction_10m,
    condition: mapped.group,
    description: mapped.desc,
    timezoneName: data.timezone || "UTC",
    forecast,
    fetchedAt: new Date(),
  };
}

function renderWeather(payload) {
  state.lastPayload = payload;
  const { unit } = state;

  el.sourceLabel.textContent = payload.source;
  el.cityName.textContent = payload.city;
  el.countryBadge.textContent = payload.country;

  // Format local date cleanly
  try {
    const options = {
      weekday: "long",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    };
    if (payload.timezoneName) {
      options.timeZone = payload.timezoneName;
      el.dateTime.textContent = new Intl.DateTimeFormat("en-US", options).format(payload.fetchedAt);
    } else if (typeof payload.timezoneOffsetSec === "number") {
      const shifted = new Date(payload.fetchedAt.getTime() + payload.timezoneOffsetSec * 1000);
      options.timeZone = "UTC";
      el.dateTime.textContent = new Intl.DateTimeFormat("en-US", options).format(shifted);
    } else {
      el.dateTime.textContent = new Intl.DateTimeFormat("en-US", options).format(payload.fetchedAt);
    }
  } catch {
    el.dateTime.textContent = payload.fetchedAt.toLocaleString();
  }

  // Condition theme & icon
  const condition = payload.condition || "Clouds";
  el.heroCard.className = `hero-card theme-${condition.toLowerCase()}`;
  el.conditionPill.textContent = condition;
  el.weatherIcon.src = CONDITION_ICONS[condition] || CONDITION_ICONS.Clouds;
  el.weatherIcon.alt = `${payload.description} weather icon`;

  // Temperatures
  el.temperature.textContent = formatTemp(payload.tempC, unit);
  el.tempUnit.textContent = unit === "imperial" ? "°F" : "°C";
  el.weatherDesc.textContent = payload.description;
  el.feelsLike.textContent = `${formatTemp(payload.feelsLikeC, unit)}°`;
  el.tempMax.textContent = `${formatTemp(payload.tempMaxC, unit)}°`;
  el.tempMin.textContent = `${formatTemp(payload.tempMinC, unit)}°`;

  // Humidity & Wind
  const humidity = typeof payload.humidity === "number" ? Math.round(payload.humidity) : 0;
  el.humidityValue.textContent = `${humidity}%`;
  el.humidityBar.style.width = `${Math.min(100, Math.max(0, humidity))}%`;
  el.windValue.textContent = formatWind(payload.windKmh, unit);
  el.windDirection.textContent = `Direction: ${degToCompass(payload.windDeg)}${
    typeof payload.windDeg === "number" ? ` (${Math.round(payload.windDeg)}°)` : ""
  }`;

  // Atmospheric details
  el.pressureValue.textContent = payload.pressure != null ? `${payload.pressure} hPa` : "—";
  el.visibilityValue.textContent =
    payload.visibilityKm != null ? `${payload.visibilityKm.toFixed(1)} km` : "—";
  el.cloudsValue.textContent = payload.clouds != null ? `${Math.round(payload.clouds)}%` : "—";
  el.coordsValue.textContent =
    typeof payload.lat === "number" && typeof payload.lon === "number"
      ? `${payload.lat.toFixed(2)}, ${payload.lon.toFixed(2)}`
      : "—";

  // Highlight active condition inside the Condition Icon Set legend
  el.legendItems.forEach((item) => {
    const label = item.textContent.trim();
    item.classList.toggle("is-active", label.toLowerCase() === condition.toLowerCase());
  });

  // Update Quick City chip active state
  el.cityChips.forEach((chip) => {
    chip.classList.toggle(
      "active",
      chip.dataset.city.toLowerCase() === payload.city.toLowerCase()
    );
  });

  // Forecast strip
  el.forecastStrip.innerHTML = "";
  if (payload.forecast && payload.forecast.length > 0) {
    payload.forecast.forEach((slot) => {
      const card = document.createElement("div");
      card.className = "forecast-item";
      card.innerHTML = `
        <span class="forecast-time">${slot.time}</span>
        <img src="${CONDITION_ICONS[slot.condition] || CONDITION_ICONS.Clouds}" alt="${slot.description}" class="forecast-icon" />
        <span class="forecast-temp">${formatTemp(slot.tempC, unit)}°</span>
        <span class="forecast-cond">${slot.condition}</span>
      `;
      el.forecastStrip.appendChild(card);
    });
  } else {
    el.forecastStrip.innerHTML = `<p style="grid-column: 1 / -1; color: #94a3b8; font-size: 0.85rem;">Hourly forecast data is currently unavailable for this location.</p>`;
  }

  el.updatedAt.textContent = `Last updated: ${payload.fetchedAt.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;
}

async function loadCityWeather(rawCity) {
  const city = (rawCity || "").trim();
  if (!city) {
    showError("Please enter a city name before searching.");
    el.cityInput.focus();
    return;
  }

  hideError();
  setLoading(true);

  try {
    const data = state.apiKey
      ? await fetchFromOpenWeatherMap(city, state.apiKey)
      : await fetchFromOpenMeteo(city);

    state.city = data.city;
    localStorage.setItem(STORAGE_KEY_CITY, data.city);
    renderWeather(data);
    setLoading(false);
  } catch (err) {
    setLoading(false);
    const msg =
      err.name === "AbortError"
        ? "Request timed out. Please check your internet connection and try again."
        : err.message || "An unexpected error occurred while fetching weather data.";
    showError(msg);

    // Keep last valid card visible if available
    if (state.lastPayload) {
      el.weatherContent.classList.remove("hidden");
    }
  }
}

// Event Listeners
el.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  loadCityWeather(el.cityInput.value);
});

el.cityChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const city = chip.dataset.city;
    el.cityInput.value = city;
    loadCityWeather(city);
  });
});

el.unitBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const unit = btn.dataset.unit;
    if (unit === state.unit) return;
    state.unit = unit;
    localStorage.setItem(STORAGE_KEY_UNIT, unit);
    el.unitBtns.forEach((b) => {
      const active = b.dataset.unit === unit;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (state.lastPayload) {
      renderWeather(state.lastPayload);
    }
  });
});

el.dismissErrorBtn.addEventListener("click", hideError);

// API Key Modal Listeners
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
  if (e.key === "Escape" && !el.apiKeyModal.classList.contains("hidden")) {
    closeModal();
  }
});

el.apiKeyForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const key = el.apiKeyInput.value.trim();
  state.apiKey = key;
  if (key) {
    localStorage.setItem(STORAGE_KEY_API, key);
  } else {
    localStorage.removeItem(STORAGE_KEY_API);
  }
  closeModal();
  loadCityWeather(state.city);
});

el.clearKeyBtn.addEventListener("click", () => {
  state.apiKey = "";
  localStorage.removeItem(STORAGE_KEY_API);
  el.apiKeyInput.value = "";
  closeModal();
  loadCityWeather(state.city);
});

// Sync initial unit toggle UI & fetch default city
el.unitBtns.forEach((b) => {
  const active = b.dataset.unit === state.unit;
  b.classList.toggle("active", active);
  b.setAttribute("aria-pressed", String(active));
});

loadCityWeather(state.city);
