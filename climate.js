// climate.js - the time of year and the weather. Everything else reads its numbers from here.
export const N = { wind: { value: 0.35 }, autumn: { value: 0 }, snow: { value: 0 }, spring: { value: 0 }, bare: { value: 0 }, wet: { value: 0 }, bloom: { value: 1 }, cover: { value: 0.3 }, gloom: { value: 0 }, flash: { value: 0 }, drift: { value: [0, 0] } };
export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'], WEATHERS = { clear: 'Clear', clouds: 'Cloudy', rain: 'Rain', storm: 'Thunder' };
const LOOK = { clear: { cover: 0.26, rain: 0, storm: 0, wind: 0.3 }, clouds: { cover: 0.68, rain: 0, storm: 0, wind: 0.55 }, rain: { cover: 0.92, rain: 0.65, storm: 0, wind: 0.8 }, storm: { cover: 1, rain: 1, storm: 1, wind: 1.5 } };
export const C = { season: 'auto', weather: 'auto', year: 1, now: 'clear', left: 75, rain: 0, snowing: 0, storm: 0, cover: 0.26, windV: 0.3, bolt: 5, quick: 0 };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const YEAR = 210;                       // seconds each season lasts when it runs by itself
export function nextSeason() { const o = ['auto', 0, 1, 2, 3]; C.season = o[(o.indexOf(C.season) + 1) % 5]; C.quick = 6; return C.season; }
export function nextWeather() { const o = ['auto', ...Object.keys(WEATHERS)]; C.weather = o[(o.indexOf(C.weather) + 1) % o.length]; if (C.weather !== 'auto') C.now = C.weather; else C.left = 40; C.quick = 6; return C.weather; }
export const seasonNow = (lat = 40) => SEASONS[Math.floor((C.year + 0.5 + (lat < 0 ? 2 : 0)) % 4)];
// peak: how strongly the season with this number is felt right now (seasons fade into each other)
const near = (y, n) => { let d = Math.abs(y - n); d = Math.min(d, 4 - d); return 1 - ss(0.28, 0.62, d); };
export function update(dt, lat, dry, fade) {
  C.quick = Math.max(0, C.quick - dt);
  if (C.season === 'auto') C.year = (C.year + dt / YEAR) % 4; else { let d = ((C.season - C.year + 6) % 4) - 2; C.year = (C.year + d * (1 - Math.exp(-dt * 1.3)) + 4) % 4; }
  if (C.weather === 'auto' && (C.left -= dt) <= 0) { const r = Math.random(), y = C.now; C.now = y === 'clear' ? (r < 0.75 ? 'clouds' : 'rain') : y === 'clouds' ? (r < 0.4 ? 'clear' : r < 0.75 ? 'rain' : 'storm') : y === 'rain' ? (r < 0.4 ? 'storm' : r < 0.75 ? 'clouds' : 'clear') : (r < 0.5 ? 'rain' : 'clouds'); C.left = C.now === 'clear' ? 90 + Math.random() * 70 : 45 + Math.random() * 45; }
  const L = LOOK[C.now], k = 1 - Math.exp(-dt * (C.quick > 0 ? 0.9 : 0.16)), y = (C.year + (lat < 0 ? 2 : 0)) % 4, strong = ss(14, 30, Math.abs(lat)) * (1 - dry * 0.85), polar = ss(62, 72, Math.abs(lat));
  C.cover += (L.cover - C.cover) * k; C.storm += (L.storm - C.storm) * k; C.windV += (L.wind - C.windV) * k;
  const wet = L.rain * ss(0.6, 0.85, C.cover), cold = Math.max(near(y, 3) * strong, polar); C.fall = (C.fall || 0) + (wet - (C.fall || 0)) * k;
  C.snowing = C.fall * (cold > 0.5 ? 1 : 0); C.rain = C.fall * (cold > 0.5 ? 0 : 1);
  N.autumn.value = near(y, 2) * strong; N.spring.value = near(y, 0) * strong; N.snow.value = Math.max(near(y, 3) * strong * 0.92, polar * 0.9); N.bare.value = Math.max(near(y, 3), near(y, 2) * ss(2.1, 2.55, y) * 0.9) * strong;
  N.bloom.value = 1 - Math.max(N.autumn.value * 0.75, near(y, 3) * strong); N.wet.value += (Math.min(1, C.rain * 1.5) - N.wet.value) * (1 - Math.exp(-dt * (C.rain > 0.1 ? 0.5 : 0.09)));
  N.wind.value = C.windV; N.drift.value[0] += dt * (5 + 9 * C.windV); N.drift.value[1] += dt * (2 + 3 * C.windV);
  N.cover.value = C.cover * fade; N.gloom.value = (0.75 * ss(0.5, 1, C.cover) + 0.25 * C.storm) * fade; N.flash.value *= Math.exp(-dt * 5);
}
// how well tyres hold: wet roads are a little slippery, snowy ones more so
export const grip = () => 1 - 0.14 * N.wet.value - 0.24 * N.snow.value;
export function setSeason(v) { C.season = v; C.quick = 6; }
export function setWeather(v) { C.weather = v; if (v !== 'auto') C.now = v; else C.left = 40; C.quick = 6; }
