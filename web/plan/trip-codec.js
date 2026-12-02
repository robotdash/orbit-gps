/* Orbit GPS trip format, shared by the planner (/plan/) and the phone page (/trip/).
 *
 * A trip travels as   https://orbitgps.ca/trip/#d=<payload>
 * and the app opens   orbitgps://trip?d=<payload>
 *
 * payload = "1" + base64url(UTF-8 text), where the text is lines joined by "\n":
 *   line 1: trip name (may be empty)
 *   then one line per stop, first = start, last = destination:
 *     lat,lon,name          (5 decimals, ~1 m; the name may contain commas)
 *   A name starting with "~" marks a through point: the route passes there but it isn't a
 *   stop (made by dragging the route line in the planner). Ordinary names never start with "~".
 * The leading "1" is the format version.
 */
(function (root) {
  'use strict';
  var VERSION = '1';
  var MAX_STOPS = 25;

  function clean(s, max) {
    return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 60);
  }

  function toB64url(text) {
    var bytes = new TextEncoder().encode(text), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromB64url(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encode(trip) {
    var lines = [clean(trip.name, 60)];
    (trip.stops || []).slice(0, MAX_STOPS).forEach(function (s) {
      var nm = clean(s.name, 50).replace(/^~+\s*/, '');
      lines.push(Number(s.lat).toFixed(5) + ',' + Number(s.lon).toFixed(5) + ',' + (s.via ? '~' : '') + nm);
    });
    return VERSION + toB64url(lines.join('\n'));
  }

  function decode(payload) {
    payload = String(payload || '').trim();
    if (payload.charAt(0) !== VERSION) throw new Error('This trip link is from a newer version of Orbit GPS.');
    var lines = fromB64url(payload.slice(1)).split('\n');
    var stops = [];
    for (var i = 1; i < lines.length && stops.length < MAX_STOPS; i++) {
      var p = lines[i].split(',');
      var lat = parseFloat(p[0]), lon = parseFloat(p[1]);
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      var nm = p.slice(2).join(','), via = nm.charAt(0) === '~';
      var stop = { lat: lat, lon: lon, name: clean(via ? nm.slice(1) : nm, 50) };
      if (via) stop.via = true;
      stops.push(stop);
    }
    if (stops.length < 1) throw new Error('This trip link has no stops in it.');
    return { name: clean(lines[0], 60), stops: stops };
  }

  /* Read the payload from a page address: "#d=..." (preferred) or "?d=...". */
  function fromLocation(loc) {
    var m = /[#&?]d=([A-Za-z0-9_-]+)/.exec((loc.hash || '') + '&' + (loc.search || ''));
    return m ? m[1] : null;
  }

  /** GPX: stops as waypoints, the route (stops + through points), and the road line as a track when known. */
  function gpx(trip, line) {
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    var name = trip.name || 'Orbit GPS trip';
    var pts = trip.stops.map(function (s, i) {
      var n = s.name || ('Stop ' + (i + 1));
      return { lat: s.lat.toFixed(6), lon: s.lon.toFixed(6), name: esc(n), via: !!s.via };
    });
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<gpx version="1.1" creator="Orbit GPS trip planner (orbitgps.ca)" xmlns="http://www.topografix.com/GPX/1/1">\n' +
      '  <metadata><name>' + esc(name) + '</name></metadata>\n' +
      pts.filter(function (p) { return !p.via; }).map(function (p) { return '  <wpt lat="' + p.lat + '" lon="' + p.lon + '"><name>' + p.name + '</name></wpt>\n'; }).join('') +
      '  <rte>\n    <name>' + esc(name) + '</name>\n' +
      pts.map(function (p) { return '    <rtept lat="' + p.lat + '" lon="' + p.lon + '"><name>' + p.name + '</name></rtept>\n'; }).join('') +
      '  </rte>\n' +
      (line && line.length > 1 ? '  <trk>\n    <name>' + esc(name) + '</name>\n    <trkseg>\n' +
        line.map(function (c) { return '      <trkpt lat="' + c[1].toFixed(6) + '" lon="' + c[0].toFixed(6) + '"/>\n'; }).join('') +
        '    </trkseg>\n  </trk>\n' : '') +
      '</gpx>\n';
  }

  root.OrbitTrip = { encode: encode, decode: decode, fromLocation: fromLocation, gpx: gpx, MAX_STOPS: MAX_STOPS };
})(this);
