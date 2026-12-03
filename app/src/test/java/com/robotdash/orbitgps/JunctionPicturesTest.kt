package com.robotdash.orbitgps

import android.graphics.Bitmap
import com.robotdash.orbitgps.nav.Junction
import com.robotdash.orbitgps.nav.JunctionKind
import com.robotdash.orbitgps.nav.LaneInfo
import com.robotdash.orbitgps.nav.NavStep
import com.robotdash.orbitgps.nav.Pt
import com.robotdash.orbitgps.nav.Route
import com.robotdash.orbitgps.nav.Sign
import com.robotdash.orbitgps.nav.TurnIcon
import com.robotdash.orbitgps.voice.Side
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Draws sample junction pictures to build/junctions/ for a visual check, and checks the route arrow is there. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class JunctionPicturesTest {

    private fun render(name: String, j: Junction, night: Boolean): Bitmap {
        val step = NavStep(null, "", j.street, 0, 0.0, TurnIcon.EXIT, j)
        val route = Route(listOf(Pt(54.5, -128.6), Pt(54.501, -128.6)), doubleArrayOf(0.0, 111.0), listOf(step), 60.0)
        val bmp = JunctionRenderer.render(route, step, 1008, 624, night)!!
        File("build/junctions").mkdirs()
        File("build/junctions/$name.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return bmp
    }

    private fun cyanPixels(b: Bitmap): Int {
        val px = IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) }
        return px.count { it == JunctionRenderer.ROUTE_ARROW }
    }

    @Test fun exitAndForkPicturesHaveRouteArrow() {
        val yh16 = Sign(listOf("YH 16"), emptyList(), null)
        val cases = listOf(
            "exit_nolanes_night" to Junction(JunctionKind.HIGHWAY_EXIT, Side.RIGHT, null, yh16, "YH 16"),
            "exit_3lanes_day" to Junction(JunctionKind.HIGHWAY_EXIT, Side.RIGHT, listOf(
                LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight"), false),
                LaneInfo(listOf("straight", "slight right"), true), LaneInfo(listOf("slight right"), true)),
                Sign(listOf("BC 37"), listOf("Kitimat", "Airport"), "12"), "BC 37"),
            // Dec 2, Hwy 1 exit 92 (Abbotsford): the lane arrow and the route arrow used to tangle.
            "exit92_2lanes" to Junction(JunctionKind.HIGHWAY_EXIT, Side.RIGHT, listOf(
                LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight", "slight right"), true)),
                Sign(listOf("11"), listOf("Mission", "USA Border"), "92"), "11"),
            // Dec 2, Hwy 1 exit 61 (Langley): three through lanes whose arrows pointed straight up out of the lanes.
            "exit61_4lanes" to Junction(JunctionKind.HIGHWAY_EXIT, Side.RIGHT, listOf(
                LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight"), false),
                LaneInfo(listOf("slight right"), true)), Sign(emptyList(), listOf("216 Street"), "61"), "216 Street"),
            "exit_left_3lanes" to Junction(JunctionKind.HIGHWAY_EXIT, Side.LEFT, listOf(
                LaneInfo(listOf("slight left"), true), LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight"), false)),
                Sign(emptyList(), listOf("Airport"), null), "Airport"),
            // Dec 2, Port Mann: forks whose other lane's "slight left/right" arrow stuck out of the lane.
            "fork_right_portmann" to Junction(JunctionKind.FORK, Side.RIGHT, listOf(
                LaneInfo(listOf("slight left"), false), LaneInfo(listOf("slight left", "slight right"), true), LaneInfo(listOf("slight right"), true)),
                Sign(listOf("7 East"), listOf("United Boulevard", "Coquitlam"), null), "7 East"),
            "fork_left_capehorn" to Junction(JunctionKind.FORK, Side.LEFT, listOf(
                LaneInfo(listOf("slight left"), true), LaneInfo(listOf("slight right"), false)),
                Sign(listOf("7 East"), listOf("United Boulevard North"), null), "7 East"),
            "fork_left_day" to Junction(JunctionKind.FORK, Side.LEFT, null, Sign(emptyList(), listOf("Prince Rupert"), null), "YH 16"),
        )
        for ((name, j) in cases) for (night in listOf(false, true)) {
            val b = render("${name}_${if (night) "n" else "d"}", j, night)
            assertTrue("$name has no route arrow", cyanPixels(b) > 400)
        }
    }

    @Test fun bannerLanesShowTheirArrows() {
        val d = 3
        val lanes = listOf(listOf("left") to true, listOf("straight") to false, listOf("straight", "right") to false, emptyList<String>() to false)
        val bmp = Bitmap.createBitmap((lanes.size * 34) * d, 34 * d, Bitmap.Config.ARGB_8888)
        val c = android.graphics.Canvas(bmp); c.drawColor(0xFF1565C0.toInt())
        lanes.forEachIndexed { i, (ind, ok) ->
            LaneIcon(ind, ok).apply { setBounds(i * 34 * d + 3 * d, 0, i * 34 * d + 31 * d, 34 * d) }.draw(c)
        }
        File("build/junctions").mkdirs()
        File("build/junctions/banner_lanes.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        val px = IntArray(bmp.width * bmp.height).also { bmp.getPixels(it, 0, bmp.width, 0, 0, bmp.width, bmp.height) }
        assertTrue("arrows drawn", px.count { it == 0xFFFFFFFF.toInt() } > 50)
    }

    @Test fun townLanePictureDraws() {
        render("town_4lanes", Junction(JunctionKind.LANE_TURN, Side.LEFT, listOf(
            LaneInfo(listOf("left"), true), LaneInfo(listOf("straight"), false), LaneInfo(listOf("straight"), false),
            LaneInfo(listOf("straight", "right"), false)), null, "Lakelse Avenue"), false)
    }
}
