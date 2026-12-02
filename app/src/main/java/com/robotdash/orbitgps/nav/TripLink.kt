package com.robotdash.orbitgps.nav

/**
 * A trip sent from the trip planner at orbitgps.ca/plan/ (QR code or link).
 *
 * Links:  orbitgps://trip?d=PAYLOAD   (from the "Open in Orbit GPS" button)
 *         https://orbitgps.ca/trip/#d=PAYLOAD   (the QR code / shared link)
 *
 * PAYLOAD = "1" + base64url(UTF-8 text). Text lines: the trip name (may be empty),
 * then one "lat,lon,name" per stop; the first stop is the start, the last the destination.
 * A name starting with "~" marks a through point: the route passes there without stopping
 * (made by dragging the route in the planner).
 * Same format as plan/trip-codec.js on the website.
 */
data class TripLink(val name: String, val stops: List<Stop>) {

    data class Stop(val pt: Pt, val name: String, val through: Boolean = false)

    companion object {
        const val MAX_STOPS = 25

        /** The payload in a trip link, or null when [uri] isn't one. */
        fun payloadOf(uri: String): String? {
            val u = uri.trim()
            val isTrip = u.startsWith("orbitgps://trip", ignoreCase = true) ||
                Regex("^https?://(www\\.)?orbitgps\\.ca/trip", RegexOption.IGNORE_CASE).containsMatchIn(u)
            if (!isTrip) return null
            return Regex("[#?&]d=([A-Za-z0-9_-]+)").find(u)?.groupValues?.get(1)
        }

        fun parse(uri: String): TripLink? = payloadOf(uri)?.let { decode(it) }

        fun decode(payload: String): TripLink? {
            if (payload.length < 2 || payload[0] != '1') return null
            val text = try {
                String(java.util.Base64.getUrlDecoder().decode(payload.substring(1)), Charsets.UTF_8)
            } catch (_: IllegalArgumentException) { return null }
            val lines = text.split('\n')
            val stops = ArrayList<Stop>()
            for (line in lines.drop(1)) {
                if (stops.size >= MAX_STOPS) break
                val parts = line.split(',')
                if (parts.size < 2) continue
                val lat = parts[0].trim().toDoubleOrNull() ?: continue
                val lon = parts[1].trim().toDoubleOrNull() ?: continue
                if (lat !in -90.0..90.0 || lon !in -180.0..180.0) continue
                val name = parts.drop(2).joinToString(",")
                val through = name.startsWith("~")
                stops += Stop(Pt(lat, lon), clean(name.removePrefix("~"), 50), through)
            }
            // A through point can't start or end a trip.
            if (stops.isNotEmpty()) { stops[0] = stops[0].copy(through = false); stops[stops.lastIndex] = stops.last().copy(through = false) }
            if (stops.isEmpty()) return null
            return TripLink(clean(lines[0], 60), stops)
        }

        private fun clean(s: String, max: Int) = s.replace(Regex("\\s+"), " ").trim().take(max)
    }
}
