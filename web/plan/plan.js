/* Orbit GPS trip planner — orbitgps.ca/plan/
 * Map: the same offline region files the app downloads (maps.orbitgps.ca), read
 * straight from the browser with HTTP range requests. No servers of our own.
 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var MAPS = (params.get('maps') || 'https://maps.orbitgps.ca/').replace(/\/?$/, '/');
  var SPOTS = 'https://spots.orbitgps.ca/spots.json';
  var PHOTON = 'https://photon.komoot.io/';
  var BCGEO = 'https://geocoder.api.gov.bc.ca/';
  var ASSETS = 'https://protomaps.github.io/basemaps-assets/';
  var TRIP_PAGE = params.get('trip') || new URL('../trip/', location.href).href;
  var ROAD_FACTOR = 1.3;       // straight line → typical road distance
  var AVG_KMH = 78;            // rough average including towns
  var MAX_REGIONS_SHOWN = 5;
  // Road routes come from the FOSSGIS Valhalla server (OpenStreetMap data, the same engine the
  // app uses on the phone). Their rules: at most one request a second, credit OpenStreetMap.
  var ROUTER = params.get('router') || 'https://valhalla1.openstreetmap.de/route';

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---------- state ---------- */
  var trip = store('orbit-plan-draft') || { name: '', stops: [] };
  if (!Array.isArray(trip.stops)) trip = { name: '', stops: [] };
  var savedId = trip.id || null;

  /* ---------- geometry ---------- */
  function km(a, b) {
    var R = 6371, r = Math.PI / 180;
    var dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function fmtKm(k) { return k < 1 ? Math.round(k * 1000) + ' m' : k < 10 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString() + ' km'; }
  function fmtTime(h) {
    var m = Math.round(h * 60 / 5) * 5;
    if (m < 60) return Math.max(5, m) + ' min';
    var hh = Math.floor(m / 60), mm = m % 60;
    return hh + ' h' + (mm ? ' ' + mm + ' min' : '');
  }
  function bboxOf(geom) {
    var b = [180, 90, -180, -90];
    (function walk(c) {
      if (typeof c[0] === 'number') { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; return; }
      for (var i = 0; i < c.length; i++) walk(c[i]);
    })(geom.coordinates);
    if (b[2] - b[0] > 180) {            // crosses the 180° line (Alaska): measure with east longitudes as west
      var w = 180;
      (function walk(c) { if (typeof c[0] === 'number') { var x = c[0] > 0 ? c[0] - 360 : c[0]; if (x < w) w = x; return; } for (var i = 0; i < c.length; i++) walk(c[i]); })(geom.coordinates);
      b[0] = w; b[2] = -180;
      (function walk(c) { if (typeof c[0] === 'number') { if (c[0] < 0 && c[0] > b[2]) b[2] = c[0]; return; } for (var i = 0; i < c.length; i++) walk(c[i]); })(geom.coordinates);
    }
    return b;
  }
  function overlaps(a, b) { return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]; }

  /* ---------- PMTiles split into .partN pieces on R2 ---------- */
  function PartsSource(key, parts) {
    this.key = key; this.parts = []; var o = 0;
    for (var i = 0; i < parts.length; i++) { this.parts.push({ url: parts[i].url, size: parts[i].size, start: o }); o += parts[i].size; }
    this.total = o;
  }
  PartsSource.prototype.getKey = function () { return this.key; };
  PartsSource.prototype.getBytes = function (offset, length, signal) {
    var end = Math.min(offset + length, this.total), jobs = [];
    this.parts.forEach(function (p) {
      var a = Math.max(offset, p.start), b = Math.min(end, p.start + p.size);
      if (a >= b) return;
      jobs.push(fetch(p.url, { headers: { Range: 'bytes=' + (a - p.start) + '-' + (b - p.start - 1) }, signal: signal }).then(function (r) {
        if (r.status !== 206 && r.status !== 200) throw new Error('Map file HTTP ' + r.status);
        return r.arrayBuffer().then(function (buf) { return r.status === 200 ? buf.slice(a - p.start, b - p.start) : buf; });
      }));
    });
    return Promise.all(jobs).then(function (bufs) {
      if (bufs.length === 1) return { data: bufs[0] };
      var n = bufs.reduce(function (s, x) { return s + x.byteLength; }, 0), out = new Uint8Array(n), o = 0;
      bufs.forEach(function (x) { out.set(new Uint8Array(x), o); o += x.byteLength; });
      return { data: out.buffer };
    });
  };

  /* ---------- map ---------- */
  var dark = false;
  // Light style with Garmin-like road colours, close to the app's Standard map
  var flavor = Object.assign({}, basemaps.namedFlavor('light'), {
    highway: '#f5a447', highway_casing_early: '#c4741c', highway_casing_late: '#c4741c',
    bridges_highway: '#f5a447', bridges_highway_casing: '#c4741c',
    link: '#f8c07a', link_casing: '#c98d3d', bridges_link: '#f8c07a', bridges_link_casing: '#c98d3d',
    major: '#fbe39a', major_casing_early: '#cfae4f', major_casing_late: '#cfae4f',
    bridges_major: '#fbe39a', bridges_major_casing: '#cfae4f',
    minor_a: '#ffffff', minor_b: '#ffffff', minor_casing: '#c8c8c8', minor_service: '#fafafa', minor_service_casing: '#d0d0d0',
    other: '#f2f2f2', bridges_minor: '#ffffff', bridges_minor_casing: '#c8c8c8'
  });
  var protocol = new pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);

  var startView = store('orbit-plan-view') || { center: [-128.6, 54.52], zoom: 7 };
  var map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      glyphs: ASSETS + 'fonts/{fontstack}/{range}.pbf',
      sprite: ASSETS + 'sprites/v4/' + (dark ? 'dark' : 'light'),
      sources: { outlines: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': flavor.water } },
        { id: 'outline-land', type: 'fill', source: 'outlines', paint: { 'fill-color': flavor.earth } },
        { id: 'outline-line', type: 'line', source: 'outlines', paint: { 'line-color': flavor.boundaries, 'line-width': 0.6, 'line-opacity': 0.6 } }
      ]
    },
    center: startView.center, zoom: startView.zoom, minZoom: 2, maxZoom: 18,
    attributionControl: { compact: true, customAttribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank">Protomaps</a> · Overture Maps' },
    dragRotate: false, pitchWithRotate: false
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

  var FIRST_OVERLAY = 'route-casing';
  var regions = [];          // from the catalog
  var loaded = {};           // id → true when its source + layers are on the map
  var loadedOrder = [];

  function mapMsg(text) { var m = $('mapMsg'); m.textContent = text || ''; m.hidden = !text; }

  var WIDER = {
    roads_highway: ['interpolate', ['exponential', 1.6], ['zoom'], 3, 0.5, 6, 1.6, 10, 2.6, 12, 3.2, 15, 6, 18, 16],
    roads_major: ['interpolate', ['exponential', 1.6], ['zoom'], 5, 0.6, 8, 1.8, 12, 3, 15, 5, 18, 14]
  };

  function addRegion(r) {
    var key = 'orbit-' + r.id;
    var parts = r.files.filter(function (f) { return f.kind === 'map'; })
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'en', { numeric: true }); })
      .map(function (f) { return { url: MAPS + f.url, size: f.size }; });
    if (!parts.length) return;
    protocol.add(new pmtiles.PMTiles(new PartsSource(key, parts)));
    map.addSource(key, { type: 'vector', url: 'pmtiles://' + key });
    basemaps.layers(key, flavor, { lang: 'en' }).forEach(function (l) {
      if (l.type === 'background') return;
      var copy = Object.assign({}, l, { id: r.id + ':' + l.id });
      // main roads stay readable when zoomed out for trip planning
      if (WIDER[l.id]) copy.paint = Object.assign({}, l.paint, { 'line-width': WIDER[l.id] });
      map.addLayer(copy, FIRST_OVERLAY);
    });
    loaded[r.id] = true; loadedOrder.push(r.id);
  }
  // The region under the middle of the map is drawn on top, so a neighbour's
  // edge (e.g. Alaska's forest around Terrace) never paints over it.
  var topRegion = null;
  function stackRegions(want) {
    var order = loadedOrder.slice().sort(function (a, b) {
      var ia = want.findIndex(function (r) { return r.id === a; }), ib = want.findIndex(function (r) { return r.id === b; });
      return (ib < 0 ? 99 : ib) - (ia < 0 ? 99 : ia);
    });
    var layers = map.getStyle().layers;
    order.forEach(function (id) {
      layers.forEach(function (l) { if (l.id.indexOf(id + ':') === 0) map.moveLayer(l.id, FIRST_OVERLAY); });
    });
    topRegion = want.length ? want[0].id : null;
  }
  function removeRegion(id) {
    var style = map.getStyle();
    style.layers.forEach(function (l) { if (l.id.indexOf(id + ':') === 0) map.removeLayer(l.id); });
    if (map.getSource('orbit-' + id)) map.removeSource('orbit-' + id);
    delete loaded[id];
    loadedOrder = loadedOrder.filter(function (x) { return x !== id; });
  }

  function refreshRegions() {
    if (!regions.length) return;
    var b = map.getBounds(), view = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    var c = map.getCenter(), center = { lat: c.lat, lon: c.lng };
    if (map.getZoom() < 4.5) { mapMsg('Zoom in to see the map'); return; }
    mapMsg('');
    var want = regions.filter(function (r) { return overlaps(r.bbox, view); })
      .map(function (r) { return { r: r, d: r.contains(center) ? -1 : km(center, { lat: r.center[0], lon: r.center[1] }) }; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, MAX_REGIONS_SHOWN).map(function (x) { return x.r; });
    var added = false;
    want.forEach(function (r) { if (!loaded[r.id]) { addRegion(r); added = true; } });
    if (added || want.length && want[0].id !== topRegion) stackRegions(want);
    // keep a few extra around so panning back is instant; drop the oldest beyond that
    var keep = {}; want.forEach(function (r) { keep[r.id] = true; });
    while (loadedOrder.length > MAX_REGIONS_SHOWN + 3) {
      var old = loadedOrder.find(function (id) { return !keep[id]; });
      if (!old) break;
      removeRegion(old);
    }
  }

  function pointInRing(pt, ring) {
    var x = pt[0], y = pt[1], inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function makeContains(geom) {
    var polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
    return function (p) {
      var pt = [p.lon, p.lat];
      return polys.some(function (poly) { return pointInRing(pt, poly[0]) && !poly.slice(1).some(function (h) { return pointInRing(pt, h); }); });
    };
  }

  function loadCatalog() {
    return fetch(MAPS + 'regions-v3.json').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (cat) {
      var outlines = [];
      regions = (cat.regions || []).filter(function (r) { return r.area && r.files; }).map(function (r) {
        var core = r.core || r.area;
        outlines.push({ type: 'Feature', properties: { id: r.id }, geometry: core });
        return { id: r.id, name: r.name, center: r.center, files: r.files, bbox: bboxOf(r.area), contains: makeContains(core) };
      });
      map.getSource('outlines').setData({ type: 'FeatureCollection', features: outlines });
      refreshRegions();
    }).catch(function (e) {
      console.error(e);
      mapMsg('The map files could not be loaded. Search and planning still work.');
    });
  }

  function regionAt(p) { for (var i = 0; i < regions.length; i++) if (regions[i].contains(p)) return regions[i]; return null; }

  /* ---------- overlay layers ---------- */
  var mapReady = false;
  map.on('load', function () {
    map.addSource('route', { type: 'geojson', data: emptyFC() });
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 } });
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', filter: ['!', ['get', 'est']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1f6feb', 'line-width': 5 } });
    map.addLayer({ id: 'route-est', type: 'line', source: 'route', filter: ['get', 'est'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1f6feb', 'line-width': 4, 'line-dasharray': [1.6, 1.4] } });
    // Wide invisible line to grab: drag the route to pull it onto other roads.
    map.addLayer({ id: 'route-hit', type: 'line', source: 'route', filter: ['!', ['get', 'est']], paint: { 'line-color': '#000', 'line-width': 22, 'line-opacity': 0 } });
    map.addSource('pull', { type: 'geojson', data: emptyFC() });
    map.addLayer({ id: 'pull-line', type: 'line', source: 'pull', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#1f6feb', 'line-width': 3, 'line-dasharray': [1, 1.2], 'line-opacity': 0.8 } });
    map.addLayer({ id: 'pull-dot', type: 'circle', source: 'pull', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#fff', 'circle-stroke-color': '#1f6feb', 'circle-stroke-width': 3 } });
    setUpRoutePulling();

    map.addSource('area', { type: 'geojson', data: emptyFC() });
    map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': '#0f9d8a', 'fill-opacity': 0.06 } });
    map.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': '#0f9d8a', 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': 0.7 } });
    map.addSource('found', { type: 'geojson', data: emptyFC() });
    map.addLayer({ id: 'found-dot', type: 'circle', source: 'found', paint: { 'circle-radius': 11, 'circle-color': ['case', ['get', 'warn'], '#8a94a0', '#0f9d8a'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    map.addLayer({ id: 'found-num', type: 'symbol', source: 'found', layout: { 'text-field': ['to-string', ['get', 'n']], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-allow-overlap': true, 'icon-allow-overlap': true }, paint: { 'text-color': '#fff' } });

    map.on('click', 'found-dot', function (e) {
      var f = e.features[0]; var item = foundItems[f.properties.n - 1];
      if (item) showPlacePopup(item, true);
      e.preventDefault();
    });
    map.on('mouseenter', 'found-dot', function () { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'found-dot', function () { map.getCanvas().style.cursor = ''; });

    mapReady = true;
    loadCatalog();
    planRoad();
    renderAll(true);
  });
  if (params.get('test')) window.orbitPlanTest = { map: function () { return map; }, road: function () { return road; }, trip: function () { return trip; } };
  map.on('moveend', function () {
    refreshRegions();
    var c = map.getCenter();
    store('orbit-plan-view', { center: [+c.lng.toFixed(5), +c.lat.toFixed(5)], zoom: +map.getZoom().toFixed(2) });
  });
  map.on('error', function (e) { if (e && e.error) console.warn(e.error.message || e.error); });

  function emptyFC() { return { type: 'FeatureCollection', features: [] }; }

  /* ---------- clicking the map ---------- */
  map.on('click', function (e) {
    if (e.defaultPrevented) return;
    if (e.originalEvent && e.originalEvent.target !== map.getCanvas()) return;   // a stop marker
    if (map.getLayer('found-dot') && map.queryRenderedFeatures(e.point, { layers: ['found-dot'] }).length) return;
    var p ={ lat: e.lngLat.lat, lon: e.lngLat.lng };
    var named = nameFromMap(e.point);
    var item = { lat: p.lat, lon: p.lon, name: named || 'Dropped pin', detail: named ? '' : 'Looking up the address…' };
    var pop = showPlacePopup(item, false);
    if (!named) reverse(p).then(function (r) {
      if (!r) { item.detail = p.lat.toFixed(5) + ', ' + p.lon.toFixed(5); }
      else { item.name = r.name; item.detail = r.detail; }
      if (pop.isOpen()) pop.setDOMContent(popupContent(item, false, pop));
    });
  });

  function nameFromMap(point) {
    var box = [[point.x - 6, point.y - 6], [point.x + 6, point.y + 6]];
    var fs = map.queryRenderedFeatures(box).filter(function (f) {
      return f.properties && f.properties.name && /:(pois|places)/.test(f.layer.id);
    });
    return fs.length ? (fs[0].properties['name:en'] || fs[0].properties.name) : null;
  }

  /* ---------- popups ---------- */
  var popup = null;
  function showPlacePopup(item, fromList) {
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ maxWidth: '300px', offset: 14 }).setLngLat([item.lon, item.lat]);
    popup.setDOMContent(popupContent(item, fromList, popup)).addTo(map);
    return popup;
  }
  function popupContent(item, fromList, pop) {
    var d = el('div', 'pop');
    d.appendChild(el('div', 'n', item.name));
    if (item.detail) d.appendChild(el('div', 'd', item.detail));
    if (item.extra) d.appendChild(el('div', 'x', item.extra));
    var b = el('div', 'b');
    function btn(label, cls, fn) { var x = el('button', cls, label); x.onclick = function () { fn(); pop.remove(); }; b.appendChild(x); }
    var stop = { lat: item.lat, lon: item.lon, name: item.name };
    if (trip.stops.length >= 2) {
      btn('Add as a stop', 'go', function () { addStop(stop, 'best'); });
      btn('New destination', '', function () { addStop(stop, 'end'); });
      btn('New start', '', function () { addStop(stop, 'start'); });
    } else if (trip.stops.length === 1) {
      btn('Go here', 'go', function () { addStop(stop, 'end'); });
      btn('Start here instead', '', function () { addStop(stop, 'start'); });
    } else {
      btn('Start here', 'go', function () { addStop(stop, 'end'); });
    }
    d.appendChild(b);
    return d;
  }

  /* ---------- stops ---------- */
  function addStop(s, where) {
    if (trip.stops.length >= OrbitTrip.MAX_STOPS) { toast('A trip can have up to ' + OrbitTrip.MAX_STOPS + ' stops.'); return; }
    s = { lat: +s.lat, lon: +s.lon, name: String(s.name || 'Stop').slice(0, 50) };
    var st = trip.stops;
    if (where === 'start') st.unshift(s);
    else if (where === 'best' && st.length >= 2) {
      var best = 1, bestCost = Infinity;
      for (var i = 1; i < st.length; i++) {
        var cost = km(st[i - 1], s) + km(s, st[i]) - km(st[i - 1], st[i]);
        if (cost < bestCost) { bestCost = cost; best = i; }
      }
      st.splice(best, 0, s);
    } else st.push(s);
    var b = map.getBounds();
    changed(st.length <= 2 || map.isMoving() || !b.contains([s.lon, s.lat]));
  }
  function moveStop(from, to) {
    if (to < 0 || to >= trip.stops.length || from === to) return;
    var s = trip.stops.splice(from, 1)[0];
    trip.stops.splice(to, 0, s);
    changed(false);
  }
  function removeStop(i) { trip.stops.splice(i, 1); changed(false); }

  function changed(fit) {
    var st = trip.stops;
    while (st.length && st[0].via) st[0].via = false;          // a through point can't start or end a trip
    if (st.length > 1 && st[st.length - 1].via) st[st.length - 1].via = false;
    planRoad();
    store('orbit-plan-draft', Object.assign({ id: savedId }, trip));
    renderAll(fit);
    if (typeof renderWhere === 'function') renderWhere();
  }

  function badgeFor(i, n) {
    var st = trip.stops;
    if (i === 0) return { cls: 's', text: 'A' };
    if (i === n - 1) return { cls: 'e', text: 'B' };
    if (st[i] && st[i].via) return { cls: 'v', text: '' };
    var k = 0; for (var j = 1; j <= i; j++) if (!st[j].via) k++;
    return { cls: '', text: String(k) };
  }
  /** The stop before [i] that isn't a through point. */
  function prevStop(i) { for (var j = i - 1; j > 0; j--) if (!trip.stops[j].via) return j; return 0; }

  /* ---------- road route ----------
   * Stops are "break" points (you stop there); points made by dragging the route are
   * "through" points (the route just passes there). One request per change, spaced out. */
  var road = null;            // { key, coords: [[lon,lat]…], km, h, at: [km along for each stop] }
  var roadState = '';         // '', 'busy', or an error message
  var roadTimer = 0, roadAbort = null, lastRoadAt = 0;
  function roadKey() { return trip.stops.map(function (s) { return s.lat.toFixed(5) + ',' + s.lon.toFixed(5) + (s.via ? 'v' : ''); }).join(';'); }
  function haveRoad() { return road && road.key === roadKey(); }
  function decode6(str) {
    var out = [], i = 0, lat = 0, lon = 0;
    while (i < str.length) {
      var r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lat += (r & 1) ? ~(r >> 1) : r >> 1;
      r = 0; sh = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lon += (r & 1) ? ~(r >> 1) : r >> 1;
      out.push([lon / 1e6, lat / 1e6]);
    }
    return out;
  }
  function planRoad() {
    clearTimeout(roadTimer);
    var st = trip.stops, key = roadKey();
    if (st.length < 2) { road = null; roadState = ''; return; }
    if (haveRoad()) return;
    roadState = 'busy';
    roadTimer = setTimeout(function () {
      if (roadAbort) roadAbort.abort();
      var ctl = roadAbort = new AbortController();
      var wait = Math.max(0, lastRoadAt + 1100 - Date.now());
      setTimeout(function () {
        if (ctl.signal.aborted) return;
        lastRoadAt = Date.now();
        var body = {
          locations: st.map(function (s, i) { return { lat: +s.lat.toFixed(6), lon: +s.lon.toFixed(6), type: s.via && i > 0 && i < st.length - 1 ? 'through' : 'break' }; }),
          costing: 'auto', directions_options: { units: 'kilometers' }, directions_type: 'none'
        };
        fetch(ROUTER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, d: d }; }); })
          .then(function (x) {
            if (key !== roadKey()) return;
            if (!x.ok || !x.d.trip) {
              var m = String((x.d && (x.d.error || x.d.message)) || x.status);
              roadState = /no path|no suitable edges|unable to find/i.test(m) ? 'There’s no road route between these places.' :
                /exceed|max.*location/i.test(m) ? 'Too many points for the road route. Remove a few through points.' :
                x.status === 429 ? 'The route server is busy. Try again in a moment.' : 'The road route couldn’t be loaded (' + m + ').';
              road = null; renderAll(false); return;
            }
            var coords = [];
            x.d.trip.legs.forEach(function (l, k) { var c = decode6(l.shape); coords = coords.concat(k ? c.slice(1) : c); });
            road = { key: key, coords: coords, km: x.d.trip.summary.length, h: x.d.trip.summary.time / 3600, at: placeOnLine(st, coords) };
            roadState = ''; renderAll(false);
          }).catch(function (e) {
            if (e.name === 'AbortError' || key !== roadKey()) return;
            roadState = 'The route server didn’t answer. Showing straight lines for now.'; road = null; renderAll(false);
          });
      }, wait);
    }, 350);
  }
  /** Km along [coords] where each stop sits (searching forward, so loops don't confuse it). */
  function placeOnLine(st, coords) {
    var cum = [0]; for (var i = 1; i < coords.length; i++) cum.push(cum[i - 1] + km({ lon: coords[i - 1][0], lat: coords[i - 1][1] }, { lon: coords[i][0], lat: coords[i][1] }));
    var from = 0, at = [];
    st.forEach(function (s, k) {
      if (k === st.length - 1) { at.push(cum[cum.length - 1]); return; }
      var best = from, bd = Infinity;
      for (var j = from; j < coords.length; j++) { var d = km(s, { lon: coords[j][0], lat: coords[j][1] }); if (d < bd) { bd = d; best = j; } if (bd < 0.05 && d > 5) break; }
      at.push(cum[best]); from = best;
    });
    road_cum = cum;
    return at;
  }
  var road_cum = [];

  /* Drag the blue route line onto another road: adds a through point where you let go. */
  function setUpRoutePulling() {
    var pulling = null, canvas = map.getCanvas();
    map.on('mouseenter', 'route-hit', function () { if (!pulling) canvas.style.cursor = 'grab'; });
    map.on('mouseleave', 'route-hit', function () { if (!pulling) canvas.style.cursor = ''; });
    function start(e) {
      if (!haveRoad() || (e.originalEvent.touches && e.originalEvent.touches.length > 1)) return;
      e.preventDefault();
      // Which gap between stops was grabbed: the nearest point of the line, then the stops around it.
      var p = { lat: e.lngLat.lat, lon: e.lngLat.lng }, best = 0, bd = Infinity, c = road.coords;
      for (var j = 0; j < c.length; j++) { var d = km(p, { lon: c[j][0], lat: c[j][1] }); if (d < bd) { bd = d; best = j; } }
      var along = road_cum[best], after = 1;
      while (after < trip.stops.length - 1 && road.at[after] <= along) after++;
      pulling = { at: after, x: e.point.x, y: e.point.y, moved: false };
      canvas.style.cursor = 'grabbing';
    }
    function move(e) {
      if (!pulling) return;
      if (Math.abs(e.point.x - pulling.x) + Math.abs(e.point.y - pulling.y) > 6) pulling.moved = true;
      var a = trip.stops[pulling.at - 1], b = trip.stops[pulling.at], q = [e.lngLat.lng, e.lngLat.lat];
      map.getSource('pull').setData({ type: 'FeatureCollection', features: [
        { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[a.lon, a.lat], q, [b.lon, b.lat]] } },
        { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: q } }] });
    }
    function end(e) {
      if (!pulling) return;
      var pl = pulling; pulling = null;
      canvas.style.cursor = '';
      map.getSource('pull').setData(emptyFC());
      if (!pl.moved || !e.lngLat) return;
      if (trip.stops.length >= OrbitTrip.MAX_STOPS) { toast('A trip can have up to ' + OrbitTrip.MAX_STOPS + ' points, through points included.'); return; }
      var v = { lat: e.lngLat.lat, lon: e.lngLat.lng, name: 'Through point', via: true };
      trip.stops.splice(pl.at, 0, v);
      justPulled = Date.now();
      changed(false);
      nameVia(v);
    }
    map.on('mousedown', 'route-hit', start);
    map.on('touchstart', 'route-hit', start);
    map.on('mousemove', move); map.on('touchmove', move);
    map.on('mouseup', end); map.on('touchend', end);
  }
  var justPulled = 0;
  function nameVia(v) {
    reverse({ lat: v.lat, lon: v.lon }).then(function (r) {
      if (!r || !v.via) return;
      v.name = ('Via ' + r.name.replace(/^Near /, '').replace(/^\d+[A-Za-z]?\s+/, '')).slice(0, 50);
      changed(false);
    });
  }

  var markers = [];
  function renderAll(fit) {
    var st = trip.stops, n = st.length;
    $('tripName').value = trip.name || '';

    // list
    var ol = $('stops'); ol.textContent = '';
    st.forEach(function (s, i) {
      var b = badgeFor(i, n);
      var li = el('li' , s.via ? 'via' : null); li.draggable = true; li.dataset.i = i;
      li.appendChild(el('span', 'grip', '⋮⋮')).setAttribute('aria-hidden', 'true');
      li.appendChild(el('span', 'badge ' + b.cls, b.text));
      var t = el('div', 't');
      var name = el('div', 'n', s.name); name.contentEditable = 'true'; name.spellcheck = false; name.title = 'Click to rename';
      name.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } };
      name.onblur = function () { var v = name.textContent.trim().slice(0, 50); if (v && v !== s.name) { s.name = v; changed(false); } else name.textContent = s.name; };
      li.draggable = true;
      name.onmousedown = function () { li.draggable = false; };
      name.addEventListener('blur', function () { li.draggable = true; });
      t.appendChild(name);
      var pj = prevStop(i), legKm = haveRoad() ? road.at[i] - road.at[pj] : km(st[pj], s) * ROAD_FACTOR;
      for (var q = pj + 1; !haveRoad() && q < i; q++) legKm = 0;   // (straight lines: measured below)
      if (!haveRoad()) { legKm = 0; for (var q2 = pj + 1; q2 <= i; q2++) legKm += km(st[q2 - 1], st[q2]) * ROAD_FACTOR; }
      t.appendChild(el('div', 'd', s.via ? 'Through point · drag it on the map, click it to remove' :
        i === 0 ? 'Start' : ((haveRoad() ? '' : 'about ') + fmtKm(legKm) + ' from ' + badgeFor(pj, n).text + (i === n - 1 ? ' · destination' : ''))));
      t.onclick = function (e) { if (e.target !== name) map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(map.getZoom(), 12) }); };
      li.appendChild(t);
      var btns = el('div', 'btns');
      function ib(label, aria, fn, hide) { var x = el('button', 'icon', label); x.setAttribute('aria-label', aria); x.title = aria; if (hide) x.style.visibility = 'hidden'; x.onclick = fn; btns.appendChild(x); }
      ib('↑', 'Move up', function () { moveStop(i, i - 1); }, i === 0);
      ib('↓', 'Move down', function () { moveStop(i, i + 1); }, i === n - 1);
      ib('✕', 'Remove', function () { removeStop(i); });
      li.appendChild(btns);
      // drag to reorder
      li.addEventListener('dragstart', function (e) { li.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
      li.addEventListener('dragend', function () { li.classList.remove('drag'); });
      li.addEventListener('dragover', function (e) { e.preventDefault(); li.classList.add('over'); });
      li.addEventListener('dragleave', function () { li.classList.remove('over'); });
      li.addEventListener('drop', function (e) { e.preventDefault(); li.classList.remove('over'); var from = +e.dataTransfer.getData('text/plain'); moveStop(from, i); });
      ol.appendChild(li);
    });
    $('stopsEmpty').hidden = n > 0;
    if (n === 1) { $('stopsEmpty').hidden = false; $('stopsEmpty').textContent = 'Now add where you’re going: search, pick a place type, or click the map.'; }
    else $('stopsEmpty').textContent = 'Search above, pick a place type, or click the map to add your start, stops and destination.';

    // totals
    var total = 0; for (var i = 1; i < n; i++) total += km(st[i - 1], st[i]);
    var roadKm = total * ROAD_FACTOR, real = haveRoad();
    var nStops = st.filter(function (s, k) { return k > 0 && k < n - 1 && !s.via; }).length;
    var nVia = st.filter(function (s) { return s.via; }).length;
    var tot = $('totals');
    tot.hidden = n < 2;
    if (n >= 2) {
      tot.innerHTML = '';
      var line = el('div');
      if (real) { line.appendChild(el('b', null, fmtKm(road.km))); line.appendChild(document.createTextNode(' · ' + fmtTime(road.h) + ' of driving')); }
      else { line.appendChild(el('b', null, 'About ' + fmtKm(roadKm))); line.appendChild(document.createTextNode(' · about ' + fmtTime(roadKm / AVG_KMH) + ' of driving')); }
      tot.appendChild(line);
      var bits = [];
      if (nStops) bits.push(nStops + (nStops === 1 ? ' stop' : ' stops') + ' on the way');
      if (nVia) bits.push(nVia + (nVia === 1 ? ' through point' : ' through points'));
      bits.push(real ? 'Drag the blue line to take other roads.' :
        roadState === 'busy' ? 'Finding the road route…' :
        (roadState ? roadState + ' ' : '') + 'Straight lines; an estimate.');
      tot.appendChild(el('span', 'est', bits.join(' · ')));
    }

    // buttons
    $('send').disabled = n < 1;
    $('save').disabled = n < 1;
    $('gpx').disabled = n < 1;
    $('clear').disabled = n < 1 && !trip.name;
    $('send').textContent = n === 1 ? 'Send to phone (drive here)' : 'Send to phone';

    // map
    if (!mapReady) return;
    map.getSource('route').setData({ type: 'FeatureCollection', features: n < 2 ? [] : haveRoad() ?
      [{ type: 'Feature', properties: { est: false }, geometry: { type: 'LineString', coordinates: road.coords } }] :
      [{ type: 'Feature', properties: { est: true }, geometry: { type: 'LineString', coordinates: st.map(function (s) { return [s.lon, s.lat]; }) } }] });
    markers.forEach(function (m) { m.remove(); }); markers = [];
    st.forEach(function (s, i) {
      var b = badgeFor(i, n), d = el('div', 'mk ' + b.cls, b.text);
      d.title = s.via ? s.name + ' (drag to move, click to remove)' : s.name + ' (drag to move)';
      var m = new maplibregl.Marker({ element: d, draggable: true }).setLngLat([s.lon, s.lat]).addTo(map);
      var dragged = false;
      m.on('dragstart', function () { dragged = true; });
      d.addEventListener('click', function (e) {
        e.stopPropagation();
        if (s.via && !dragged && Date.now() - justPulled > 400) { removeStop(trip.stops.indexOf(s)); return; }
        dragged = false;
      });
      m.on('dragend', function () {
        var ll = m.getLngLat(); s.lat = ll.lat; s.lon = ll.lng;
        setTimeout(function () { dragged = false; }, 300);
        if (s.via) { changed(false); nameVia(s); return; }
        s.name = 'Moved pin';
        changed(false);
        reverse({ lat: s.lat, lon: s.lon }).then(function (r) { if (r && s.name === 'Moved pin') { s.name = r.name; changed(false); } });
      });
      markers.push(m);
    });
    if (fit && n) {
      if (n === 1) map.easeTo({ center: [st[0].lon, st[0].lat], zoom: Math.max(map.getZoom(), 9) });
      else {
        var bb = new maplibregl.LngLatBounds();
        st.forEach(function (s) { bb.extend([s.lon, s.lat]); });
        map.fitBounds(bb, { padding: 70, maxZoom: 13, duration: 600 });
      }
    }
    renderSaved();
  }

  $('tripName').addEventListener('input', function () { trip.name = this.value; store('orbit-plan-draft', Object.assign({ id: savedId }, trip)); });

  $('myLoc').onclick = function () {
    if (!navigator.geolocation) { toast('Your browser can’t share your location.'); return; }
    toast('Finding you…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var p = { lat: pos.coords.latitude, lon: pos.coords.longitude, name: 'My location' };
      addStop(p, 'start');
      reverse(p).then(function (r) { if (r && trip.stops[0] && trip.stops[0].name === 'My location') { trip.stops[0].name = r.name; changed(false); } });
    }, function () { toast('Location wasn’t shared. Search for your start instead.'); }, { timeout: 15000, maximumAge: 60000 });
  };

  /* ---------- search ---------- */
  var qSeq = 0, qTimer = null, qItems = [], qOn = -1;
  var q = $('q'), qList = $('qResults');
  q.addEventListener('input', function () {
    clearTimeout(qTimer);
    var text = q.value.trim();
    if (text.length < 2) { closeResults(); return; }
    qTimer = setTimeout(function () { runSearch(text); }, 280);
  });
  q.addEventListener('keydown', function (e) {
    if (qList.hidden) { if (e.key === 'Enter' && q.value.trim().length >= 2) runSearch(q.value.trim(), true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setOn(Math.min(qOn + 1, qItems.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOn(Math.max(qOn - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); pickResult(qItems[qOn >= 0 ? qOn : 0]); }
    else if (e.key === 'Escape') closeResults();
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search')) closeResults(); });
  function setOn(i) { qOn = i; Array.prototype.forEach.call(qList.children, function (li, k) { li.classList.toggle('on', k === i); }); }
  function closeResults() { qList.hidden = true; qOn = -1; }

  function looksLikeBC(text, center) {
    if (/\b(bc|b\.c\.|british columbia)\b/i.test(text)) return true;
    return center.lng > -140 && center.lng < -113.8 && center.lat > 48.2 && center.lat < 60.2;
  }

  /* Coordinates typed into the search box, in any of the usual forms:
   *   54.5165, -128.5990        54.5165 N 128.5990 W
   *   54°30'59" N 128°35'56" W  54 30.990 N, 128 35.940 W   (also with N/W first)
   * Returns [] if the text isn't coordinates. With no N/S/E/W and a positive second
   * number, "west" is offered first, since Orbit's maps cover Canada and the US. */
  function parseCoords(text) {
    var t = text.trim().toUpperCase().replace(/[′’‘`]/g, "'").replace(/[″”“]/g, '"').replace(/º/g, '°');
    if (!/^[NSEW\s\d.,;°'"+\-:DMS]+$/.test(t) || !/\d/.test(t)) return [];
    var tokens = t.match(/[NSEW](?![A-Z])|[+\-]?\d+(?:\.\d+)?/g) || [];
    var groups = [[]], hemi = [null, null], g = 0;
    tokens.forEach(function (tok) {
      if (/^[NSEW]$/.test(tok)) {
        if (!groups[g].length) hemi[g] = tok;                                   // "N 54 30"
        else if (hemi[g] == null) { hemi[g] = tok; if (g === 0) { g = 1; groups.push([]); } }   // "54 30 N"
        else if (g === 0) { g = 1; groups.push([]); hemi[1] = tok; }            // "N54 30 W128"
      } else groups[g].push(parseFloat(tok));
    });
    if (groups.length === 1) {            // no letters: split the numbers in half
      var n = groups[0];
      if (n.length !== 2 && n.length !== 4 && n.length !== 6) return [];
      groups = [n.slice(0, n.length / 2), n.slice(n.length / 2)];
    }
    if (groups[1] === undefined || !groups[0].length || !groups[1].length) return [];
    function deg(a) {
      if (a.length > 3) return NaN;
      var sign = a[0] < 0 || Object.is(a[0], -0) ? -1 : 1, d = Math.abs(a[0]), m = a[1] || 0, sec = a[2] || 0;
      if (m >= 60 || sec >= 60 || (a.length > 1 && d % 1)) return NaN;
      return sign * (d + m / 60 + sec / 3600);
    }
    var a = deg(groups[0]), b = deg(groups[1]);
    if (!isFinite(a) || !isFinite(b)) return [];
    if (hemi[0] === 'E' || hemi[0] === 'W' || hemi[1] === 'N' || hemi[1] === 'S') { var x = a; a = b; b = x; x = hemi[0]; hemi[0] = hemi[1]; hemi[1] = x; }
    if (hemi[0] === 'S') a = -Math.abs(a);
    if (hemi[1] === 'W') b = -Math.abs(b);
    if (hemi[1] === 'E') b = Math.abs(b);
    if (Math.abs(a) > 90 || Math.abs(b) > 180) return [];
    function item(lat, lon) {
      var label = Math.abs(lat).toFixed(5) + '° ' + (lat < 0 ? 'S' : 'N') + ', ' + Math.abs(lon).toFixed(5) + '° ' + (lon < 0 ? 'W' : 'E');
      return { lat: lat, lon: lon, name: label, detail: 'GPS coordinates · ' + lat.toFixed(5) + ', ' + lon.toFixed(5), zoom: 15 };
    }
    var out = [item(a, b)];
    if (!hemi[1] && b > 0) out.unshift(item(a, -b));
    return out;
  }

  function runSearch(text, pickFirst) {
    var seq = ++qSeq, c = map.getCenter();
    var coords = parseCoords(text);
    if (coords.length) {
      qItems = coords;
      if (pickFirst) { pickResult(qItems[0]); return; }
      qList.textContent = '';
      qItems.forEach(function (it, i) {
        var li = el('li'); li.setAttribute('role', 'option');
        var t = el('div', 't'); t.appendChild(el('div', 'n', it.name)); t.appendChild(el('div', 'd', it.detail));
        li.appendChild(t);
        li.onmousedown = function (e) { e.preventDefault(); pickResult(it); };
        li.onmouseenter = function () { setOn(i); };
        qList.appendChild(li);
      });
      qList.hidden = false; setOn(-1);
      return;
    }
    showResultsMsg('Searching…');
    var jobs = [photon(text, c)];
    if (/^\d/.test(text) && looksLikeBC(text, c)) jobs.push(bcGeocode(text));
    Promise.all(jobs.map(function (j) { return j.catch(function () { return []; }); })).then(function (lists) {
      if (seq !== qSeq) return;
      var bc = lists[1] || [], ph = lists[0];
      var items = bc.filter(function (x) { return x.score >= 90; }).concat(ph, bc.filter(function (x) { return x.score < 90; }));
      // drop near-duplicates
      var out = [], here = { lat: c.lat, lon: c.lng };
      items.forEach(function (it) { if (!out.some(function (o) { return o.name === it.name && km(o, it) < 0.2; })) out.push(it); });
      // when something matches nearby, far-away look-alikes are just noise
      if (out.some(function (o) { return km(here, o) < 300; })) out = out.filter(function (o) { return km(here, o) < 1500; });
      qItems = out.slice(0, 8);
      if (!qItems.length) { showResultsMsg('Nothing found. Try a town name, or click the map.'); return; }
      if (pickFirst) { pickResult(qItems[0]); return; }
      qList.textContent = '';
      qItems.forEach(function (it, i) {
        var li = el('li'); li.setAttribute('role', 'option');
        var t = el('div', 't'); t.appendChild(el('div', 'n', it.name)); t.appendChild(el('div', 'd', it.detail));
        li.appendChild(t);
        li.onmousedown = function (e) { e.preventDefault(); pickResult(it); };
        li.onmouseenter = function () { setOn(i); };
        qList.appendChild(li);
      });
      qList.hidden = false; setOn(-1);
    });
  }
  function showResultsMsg(m) { qList.textContent = ''; var li = el('li', 'msg', m); qList.appendChild(li); qList.hidden = false; qItems = []; }
  function pickResult(it) {
    if (!it) return;
    closeResults(); q.blur();
    map.easeTo({ center: [it.lon, it.lat], zoom: Math.max(map.getZoom(), it.zoom || 14) });
    var pop = showPlacePopup(it, true);
    if (/^GPS coordinates/.test(it.detail || '')) reverse(it).then(function (r) {
      if (!r) return;
      it.extra = r.name + (r.detail ? ', ' + r.detail : '');
      if (pop.isOpen()) pop.setDOMContent(popupContent(it, true, pop));
    });
  }

  function photonLabel(p) {
    var name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.city || 'Place';
    if (p.housenumber && p.street && p.name && p.name !== p.street) name = p.name;
    var where = [p.housenumber && !p.name ? null : (p.street ? [p.housenumber, p.street].filter(Boolean).join(' ') : null), p.city || p.town || p.village || p.county, p.state, p.countrycode === 'CA' || p.countrycode === 'US' ? null : p.country];
    var detail = where.filter(function (x, i) { return x && x !== name && where.indexOf(x) === i; }).join(', ');
    var kind = p.osm_value && p.osm_value !== 'yes' ? p.osm_value.replace(/_/g, ' ') : '';
    var zoom = /^(city|town|state|country|county|region)$/.test(p.type) ? 11 : /village|hamlet|locality/.test(p.osm_value || '') ? 13 : 15;
    return { name: name, detail: (detail || '') + (kind && !/^(house|residential|detached|street|city|town|village)$/.test(kind) ? (detail ? ' · ' : '') + kind : ''), zoom: zoom };
  }

  function photon(text, c) {
    var u = PHOTON + 'api/?q=' + encodeURIComponent(text) + '&limit=10&lang=en&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3) + '&location_bias_scale=0.3';
    return fetch(u).then(function (r) { return r.json(); }).then(function (d) {
      return (d.features || []).filter(function (f) { var cc = f.properties.countrycode; return !cc || cc === 'CA' || cc === 'US'; }).map(function (f) {
        var lab = photonLabel(f.properties);
        return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: lab.name, detail: lab.detail, zoom: lab.zoom, score: 80 };
      });
    });
  }

  function bcGeocode(text) {
    var u = BCGEO + 'addresses.json?addressString=' + encodeURIComponent(text.replace(/\b(\d+)(st|nd|rd|th)\b/gi, '$1')) + '&maxResults=5&minScore=65&echo=false&autoComplete=true&outputSRS=4326';
    return fetch(u).then(function (r) { return r.json(); }).then(function (d) {
      return (d.features || []).filter(function (f) { return f.properties.matchPrecision !== 'PROVINCE'; }).map(function (f) {
        var p = f.properties, full = p.fullAddress || '';
        var parts = full.split(', ');
        return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: parts[0], detail: parts.slice(1).join(', '), zoom: p.matchPrecision === 'CIVIC_NUMBER' ? 17 : 14, score: p.score };
      });
    });
  }

  function reverse(p) {
    var inBC = p.lon > -139.1 && p.lon < -114 && p.lat > 48.3 && p.lat < 60;
    var bc = inBC ? fetch(BCGEO + 'sites/nearest.json?point=' + p.lon.toFixed(6) + ',' + p.lat.toFixed(6) + '&maxDistance=120&outputSRS=4326')
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var a = d && d.properties;
        if (!a || !a.localityName) return null;
        var street = a.streetAddress || [a.civicNumber, a.streetName, a.streetType].filter(Boolean).join(' ');
        var town = a.localityName + ', BC';
        if (a.siteName) return { name: a.siteName, detail: street ? street + ', ' + town : town };
        if (street) return { name: street, detail: town };
        return null;
      }).catch(function () { return null; }) : Promise.resolve(null);
    return bc.then(function (hit) {
      if (hit) return hit;
      return fetch(PHOTON + 'reverse?lat=' + p.lat.toFixed(6) + '&lon=' + p.lon.toFixed(6) + '&limit=1&lang=en').then(function (r) { return r.json(); }).then(function (d) {
        var f = d.features && d.features[0]; if (!f) return null;
        var near = km(p, { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] });
        var lab = photonLabel(f.properties);
        if (near > 0.3) return { name: 'Near ' + lab.name, detail: lab.detail };
        return { name: lab.name, detail: lab.detail };
      }).catch(function () { return null; });
    });
  }

  /* ---------- place types ----------
   * Places come from plan/places/<region>.txt.gz: the same places as the app's offline
   * search (OpenStreetMap, Overture businesses, BC rec sites), one small file per region,
   * plus approved driver reports from spots.orbitgps.ca. No outside lookup service.
   */
  var CATS = [
    { id: 'fuel', code: 'f', label: '⛽ Gas', one: 'Gas station' },
    { id: 'food', code: 'r', label: '🍔 Food', one: 'Restaurant' },
    { id: 'coffee', code: 'c', label: '☕ Coffee', one: 'Café' },
    { id: 'grocery', code: 'g', label: '🛒 Groceries', one: 'Grocery store' },
    { id: 'rest', code: 'a', label: '🅿 Rest areas', one: 'Rest area', spots: ['rest_area'] },
    { id: 'camp', code: 'm', label: '🏕 Campgrounds', one: 'Campground' },
    { id: 'free', code: 'x', label: '🌲 Free camping', one: 'Free camping', spots: ['free_camping', 'overnight_ok', 'no_overnight'] },
    { id: 'sleep', code: 'h', label: '🛏 Hotels', one: 'Hotel' },
    { id: 'dump', code: 'd', label: '🚽 Sani dumps', one: 'Sani dump', spots: ['sani_dump'] },
    { id: 'water', code: 'w', label: '💧 Fresh water', one: 'Fresh water', spots: ['potable_water'] },
    { id: 'propane', code: 'p', label: '🔥 Propane', one: 'Propane', spots: ['propane'] },
    { id: 'ev', code: 'e', label: '🔌 EV charging', one: 'EV charging' }
  ];
  var SPOT_LABEL = { overnight_ok: 'Overnight parking OK', no_overnight: 'No overnight parking', free_camping: 'Free camping', rest_area: 'Rest area', sani_dump: 'Sani dump', potable_water: 'Fresh water', propane: 'Propane' };
  var SPOT_LABEL_VALUES = Object.keys(SPOT_LABEL).map(function (k) { return SPOT_LABEL[k]; });
  var FEATURE_LABEL = { big_rigs: 'big rigs OK', toilets: 'toilets', cell: 'cell signal', costs: 'costs money' };
  var PLACES = params.get('places') || new URL('places/', location.href).href;
  var MAX_SHOWN = 60;
  var spotsCache = null, catSeq = 0, foundItems = [], activeCat = null;
  var placeFiles = {};   // region id → Promise of [{c, lat, lon, name, detail}]

  var where = store('orbit-plan-where') || { mode: 'center', km: 25 };
  if ([5, 10, 25, 50, 100].indexOf(where.km) < 0) where.km = 25;

  CATS.forEach(function (c) {
    var b = el('button', null, c.label); b.dataset.id = c.id;
    b.onclick = function () { if (activeCat === c.id) closeFound(); else findCategory(c); };
    $('cats').appendChild(b);
  });
  $('foundClose').onclick = closeFound;

  // "Search: near the middle of the map / along my trip · within N km"
  function renderWhere() {
    var hasTrip = trip.stops.length >= 2;
    var mode = where.mode === 'trip' && hasTrip ? 'trip' : 'center';
    Array.prototype.forEach.call(document.querySelectorAll('#where [data-mode]'), function (b) {
      b.classList.toggle('on', b.dataset.mode === mode);
      if (b.dataset.mode === 'trip') { b.disabled = !hasTrip; b.title = hasTrip ? '' : 'Add a start and a destination first'; }
    });
    $('whereKm').value = String(where.km);
    $('whereKmLabel').textContent = mode === 'trip' ? 'of the route' : 'of the middle';
    return mode;
  }
  Array.prototype.forEach.call(document.querySelectorAll('#where [data-mode]'), function (b) {
    b.onclick = function () { where.mode = b.dataset.mode; store('orbit-plan-where', where); renderWhere(); rerunCategory(); };
  });
  $('whereKm').onchange = function () { where.km = +this.value; store('orbit-plan-where', where); rerunCategory(); };
  renderWhere();
  function rerunCategory() { var c = CATS.find(function (x) { return x.id === activeCat; }); if (c) findCategory(c); }

  function closeFound() {
    activeCat = null; catSeq++;
    $('found').hidden = true; foundItems = [];
    Array.prototype.forEach.call($('cats').children, function (b) { b.classList.remove('on'); });
    if (map.getSource('found')) map.getSource('found').setData(emptyFC());
    if (map.getSource('area')) map.getSource('area').setData(emptyFC());
  }

  function getSpots() {
    if (spotsCache) return Promise.resolve(spotsCache);
    return fetch(SPOTS).then(function (r) { return r.json(); }).then(function (d) { spotsCache = d.spots || []; return spotsCache; }).catch(function () { return []; });
  }

  /* gzip text, whether or not the web server already unzipped it on the way */
  function readText(resp) {
    return resp.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf);
      if (b[0] === 0x1f && b[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
        return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      }
      return new TextDecoder().decode(b);
    });
  }

  function loadPlaces(id) {
    if (!placeFiles[id]) {
      placeFiles[id] = fetch(PLACES + id + '.txt.gz').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return readText(r);
      }).then(function (text) {
        var out = [], lines = text.split('\n');
        if (!/^orbit-places 1 /.test(lines[0])) throw new Error('not a places file');
        for (var i = 1; i < lines.length; i++) {
          var p = lines[i].split('|');
          if (p.length < 4) continue;
          out.push({ c: p[0], lat: +p[1], lon: +p[2], name: p[3], detail: p[4] || '' });
        }
        return out;
      }).catch(function (e) { console.warn('places ' + id, e); delete placeFiles[id]; return null; });
    }
    return placeFiles[id];
  }

  /* --- distance from a point to the trip's line (stops joined in order) --- */
  function toXY(p, lat0) { var r = Math.PI / 180; return [p.lon * r * Math.cos(lat0 * r) * 6371, p.lat * r * 6371]; }
  function alongTrip(p, stops) {
    var best = { off: Infinity, along: 0 }, run = 0;
    for (var i = 1; i < stops.length; i++) {
      var a = stops[i - 1], b = stops[i], lat0 = (a.lat + b.lat) / 2;
      var A = toXY(a, lat0), B = toXY(b, lat0), P = toXY(p, lat0);
      var dx = B[0] - A[0], dy = B[1] - A[1], len2 = dx * dx + dy * dy;
      var t = len2 ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / len2)) : 0;
      var ox = A[0] + t * dx - P[0], oy = A[1] + t * dy - P[1], off = Math.sqrt(ox * ox + oy * oy);
      var seg = Math.sqrt(len2);
      if (off < best.off) best = { off: off, along: run + t * seg };
      run += seg;
    }
    return best;
  }
  /** At most ~800 points of a long route line (for measuring how far places are off it). */
  function thin(c) { var k = Math.ceil(c.length / 800); if (k <= 1) return c; var o = []; for (var i = 0; i < c.length; i += k) o.push(c[i]); o.push(c[c.length - 1]); return o; }
  function circle(c, r) {
    var pts = [];
    for (var i = 0; i <= 64; i++) {
      var a = i / 64 * 2 * Math.PI;
      pts.push([c.lon + r / (111.32 * Math.cos(c.lat * Math.PI / 180)) * Math.cos(a), c.lat + r / 110.57 * Math.sin(a)]);
    }
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } };
  }

  function findCategory(c) {
    var seq = ++catSeq; activeCat = c.id;
    Array.prototype.forEach.call($('cats').children, function (b) { b.classList.toggle('on', b.dataset.id === c.id); });
    var mode = renderWhere(), R = where.km;
    var mc = map.getCenter(), center = { lat: mc.lat, lon: mc.lng };
    var stops = trip.stops.slice();
    $('found').hidden = false;
    $('foundTitle').textContent = c.label.replace(/^\S+\s/, '');
    $('foundNote').textContent = 'Looking…';
    $('foundList').textContent = '';

    // area searched, as a box, to pick the region files and pre-filter
    var dLat = R / 110.57, box;
    if (mode === 'trip') {
      box = [180, 90, -180, -90];
      stops.forEach(function (s) { box[0] = Math.min(box[0], s.lon); box[1] = Math.min(box[1], s.lat); box[2] = Math.max(box[2], s.lon); box[3] = Math.max(box[3], s.lat); });
      if (haveRoad()) road.coords.forEach(function (c) { box[0] = Math.min(box[0], c[0]); box[1] = Math.min(box[1], c[1]); box[2] = Math.max(box[2], c[0]); box[3] = Math.max(box[3], c[1]); });
      var dLon = R / (111.32 * Math.cos(Math.max(Math.abs(box[1]), Math.abs(box[3])) * Math.PI / 180));
      box = [box[0] - dLon, box[1] - dLat, box[2] + dLon, box[3] + dLat];
    } else {
      var dl = R / (111.32 * Math.cos(center.lat * Math.PI / 180));
      box = [center.lon - dl, center.lat - dLat, center.lon + dl, center.lat + dLat];
    }
    if (map.getSource('area')) map.getSource('area').setData(mode === 'center' ? { type: 'FeatureCollection', features: [circle(center, R)] } : emptyFC());

    var ids = regions.filter(function (r) { return overlaps(r.bbox, box); }).map(function (r) { return r.id; });
    function inBox(p) { return p.lon >= box[0] && p.lon <= box[2] && p.lat >= box[1] && p.lat <= box[3]; }
    var linePts = haveRoad() ? thin(road.coords).map(function (c) { return { lon: c[0], lat: c[1] }; }) : stops;
    var alongFactor = haveRoad() ? 1 : ROAD_FACTOR;
    function measure(it) {
      if (mode === 'trip') { var a = alongTrip(it, linePts); it.off = a.off; it.along = a.along; return a.off <= R; }
      it.dist = km(center, it); return it.dist <= R;
    }

    var fileJob = Promise.all(ids.map(loadPlaces)).then(function (lists) {
      var missing = lists.filter(function (l) { return l === null; }).length, out = [];
      lists.forEach(function (l) {
        (l || []).forEach(function (p) {
          if (p.c !== c.code || !inBox(p)) return;
          var it = { lat: p.lat, lon: p.lon, name: p.name || c.one, detail: p.detail };
          if (measure(it)) out.push(it);
        });
      });
      return { items: out, missing: missing, total: ids.length };
    });
    var spotJob = c.spots ? getSpots().then(function (all) {
      return all.filter(function (s) { return c.spots.indexOf(s.t) >= 0 && inBox(s); }).map(function (s) {
        var feats = (s.f || '').split(',').filter(Boolean).map(function (f) { return FEATURE_LABEL[f] || f.replace(/_/g, ' '); });
        var extra = [s.n, feats.length ? 'Has: ' + feats.join(', ') : '', s.up ? '👍 ' + s.up : ''].filter(Boolean).join(' · ');
        return { lat: s.lat, lon: s.lon, name: SPOT_LABEL[s.t] || 'Reported spot', detail: 'Reported by Orbit GPS drivers', extra: extra, warn: s.t === 'no_overnight' };
      }).filter(measure);
    }) : Promise.resolve([]);

    Promise.all([fileJob, spotJob]).then(function (res) {
      if (seq !== catSeq) return;
      var items = res[1].concat(res[0].items);
      // one pin per place: the same name within 60 m, or a plain "Sani dump" within 400 m of a named one
      var plain = function (n) { return n.toLowerCase() === c.one.toLowerCase() || SPOT_LABEL_VALUES.indexOf(n) >= 0; };
      var uniq = [];
      items.forEach(function (it) {
        for (var k = 0; k < uniq.length; k++) {
          var u = uniq[k], d = km(u, it);
          if ((u.name === it.name && d < 0.06) || (d < 0.4 && (plain(it.name) || plain(u.name)))) {
            if (plain(u.name) && !plain(it.name) && !u.extra) uniq[k] = it;   // keep the named one (reports keep their notes)
            return;
          }
        }
        uniq.push(it);
      });
      uniq.sort(mode === 'trip' ? function (a, b) { return a.along - b.along; } : function (a, b) { return a.dist - b.dist; });
      var count = uniq.length;
      foundItems = uniq.slice(0, MAX_SHOWN);

      var note;
      if (!regions.length) note = 'The map files haven’t loaded, so places can’t be looked up yet.';
      else if (!ids.length) note = 'Orbit GPS has no map of this area.';
      else if (!count) note = res[0].missing === res[0].total ? 'Places couldn’t be loaded. Check your connection and try again.' :
        'None within ' + R + ' km ' + (mode === 'trip' ? 'of your trip.' : 'of the middle of the map.') + ' Try a bigger distance' + (mode === 'center' ? ' or move the map.' : '.');
      else note = count + (count === 1 ? ' place' : ' places') + ' within ' + R + ' km ' +
        (mode === 'trip' ? 'of your trip, in the order you’ll pass them' : 'of the middle of the map, nearest first') +
        (count > MAX_SHOWN ? ' (showing the first ' + MAX_SHOWN + ')' : '') + '.';
      if (count && res[0].missing) note += ' Some of this area couldn’t be loaded.';
      $('foundNote').textContent = note;

      var list = $('foundList'); list.textContent = '';
      foundItems.forEach(function (it, i) {
        var li = el('li');
        li.appendChild(el('span', 'num' + (it.warn ? ' warn' : ''), String(i + 1)));
        var t = el('div', 't'); t.appendChild(el('div', 'n', it.name));
        var where_ = mode === 'trip' ? fmtKm(it.along * alongFactor) + ' along · ' + (it.off < 0.5 ? 'on the way' : fmtKm(it.off) + ' off the way') : fmtKm(it.dist);
        t.appendChild(el('div', 'd', [where_, it.detail].filter(Boolean).join(' · ')));
        li.appendChild(t);
        var add = el('button', 'add', '+ Add'); add.title = 'Add to trip';
        add.onclick = function (e) { e.stopPropagation(); addStop(it, trip.stops.length >= 2 ? 'best' : 'end'); toast('Added ' + it.name); };
        li.appendChild(add);
        li.onclick = function () { map.easeTo({ center: [it.lon, it.lat], zoom: Math.max(map.getZoom(), 13) }); showPlacePopup(it, true); };
        list.appendChild(li);
      });
      map.getSource('found').setData({
        type: 'FeatureCollection', features: foundItems.map(function (it, i) {
          return { type: 'Feature', properties: { n: i + 1, warn: !!it.warn }, geometry: { type: 'Point', coordinates: [it.lon, it.lat] } };
        })
      });
      if (foundItems.length && mode === 'center') {
        var bb = new maplibregl.LngLatBounds([center.lon, center.lat], [center.lon, center.lat]);
        foundItems.slice(0, 10).forEach(function (it) { bb.extend([it.lon, it.lat]); });
        map.fitBounds(bb, { padding: 60, maxZoom: 14, duration: 500 });
      }
    });
  }

  /* ---------- send / save / gpx ---------- */
  function tripLink() { return TRIP_PAGE + '#d=' + OrbitTrip.encode(trip); }

  $('send').onclick = function () {
    var link = tripLink();
    var qr = qrcode(0, 'M'); qr.addData(link, 'Byte'); qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true });
    $('tripLink').value = link;
    $('modalTitle').textContent = trip.name ? 'Send “' + trip.name + '” to your phone' : 'Send to your phone';
    $('modal').hidden = false;
    $('copyLink').focus();
  };
  function closeModal() { $('modal').hidden = true; }
  $('modalClose').onclick = closeModal;
  $('modal').addEventListener('click', function (e) { if (e.target === this) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
  $('copyLink').onclick = function () {
    var v = $('tripLink').value;
    (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('Link copied'); }, function () { $('tripLink').select(); document.execCommand('copy'); toast('Link copied'); });
  };

  $('gpx').onclick = function () {
    var blob = new Blob([OrbitTrip.gpx(trip, haveRoad() ? road.coords : null)], { type: 'application/gpx+xml' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (trip.name || 'orbit-trip').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.gpx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };

  function savedTrips() { return store('orbit-plan-saved') || []; }
  $('save').onclick = function () {
    var list = savedTrips();
    if (!trip.name) {
      var last = trip.stops[trip.stops.length - 1];
      trip.name = trip.stops.length > 1 ? 'Trip to ' + last.name : last.name;
      $('tripName').value = trip.name;
    }
    var rec = { id: savedId || ('t' + Date.now()), name: trip.name, stops: trip.stops.map(function (s) { return { lat: s.lat, lon: s.lon, name: s.name }; }), saved: Date.now() };
    savedId = rec.id;
    list = list.filter(function (t) { return t.id !== rec.id; });
    list.unshift(rec);
    store('orbit-plan-saved', list.slice(0, 50));
    changed(false);
    toast('Saved “' + rec.name + '”');
  };
  $('clear').onclick = function () {
    trip = { name: '', stops: [] }; savedId = null;
    closeFound(); if (popup) popup.remove();
    changed(false);
  };

  function renderSaved() {
    var list = savedTrips(), ul = $('saved');
    $('savedSec').hidden = !list.length;
    ul.textContent = '';
    list.forEach(function (t) {
      var li = el('li');
      var open = el('button', 'open');
      open.appendChild(el('b', null, t.name || 'Untitled trip'));
      open.appendChild(el('span', null, t.stops.length + (t.stops.length === 1 ? ' stop' : ' stops') + ' · saved ' + new Date(t.saved).toLocaleDateString()));
      open.onclick = function () {
        trip = { name: t.name, stops: t.stops.map(function (s) { return Object.assign({}, s); }) }; savedId = t.id;
        changed(true);
      };
      li.appendChild(open);
      var del = el('button', 'icon', '✕'); del.setAttribute('aria-label', 'Delete ' + (t.name || 'trip')); del.title = 'Delete';
      del.onclick = function () {
        if (!confirm('Delete “' + (t.name || 'this trip') + '”?')) return;
        store('orbit-plan-saved', savedTrips().filter(function (x) { return x.id !== t.id; }));
        if (savedId === t.id) savedId = null;
        renderSaved();
      };
      li.appendChild(del);
      ul.appendChild(li);
    });
  }

  /* Opening the planner with a trip link (e.g. "Edit on a computer" from the phone page). */
  var incoming = OrbitTrip.fromLocation(location);
  if (incoming) {
    try { var t = OrbitTrip.decode(incoming); trip = { name: t.name, stops: t.stops }; savedId = null; planRoad(); store('orbit-plan-draft', trip); history.replaceState(null, '', location.pathname + location.search); }
    catch (e) { setTimeout(function () { toast(e.message); }, 300); }
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(m) { var t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600); }

  renderAll(false);

  window.orbitPlan = { map: map, trip: function () { return trip; }, addStop: addStop, regions: function () { return regions; }, loaded: function () { return Object.keys(loaded); }, regionAt: regionAt };
})();
