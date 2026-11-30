// OpenStreetMap Nominatim: max 1 request/second and an identifying User-Agent (usage policy).
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'Synergy-School-Portal/1.0';
const MIN_INTERVAL_MS = 1100;

const cache = new Map();
let lastRequestAt = 0;

const clean = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeState = (value) => clean(value).toLowerCase().replace(/[^a-z]/g, '');

async function search(query) {
  if (cache.has(query)) return cache.get(query);

  const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();

  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'in',
    addressdetails: '1',
  });

  try {
    const response = await fetch(`${NOMINATIM_URL}?${params}`, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const [match] = await response.json();
    const result = match
      ? { lat: Number(match.lat), lng: Number(match.lon), state: match.address?.state }
      : null;
    cache.set(query, result);
    return result;
  } catch (error) {
    console.error(`Geocoding failed for "${query}":`, error.message);
    return null;
  }
}

// Returns { lat, lng, precision } or null. Tries the most specific place first.
export async function geocodeSchool({ villageCity, block, district, state }) {
  const village = clean(villageCity);
  const blockName = clean(block);
  const districtName = clean(district);
  const stateName = clean(state);
  if (!districtName && !stateName) return null;

  const attempts = [
    village && districtName && { query: `${village}, ${districtName}, ${stateName}`, precision: 'village' },
    village && districtName && { query: `${village}, ${districtName}`, precision: 'village' },
    blockName && districtName && { query: `${blockName}, ${districtName}, ${stateName}`, precision: 'block' },
    districtName && { query: `${districtName}, ${stateName}`, precision: 'district' },
    stateName && { query: stateName, precision: 'state' },
  ].filter(Boolean);

  const expectedState = normalizeState(stateName);
  for (const { query, precision } of attempts) {
    const result = await search(`${query}, India`);
    if (!result) continue;
    if (expectedState && result.state && normalizeState(result.state) !== expectedState) continue;
    return { lat: result.lat, lng: result.lng, precision };
  }
  return null;
}
