# WeatherPulse — Real-Time Weather Forecast App

**Trainlyze Web Development • Task 2 • Project 01**

An interactive, responsive weather forecast dashboard built with HTML5, CSS3, modern Fetch API, and Async/Await—featuring all 9 custom weather icon assets, dynamic condition themes, defensive error handling, and live forecast updates.

## Project Structure

```text
trainlyze-task-2/
├── index.html          # WeatherPulse semantic markup
├── style.css           # Responsive dark glassmorphism UI + dynamic weather themes
├── script.js           # Async/Await API integration, caching & DOM rendering
├── vercel.json         # Zero-config Vercel deployment setup
└── assets/
    └── icons/          # All 9 custom uploaded PNG icons
        ├── clear.png
        ├── clouds.png
        ├── drizzle.png
        ├── humidity.png
        ├── mist.png
        ├── rain.png
        ├── search.png
        ├── snow.png
        └── wind.png
```

## Features

- **City Search Input:** Supports both button click (using `search.png`) and `Enter` key submission, plus one-click popular city chips (`London`, `Tokyo`, `Mumbai`, `New York`, `Reykjavik`, `Sydney`).
- **Dynamic Condition Imagery:** Automatically maps live weather conditions to `clear.png`, `clouds.png`, `drizzle.png`, `mist.png`, `rain.png`, and `snow.png`, with matching card themes and a live Condition Icon Set legend.
- **Detailed Metric Cards:** Highlights live temperature (`°C` / `°F` toggle), feels-like, high/low, humidity percentage with progress bar (`humidity.png`), wind velocity + compass direction (`wind.png`), pressure, visibility, cloud cover, and coordinates.
- **Upcoming Forecast Strip:** Displays the next 6 forecast slots with custom condition icons.
- **OpenWeatherMap API + Live Zero-Key Fallback:**
  - Click **API Key** in the top bar (or paste your key into `DEFAULT_OWM_API_KEY` in `script.js`) to query `api.openweathermap.org` directly.
  - When left blank, the app automatically uses the live **Open-Meteo** API so it works immediately on first load and on Vercel without needing any key setup.
- **Defensive Coding:** Full `try/catch/finally` error boundaries, loading spinner, `AbortController` request timeout, input validation, and dismissible error banners.

## Run Locally

Open [index.html](index.html) with VS Code **Live Server**, or serve it locally:

```bash
npx serve .
```

## Push to GitHub & Deploy on Vercel

1. **Push to a public GitHub repository:**
   ```bash
   git init
   git add .
   git commit -m "feat: build real-time weather forecast app with custom icons"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   git push -u origin main
   ```
2. **Deploy on Vercel:**
   - Sign in at [vercel.com](https://vercel.com), click **Add New Project**, and import your GitHub repository.
   - Leave the framework preset as **Other** and click **Deploy**.
3. **Submit:** Paste your GitHub Repository URL and Live Vercel URL into the Trainlyze Google Form.
