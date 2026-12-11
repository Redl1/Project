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

function drawMap(onPoint) {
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
