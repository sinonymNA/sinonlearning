// A map that shows all of these places and no more than it has to. Pure.
export function frameFor(places: { lon: number; lat: number }[], W: number, H: number): { lon: number; lat: number; zoom: number } {
  if (!places.length) return { lon: 0, lat: 20, zoom: 1 };
  // Round the globe there is always one widest gap with nothing in it: the map looks away from that.
  const lons = places.map((p) => p.lon).sort((a, b) => a - b), gaps = lons.map((v, i) => (i ? v - lons[i - 1] : v + 360 - lons[lons.length - 1])), k = gaps.indexOf(Math.max(...gaps)), start = lons[k], wide = 360 - gaps[k], mid = start + wide / 2;
  const lats = places.map((p) => p.lat), lo = Math.min(...lats), hi = Math.max(...lats), one = Math.PI / 180;
  // Room at the edges for a name beside the outermost place.
  const zoom = Math.min(12, 5.5 / Math.max(0.2, wide * one * 1.5 + 0.35), (5.5 * H) / W / Math.max(0.15, (hi - lo) * one * 1.5 + 0.3));
  return { lon: Math.round((((mid + 540) % 360) - 180) * 10) / 10, lat: Math.round(((lo + hi) / 2) * 10) / 10, zoom: Math.round(Math.max(0.7, zoom) * 100) / 100 };
}
