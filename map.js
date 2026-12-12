const MAP_BOUNDS = { west: 76.83, east: 77.02, south: 43.175, north: 43.305 };
const MAP_WIDTH = 760;
const MAP_HEIGHT = 710;
const SVG_NS = 'http://www.w3.org/2000/svg';

function project(point) {
  const { west, east, south, north } = MAP_BOUNDS;
  return [
    (point.lng - west) / (east - west) * MAP_WIDTH,
    (north - point.lat) / (north - south) * MAP_HEIGHT
  ];
}

function coords([lat, lng]) {
  return { lat, lng };
}

function distance(a, b) {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians;
  const dLng = (b.lng - a.lng) * radians;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function svgElement(tag, attributes = {}, label) {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (label) element.textContent = label;
  return element;
}

function drawOfflineMap(onPoint) {
  const svg = document.getElementById('city-map');
  const listPositions = path => path.map(pair => project(coords(pair)).join(',')).join(' ');
  const layers = {};
  for (const name of ['zones', 'corr', 'parks', 'pts']) {
    layers[name] = svg.appendChild(svgElement('g', { class: 'map-' + name }));
  }
  for (const zone of ZONES) {
    const shape = svgElement('polygon', { points: listPositions(zone.p) });
    shape.append(svgElement('title', {}, zone.n));
    layers.zones.append(shape);
  }
  for (const corridor of LINES) {
    const shape = svgElement('polyline', { points: listPositions(corridor.l) });
    shape.append(svgElement('title', {}, corridor.n));
    layers.corr.append(shape);
  }
  for (const park of PARKS) {
    const center = coords(park.ll);
    const [x, y] = project(center);
    const rx = R / distance(center, { ...center, lng: center.lng + 1 }) *
      MAP_WIDTH / (MAP_BOUNDS.east - MAP_BOUNDS.west);
    const ry = R / distance(center, { ...center, lat: center.lat + 1 }) *
      MAP_HEIGHT / (MAP_BOUNDS.north - MAP_BOUNDS.south);
    layers.parks.append(svgElement('ellipse', { cx: x, cy: y, rx, ry }));
    layers.parks.append(svgElement('text', { x, y: y - ry - 8, 'text-anchor': 'middle' }, park.n));
  }

  document.querySelectorAll('[data-layer]').forEach(input => {
    input.addEventListener('change', () => {
      layers[input.dataset.layer].style.display = input.checked ? '' : 'none';
    });
  });
  svg.addEventListener('click', event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (point.x < 0 || point.x > MAP_WIDTH || point.y < 0 || point.y > MAP_HEIGHT) return;
    const { west, east, south, north } = MAP_BOUNDS;
    onPoint({ lat: north - point.y / MAP_HEIGHT * (north - south), lng: west + point.x / MAP_WIDTH * (east - west) });
  });

  return function renderPoints(points, selected, onSelect, showRoute) {
    layers.pts.replaceChildren();
    if (showRoute && points.length > 1) {
      layers.pts.append(svgElement('polyline', {
        class: 'demo-route',
        points: listPositions(points.map(({ ll }) => [ll.lat, ll.lng]))
      }));
    }
    if (selected) {
      const [x1, y1] = project(selected.ll);
      const [x2, y2] = project(coords(selected.park.ll));
      layers.pts.append(svgElement('line', { x1, y1, x2, y2 }));
    }
    points.forEach((point, index) => {
      const [x, y] = project(point.ll);
      const marker = svgElement('g', {
        transform: 'translate(' + x + ' ' + y + ')',
        class: point === selected ? 'selected' : '',
        'aria-hidden': 'true'
      });
      marker.append(svgElement('circle', { r: 13 }), svgElement('text', { y: 5 }, String(index + 1)));
      marker.addEventListener('click', event => {
        event.stopPropagation();
        onSelect(point);
      });
      layers.pts.append(marker);
    });
  };
}

function drawMap(onPoint) {
  const offline = drawOfflineMap(onPoint);
  const scheme = document.getElementById('city-map');
  let online;
  let current;

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  const script = document.createElement('script');
  script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  const ready = element => new Promise((resolve, reject) => {
    element.onload = resolve;
    element.onerror = reject;
  });

  const loaded = Promise.all([ready(css), ready(script)]);
  document.head.append(css, script);
  loaded.then(() => {
    const container = document.createElement('div');
    container.setAttribute('aria-label', 'Карта улиц Алматы');
    container.style.cssText = 'height:clamp(360px,62vh,650px);visibility:hidden;position:absolute;border-radius:12px';
    container.style.width = scheme.getBoundingClientRect().width + 'px';
    scheme.after(container);
    const map = L.map(container, { scrollWheelZoom: false });
    const { west, east, south, north } = MAP_BOUNDS;
    map.fitBounds([[south, west], [north, east]]);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
    const timer = setTimeout(() => {
      map.remove();
      container.remove();
    }, 9000);
    tiles.once('tileload', () => {
      clearTimeout(timer);
      online = streetLayers(map, onPoint);
      if (current) online(...current);
      scheme.style.display = 'none';
      container.style.position = 'relative';
      container.style.isolation = 'isolate';
      container.style.width = '';
      container.style.visibility = '';
      document.querySelector('.map-caption span').textContent = 'Улицы · OpenStreetMap';
      map.invalidateSize();
    });
    tiles.addTo(map);
  }).catch(() => {});

  return (...args) => {
    current = args;
    offline(...args);
    if (online) online(...args);
  };
}

function streetLayers(map, onPoint) {
  const zones = L.layerGroup(ZONES.map(zone =>
    L.polygon(zone.p, { color: '#a83a30', fillOpacity: 0.23 }).bindTooltip(zone.n)));
  const corr = L.layerGroup(LINES.map(line =>
    L.polyline(line.l, { color: '#356e48', dashArray: '10 8', interactive: false })));
  const parks = L.layerGroup(PARKS.map(park =>
    L.circle(park.ll, { radius: R, color: '#35744a', fillOpacity: 0.28 })
      .bindTooltip(park.n, { permanent: true, direction: 'top' })));
  const layers = { zones, corr, parks };
  document.querySelectorAll('[data-layer]').forEach(input => {
    const layer = layers[input.dataset.layer];
    const update = () => input.checked ? layer.addTo(map) : map.removeLayer(layer);
    update();
    input.addEventListener('change', update);
  });
  map.on('click', ({ latlng: { lat, lng } }) => {
    const { west, east, south, north } = MAP_BOUNDS;
    if (lat >= south && lat <= north && lng >= west && lng <= east) onPoint({ lat, lng });
  });
  const markers = L.layerGroup().addTo(map);
  return (points, selected, onSelect, showRoute) => {
    markers.clearLayers();
    if (showRoute) L.polyline(points.map(point => point.ll), { color: '#a85d16', weight: 6, interactive: false }).addTo(markers);
    if (selected) L.polyline([selected.ll, selected.park.ll], { color: '#a85d16', dashArray: '6 5', interactive: false }).addTo(markers);
    points.forEach((point, index) => {
      const color = point === selected ? '#192b21' : '#a85d16';
      const label = document.createElement('span');
      label.textContent = String(index + 1);
      label.style.cssText = 'display:grid;place-items:center;width:26px;height:26px;border:2px solid white;border-radius:50%;color:white;font-weight:700;background:' + color;
      const icon = L.divIcon({ className: '', html: label, iconSize: [26, 26], iconAnchor: [13, 13] });
      L.marker(point.ll, { icon, title: 'Точка ' + (index + 1) }).on('click', () => onSelect(point)).addTo(markers);
    });
  };
}
