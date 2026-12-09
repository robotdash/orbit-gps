package com.robotdash.orbitgps

import com.robotdash.orbitgps.nav.Geo
import com.robotdash.orbitgps.nav.Pt
import com.robotdash.orbitgps.search.Category
import com.robotdash.orbitgps.search.Place
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Online backup for places that aren't downloaded (Dec 9: Google's reviewers said "Navigate to
 * Googleplex" on a fresh install with no maps, and Orbit had nothing to search or route with).
 *
 * Used only when the offline files can't answer, and only while Settings → "Online backup" is on:
 *  - place and address search: Photon (photon.komoot.io), OpenStreetMap data
 *  - gas, food, campgrounds… near you: Overpass API (overpass-api.de), Photon if that fails
 *  - routes: the FOSSGIS Valhalla server (valhalla1.openstreetmap.de), same engine as on the phone
 * Nothing identifies the user: no account, no ID; just the search words or the route's points.
 */
object Online {
    const val PHOTON = "https://photon.komoot.io/api/"
    const val OVERPASS = "https://overpass-api.de/api/interpreter"
    const val VALHALLA = "https://valhalla1.openstreetmap.de/route"

    /** Swapped in tests: (url, POST body or null) -> response text. */
    @Volatile var fetch: (String, String?) -> String = ::http

    private fun http(url: String, body: String?): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 8_000; c.readTimeout = 20_000
        c.setRequestProperty("User-Agent", "OrbitGPS/${BuildConfig.VERSION_NAME} (Android; https://orbitgps.ca)")
        if (body != null) {
            c.requestMethod = "POST"; c.doOutput = true
            c.setRequestProperty("Content-Type", if (url == OVERPASS) "application/x-www-form-urlencoded" else "application/json")
            c.outputStream.use { it.write(body.toByteArray()) }
        }
        val code = c.responseCode
        val text = (if (code in 200..299) c.inputStream else c.errorStream ?: c.inputStream).bufferedReader().use { it.readText() }
        // Valhalla answers "no route" with HTTP 400 and a JSON message: hand that back to be read.
        if (code !in 200..299 && !(url == VALHALLA && text.trimStart().startsWith("{"))) error("HTTP $code")
        return text
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

    /** Places and addresses matching [text], nearest to [near] first. */
    fun search(text: String, near: Pt?, limit: Int = 20): List<Place> {
        val url = PHOTON + "?q=" + enc(text) + "&limit=$limit" + (near?.let { "&lat=${it.lat}&lon=${it.lon}" } ?: "")
        return photonPlaces(fetch(url, null))
    }

    internal fun photonPlaces(json: String): List<Place> {
        val feats = JSONObject(json).optJSONArray("features") ?: return emptyList()
        return (0 until feats.length()).mapNotNull { i ->
            val f = feats.getJSONObject(i)
            val p = f.optJSONObject("properties") ?: return@mapNotNull null
            val c = f.optJSONObject("geometry")?.optJSONArray("coordinates") ?: return@mapNotNull null
            val street = listOfNotNull(p.optString("housenumber").ifBlank { null }, p.optString("street").ifBlank { null }).joinToString(" ")
            val town = p.optString("city").ifBlank { p.optString("town").ifBlank { p.optString("locality").ifBlank { p.optString("county") } } }
            val region = p.optString("state")
            val name = p.optString("name").ifBlank { street.ifBlank { return@mapNotNull null } }
            val detail = listOf(street.takeIf { it != name }, town.takeIf { it != name }, region.takeIf { it != name && it != town })
                .filter { !it.isNullOrBlank() }.joinToString(", ")
            val kind = when (p.optString("type")) { "city", "town", "village", "hamlet" -> "town"; "street" -> "street"; "house" -> if (p.has("housenumber") && !p.has("name")) "address" else "poi"; else -> "poi" }
            Place(name, kind, p.optString("osm_value").replace('_', ' '), detail, Pt(c.getDouble(1), c.getDouble(0)), 5)
        }
    }

