import type { Sample } from '../../domain/garmin/series';
import { h } from '../../app/dom';

/** Kaart met de gelopen route. De kaartbibliotheek wordt pas geladen als er een route is. */
export function routeMap(samples: Sample[]): Node | false {
  const route = samples.filter((p) => p.lat !== null && p.lon !== null && (p.lat !== 0 || p.lon !== 0)).map((p): [number, number] => [p.lat!, p.lon!]);
  if (route.length < 10) return false;
  const host = h('div', { className: 'route-map' });
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', 'Kaart met je gelopen route');
  let started = false;
  new ResizeObserver(async (_, observer) => {
    if (started || !host.clientWidth) return;
    started = true;
    observer.disconnect();
    const [L] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
    const map = L.map(host, { scrollWheelZoom: false, dragging: !L.Browser.mobile, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
    const css = getComputedStyle(host), green = css.getPropertyValue('--green');
    L.polyline(route, { color: 'white', weight: 8, opacity: 0.9 }).addTo(map);
    const line = L.polyline(route, { color: green, weight: 4 }).addTo(map);
    const dot = (at: [number, number], fill: string) => L.circleMarker(at, { radius: 6, color: 'white', weight: 2, fillColor: fill, fillOpacity: 1 }).addTo(map);
    dot(route[0]!, green);
    dot(route.at(-1)!, css.getPropertyValue('--red'));
    map.fitBounds(line.getBounds(), { padding: [22, 22] });
  }).observe(host);
  return host;
}
