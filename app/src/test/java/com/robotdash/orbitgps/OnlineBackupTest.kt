package com.robotdash.orbitgps

import android.content.Intent
import android.location.Location
import android.net.Uri
import android.os.Looper
import androidx.car.app.CarContext
import androidx.car.app.model.SearchTemplate
import androidx.car.app.testing.TestCarContext
import androidx.car.app.testing.TestScreenManager
import androidx.test.core.app.ApplicationProvider
import com.robotdash.orbitgps.car.CarCategoryScreen
import com.robotdash.orbitgps.car.CarPreviewScreen
import com.robotdash.orbitgps.car.CarSearchScreen
import com.robotdash.orbitgps.car.OrbitCarSession
import com.robotdash.orbitgps.nav.Geo
import com.robotdash.orbitgps.nav.Pt
import com.robotdash.orbitgps.search.Categories
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File

/**
 * Dec 9 rejection: Google's reviewer, on a fresh install with no maps downloaded, said
 * "Navigate to Googleplex" in Android Auto and got nothing. These replay that with the
 * real answers the online servers gave (saved in src/test/resources/online/).
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class OnlineBackupTest {

    private lateinit var car: TestCarContext
    private val applePark = Pt(37.3318, -122.0312)
    private val asked = mutableListOf<String>()
    private var offline = false
    private val realFetch = Online.fetch

    private fun res(name: String) = File("src/test/resources/online/$name").readText()

    @Before fun setUp() {
        val app = ApplicationProvider.getApplicationContext<android.content.Context>()
        car = TestCarContext.createCarContext(app)
        NavCore.init(app)
        NavCore.stop()
        NavCore.settings.onlineBackup = true
        assertTrue("a fresh install has no maps", !OfflineMaps.has(app, OfflineMaps.Kind.ROUTING) && !OfflineMaps.has(app, OfflineMaps.Kind.SEARCH))
        Online.fetch = { url, body ->
            asked += url
            if (offline) throw java.io.IOException("no signal")
            when {
                url.startsWith(Online.PHOTON) -> res("photon_googleplex.json")
                url == Online.VALHALLA -> if (body!!.contains("21.3")) res("valhalla_noroute.json") else res("valhalla_route.json")
                url == Online.OVERPASS -> """{"elements":[{"type":"node","lat":37.3323,"lon":-122.0301,"tags":{"amenity":"cafe","name":"Philz Coffee","addr:street":"Stevens Creek Blvd"}},
                    {"type":"way","center":{"lat":37.335,"lon":-122.04},"tags":{"amenity":"cafe","brand":"Starbucks"}}]}"""
                else -> error("unexpected $url")
            }
        }
        NavCore.fixForTest(Location("test").apply { latitude = applePark.lat; longitude = applePark.lon; accuracy = 5f; time = System.currentTimeMillis() })
    }

    @After fun tearDown() { Online.fetch = realFetch; NavCore.stop() }

    private fun waitFor(what: String, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + 10_000
        while (!ok()) {
            shadowOf(Looper.getMainLooper()).idle()
            if (System.currentTimeMillis() > end) error("timed out waiting for $what")
            Thread.sleep(20)
        }
    }

    @Test fun navigateToGoogleplexWithNoMapsDownloaded() {
        // What the Assistant sends to a navigation app in the car.
        val intent = Intent(CarContext.ACTION_NAVIGATE, Uri.parse("geo:0,0?q=Googleplex&mode=d&intent=navigation&entry=assistant"))
        // (The session itself needs the map engine, which can't run here: ask what it would open.)
        val search = OrbitCarSession.voiceTarget(car, intent) as CarSearchScreen
        val sm = car.getCarService(TestScreenManager::class.java)
        sm.push(search)

        // Search results for "Googleplex", from the online backup.
        // (Saved places from other tests can show first; wait for the search's own results.)
        waitFor("search results") { (search.onGetTemplate() as SearchTemplate).itemList!!.items.any { (it as androidx.car.app.model.Row).title.toString().contains("Googleplex") } }
        val rows = (search.onGetTemplate() as SearchTemplate).itemList!!.items.map { (it as androidx.car.app.model.Row).title.toString() }
        println("Car results for 'Googleplex': $rows")
        assertTrue(rows.toString(), rows.any { it.contains("Googleplex") })
        assertTrue(asked.any { it.startsWith(Online.PHOTON) && it.contains("q=Googleplex") })

        // Picking it plans the route online and shows the route preview.
        CarCategoryScreen.pick(car, sm, Pt(37.42076, -122.08168), "Googleplex", "Mountain View")
        assertTrue(sm.top is CarPreviewScreen)
        // In the car the screen asks for the route when it opens (its onCreate); the test
        // screen manager doesn't run screen lifecycles, so ask the same way here.
        if (NavCore.mode != NavCore.Mode.PREVIEW) NavCore.preview(Pt(37.42076, -122.08168), "Googleplex", "Mountain View")
        waitFor("a route") { NavCore.previewRoute != null || NavCore.previewError != null }
        val r = NavCore.previewRoute
        assertNotNull("route error: ${NavCore.previewError}", r)
        println("Online route: ${"%.1f".format(r!!.length / 1000)} km, ${r.announced.size} turns")
        assertTrue(r.length in 10_000.0..30_000.0)
        assertTrue(Geo.distance(r.points.last(), Pt(37.42076, -122.08168)) < 500)
        sm.top.onGetTemplate()   // the preview template builds

        // And Go starts turn-by-turn.
        NavCore.start(simulate = false)
        assertEquals(NavCore.Mode.NAVIGATING, NavCore.mode)
    }

    @Test fun coffeeNearMeWithNoMapsDownloaded() {
        val found = NavCore.search.nearby(Categories.match("coffee shop")!!, applePark)
        assertEquals(listOf("Philz Coffee", "Starbucks"), found.map { it.place.name })
        assertTrue(asked.single().startsWith(Online.OVERPASS))
    }

    @Test fun noSignalAndNoMapsSaysSo() {
        offline = true
        NavCore.preview(Pt(37.42076, -122.08168), "Googleplex")
        waitFor("an answer") { NavCore.previewError != null || NavCore.previewRoute != null }
        assertTrue(NavCore.previewError!!, NavCore.previewError!!.contains("no signal"))
        assertTrue(NavCore.search.search("Googleplex", applePark).isEmpty())
    }

    @Test fun backupOffKeepsEverythingOnThePhone() {
        NavCore.settings.onlineBackup = false   // (NavCore keeps the first test's app: use its settings)
        assertTrue(!NavCore.search.available && !NavCore.routes.available)
        assertTrue(NavCore.search.search("Googleplex", applePark).isEmpty())
        NavCore.preview(Pt(37.42076, -122.08168), "Googleplex")
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(NavCore.previewError!!.contains("Online backup"))
        assertTrue("nothing went online", asked.isEmpty())
    }

    @Test fun osmTagsForPlaceTypes() {
        val gas = Categories.all.first { it.label == "Gas" }
        assertEquals(listOf("amenity" to "fuel"), Online.tags(gas))
        val rest = Categories.all.first { it.label == "Rest areas" }
        assertEquals(listOf("highway" to "rest_area", "highway" to "services"), Online.tags(rest))
        assertTrue(Online.tags(Categories.all.first { it.label == "Overnight parking" }).isEmpty())
    }

    /** Dec 10: Terrace → California with only BC downloaded. The server's limit, said plainly. */
    @Test fun tooFarForTheOnlineServerSaysWhy() {
        NavCore.preview(Pt(21.3, -157.8), "Honolulu")   // the saved answer for this is "exceeds the max distance limit"
        waitFor("an answer") { NavCore.previewError != null || NavCore.previewRoute != null }
        assertTrue(NavCore.previewError!!, NavCore.previewError!!.contains("1,500 km"))
    }
}