    /** OpenStreetMap tags for a category's words ("fuel" → amenity=fuel…). */
    internal fun tags(cat: Category): List<Pair<String, String>> = cat.match.flatMap { w ->
        val v = w.replace(' ', '_')
        when (w) {
            "rest area" -> listOf("highway" to "rest_area"); "service area" -> listOf("highway" to "services")
            "propane" -> listOf("shop" to "gas"); "free camping" -> listOf("tourism" to "camp_site")
            "car repair", "tyres", "car parts" -> listOf("shop" to v)
            "supermarket", "convenience", "greengrocer", "bakery", "butcher", "chemist" -> listOf("shop" to v)
            "hotel", "motel", "guest house", "hostel", "chalet", "camp site", "caravan site", "attraction", "viewpoint",
            "museum", "artwork", "gallery", "zoo" -> listOf("tourism" to v)
            "park", "nature reserve", "resort" -> listOf("leisure" to v)
            "picnic site" -> listOf("tourism" to v)
            "monument", "memorial", "castle", "ruins", "archaeological site" -> listOf("historic" to v)
            "peak", "waterfall", "hot spring", "beach", "glacier", "volcano", "cave entrance", "arch" -> listOf("natural" to v)
            "lighthouse" -> listOf("man_made" to v)
            else -> listOf("amenity" to v)
        }
    }.distinct()

    /** Places of [cat] within [radiusM] of [near]. */
    fun nearby(cat: Category, near: Pt, radiusM: Int = 25_000, limit: Int = 60): List<Place> {
        val tags = tags(cat)
        if (tags.isEmpty()) return emptyList()
        return runCatching {
            val around = "(around:$radiusM,${near.lat},${near.lon})"
            val q = "[out:json][timeout:20];(" + tags.joinToString("") { (k, v) -> "nwr[\"$k\"=\"$v\"]$around;" } + ");out center 200;"
            overpassPlaces(fetch(OVERPASS, "data=" + enc(q)), cat)
        }.getOrElse {
            // Overpass busy: Photon, filtered to the same tags, around you.
            val d = radiusM / 111_000.0
            val url = PHOTON + "?q=" + enc(cat.words.firstOrNull() ?: cat.label) + "&limit=$limit&lat=${near.lat}&lon=${near.lon}" +
                tags.joinToString("") { (k, v) -> "&osm_tag=" + enc("$k:$v") } +
                "&bbox=${near.lon - d * 1.6},${near.lat - d},${near.lon + d * 1.6},${near.lat + d}"
            photonPlaces(fetch(url, null))
        }.sortedBy { Geo.distance(near, it.pt) }.take(limit)
    }

    internal fun overpassPlaces(json: String, cat: Category): List<Place> {
        val els = JSONObject(json).optJSONArray("elements") ?: JSONArray()
        return (0 until els.length()).mapNotNull { i ->
            val e = els.getJSONObject(i)
            val t = e.optJSONObject("tags") ?: return@mapNotNull null
            val lat = if (e.has("lat")) e.getDouble("lat") else e.optJSONObject("center")?.getDouble("lat") ?: return@mapNotNull null
            val lon = if (e.has("lon")) e.getDouble("lon") else e.optJSONObject("center")?.getDouble("lon") ?: return@mapNotNull null
            val name = t.optString("name").ifBlank { t.optString("brand").ifBlank { t.optString("operator").ifBlank { cat.label } } }
            val street = listOfNotNull(t.optString("addr:housenumber").ifBlank { null }, t.optString("addr:street").ifBlank { null }).joinToString(" ")
            val detail = listOf(street, t.optString("addr:city")).filter { it.isNotBlank() }.joinToString(", ")
            Place(name, "poi", cat.match.firstOrNull() ?: "", detail, Pt(lat, lon), 5)
        }.distinctBy { it.name + "%.4f%.4f".format(it.pt.lat, it.pt.lon) }
    }

    /** A route from the FOSSGIS Valhalla server for the same request the phone would make (OSRM format). */
    fun route(request: JSONObject): String = fetch(VALHALLA, request.toString())
}
