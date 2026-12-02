package com.robotdash.orbitgps

import android.location.Location
import android.os.Looper
import androidx.test.core.app.ApplicationProvider
import com.robotdash.orbitgps.nav.Geo
import com.robotdash.orbitgps.nav.NavStep
import com.robotdash.orbitgps.nav.Pt
import com.robotdash.orbitgps.nav.Route
import com.robotdash.orbitgps.nav.TripLink
import com.robotdash.orbitgps.nav.TurnIcon
import com.robotdash.orbitgps.voice.Maneuver
import com.robotdash.orbitgps.voice.ManeuverType
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Trips sent from the planner at orbitgps.ca/plan/ (same format as plan/trip-codec.js). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class TripLinkTest {

    /** Made by the website's trip-codec.js for "Smithers weekend": home → Kitwanga → Smithers. */
    private val fromWebsite = "1U21pdGhlcnMgd2Vla2VuZAo1NC41NTUyMCwtMTI4LjYyNjcwLDUyMzAgQ2VudGVubmlhbCBEcgo1NS4wODU1MCwtMTI4LjA2MjYwLEtpdHdhbmdhCjU0Ljc4MDQwLC0xMjcuMTc0MzAsU21pdGhlcnM"

    @Test fun readsALinkMadeByTheWebsite() {
        for (uri in listOf("orbitgps://trip?d=$fromWebsite", "https://orbitgps.ca/trip/#d=$fromWebsite", "https://www.orbitgps.ca/trip/?d=$fromWebsite")) {
            val t = TripLink.parse(uri)!!
            assertEquals("Smithers weekend", t.name)
            assertEquals(listOf("5230 Centennial Dr", "Kitwanga", "Smithers"), t.stops.map { it.name })
            assertEquals(54.5552, t.stops[0].pt.lat, 1e-6)
            assertEquals(-127.1743, t.stops[2].pt.lon, 1e-6)
        }
    }

    @Test fun namesWithCommasAndAccentsSurvive() {
        val text = "Café run\n49.28000,-123.12000,Tim Hortons, Main St\n47.60000,-122.33000,Seattle"
        val payload = "1" + java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(text.toByteArray())
        val t = TripLink.decode(payload)!!
        assertEquals("Café run", t.name)
        assertEquals("Tim Hortons, Main St", t.stops[0].name)
    }

    @Test fun brokenLinksAreRefused() {
        assertNull(TripLink.parse("geo:54.5,-128.6"))                       // not a trip link
        assertNull(TripLink.payloadOf("https://example.com/trip/#d=1abc"))   // someone else's site
        assertNull(TripLink.parse("orbitgps://trip?d=2AAAA"))                // a newer format
        assertNull(TripLink.parse("orbitgps://trip?d=1"))                    // nothing in it
        assertNull(TripLink.parse("orbitgps://trip?d=1" + java.util.Base64.getUrlEncoder().encodeToString("x\n999,5,Bad".toByteArray()).trimEnd('=')))
    }

    // ---------------------------------------------------------------- route through the stops

    private fun fakeRoute(from: Pt, via: List<Pt>, to: Pt): Route {
        val corners = listOf(from) + via + to
        val pts = ArrayList<Pt>(); val arriveAt = ArrayList<Int>()
        for (k in 1 until corners.size) {
            val a = corners[k - 1]; val b = corners[k]
            val n = (Geo.distance(a, b) / 50).toInt().coerceAtLeast(1)
            for (i in (if (k == 1) 0 else 1)..n) pts += Geo.lerp(a, b, i.toDouble() / n)
            arriveAt += pts.size - 1
        }
        val cum = DoubleArray(pts.size)
        for (i in 1 until pts.size) cum[i] = cum[i - 1] + Geo.distance(pts[i - 1], pts[i])
        val steps = listOf(NavStep(null, "Head out", "", 0, 0.0, TurnIcon.STRAIGHT)) +
            arriveAt.mapIndexed { k, i ->
                NavStep(Maneuver(ManeuverType.ARRIVE, waypoint = k < arriveAt.size - 1), "Arrive", "", i, cum[i], TurnIcon.ARRIVE)
            }
        return Route(pts, cum, steps, cum.last() / 20)
    }

    private val asked = ArrayList<List<Pt>>()

    @Before fun setUp() {
        NavCore.init(ApplicationProvider.getApplicationContext())
        NavCore.stop()
        NavCore.routeForTest = { from, via, to -> asked += via; fakeRoute(from, via, to) }
    }

    @After fun tearDown() { NavCore.stop(); NavCore.routeForTest = null }

    private fun fix(p: Pt) = Location("gps").apply {
        latitude = p.lat; longitude = p.lon; speed = 0f; accuracy = 8f; time = System.currentTimeMillis()
    }

    @Test fun tripRoutesThroughItsStopsAndKeepsThemWhenDriving() {
        val t = TripLink.parse("orbitgps://trip?d=$fromWebsite")!!
        NavCore.fixForTest(fix(t.stops[0].pt))
        val via = listOf(NavCore.Stop(t.stops[1].pt, t.stops[1].name))
        NavCore.previewTrip(via, t.stops[2].pt, t.stops[2].name, t.name)
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(NavCore.Mode.PREVIEW, NavCore.mode)
        assertEquals(listOf(t.stops[1].pt), asked.last())
        assertTrue(NavCore.previewRoute != null)
        NavCore.start(simulate = false)
        assertEquals(listOf("Kitwanga"), NavCore.stops.map { it.name })
        assertTrue(NavCore.previewStops.isEmpty())
    }

    @Test fun aPreviewAskedBeforeAGpsFixPlansItselfWhenTheFixComes() {
        NavCore.forgetFixForTest()
        NavCore.previewTrip(listOf(NavCore.Stop(Pt(55.0855, -128.0626), "Kitwanga")), Pt(54.7804, -127.1743), "Smithers")
        assertTrue(NavCore.previewError != null && NavCore.previewRoute == null)
        NavCore.fixForTest(fix(Pt(54.5552, -128.6267)))
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue("planned once the phone knew where it was", NavCore.previewRoute != null)
        assertEquals(1, NavCore.previewStops.size)
    }

    @Test fun anOrdinaryPreviewHasNoStops() {
        NavCore.fixForTest(fix(Pt(54.5552, -128.6267)))
        NavCore.previewTrip(listOf(NavCore.Stop(Pt(55.0855, -128.0626), "Kitwanga")), Pt(54.7804, -127.1743), "Smithers")
        NavCore.preview(Pt(54.7804, -127.1743), "Smithers")
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(NavCore.previewStops.isEmpty())
        assertEquals(emptyList<Pt>(), asked.last())
    }

    @Test fun goStartsTheDriveAsSoonAsTheRouteIsReady() {
        NavCore.fixForTest(fix(Pt(54.5552, -128.6267)))
        NavCore.previewTrip(listOf(NavCore.Stop(Pt(55.0855, -128.0626), "Kitwanga")), Pt(54.7804, -127.1743), "Smithers", goWhenReady = true)
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(NavCore.Mode.NAVIGATING, NavCore.mode)
        assertEquals(listOf("Kitwanga"), NavCore.stops.map { it.name })
    }

    @Test fun savedTripsKeepNewestFirstWithoutDoubles() {
        val trips = com.robotdash.orbitgps.search.SavedTrips(ApplicationProvider.getApplicationContext())
        trips.all().forEach { trips.remove(it.payload) }
        val other = "1" + java.util.Base64.getUrlEncoder().withoutPadding().encodeToString("\n54.5,-128.6,Home".toByteArray())
        trips.add(fromWebsite, now = 1); trips.add(other, now = 2); trips.add(fromWebsite, now = 3)
        assertEquals(listOf(fromWebsite, other), trips.all().map { it.payload })
        assertEquals("Smithers weekend", trips.all().first().trip!!.name)
        assertTrue(trips.has(other))
        trips.remove(other)
        assertEquals(listOf(fromWebsite), trips.all().map { it.payload })
    }
}
