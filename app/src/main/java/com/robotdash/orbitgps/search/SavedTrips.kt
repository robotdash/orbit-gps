package com.robotdash.orbitgps.search

import android.content.Context
import com.robotdash.orbitgps.nav.TripLink
import org.json.JSONArray
import org.json.JSONObject

/** Trips sent from the planner at orbitgps.ca/plan/ and kept on the phone for later (☰ → Saved trips). */
class SavedTrips(ctx: Context) {

    data class Trip(val payload: String, val saved: Long) {
        val trip: TripLink? get() = TripLink.decode(payload)
    }

    private val prefs = ctx.getSharedPreferences("saved_trips", Context.MODE_PRIVATE)

    fun all(): List<Trip> = runCatching {
        val a = JSONArray(prefs.getString("trips", "[]"))
        (0 until a.length()).map { a.getJSONObject(it) }.map { Trip(it.getString("d"), it.optLong("saved")) }
            .filter { it.trip != null }
    }.getOrDefault(emptyList())

    fun has(payload: String) = all().any { it.payload == payload }

    /** Newest first; saving the same trip again just moves it to the top. */
    fun add(payload: String, now: Long = System.currentTimeMillis()) =
        put(listOf(Trip(payload, now)) + all().filterNot { it.payload == payload })

    fun remove(payload: String) = put(all().filterNot { it.payload == payload })

    private fun put(list: List<Trip>) {
        val a = JSONArray()
        list.take(MAX).forEach { a.put(JSONObject().put("d", it.payload).put("saved", it.saved)) }
        prefs.edit().putString("trips", a.toString()).apply()
    }

    companion object { const val MAX = 50 }
}
